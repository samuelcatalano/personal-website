import * as THREE from 'three';
// The desktop tower's clock, drawn from the owner's photographs (2026-12-30): opal glass in a Prussian blue frame, minute squares round the rim,
// Roman hours read from the centre, a leaded centre. It reuses the four faces of landmarks.js (phones and the fallback keep the plain dial) and only
// moves them: the sizes below are those of tools/landmarks/bigben/tower.py.
const REAL = 34 / 95.2 * 1.04, AXIS = { x: 35.15, z: 2 }, HEIGHT = 54.9 * 34 / 95.2, OUT = 6.64 * REAL, RADIUS = 3.46 * REAL;
const BLUE = '#1f3350', OPAL = '#e8ebea', CENTRE = '#d2d2c8', LEAD = '#b0b2ab', PI = Math.PI;
// The time in London now, as the panel tells it.
const FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
export const londonTime = (date = new Date()) => FORMAT.format(date).split(':').map(Number);
export function drawDial([hours, minutes] = londonTime()) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d'); c.translate(128, 128);
  const disc = (r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(0, 0, r, 0, PI * 2); c.fill(); };
  const ring = (r, w) => { c.strokeStyle = BLUE; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, PI * 2); c.stroke(); };
  const spokes = (n, from, to, w, skip) => { c.strokeStyle = BLUE; c.lineWidth = w; for (let i = 0; i < n; i++) { if (skip && i % skip === 0) continue; const a = i * 2 * PI / n; c.beginPath(); c.moveTo(Math.sin(a) * from, -Math.cos(a) * from); c.lineTo(Math.sin(a) * to, -Math.cos(a) * to); c.stroke(); } };
  disc(126, BLUE); disc(118, OPAL);
  ring(114, 4); ring(102, 4); spokes(60, 102, 114, 4.6, 5); spokes(12, 96, 121, 8); // rim: sixty small squares, a bar at every hour
  ring(96, 8); disc(62, CENTRE); ring(62, 6.5);
  c.strokeStyle = LEAD; c.lineWidth = 1.2; for (const r of [20, 36, 51]) { c.beginPath(); c.arc(0, 0, r, 0, PI * 2); c.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i * PI / 12; c.beginPath(); c.moveTo(Math.sin(a) * 20, -Math.cos(a) * 20); c.lineTo(Math.sin(a + 0.13) * 63, -Math.cos(a + 0.13) * 63); c.stroke(); }
  // Numerals as plain bars: the whole dial is about 55 device pixels wide, and serif strokes wash out to grey there.
  const GLYPH = { I: [[0, 0, 0, 1]], V: [[-0.8, 1, 0, 0], [0.8, 1, 0, 0]], X: [[-0.8, 1, 0.8, 0], [0.8, 1, -0.8, 0]] }, WIDE = { I: 1, V: 1.9, X: 1.9 };
  'XII I II III IV V VI VII VIII IX X XI'.split(' ').forEach((hour, i) => {
    const total = [...hour].reduce((sum, g) => sum + WIDE[g], 0), unit = Math.min(8.5, 36 / total); let x = -total / 2;
    c.save(); c.rotate(i * PI / 6); c.strokeStyle = BLUE; c.lineWidth = Math.min(6.6, unit * 0.92);
    for (const g of hour) { x += WIDE[g] / 2; for (const [x0, y0, x1, y1] of GLYPH[g]) { c.beginPath(); c.moveTo((x + x0) * unit, -65 - y0 * 27); c.lineTo((x + x1) * unit, -65 - y1 * 27); c.stroke(); } x += WIDE[g] / 2; }
    c.restore();
  });
  const hand = (angle, points) => { c.save(); c.rotate(angle); c.fillStyle = '#16243a'; c.beginPath(); points.forEach(([x, y]) => c.lineTo(x, -y)); [...points].reverse().forEach(([x, y]) => c.lineTo(-x, -y)); c.fill(); c.restore(); };
  hand((hours % 12 + minutes / 60) * PI / 6, [[7, -22], [5, 0], [6, 38], [11, 46], [0, 68]]); hand(minutes * PI / 30, [[8, -34], [4, -8], [6, 0], [4, 108], [0, 114]]);
  disc(10, '#16243a');
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  return texture;
}
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function hangDials(faces, origin) {
  const size = RADIUS * 2 * (128 / 126) / faces.geometry.parameters.width;
  for (let i = 0; i < 4; i++) {
    const turn = [0, PI, PI / 2, -PI / 2][i];
    faces.setMatrixAt(i, m.compose(p.set(origin.x + AXIS.x + Math.sin(turn) * OUT, HEIGHT, origin.z + AXIS.z + Math.cos(turn) * OUT), q.setFromAxisAngle(UP, turn), s.set(size, size, 1)));
  }
  faces.instanceMatrix.needsUpdate = true; faces.computeBoundingSphere(); if (faces.boundingBox) faces.computeBoundingBox();
  faces.material.map.dispose(); faces.material.map = drawDial();
  let shown = Math.floor(Date.now() / 60000);
  faces.onBeforeRender = () => { const now = Math.floor(Date.now() / 60000); if (now === shown) return; shown = now; faces.material.map.dispose(); faces.material.map = drawDial(); }; // one small canvas a minute, only while the tower is in view
}
