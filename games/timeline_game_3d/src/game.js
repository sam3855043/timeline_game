import { SoundEngine } from './audio.js';
import {
  entertainmentDeck,
  entertainmentExtra70,
  nostalgiaExtra100,
  starter,
  worldScienceDeck,
} from './decks.js';
import { literatureDeck } from './literatureDeck.js';
import {
  artForCategory,
  esc,
  logoFor,
  normalizeDeck,
  parseCSV,
  shuffled,
  yearText,
  yearVal,
} from './deckUtils.js';
import { renderFinaleModal } from './finale.js';
import { TimelineTable3D } from './tableScene.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

export class TimelineGame3D {
  constructor() {
    this.deck = starter.map((x, i) => ({ ...x, id: `s${i}` }));
    this.players = [];
    this.drawPile = [];
    this.timeline = [];
    this.turn = 0;
    this.streak = 0;
    this.selected = null;
    this.pending = null;
    this.timeLimit = 20;
    this.timeLeft = 20;
    this.turnTimer = null;
    this.betActive = false;
    this.hintFor = null;
    this.isStarted = false;

    this.activeDrag = null;
    this.dragGhost = null;
    this.skipCardClick = false;

    this.sound = new SoundEngine();
    this.table3D = new TimelineTable3D($('#table-canvas'), {
      onPlaceSlot: (pos) => this.placeCardAt(pos),
      onInspectCard: (card) => this.openInspector(card),
    });

    // Show a few starter cards on the 3D table behind the setup screen
    this.table3D.syncTimeline(this.deck.slice(0, 5));

    this.bindSetupUI();
    this.bindGameUI();
    this.bindDragToTable();
  }

  bindSetupUI() {
    const renderNames = () => {
      const n = Number($('#playerCount').value);
      $('#names').innerHTML = Array.from(
        { length: n },
        (_, i) =>
          `<div class="field"><label>玩家 ${i + 1} 名稱</label><input type="text" class="pname" value="玩家 ${i + 1}" maxlength="14"></div>`
      ).join('');
    };
    $('#playerCount').onchange = renderNames;
    renderNames();

    this.renderCategories();

    const setActiveDeckBtn = (activeId) => {
      ['financeDeckBtn', 'entertainmentDeckBtn', 'nostalgiaDeckBtn', 'worldScienceDeckBtn', 'literatureDeckBtn'].forEach((id) => {
        $(`#${id}`).classList.toggle('active', id === activeId);
      });
    };

    const loadDeck = (raw, label, statusText, btnId = null) => {
      this.deck = normalizeDeck(raw);
      this.renderCategories();
      $('#deckBadge').textContent = label;
      $('#deckStatus').textContent = statusText || `已載入 ${this.deck.length} 張有效題目`;
      $('#deckStatus').style.color = 'var(--good)';
      setActiveDeckBtn(btnId);
      if (!this.isStarted) {
        this.table3D.syncTimeline(this.deck.slice(0, 5));
      }
    };

    $('#resetDeck').onclick = () => {
      loadDeck(starter, '金融事件典藏題庫', '已還原內建題庫', 'financeDeckBtn');
    };
    $('#financeDeckBtn').onclick = () => $('#resetDeck').click();

    $('#entertainmentDeckBtn').onclick = () => {
      loadDeck(
        [...entertainmentDeck, ...entertainmentExtra70],
        '影視娛樂 · 100 題（含美國影集）',
        '已載入 100 題影視娛樂題庫；分類包含美國影集。',
        'entertainmentDeckBtn'
      );
    };

    $('#nostalgiaDeckBtn').onclick = () => {
      loadDeck(
        [...entertainmentDeck, ...entertainmentExtra70, ...nostalgiaExtra100],
        '台灣懷舊生活 · 200 題',
        '已載入 200 題台灣懷舊生活題庫；可在分類選項中挑選想玩的主題。',
        'nostalgiaDeckBtn'
      );
    };

    $('#literatureDeckBtn').onclick = () => {
      loadDeck(
        literatureDeck,
        '中外文學名著 · 300 題',
        '已載入 300 題文學名著題庫：中國文學名著 100、世界名著 62、法國／德國／美國名著各 46；古代作品年份為約略年代，「前」表示西元前。',
        'literatureDeckBtn'
      );
    };

    $('#worldScienceDeckBtn').onclick = () => {
      loadDeck(
        worldScienceDeck,
        '世界歷史與科學發明 · 62 題',
        '已載入 62 題世界歷史與科學發明題庫；包含科學發明、醫學突破、太空探索等分類。',
        'worldScienceDeckBtn'
      );
    };

    $('#deckFile').onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const text = await f.text();
        const data = f.name.toLowerCase().endsWith('.csv') ? parseCSV(text) : JSON.parse(text);
        const normalized = normalizeDeck(data);
        loadDeck(normalized, `${f.name} · ${normalized.length} 張`);
      } catch (err) {
        $('#deckStatus').textContent = `匯入失敗：${err.message}`;
        $('#deckStatus').style.color = 'var(--bad)';
      }
    };

    $('#importJson').onclick = () => {
      try {
        const parsed = JSON.parse($('#jsonPaste').value);
        const normalized = normalizeDeck(parsed);
        loadDeck(normalized, `自訂 JSON · ${normalized.length} 張`);
      } catch (err) {
        $('#deckStatus').textContent = `JSON 匯入失敗：${err.message}`;
        $('#deckStatus').style.color = 'var(--bad)';
      }
    };

    $('#downloadCsv').onclick = () => {
      const csv =
        'category,title,year,trivia,url,imageUrl,logoUrl\r\n' +
        '台股,台股首次突破兩萬點,2024,首度站上整數關卡,https://example.com,https://example.com/image.jpg,https://example.com/logo.png\r\n';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = '市場時間線題庫範本.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    };

    $('#start').onclick = () => this.startGame();
  }

  renderCategories() {
    const cats = [...new Set(this.deck.map((c) => c.category))];
    $('#categoryList').innerHTML = cats
      .map(
        (c) =>
          `<label class="row" style="gap:5px"><input type="checkbox" class="category" value="${esc(c)}" checked> ${esc(c)}</label>`
      )
      .join('');
  }

  bindGameUI() {
    $('#settingsToggle').onclick = () => $('#settings').classList.toggle('hidden');
    $('#sound').onchange = (e) => this.sound.setEnabled(e.target.checked);
    $('#brightness').oninput = (e) => this.table3D.setBrightness(Number(e.target.value));
    $('#restartBtn').onclick = () => location.reload();
    $('#rulesBtn').onclick = () =>
      alert(
        '輪流選一張隱藏年份的事件卡，猜它應該插在 3D 時間軸的哪兩張卡之間。\n\n操作方式：\n1. 先點選下方手牌，再點擊 3D 桌面上的「＋」插槽；或直接把卡片拖到 3D 時間軸上放開。\n2. 拖曳空白桌面或滑動滾輪可左右瀏覽時間軸，右上角按鈕可置中或看全景。\n3. 點擊桌面上已翻開的 3D 卡片，可查看完整冷知識與相關連結。\n4. 每人有 2 枚年代提示籌碼；下注加倍答對得 2 分、答錯扣 1 分。最先清空手牌獲勝！'
      );

    $('#camLeft').onclick = () => this.table3D.panBy(-4.5);
    $('#camRight').onclick = () => this.table3D.panBy(4.5);
    $('#camCenter').onclick = () => this.table3D.centerCamera();
    $('#camFit').onclick = () => this.table3D.fitAllCamera();

    $('#passGo').onclick = () => {
      $('#pass').classList.remove('show');
      this.startTurnTimer();
    };

    $('#hintBtn').onclick = () => {
      const p = this.players[this.turn];
      const card = p?.cards.find((c) => String(c.id) === String(this.selected));
      if (!card || p.hints <= 0 || this.hintFor?.id === String(this.selected)) return;
      p.hints--;
      const y = yearVal(card);
      const decade = y < 0 ? `西元前 ${Math.floor(-y / 10) * 10}` : `${Math.floor(y / 10) * 10}`;
      this.hintFor = { id: String(this.selected), text: `年代提示：這張事件發生於 ${decade} 年代。` };
      this.sound.play('select');
      this.renderHUD();
    };

    $('#betBtn').onclick = () => {
      this.betActive = !this.betActive;
      this.refreshControls();
    };

    $('#nextTurn').onclick = () => this.advanceTurn();
    $('#closeInspect').onclick = () => $('#inspect').classList.remove('show');
    $('#inspect').onclick = (e) => {
      if (e.target.id === 'inspect') $('#inspect').classList.remove('show');
    };
  }

  startGame() {
    const cats = $$('.category:checked').map((x) => x.value);
    const pool = this.deck.filter((c) => cats.includes(c.category));
    if (pool.length < 8) {
      alert('所選分類題目少於 8 張，請增加分類或匯入更多題目。');
      return;
    }

    const initialCount = Number($('#initialCards').value);
    const names = $$('.pname').map((x) => x.value.trim() || '玩家');
    this.players = names.map((name) => ({ name, cards: [], score: 0, hints: 2 }));

    const pile = shuffled(pool);
    this.timeline = [pile.pop()];
    this.players.forEach((p) => {
      p.cards = pile.splice(0, initialCount);
    });
    this.drawPile = pile;

    this.turn = 0;
    this.streak = 0;
    this.selected = null;
    this.betActive = false;
    this.hintFor = null;
    this.timeLimit = Number($('#timeLimit').value);
    this.isStarted = true;

    $('#setupWrap').classList.add('hidden');
    $('#gameHud').classList.remove('hidden');
    $('#cameraToolbar').classList.remove('hidden');
    $('#rulesBtn').classList.remove('hidden');
    $('#settingsToggle').classList.remove('hidden');
    $('#restartBtn').classList.remove('hidden');

    this.table3D.syncTimeline(this.timeline);
    this.table3D.centerCamera();
    this.renderHUD();

    if (this.players.length > 1) {
      this.showPassOverlay(true);
    } else {
      this.startTurnTimer();
    }
  }

  cardHtml(card, faceUp = true, modal = false) {
    const logo = logoFor(card);
    const art = artForCategory(card.category);
    let hostname = '';
    if (card.url) {
      try {
        hostname = new URL(card.url).hostname;
      } catch {
        hostname = '';
      }
    }

    return `
      <div class="card ${faceUp ? 'flipped' : ''} ${modal ? 'modal-card' : ''}" data-id="${esc(card.id)}">
        <div class="inner">
          <div class="face front">
            <div class="cat">${esc(card.category)}</div>
            ${
              logo
                ? `<div class="art logo-art"><img class="card-logo" src="${esc(logo)}" alt="標誌" onerror="this.parentElement.remove()"></div>`
                : `<div class="art">${art}</div>`
            }
            <div class="title">${esc(card.title)}</div>
            <div class="hint">${faceUp ? '事件卡' : '拖曳或點擊選取'}</div>
          </div>
          <div class="face back">
            <div class="cat">${esc(card.category)} · TIMELINE</div>
            <div class="year">${esc(yearText(card))}</div>
            <div class="title">${esc(card.title)}</div>
            <div class="detail">${esc(card.trivia || '')}</div>
            ${
              card.imageUrl
                ? `<img class="card-image" src="${esc(card.imageUrl)}" alt="事件圖片" loading="lazy" onerror="this.hidden=true">`
                : ''
            }
            ${
              card.url
                ? `<a class="smalllink" href="${esc(card.url)}" target="_blank" rel="noopener">延伸閱讀 ↗ ${esc(hostname)}</a>`
                : ''
            }
          </div>
        </div>
      </div>`;
  }

  renderHUD() {
    const p = this.players[this.turn];
    if (!p) return;

    $('#turnLabel').textContent = `輪到 ${p.name}`;
    $('#streak').textContent = `${this.players.length === 1 ? '連勝' : '本局連對'} ${this.streak}`;
    $('#scoreboard').innerHTML = this.players
      .map(
        (pl, i) => `
        <div class="player ${i === this.turn ? 'current' : ''}">
          <strong>${esc(pl.name)}</strong>
          <small>手牌 ${pl.cards.length} 張 · ${pl.score} 分 · 提示 ${pl.hints}</small>
        </div>`
      )
      .join('');

    $('#hand').innerHTML =
      p.cards
        .map(
          (c) =>
            `<div class="handitem ${String(this.selected) === String(c.id) ? 'selected' : ''}">${this.cardHtml(c, false)}</div>`
        )
        .join('') || '<div class="notice">手牌已清空！</div>';

    $$('.handitem .card').forEach((el) => {
      el.onclick = () => {
        if (this.skipCardClick) {
          this.skipCardClick = false;
          return;
        }
        this.selected = el.dataset.id;
        this.sound.play('select');
        this.renderHUD();
      };

      el.onpointerdown = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        this.activeDrag = {
          id: el.dataset.id,
          x: e.clientX,
          y: e.clientY,
          started: false,
        };
      };
    });

    this.table3D.setSelectedCardActive(Boolean(this.selected));
    this.refreshControls();
  }

  refreshControls() {
    const p = this.players[this.turn];
    if (!p) return;
    $('#hintBtn').textContent = `年代提示（${p.hints}）`;
    $('#hintBtn').disabled =
      !this.selected || p.hints <= 0 || this.hintFor?.id === String(this.selected);
    $('#betBtn').textContent = this.betActive ? '下注加倍：開' : '下注加倍：關';
    $('#betBtn').classList.toggle('active', this.betActive);
    $('#hintText').textContent =
      this.hintFor && this.hintFor.id === String(this.selected) ? this.hintFor.text : '';
    $('#timerLabel').textContent = this.timeLimit ? `⏱ ${this.timeLeft} 秒` : '不限時';
    $('#timerLabel').style.color =
      this.timeLimit && this.timeLeft <= 5 ? 'var(--bad)' : 'var(--muted)';
  }

  bindDragToTable() {
    document.addEventListener('pointermove', (e) => {
      if (!this.activeDrag) return;
      if (!this.activeDrag.started && Math.hypot(e.clientX - this.activeDrag.x, e.clientY - this.activeDrag.y) < 8) {
        return;
      }
      this.activeDrag.started = true;
      const el = document.querySelector(`.handitem .card[data-id="${CSS.escape(String(this.activeDrag.id))}"]`);
      el?.closest('.handitem')?.classList.add('dragging');

      if (!this.dragGhost && el) {
        this.dragGhost = el.cloneNode(true);
        this.dragGhost.style.cssText = `position:fixed;z-index:100;pointer-events:none;margin:0;width:${el.offsetWidth}px;height:${el.offsetHeight}px;opacity:.95;filter:drop-shadow(0 20px 24px #000b);transform:rotate(3deg) scale(1.04);transition:none`;
        document.body.appendChild(this.dragGhost);
        this.table3D.setSelectedCardActive(true);
      }

      if (this.dragGhost) {
        this.dragGhost.style.left = `${e.clientX - this.dragGhost.offsetWidth / 2}px`;
        this.dragGhost.style.top = `${e.clientY - this.dragGhost.offsetHeight / 2}px`;
      }

      // Highlight matching 3D slot on the tabletop!
      this.table3D.getSlotAtClientPoint(e.clientX, e.clientY);
    });

    document.addEventListener('pointerup', (e) => {
      if (!this.activeDrag) return;
      const drag = this.activeDrag;
      this.activeDrag = null;
      this.dragGhost?.remove();
      this.dragGhost = null;
      $$('.handitem').forEach((x) => x.classList.remove('dragging'));

      if (!drag.started) {
        this.selected = drag.id;
        this.sound.play('select');
        this.renderHUD();
        return;
      }

      this.skipCardClick = true;
      const pos = this.table3D.getSlotAtClientPoint(e.clientX, e.clientY);
      this.table3D.clearHover();

      if (pos !== null) {
        this.selected = drag.id;
        this.placeCardAt(pos);
      } else {
        this.table3D.setSelectedCardActive(Boolean(this.selected));
      }
      setTimeout(() => {
        this.skipCardClick = false;
      }, 0);
    });
  }

  placeCardAt(pos) {
    if (!this.selected) {
      $('#prompt').textContent = '請先選擇一張下方手牌，再點擊 3D 時間軸上的「＋」插槽！';
      return;
    }

    const p = this.players[this.turn];
    const idx = p.cards.findIndex((c) => String(c.id) === String(this.selected));
    if (idx < 0) return;

    this.stopTurnTimer();
    const card = p.cards[idx];
    const lo = pos > 0 ? yearVal(this.timeline[pos - 1]) : -Infinity;
    const hi = pos < this.timeline.length ? yearVal(this.timeline[pos]) : Infinity;
    const correct = yearVal(card) >= lo && yearVal(card) <= hi;

    this.pending = { card, pos, correct, bet: this.betActive };
    this.betActive = false;
    this.hintFor = null;
    p.cards.splice(idx, 1);

    if (correct) {
      this.timeline.splice(pos, 0, card);
    } else {
      const insertAt = this.timeline.findIndex((x) => yearVal(x) > yearVal(card));
      this.timeline.splice(insertAt < 0 ? this.timeline.length : insertAt, 0, card);
    }

    this.selected = null;
    this.sound.play('place');
    this.table3D.syncTimeline(this.timeline, card.id, correct);
    this.renderHUD();

    // Let the 3D card fly & flip briefly before showing the reveal details
    setTimeout(() => this.showReveal(), 520);
  }

  showReveal() {
    if (!this.pending) return;
    const { card, correct } = this.pending;
    $('#revealCard').innerHTML = this.cardHtml(card, true, true);
    $('#resultLabel').textContent = correct ? '位置正確' : '位置不正確';
    $('#resultTitle').textContent = correct ? '漂亮，年代排對了！' : '年份揭曉';
    $('#resultTitle').style.color = correct ? 'var(--good)' : 'var(--bad)';
    $('#resultText').textContent = correct
      ? `${yearText(card)} · ${card.trivia || '這張卡已加入 3D 時間軸。'}`
      : `${yearText(card)}。3D 卡片已自動歸位，並從牌庫補抽 1 張。`;
    $('#reveal').classList.add('show');
    this.sound.play('flip');
    setTimeout(() => this.sound.play(correct ? 'good' : 'bad'), 320);
  }

  openInspector(card) {
    $('#inspectCard').innerHTML = this.cardHtml(card, true, true);
    $('#inspect').classList.add('show');
  }

  advanceTurn() {
    if (!this.pending) return;
    const { correct, bet } = this.pending;
    this.pending = null;

    this.players[this.turn].score += correct ? (bet ? 2 : 1) : bet ? -1 : 0;
    if (correct) {
      this.streak++;
      if (this.players[this.turn].cards.length === 0) {
        $('#reveal').classList.remove('show');
        renderFinaleModal(this.timeline, this.players, this.turn, this.streak, () => location.reload());
        return;
      }
    } else {
      this.streak = 0;
      if (this.drawPile.length) {
        this.players[this.turn].cards.push(this.drawPile.pop());
      }
    }

    $('#reveal').classList.remove('show');
    this.turn = (this.turn + 1) % this.players.length;
    this.betActive = false;
    this.hintFor = null;
    this.renderHUD();
    $('#prompt').textContent = correct
      ? '答對！繼續建立你的 3D 事件時間線。'
      : '卡片已歸位，抽一張牌作為懲罰。';

    if (this.players.length > 1) {
      this.showPassOverlay(false);
    } else {
      this.startTurnTimer();
    }
  }

  showPassOverlay(first = false) {
    if (this.players.length === 1) return;
    $('#passTitle').textContent = first
      ? `${this.players[0].name}，準備開始`
      : `交給 ${this.players[this.turn].name}`;
    $('#passText').textContent = first
      ? '確認只有你能看到螢幕，再查看手牌。'
      : '請交給下一位玩家。按下按鈕後再查看手牌。';
    $('#pass').classList.add('show');
  }

  stopTurnTimer() {
    if (this.turnTimer) clearInterval(this.turnTimer);
    this.turnTimer = null;
  }

  startTurnTimer() {
    this.stopTurnTimer();
    if (!this.timeLimit || !this.players.length) return;
    this.timeLeft = this.timeLimit;
    this.refreshControls();

    this.turnTimer = setInterval(() => {
      this.timeLeft--;
      this.refreshControls();
      if (this.timeLeft <= 0) {
        this.stopTurnTimer();
        const p = this.players[this.turn];
        if (!p?.cards.length) return;
        this.selected = p.cards[Math.floor(Math.random() * p.cards.length)].id;
        $('#prompt').textContent = '時間到！系統代你隨機出牌。';
        this.placeCardAt(Math.floor(Math.random() * (this.timeline.length + 1)));
      }
    }, 1000);
  }
}
