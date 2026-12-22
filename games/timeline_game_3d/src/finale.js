import { esc, yearText, yearVal } from './deckUtils.js';

export function renderFinaleModal(timeline, players, turn, streak, onPlayAgain) {
  const ordered = [...timeline].sort((a, b) => yearVal(a) - yearVal(b));
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const winner = players[turn] || ranked[0];

  document.getElementById('finaleTitle').textContent =
    players.length === 1 ? '挑戰完成！' : `${winner.name} 獲勝！`;

  document.getElementById('finaleSubtitle').textContent =
    players.length === 1
      ? `連勝 ${streak} 張｜得分 ${winner.score} 分｜本局共收錄 ${ordered.length} 個事件`
      : `清空手牌獲勝｜得分 ${winner.score} 分｜本局共收錄 ${ordered.length} 個事件`;

  document.getElementById('finaleScores').innerHTML = ranked
    .map(
      (p, i) =>
        `<div class="finale-score-card"><strong>${i === 0 ? '🏆 ' : ''}${esc(p.name)}</strong><span>${p.score} 分 · 剩餘手牌 ${p.cards.length} 張</span></div>`
    )
    .join('');

  document.getElementById('finaleCount').textContent =
    `${ordered.length} 個事件 · 最早 ${ordered[0] ? yearText(ordered[0]) : '—'}至最晚 ${ordered.at(-1) ? yearText(ordered.at(-1)) : '—'}`;

  document.getElementById('finaleTimeline').innerHTML = ordered
    .map(
      (c) => `
      <article class="finale-event">
        <div class="finale-event-head">
          <span class="finale-year">${esc(yearText(c))}</span>
          <span class="finale-event-title">${esc(c.title)}</span>
        </div>
        <div class="finale-meta">${esc(c.category)}${c.trivia ? `　·　${esc(c.trivia)}` : ''}</div>
        ${
          c.imageUrl
            ? `<div class="finale-media">
                <a class="finale-thumb" href="${esc(c.url || c.imageUrl)}" target="_blank" rel="noopener noreferrer">
                  <img src="${esc(c.imageUrl)}" alt="${esc(c.title)}相關圖片" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.hidden=true">
                </a>
                <div class="finale-links">
                  ${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">開啟來源頁 ↗</a>` : ''}
                  <a href="${esc(c.imageUrl)}" target="_blank" rel="noopener noreferrer">查看原圖 ↗</a>
                </div>
              </div>`
            : c.url
              ? `<div class="finale-media"><div class="finale-links"><a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">開啟來源頁 ↗</a></div></div>`
              : ''
        }
      </article>`
    )
    .join('');

  document.getElementById('finale').classList.add('show');
  document.getElementById('downloadTimeline').onclick = () =>
    downloadTimelineImage(ordered, winner, ranked, players.length === 1);
  document.getElementById('printTimeline').onclick = () => window.print();
  document.getElementById('playAgain').onclick = onPlayAgain;
}

function downloadTimelineImage(events, winner, ranked, isSolo) {
  const W = 1800;
  const rowH = 112;
  const H = Math.max(650, 290 + events.length * rowH);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');

  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#10263c');
  bg.addColorStop(1, '#07111d');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  c.fillStyle = '#f3c96a';
  c.font = '700 22px Segoe UI, sans-serif';
  c.fillText('TIMELINE 3D  ·  FINAL RESULTS', 100, 75);

  c.fillStyle = '#fff1c9';
  c.font = '800 48px Segoe UI, sans-serif';
  c.fillText(isSolo ? '挑戰完成！' : `${winner.name} 獲勝！`, 100, 137);

  c.fillStyle = '#b8c7d9';
  c.font = '24px Segoe UI, sans-serif';
  c.fillText(
    `得分 ${winner.score} 分　｜　本局 ${events.length} 個事件　｜　${new Date().toLocaleDateString('zh-TW')}`,
    100,
    183
  );

  const scoreText = ranked.map((p, i) => `${i + 1}. ${p.name}　${p.score} 分`).join('　　');
  c.fillStyle = '#d4deeb';
  c.font = '20px Segoe UI, sans-serif';
  c.fillText(scoreText, 100, 226);

  const railX = 125;
  const startY = 290;
  c.strokeStyle = '#42627d';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(railX, startY);
  c.lineTo(railX, startY + Math.max(1, events.length - 1) * rowH);
  c.stroke();

  events.forEach((ev, i) => {
    const y = startY + i * rowH;
    c.fillStyle = '#f3c96a';
    c.beginPath();
    c.arc(railX, y + 27, 9, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#f3c96a';
    c.font = '800 24px Segoe UI, sans-serif';
    c.fillText(yearVal(ev) < 0 ? `前${-yearVal(ev)}` : String(ev.year), 165, y + 28);

    c.fillStyle = '#eef5ff';
    c.font = '700 24px Segoe UI, sans-serif';
    let title = String(ev.title);
    while (c.measureText(title).width > 1120 && title.length > 8) {
      title = title.slice(0, -2) + '…';
    }
    c.fillText(title, 330, y + 28);

    c.fillStyle = '#b7c5d7';
    c.font = '18px Segoe UI, sans-serif';
    let detail = `${ev.category}${ev.trivia ? `  ·  ${ev.trivia}` : ''}`;
    while (c.measureText(detail).width > 1380 && detail.length > 8) {
      detail = detail.slice(0, -3) + '…';
    }
    c.fillText(detail, 330, y + 61);

    c.strokeStyle = '#ffffff18';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(165, y + 83);
    c.lineTo(W - 100, y + 83);
    c.stroke();
  });

  c.fillStyle = '#8293a7';
  c.font = '16px Segoe UI, sans-serif';
  c.fillText('EVENT TIMELINE 3D  ·  CHRONOLOGICAL ORDER', 100, H - 36);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `timeline-3d-result-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
}
