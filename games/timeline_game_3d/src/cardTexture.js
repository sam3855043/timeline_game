import * as THREE from 'three';
import { artForCategory, yearText } from './deckUtils.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const chars = [...String(text || '')];
  const lines = [];
  let line = '';

  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  if (lines.length === maxLines && chars.join('').length > lines.join('').length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
  }

  lines.forEach((l, idx) => {
    ctx.fillText(l, x, y + idx * lineHeight);
  });
  return y + lines.length * lineHeight;
}

function makeFrontTexture(card) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 512, 720);
  bg.addColorStop(0, '#184464');
  bg.addColorStop(1, '#0d1d33');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 720);

  // Decorative glow orb
  const orb = ctx.createRadialGradient(420, 90, 10, 420, 90, 220);
  orb.addColorStop(0, 'rgba(101, 202, 255, 0.22)');
  orb.addColorStop(1, 'rgba(101, 202, 255, 0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, 512, 720);

  // Inner gold border
  ctx.strokeStyle = 'rgba(243, 201, 106, 0.55)';
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, 18, 18, 476, 684, 28);
  ctx.stroke();

  // Category label
  ctx.fillStyle = '#f3c96a';
  ctx.font = '800 24px "Segoe UI", "Noto Sans TC", sans-serif';
  ctx.fillText(String(card.category || '事件'), 44, 72);

  // Art emblem
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '700 84px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(artForCategory(card.category), 256, 220);
  ctx.textAlign = 'left';

  // Event title
  ctx.fillStyle = '#eef5ff';
  ctx.font = '800 38px "Segoe UI", "Noto Sans TC", sans-serif';
  wrapText(ctx, card.title, 44, 325, 424, 52, 5);

  // Footer
  ctx.fillStyle = 'rgba(164, 179, 200, 0.8)';
  ctx.font = '600 22px "Segoe UI", "Noto Sans TC", sans-serif';
  ctx.fillText('TIMELINE 3D · 猜測年代', 44, 666);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBackTexture(card) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 512, 720);
  bg.addColorStop(0, '#6a4b19');
  bg.addColorStop(0.55, '#1b2b42');
  bg.addColorStop(1, '#0e1a2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 720);

  // Gold frame
  ctx.strokeStyle = 'rgba(243, 201, 106, 0.85)';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 18, 18, 476, 684, 28);
  ctx.stroke();

  // Category header
  ctx.fillStyle = '#f3c96a';
  ctx.font = '800 22px "Segoe UI", "Noto Sans TC", sans-serif';
  ctx.fillText(`${card.category || '事件'} · TIMELINE`, 44, 68);

  // Prominent Year
  ctx.fillStyle = '#ffe5a1';
  ctx.font = '900 76px "Segoe UI", "Noto Sans TC", sans-serif';
  const yearLabel = yearText(card);
  ctx.fillText(yearLabel, 44, 162);

  // Divider line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(44, 188);
  ctx.lineTo(468, 188);
  ctx.stroke();

  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Segoe UI", "Noto Sans TC", sans-serif';
  const nextY = wrapText(ctx, card.title, 44, 240, 424, 46, 4);

  // Trivia
  if (card.trivia) {
    ctx.fillStyle = '#d3e0f0';
    ctx.font = '500 24px "Segoe UI", "Noto Sans TC", sans-serif';
    wrapText(ctx, card.trivia, 44, Math.max(nextY + 26, 395), 424, 34, 6);
  }

  // Click hint
  ctx.fillStyle = 'rgba(243, 201, 106, 0.78)';
  ctx.font = '600 20px "Segoe UI", "Noto Sans TC", sans-serif';
  ctx.fillText('點擊卡片查看完整詳情 ↗', 44, 668);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCardTextures(card) {
  return {
    frontTex: makeFrontTexture(card),
    backTex: makeBackTexture(card),
  };
}

export function createSlotTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(243, 201, 106, 0.08)';
  ctx.fillRect(0, 0, 256, 360);

  ctx.strokeStyle = 'rgba(243, 201, 106, 0.78)';
  ctx.setLineDash([14, 10]);
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 12, 12, 232, 336, 22);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#f3c96a';
  ctx.textAlign = 'center';
  ctx.font = '800 72px "Segoe UI", sans-serif';
  ctx.fillText('＋', 128, 178);

  ctx.font = '700 24px "Segoe UI", "Noto Sans TC", sans-serif';
  ctx.fillText('放這裡', 128, 236);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
