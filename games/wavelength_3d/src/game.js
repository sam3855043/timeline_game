import { SoundEngine } from './audio.js';
import { SPECTRUM_CARDS } from './cards.js';
import { SCORE_HALF_WIDTHS, WavelengthDevice3D } from './device3d.js';

const $ = (s) => document.querySelector(s);

function shuffled(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class WavelengthGame3D {
  constructor() {
    this.teams = [
      { name: '量子藍隊', score: 0 },
      { name: '脈衝紅隊', score: 1 },
    ];
    this.targetScore = 10;
    this.activeTeam = 0;
    this.round = 1;
    this.deck = [];
    this.currentCard = SPECTRUM_CARDS[0];

    this.targetDeg = 0;
    this.needleDeg = 0;
    this.clue = '';
    this.opposeGuess = null; // 'left' | 'right'
    this.isPeeking = false;
    this.phase = 'setup'; // 'setup' | 'psychic' | 'team' | 'oppose' | 'reveal' | 'gameover'

    this.sound = new SoundEngine();
    this.device = new WavelengthDevice3D($('#wavelength-canvas'), {
      onNeedleChange: (deg) => this.syncNeedleUI(deg),
      onDialTick: () => this.sound.playDialTick(),
    });

    this.device.setSpectrumCard(this.currentCard);
    this.device.setTargetAngle(14, false);
    this.device.setShutterOpen(false);
    this.device.setScores(0, 1);

    this.renderCategories();
    this.bindUI();
  }

  renderCategories() {
    const cats = [...new Set(SPECTRUM_CARDS.map((c) => c.category))];
    $('#categoryChips').innerHTML = cats
      .map(
        (c) =>
          `<label class="row" style="gap:5px"><input type="checkbox" class="cat-check" value="${c}" checked /> ${c}</label>`
      )
      .join('');
  }

  applyCategoryPreset(btnId, categories, guideText) {
    const allChecks = [...document.querySelectorAll('.cat-check')];
    allChecks.forEach((el) => {
      el.checked = categories === null ? true : categories.includes(el.value);
    });
    ['presetAll', 'presetIcebreaker', 'presetWarmup', 'presetDeep', 'presetParty3'].forEach((id) => {
      $(`#${id}`).classList.toggle('active', id === btnId);
    });
    $('#presetGuide').textContent = guideText;
  }

  bindUI() {
    $('#soundToggle').onchange = (e) => this.sound.setEnabled(e.target.checked);

    $('#presetAll').onclick = () =>
      this.applyCategoryPreset(
        'presetAll',
        null,
        '已全選全部 14 個主題分類（共 349 題），適合自由派對開玩。'
      );
    $('#presetIcebreaker').onclick = () =>
      this.applyCategoryPreset(
        'presetIcebreaker',
        ['1. 破冰期：生活喜好'],
        '🍽️ 破冰期（剛入座、等上菜）：用生活喜好與無壓力選擇暖場，讓大家自然開口。'
      );
    $('#presetWarmup').onclick = () =>
      this.applyCategoryPreset(
        'presetWarmup',
        ['2. 升溫期：行為習慣'],
        '🔥 升溫期（吃到一半、氣氛熱絡）：用「行為習慣」看個性！建議邀請新朋友擔任提示者，大家一起猜他的想法。'
      );
    $('#presetDeep').onclick = () =>
      this.applyCategoryPreset(
        'presetDeep',
        ['3. 交心期：感受價值'],
        '☕ 交心期（飯後甜點、飲料時間）：用「感受與價值觀」深聊，讓每個人自在分享內心想法。'
      );
    $('#presetParty3').onclick = () =>
      this.applyCategoryPreset(
        'presetParty3',
        ['1. 破冰期：生活喜好', '2. 升溫期：行為習慣', '3. 交心期：感受價值'],
        '✨ 已選取「破冰期＋升溫期＋交心期」共 45 題聚會專屬題庫！'
      );

    $('#camFront').onclick = () => this.device.setCameraPreset('front');
    $('#camAngle').onclick = () => this.device.setCameraPreset('angle');
    $('#camTop').onclick = () => this.device.setCameraPreset('top');

    $('#rulesBtn').onclick = () =>
      alert(
        '《心靈共感 3D》規則：\n\n' +
          '1. 感應者階段：只有感應者打開 3D 遮罩偷看秘密靶心（4/3/2 分扇區），並根據螢幕下方題目卡給出「單一線索」。\n' +
          '2. 團隊調頻階段：感應者保持安靜！隊友討論後拖曳 3D 紅色指針（或滑桿）對準認為符合線索的位置。\n' +
          '3. 敵隊預測階段：敵隊猜測「4 分紅心」在目前指針的左邊還是右邊。\n' +
          '4. 揭曉計分：打開 3D 遮罩！指針落入 4 / 3 / 2 分區即為主隊得分；敵隊猜對左右方向則得 1 分（正中 4 分紅心時敵隊不得分）。\n\n' +
          '先達到目標分數（預設 10 分，後攻起始 1 分平衡）的隊伍獲勝！'
      );

    $('#restartBtn').onclick = () => location.reload();
    $('#playAgainBtn').onclick = () => location.reload();

    $('#startBtn').onclick = () => this.startGame();

    $('#peekToggleBtn').onclick = () => {
      if (this.phase !== 'psychic') return;
      this.isPeeking = !this.isPeeking;
      this.device.setShutterOpen(this.isPeeking);
      this.sound.playShutter(this.isPeeking);
      $('#peekToggleBtn').textContent = this.isPeeking ? '🙈 蓋上遮罩' : '👁 打開遮罩偷看目標';
    };

    $('#respinBtn').onclick = () => {
      if (this.phase !== 'psychic') return;
      this.spinNewTarget();
    };

    $('#newCardBtn').onclick = () => {
      if (this.phase !== 'psychic') return;
      this.drawCard();
    };

    $('#lockClueBtn').onclick = () => this.lockClue();
    $('#clueInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.lockClue();
    });

    $('#dialSlider').oninput = (e) => {
      if (this.phase !== 'team') return;
      this.device.setNeedleDeg(Number(e.target.value));
    };

    $('#lockDialBtn').onclick = () => this.lockDial();

    $('#guessLeftBtn').onclick = () => this.chooseSide('left');
    $('#guessRightBtn').onclick = () => this.chooseSide('right');
    $('#revealBtn').onclick = () => this.revealRound();
    $('#nextRoundBtn').onclick = () => this.nextRound();
  }

  startGame() {
    const selectedCats = [...document.querySelectorAll('.cat-check:checked')].map((el) => el.value);
    const pool = SPECTRUM_CARDS.filter((c) => selectedCats.includes(c.category));
    if (pool.length < 4) {
      alert('請至少保留 1 個題目分類。');
      return;
    }

    this.teams[0].name = $('#team1Name').value.trim() || '量子藍隊';
    this.teams[0].score = 0;
    this.teams[1].name = $('#team2Name').value.trim() || '脈衝紅隊';
    this.teams[1].score = 1; // Standard Wavelength balancing rule
    this.targetScore = Number($('#targetScore').value);

    this.deck = shuffled(pool);
    this.activeTeam = 0;
    this.round = 1;

    $('#t1Name').textContent = this.teams[0].name;
    $('#t2Name').textContent = this.teams[1].name;
    document.querySelectorAll('.goal-num').forEach((el) => {
      el.textContent = String(this.targetScore);
    });

    $('#setupWrap').classList.add('hidden');
    $('#gameHud').classList.remove('hidden');
    $('#cameraBar').classList.remove('hidden');
    $('#restartBtn').classList.remove('hidden');

    this.updateScoreboard();
    this.beginPsychicPhase();
  }

  drawCard() {
    if (!this.deck.length) {
      const selectedCats = [...document.querySelectorAll('.cat-check:checked')].map((el) => el.value);
      this.deck = shuffled(SPECTRUM_CARDS.filter((c) => selectedCats.includes(c.category)));
    }
    this.currentCard = this.deck.pop();
    this.device.setSpectrumCard(this.currentCard);
    $('#leftEdgeLabel').textContent = this.currentCard.left;
    $('#rightEdgeLabel').textContent = this.currentCard.right;
  }

  spinNewTarget() {
    // Target falls cleanly within [-66, +66] degrees so the whole 2/3/4/3/2 zone stays visible
    this.targetDeg = Math.round((Math.random() * 132 - 66) * 2) / 2;
    this.device.setTargetAngle(this.targetDeg, true);
    this.sound.playSpin();
  }

  beginPsychicPhase() {
    this.phase = 'psychic';
    this.isPeeking = false;
    this.opposeGuess = null;
    this.clue = '';

    this.drawCard();
    this.spinNewTarget();
    this.device.setShutterOpen(false);
    this.device.setNeedleInteractive(false);
    this.device.setNeedleDeg(0, true);
    this.device.setPredictionSide(null);

    $('#dialSlider').value = '0';
    $('#clueInput').value = '';
    $('#peekToggleBtn').textContent = '👁 打開遮罩偷看目標';

    this.showPanel('phasePsychic');
    this.updatePhaseBanner('感應者準備階段');
    const teamName = this.teams[this.activeTeam].name;
    $('#psychicGuide').textContent = `【${teamName}】感應者請點擊「打開遮罩偷看目標」確認紅心位置，再輸入單一線索！`;
  }

  lockClue() {
    const text = $('#clueInput').value.trim();
    if (!text) {
      $('#clueInput').focus();
      return;
    }

    this.clue = text;
    this.isPeeking = false;
    this.device.setShutterOpen(false);
    this.sound.playShutter(false);

    this.phase = 'team';
    this.device.setNeedleInteractive(true);
    this.syncNeedleUI(0);

    $('#activeClueText').textContent = this.clue;
    this.showPanel('phaseTeam');
    this.updatePhaseBanner('隊友調頻猜測階段');
  }

  syncNeedleUI(deg) {
    this.needleDeg = deg;
    $('#dialSlider').value = String(deg);
    $('#angleReadout').textContent = `指針角度：${deg > 0 ? '+' : ''}${Math.round(deg)}°`;
  }

  lockDial() {
    this.phase = 'oppose';
    this.device.setNeedleInteractive(false);
    this.opposeGuess = null;
    $('#guessLeftBtn').classList.remove('selected');
    $('#guessRightBtn').classList.remove('selected');
    $('#revealBtn').disabled = true;

    const opposingTeam = this.teams[1 - this.activeTeam].name;
    $('#opposeClueText').textContent = this.clue;
    $('#opposePrompt').textContent = `輪到【${opposingTeam}】！你們覺得真正的「4 分紅心」在目前指針的左邊還是右邊？`;

    this.showPanel('phaseOppose');
    this.updatePhaseBanner('敵隊左／右預測階段');
  }

  chooseSide(side) {
    this.opposeGuess = side;
    this.device.setPredictionSide(side);
    this.sound.playTokenPlace();
    $('#guessLeftBtn').classList.toggle('selected', side === 'left');
    $('#guessRightBtn').classList.toggle('selected', side === 'right');
    $('#revealBtn').disabled = false;
  }

  revealRound() {
    if (!this.opposeGuess) return;
    this.phase = 'reveal';
    this.device.setShutterOpen(true);
    this.sound.playShutter(true);

    const diff = Math.abs(this.needleDeg - this.targetDeg);
    let activePts = 0;
    if (diff <= SCORE_HALF_WIDTHS.four) activePts = 4;
    else if (diff <= SCORE_HALF_WIDTHS.three) activePts = 3;
    else if (diff <= SCORE_HALF_WIDTHS.two) activePts = 2;

    // Opposing team gets +1 if center is strictly on their guessed side (and not dead-center 4-pt bullseye)
    let opposePts = 0;
    const isDeadCenter = diff <= SCORE_HALF_WIDTHS.four;
    if (!isDeadCenter) {
      const actualSide = this.targetDeg < this.needleDeg ? 'left' : 'right';
      if (actualSide === this.opposeGuess) {
        opposePts = 1;
      }
    }

    this.teams[this.activeTeam].score += activePts;
    this.teams[1 - this.activeTeam].score += opposePts;
    this.updateScoreboard();

    if (activePts === 4) {
      this.device.burst(0xf3c96a, 45);
    } else if (activePts >= 2) {
      this.device.burst(0x45d6ff, 26);
    }
    setTimeout(() => this.sound.playScore(activePts), 220);

    const activeName = this.teams[this.activeTeam].name;
    const opposeName = this.teams[1 - this.activeTeam].name;

    if (activePts === 4) {
      $('#revealHeadline').textContent = '🎯 正中紅心！4 分滿分！';
    } else if (activePts === 3) {
      $('#revealHeadline').textContent = '✨ 非常接近！獲得 3 分！';
    } else if (activePts === 2) {
      $('#revealHeadline').textContent = '👍 擦邊命中！獲得 2 分！';
    } else {
      $('#revealHeadline').textContent = '💨 差了一點！本回合 0 分';
    }

    const sideText = isDeadCenter
      ? `${opposeName} 因主隊命中 4 分紅心，本回合不得分`
      : opposePts > 0
        ? `${opposeName} 猜中方向，獲得 +1 分！`
        : `${opposeName} 方向猜錯（+0 分）`;

    $('#revealDetail').textContent =
      `目標紅心：${this.targetDeg > 0 ? '+' : ''}${Math.round(this.targetDeg)}° ｜ ` +
      `${activeName} 指針：${this.needleDeg > 0 ? '+' : ''}${Math.round(this.needleDeg)}°（+${activePts} 分） ｜ ` +
      sideText;

    this.showPanel('phaseReveal');
    this.updatePhaseBanner('揭曉結果！');
  }

  nextRound() {
    const winnerIndex = this.teams.findIndex((t) => t.score >= this.targetScore);
    if (winnerIndex !== -1) {
      this.showVictory(winnerIndex);
      return;
    }

    this.activeTeam = 1 - this.activeTeam;
    if (this.activeTeam === 0) {
      this.round += 1;
    }
    this.updateScoreboard();
    this.beginPsychicPhase();
  }

  showVictory(winnerIndex) {
    this.phase = 'gameover';
    this.device.burst(0xf3c96a, 60);
    const winner = this.teams[winnerIndex];
    $('#winnerTitle').textContent = `🏆 ${winner.name} 獲勝！`;
    $('#winnerSummary').textContent = `歷經 ${this.round} 輪心靈共振，率先達到 ${this.targetScore} 分目標！`;
    $('#winT1Name').textContent = this.teams[0].name;
    $('#winT1Score').textContent = String(this.teams[0].score);
    $('#winT2Name').textContent = this.teams[1].name;
    $('#winT2Score').textContent = String(this.teams[1].score);
    $('#victoryModal').classList.add('show');
  }

  showPanel(id) {
    ['phasePsychic', 'phaseTeam', 'phaseOppose', 'phaseReveal'].forEach((panelId) => {
      $(`#${panelId}`).classList.toggle('hidden', panelId !== id);
    });
  }

  updatePhaseBanner(label) {
    const teamName = this.teams[this.activeTeam].name;
    $('#roundBadge').textContent = `ROUND ${this.round} · ${teamName}回合`;
    $('#phaseTitle').textContent = label;
  }

  updateScoreboard() {
    $('#t1Score').textContent = String(this.teams[0].score);
    $('#t2Score').textContent = String(this.teams[1].score);
    $('#t1Card').classList.toggle('active-turn', this.activeTeam === 0);
    $('#t2Card').classList.toggle('active-turn', this.activeTeam === 1);
    this.device.setScores(this.teams[0].score, this.teams[1].score);
  }
}
