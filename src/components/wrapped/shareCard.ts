// Renders the Wrapped summary as a 1080×1920 PNG, story-sized for sharing.

import type { WrappedInsights } from '../../utils/wrappedInsights';
import { fmt, hourLabel } from '../../utils/wrappedInsights';

const W = 1080;
const H = 1920;
const DISPLAY = '"Space Grotesk", ui-sans-serif, system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, weight = 700, family = DISPLAY): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && s > 20) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

export async function renderShareCard(i: WrappedInsights): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`700 100px ${DISPLAY}`),
    document.fonts.load(`500 40px ${DISPLAY}`),
    document.fonts.load(`700 40px ${MONO}`),
  ]).catch(() => undefined);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const [c1, c2] = i.archetype.colors;

  // Background: base + two big glows + diagonal light.
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, c] of [[150, 260, 1100, c1], [980, 1650, 1200, c2], [900, 300, 600, c2]] as const) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `${c}cc`);
    g.addColorStop(0.5, `${c}33`);
    g.addColorStop(1, `${c}00`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // Contribution-grid texture across the top, from the real calendar.
  const days = i.calendar.days;
  const cell = 15, gap = 5;
  const cols = Math.ceil(days.length / 7);
  const gridW = cols * (cell + gap);
  const gx = (W - gridW) / 2;
  days.forEach((d, k) => {
    const cx = gx + Math.floor(k / 7) * (cell + gap);
    const cy = 120 + (k % 7) * (cell + gap);
    const lvl = i.calendar.max ? d.count / i.calendar.max : 0;
    ctx.fillStyle = d.count === 0 ? 'rgba(255,255,255,0.08)' : `rgba(57,211,83,${0.3 + lvl * 0.7})`;
    roundRect(ctx, cx, cy, cell, cell, 4);
    ctx.fill();
  });

  // Title block.
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 34px ${DISPLAY}`;
  ctx.globalAlpha = 0.8;
  ctx.fillText('GITBATTLE  ·  GIT WRAPPED', 90, 360);
  ctx.globalAlpha = 1;
  ctx.font = `700 230px ${DISPLAY}`;
  const grad = ctx.createLinearGradient(90, 0, 900, 0);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, c1);
  ctx.fillStyle = grad;
  ctx.fillText(String(i.year), 80, 570);

  // Avatar + handle.
  const avatar = await loadImage(i.user.avatarUrl);
  const ax = 90, ay = 640, as = 170;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax + as / 2, ay + as / 2, as / 2 + 8, 0, Math.PI * 2);
  ctx.fillStyle = c1;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ax + as / 2, ay + as / 2, as / 2, 0, Math.PI * 2);
  ctx.clip();
  if (avatar) ctx.drawImage(avatar, ax, ay, as, as);
  else { ctx.fillStyle = '#222'; ctx.fillRect(ax, ay, as, as); }
  ctx.restore();

  ctx.fillStyle = '#fff';
  fitText(ctx, `@${i.user.username}`, 700, 76);
  ctx.fillText(`@${i.user.username}`, 300, 715);
  ctx.font = `500 40px ${DISPLAY}`;
  ctx.globalAlpha = 0.85;
  ctx.fillText(`${i.archetype.emoji}  ${i.archetype.title}`, 300, 780);
  ctx.globalAlpha = 1;

  // Stat panel.
  const px = 70, py = 880, pw = W - 140, ph = 760;
  roundRect(ctx, px, py, pw, ph, 48);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const stats: [string, string][] = [
    ['CONTRIBUTIONS', fmt(i.total.value)],
    ['LONGEST STREAK', `${i.streak.longest.length} days`],
    ['TOP LANGUAGE', i.languages?.top.name ?? '—'],
    ['PEAK HOUR', i.clock ? hourLabel(i.clock.peakHour) : '—'],
    ['TOP REPO', i.repos?.items[0].name.split('/')[1] ?? '—'],
    ['ARENA', i.arena.battles ? `${i.arena.wins}W · ${i.arena.losses}L` : '0 battles'],
  ];
  stats.forEach(([label, value], k) => {
    const colX = px + 60 + (k % 2) * (pw / 2);
    const rowY = py + 110 + Math.floor(k / 2) * 230;
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.65;
    ctx.font = `700 26px ${DISPLAY}`;
    ctx.fillText(label, colX, rowY);
    ctx.globalAlpha = 1;
    fitText(ctx, value, pw / 2 - 90, 74);
    ctx.fillText(value, colX, rowY + 88);
  });

  // Footer.
  ctx.globalAlpha = 0.9;
  ctx.font = `500 34px ${DISPLAY}`;
  ctx.fillStyle = '#fff';
  const tagline = i.archetype.tagline;
  fitText(ctx, tagline, W - 180, 34, 500);
  ctx.fillText(tagline, 90, 1730);
  ctx.globalAlpha = 0.6;
  ctx.font = `700 30px ${MONO}`;
  ctx.fillText(`${window.location.host}/wrapped/${i.user.username}`, 90, 1820);
  ctx.globalAlpha = 1;

  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not render the card'))), 'image/png');
  });
}
