// Shareable PNGs, composed on a 2D canvas and downloaded. The postcard: the current 3D view with the bus-blind caption in
// amber LED dots. The ticket: the career route as a paper return ticket, sized for a LinkedIn portrait post (4:5).
import { transitGeometry } from './transit-map.js';
const W = 1600, H = 1000;
// passport: one round city stamp; `disc` behind it keeps the ring legible over a photo, the paper ticket needs none
function stamp(ctx, name, x, y, rot, ink, disc = null) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (disc) { ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = `700 ${name.length > 6 ? 19 : 22}px Inter, system-ui, sans-serif`; ctx.fillText(name.toUpperCase(), 0, 8); // a long city name stays inside the inner ring
  ctx.font = '600 13px Inter, sans-serif'; ctx.fillText('ROUTE 83', 0, 32); ctx.restore();
}
// Draw `text` as an amber dot matrix: rasterise it on a scratch canvas, then place one dot per `pitch` pixels where the glyphs are lit.
export function ledText(ctx, text, x, y, size, pitch = 7) {
  const s = document.createElement('canvas').getContext('2d');
  s.font = `800 ${size}px Inter, system-ui, sans-serif`;
  const w = Math.ceil(s.measureText(text).width) + 4, h = Math.ceil(size * 1.25);
  s.canvas.width = w; s.canvas.height = h;
  s.font = `800 ${size}px Inter, system-ui, sans-serif`; s.textBaseline = 'alphabetic'; s.fillStyle = '#fff'; s.fillText(text, 2, size);
  const px = s.getImageData(0, 0, w, h).data;
  ctx.fillStyle = '#ffb21e'; ctx.shadowColor = 'rgba(255,170,0,.55)'; ctx.shadowBlur = 8;
  for (let j = pitch / 2; j < h; j += pitch) for (let i = pitch / 2; i < w; i += pitch) {
    if (px[((Math.floor(j) * w) + Math.floor(i)) * 4 + 3] > 110) { ctx.beginPath(); ctx.arc(x + i, y + j - size, pitch * 0.34, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.shadowBlur = 0;
  return w;
}
export async function makePostcard(blob, caption, url, stamps = []) {
  const img = await createImageBitmap(blob), c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d'), k = Math.max(W / img.width, H / img.height);
  ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k); // cover-crop
  const g = ctx.createLinearGradient(0, H - 340, 0, H); g.addColorStop(0, 'rgba(12,10,8,0)'); g.addColorStop(1, 'rgba(12,10,8,.75)');
  ctx.fillStyle = g; ctx.fillRect(0, H - 340, W, 340);
  const bx = 70, by = H - 230, bw = W - 140, bh = 140; // the blind
  ctx.fillStyle = '#080605'; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 22); ctx.fill();
  ctx.strokeStyle = '#2c2620'; ctx.lineWidth = 2; ctx.stroke();
  ledText(ctx, caption, bx + 48, by + 98, 72);
  ctx.fillStyle = 'rgba(244,240,233,.85)'; ctx.font = '500 26px Inter, system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(url, W - 70, H - 36);
  // one stamp per city the visitor has ridden to; the dark disc, like the caption bar, keeps the amber ring legible over bright facades
  stamps.forEach((name, i) => stamp(ctx, name, 120 + i * 190, 130, -0.12 + i * 0.09, 'rgba(255,178,30,.95)', 'rgba(17,13,10,.62)'));
  ctx.textAlign = 'left'; ctx.font = '400 30px "Hammersmith One", Inter, sans-serif'; ctx.fillText('Samuel Catalano', 70, H - 36);
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
// The return ticket, in the site's ticket colours. d: what ui.ticket() returns. It draws no 3D view.
const TW = 1080, TH = 1350, CUT = 1110, BACK = '#1b1714', PAPER = '#f7f1e5', INK = '#2d2822', MUTED = '#665a4c', FAINT = '#b3a593', RULE = '#d9cbb7', RED = '#a82028', GREEN = '#176b46';
export async function makeTicket(d, url) {
  await Promise.all(['400 68px "Hammersmith One"', '500 30px Inter', '600 22px Inter', '800 30px Inter'].map((f) => document.fonts.load(f).catch(() => {}))); // a first export must not fall back to a system font
  const c = document.createElement('canvas'); c.width = TW; c.height = TH;
  const ctx = c.getContext('2d'), sans = (w, px) => `${w} ${px}px Inter, system-ui, sans-serif`, display = (px) => `400 ${px}px "Hammersmith One", Inter, sans-serif`;
  ctx.fillStyle = BACK; ctx.fillRect(0, 0, TW, TH);
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.roundRect(48, 48, TW - 96, TH - 96, 28); ctx.fill();
  ctx.fillStyle = BACK; for (const x of [48, TW - 48]) { ctx.beginPath(); ctx.arc(x, CUT, 22, 0, Math.PI * 2); ctx.fill(); } // the stub's notches
  ctx.strokeStyle = RULE; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([1, 14]); ctx.beginPath(); ctx.moveTo(96, CUT); ctx.lineTo(TW - 96, CUT); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#080605'; ctx.beginPath(); ctx.roundRect(96, 96, TW - 192, 128, 18); ctx.fill(); // the blind
  ledText(ctx, d.board, 136, 184, 60, 6);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = MUTED; ctx.font = sans(600, 22); ctx.fillText(d.title.toUpperCase(), 96, 290);
  ctx.fillStyle = INK; ctx.font = display(68); ctx.fillText(d.name, 96, 362);
  ctx.fillStyle = MUTED; ctx.font = sans(500, 30); ctx.fillText(d.role, 96, 410);
  // the route line, drawn from the closing diagram's own path data: a filled dot is a stop this visit reached, an open ring one it did not
  const g = transitGeometry(d.lang), k = 1.12, ox = 100, oy = 452;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(k, k); ctx.lineJoin = 'round';
  ctx.lineWidth = 8; ctx.strokeStyle = GREEN; ctx.stroke(new Path2D(g.br)); ctx.strokeStyle = RED; ctx.stroke(new Path2D(g.uk));
  ctx.lineWidth = 3; ctx.strokeStyle = MUTED; ctx.setLineDash([2, 6]); ctx.stroke(new Path2D(g.gap)); ctx.setLineDash([]);
  for (const p of g.pts) {
    const ink = p.kind === 'interchange' ? INK : p.country === 'UK' ? RED : GREEN;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'station' ? 5.5 : 8, 0, Math.PI * 2);
    ctx.fillStyle = d.seen.has(p.id) ? ink : PAPER; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ink; ctx.stroke();
  }
  ctx.restore();
  ctx.textBaseline = 'middle';
  for (const p of g.pts) {
    const x = ox + g.label * k, y = oy + p.y * k, on = d.seen.has(p.id);
    ctx.fillStyle = on ? (p.kind === 'now' ? RED : MUTED) : FAINT; ctx.font = sans(p.kind === 'now' ? 800 : 600, 22); ctx.fillText(p.year, x, y);
    if (p.city) { const w = ctx.measureText(p.year).width; ctx.fillStyle = on ? INK : FAINT; ctx.font = display(26); ctx.fillText(p.city, x + w + 14, y + 1); }
  }
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = MUTED; ctx.font = sans(600, 22); ctx.fillText(d.stopsLabel.toUpperCase(), 640, 480);
  ctx.fillStyle = INK; ctx.font = display(120); ctx.fillText(`${d.count}/${d.total}`, 634, 596);
  ctx.fillStyle = MUTED; ctx.font = sans(600, 22); ctx.fillText(d.citiesLabel.toUpperCase(), 640, 764);
  d.stamps.forEach((name, i) => stamp(ctx, name, [720, 880, 790][i], [864, 900, 1020][i], -0.12 + i * 0.09, RED));
  if (d.validated) { // a full route: the rubber stamp the intro ticket gets
    ctx.save(); ctx.translate(790, 668); ctx.rotate(-0.08); ctx.strokeStyle = RED; ctx.fillStyle = RED; ctx.lineWidth = 4; ctx.globalAlpha = 0.9;
    ctx.font = sans(800, 30); const w = ctx.measureText(d.validated.toUpperCase()).width + 48;
    ctx.strokeRect(-w / 2, -32, w, 64); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.validated.toUpperCase(), 0, 2); ctx.restore();
  }
  ctx.fillStyle = INK; ctx.font = sans(500, 28); ctx.fillText(url, 96, 1222);
  ctx.fillStyle = INK; // ponytail: decorative barcode, bar widths from the URL's character codes
  for (let i = 0, x = 750; x < TW - 110; i++) { const w = 2 + ((url.charCodeAt(i % url.length) * 7 + i * 3) % 4) * 2; ctx.fillRect(x, 1170, w, 96); x += w + 5 + (i % 3) * 2; }
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
