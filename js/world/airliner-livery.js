import * as THREE from 'three';
import { lacquer } from './lacquer.js';
// Paint of the airliner (airliner.js), drawn in metres at the places read on photographs of a British Airways A350-1000 (tools/vehicles/a330/README.md).
// s = metres aft of the nose, h = metres over the axis of the fuselage. To move a window, a colour or a line, change its coordinates here.
// One sheet dresses the whole aircraft, so it is one material and one draw. A second sheet says how each place answers light:
// red = lit from inside at night, green = roughness, blue = metal.
const W = 4096, H = 1472, WHITE = '#e6e9ee', NAVY = '#19276a', RED = '#cd1420', LINE = 'rgba(70,78,92,.55)';
// Parts of the sheet: x = a * first + e, y = d * second + f, and the pixels that belong to the part. The sides are flat pictures, not unrolled: a point of the
// hull takes the paint that lies in front of it, as in the photographs. Each side has its own, or the name would read backwards on one of them.
const PARTS = {
  star: [-55.5, -60, 4073.7, 195, [0, 0, W, 424]], port: [55.5, -60, 22.2, 627, [0, 432, W, 424]], // s, h
  fin: [-60, -60, 4452, 1566, [0, 864, 828, 608]], // s, h
  wingTop: [45, 280, 840, 868, [836, 864, 1636, 288]], wingLow: [45, 280, 840, 1164, [836, 1160, 1636, 288]], // metres along the wing, share of the chord
  tail: [32, 136, 2480, 868, [2476, 864, 360, 144]], cowl: [64, 280, 2850, 868, [2846, 864, 470, 288]], canoe: [256, 60, 3330, 868, [3326, 864, 264, 68]],
};
const TILES = ['lip', 'exhaust', 'dark', 'fan', 'white', 'grey', 'barrel'];
export const uv = (part, a, b) => { const [ka, kb, e, f] = PARTS[part]; return [(ka * a + e) / W, 1 - (kb * b + f) / H]; };
export const tile = (name) => [(2514 + TILES.indexOf(name) * 72) / W, 1 - 1234 / H]; // the middle of a plain patch

// Smooth runs of points joined by corners
const shape = (...runs) => {
  const p = new Path2D();
  runs.forEach((r, k) => {
    if (k) p.lineTo(...r[0]); else p.moveTo(...r[0]);
    for (let i = 1; i < r.length; i++) { const b = r[i - 1], c = r[i], a = r[i - 2] ?? b, d = r[i + 1] ?? c; p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
  });
  p.closePath(); return p;
};
const box = (a0, a1, b0, b1, r = 0) => { const p = new Path2D(); if (r) p.roundRect(Math.min(a0, a1), Math.min(b0, b1), Math.abs(a1 - a0), Math.abs(b1 - b0), r); else p.rect(a0, b0, a1 - a0, b1 - b0); return p; };
const oval = (a, b, ra, rb = ra) => { const p = new Path2D(); p.ellipse(a, b, ra, rb, 0, 0, Math.PI * 2); return p; };

// The name in capitals of our own drawing, in centimetres; the second list is where each letter starts
const LETTERS = {
  B: 'M4,99L40,100C61,100 73,91 73,78C73,64 63,57 54,54C71,52 81,42 81,30C81,12 64,1 40,1L0,0C3,3 4,6 4,10L7,91C7,94 6,97 4,99ZM28,92C45,94 54,88 54,76C54,65 44,57 25,57ZM25,47C45,49 58,42 58,29C58,16 47,9 24,10Z',
  R: 'M4,100L42,100C62,100 72,91 72,77C72,64 60,54 43,52C56,48 64,40 71,30C80,17 87,6 99,3C90,1 81,0 74,0C65,0 61,6 56,14C48,29 40,47 24,47L24,10C24,5 26,2 29,0L0,0C3,2 4,5 4,10L5,89C5,94 5,97 4,100ZM26,92C44,94 50,88 50,76C50,64 40,56 25,56Z',
  I: 'M2,101L31,101C27,97 26,93 26,88L24,11C24,6 26,3 29,0L0,0C3,3 4,6 4,11L6,88C6,94 4,97 2,101Z',
  T: 'M7,100L80,101C90,101 96,102 101,102C98,94 90,90 81,90L60,90L58,10C58,5 60,2 64,0L33,0C36,3 37,5 37,10L38,90L15,90C8,89 5,88 0,87Z',
  S: 'M63,99L63,80C60,88 52,94 41,94C30,94 24,88 24,80C24,70 36,63 48,56C61,48 70,38 70,26C70,9 55,-2 34,-2C21,-2 9,2 1,6C0,12 0,21 1,28C5,16 16,7 29,7C41,7 49,14 49,24C49,36 36,43 23,51C11,59 3,67 3,76C3,92 18,102 39,102C48,102 57,101 63,99Z',
  H: 'M1,101L30,101C26,97 25,94 25,90L25,59C38,57 56,57 69,59L70,90C70,95 69,98 67,101L96,102C93,98 91,95 91,90L90,10C90,6 92,3 95,1L66,0C69,3 69,6 69,10L69,47C56,49 38,49 25,47L24,9C25,5 27,2 29,0L0,0C3,2 4,5 4,9L5,90C5,95 4,98 1,101Z',
  A: 'M40,101L66,101L98,9C100,5 102,3 106,1L78,0C79,3 79,6 78,9L68,33C55,34 41,34 29,32L19,6C18,3 19,2 20,0L0,0C4,3 6,6 8,9L42,90C43,94 42,98 40,101ZM50,82L64,43C53,41 42,42 33,43Z',
  W: 'M0,101L29,101C27,98 27,96 28,93L50,33L76,102L102,35L124,92C126,96 126,98 124,102L143,102C139,99 137,96 135,92L103,1C99,0 95,2 93,6L71,57L51,0L41,0L8,88C6,93 3,97 0,101Z',
  Y: 'M0,100C8,102 17,103 24,103C29,102 33,99 35,95L58,62L79,93C82,97 81,99 79,101L100,102C95,99 92,96 89,92L63,49L63,7C63,3 65,2 67,0L38,0C40,2 41,4 41,8L41,49L15,90C12,95 7,98 0,100Z',
};
const NAME = [['B', 0], ['R', 91], ['I', 194], ['T', 228], ['I', 332], ['S', 376], ['H', 459], ['A', 592], ['I', 705], ['R', 754], ['W', 836], ['A', 959], ['Y', 1043], ['S', 1140]], NAME_FROM = 8.04, NAME_TO = 20.16;

// Cabin windows by section, blanked ones and doors
const run = (from, pitch, n) => Array.from({ length: n }, (_, k) => from + pitch * k);
const WINDOWS = [...run(9.48, 0.641, 19), ...run(24.83, 0.638, 5), ...run(28.65, 0.6844, 10), ...run(36.17, 0.6583, 7), ...run(43.95, 0.6371, 22)];
const BLANKS = [8.2, 8.84, 21.64, 28.01, 35.5, 57.98], DOORS = [[6.14, 7.32], [22.59, 23.85], [41.71, 42.97], [58.91, 60.16]];

// The flag on the fin: bands between two edges, trailing edge first. Folds are [metres forward of the trailing edge, tint].
export const FIN = { le: (h) => 63.49 + 0.983 * (h - 4.14), te: (h) => 69.33 + 0.4674 * (h - 2.11), low: 2.2, top: 11.46 };
const FLAG = [
  { edges: [[[73.8, 10.3], [73.18, 10.31], [72.21, 10.26], [71.24, 10.03], [70.51, 9.75], [69.78, 9.36], [68.93, 8.94], [68.24, 8.76], [67.3, 8.6]], [[65.6, 6.8], [66.41, 6.85], [66.99, 6.9], [67.59, 7.06], [68.44, 7.36], [69.29, 7.76], [70.02, 7.93], [70.99, 7.97], [72.02, 7.89], [72.8, 7.76]]],
    color: RED, folds: [[0, '#eebfc0'], [0.35, '#e08489'], [1.2, RED], [1.8, '#b90d18'], [2.4, '#7d0610'], [3, '#b90d18'], [3.7, '#e58a8e'], [4.3, '#d63a42'], [5.2, RED]] },
  { edges: [[[72, 6.15], [71.3, 6.36], [70.75, 6.5], [70.02, 6.48], [69.17, 6.3], [68.2, 5.96], [67.23, 5.72], [66.5, 5.65], [65.5, 5.76]], [[65.5, 5.76], [65.89, 5.5], [66.5, 5.23], [67.23, 5.1], [68.2, 5.08], [68.93, 4.99], [69.66, 4.72], [70.32, 4.3], [71, 3.8]]],
    color: '#16296f', folds: [[0, '#a9b1c9'], [0.4, '#6c7aa6'], [1.1, '#1a2e74'], [2, '#16296f'], [2.6, '#0c1638'], [3.4, '#16296f'], [5.5, '#2b3d80']] },
  { edges: [[[70.4, 2], [69.6, 2.71], [69.05, 3.25], [68.32, 3.63], [67.59, 3.83], [66.74, 3.87], [65.77, 4], [65.04, 4.31], [64.25, 4.89], [63.4, 5.5]], [[62.7, 5.1], [63.49, 4.12], [63.89, 3.53], [64.31, 3.05], [64.92, 2.62], [65.53, 2.36], [66.6, 2.05]], [[66.6, 1], [71, 1]]],
    color: RED, folds: [[0, '#dd7a80'], [0.6, '#e5989b'], [1.4, RED], [2.4, '#c01019'], [3.1, '#8a0811'], [3.8, RED], [4.9, '#d6353d'], [5.7, '#eeb5b7'], [6.5, RED]] },
];
function flag(fill, part, place = (p) => p) {
  const folded = part === 'fin'; // the wingtips are too small for the shading, and there the lowest band is a ribbon like the others
  FLAG.forEach(({ edges, color, folds }, k) => fill(part, shape(...(folded || k < 2 ? edges : [edges[0], [...edges[0]].reverse().map(([s, h]) => [s, h - 1.3])]).map((e) => e.map(place))), folded ? (g) => { const r = g.createLinearGradient(71.5, 6.785, 71.5 - 0.9059 * 9, 6.785 + 0.4235 * 9); for (const [q, c] of folds) r.addColorStop(q * 0.9059 / 9, c); return r; } : color));
}

function side(fill, line, part, seed) {
  fill(part, box(-1, 74, -4, 4), WHITE, [0, 0.3, 0]);
  fill(part, box(0.88, 62.5, -4, -1.94), NAVY, [0, 0.27, 0]);
  fill(part, box(-1, 0.86, -4, 4), '#dcdfe4', [0, 0.42, 0]); // radome
  // red tail cone and the exhaust of the auxiliary engine
  fill(part, shape([[65.5, 4], [65.5, 2.34], [66.6, 2.27], [67.7, 2.13], [68.3, 1.95], [68.75, 1.6], [69.1, 1.28], [69.32, 1.03]], [[69.32, 1.03], [69.7, 0.7], [70.08, 0.46], [70.3, 0]], [[72, 0], [72, 4]]), RED);
  fill(part, box(71.72, 74, 0, 4), '#a9adb4', [0, 0.34, 0.6]);
  // ribbon: its grey shadow, the red run and the blue fold
  const top = [[12.41, 1.53], [10, 1.61], [8, 1.66], [7, 1.685], [6.1, 1.69], [5.5, 1.63], [5.05, 1.52], [4.67, 1.3], [4.46, 1.07], [4.31, 0.82]], fold = [[4.31, 0.82], [4.42, 0.94], [4.6, 1.01], [4.88, 1.06]], under = [[4.88, 1.06], [6.19, 1.06], [7.5, 1.065], [9, 1.08], [10, 1.107], [10.88, 1.18], [11.82, 1.37], [12.41, 1.53]];
  const front = [[4.31, 0.82], [4.295, 0.69], [4.33, 0.56], [4.46, 0.37], [4.78, 0.15], [5.1, 0.02], [5.49, -0.12]], foot = [[5.49, -0.12], [6.9, 0.2]], back = [[6.9, 0.2], [6.5, 0.32], [6.1, 0.45], [5.44, 0.71], [5.1, 0.89], [4.88, 1.06]], cast = (r) => r.map(([s, h]) => [s + 0.24, h - 0.13]);
  fill(part, shape(cast(top), cast(fold), cast(under)), '#b4bdcb'); fill(part, shape(cast(front), cast(foot), cast(back), cast([...fold].reverse())), '#b4bdcb');
  fill(part, shape(top, fold, under), (g) => { const r = g.createLinearGradient(4.5, 0.95, 6.3, 1.75); r.addColorStop(0, '#c9101b'); r.addColorStop(0.2, '#d6202a'); r.addColorStop(0.48, '#f0a7a9'); r.addColorStop(0.8, '#da252e'); r.addColorStop(1, '#d81e29'); return r; });
  fill(part, shape(front, foot, back, [...fold].reverse()), (g) => { const r = g.createLinearGradient(4.3, 0.6, 6.6, 0.2); r.addColorStop(0, '#151d52'); r.addColorStop(0.35, '#22347c'); r.addColorStop(1, '#2a3f8c'); return r; });
  // the name reads from the tail to the nose on the right side and from the nose to the tail on the left one
  const letters = new Path2D(), right = part === 'star';
  for (const [c, x] of NAME) letters.addPath(new Path2D(LETTERS[c]), new DOMMatrix(right ? [-0.01, 0, 0, 0.01, NAME_TO - x / 100, -1] : [0.01, 0, 0, 0.01, NAME_FROM + x / 100, -1]));
  fill(part, letters, '#141d56');
  // panels: faint, as from fifty metres away
  line(part, box(0.885, 0.9, -1.94, 3), 0.012, 'rgba(70,78,92,.5)');
  for (const [a, b] of [[10.1, 13], [52.86, 55.69]]) line(part, box(a, b, -2.4, -0.68, 0.1), 0.02, 'rgba(70,78,92,.4)');
  for (const p of [[[24.15, -1.91], [25.4, -1.2], [26.4, -0.72], [27.2, -0.55], [29, -0.5]], [[45.9, -1.92], [44.8, -1.55], [43.7, -1.1], [42.4, -0.75], [40, -0.6]]]) { const c = new Path2D(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); line(part, c, 0.03, 'rgba(70,78,92,.35)'); }
  for (const h of [-0.84, -1.15, -1.52]) fill(part, oval(1.76, h, 0.06), '#3c424d');
  DOORS.forEach(([a, b]) => {
    line(part, box(a + 0.07, b - 0.07, -0.5, 1.56, 0.16), 0.17, '#eef0f3');
    line(part, box(a, b, -0.57, 1.63, 0.2), 0.045, '#646c79'); line(part, box(a + 0.14, b - 0.14, -0.43, 1.49, 0.13), 0.035, '#848c98');
    fill(part, oval(b - 0.32, 0.72, 0.1), '#454c59', [0, 0.1, 0]);
  });
  for (const s of BLANKS) line(part, oval(s, 0.52, 0.16, 0.23), 0.02, 'rgba(90,98,112,.6)');
  WINDOWS.forEach((s, k) => {
    const chance = Math.abs(Math.sin((k + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1, lit = chance < 0.16 ? 0.05 : 0.5 + 0.5 * chance; // some blinds are down
    fill(part, oval(s, 0.52, 0.205, 0.275), '#b3b9c3'); fill(part, oval(s, 0.52, 0.16, 0.228), '#2b313d', [lit, 0.08, 0]);
  });
  // cockpit: the black mask and its panes; it runs past the outline so that both sides meet on the centre line
  fill(part, shape([[2.2, 1.3], [2.49, 1.09], [2.75, 1.09], [3.05, 1.08], [3.38, 1.02], [3.56, 0.93], [3.68, 0.79], [3.72, 0.62], [3.69, 0.48], [3.58, 0.36], [3.38, 0.225], [3.1, 0.16], [2.77, 0.17], [2.44, 0.25], [2.11, 0.33], [1.72, 0.27]], [[1.4, 0.27], [1.4, 1.3]]), '#0d1016', [0, 0.16, 0]);
  const pane = ['#27323f', [0.045, 0.05, 0]];
  fill(part, shape([[3.13, 0.95], [3.32, 0.94], [3.47, 0.88], [3.58, 0.76], [3.62, 0.6], [3.57, 0.45], [3.44, 0.33], [3.25, 0.26], [3.08, 0.26]], [[3.08, 0.26], [3.08, 0.6], [3.13, 0.95]]), ...pane);
  fill(part, shape([[3.03, 0.97], [2.68, 0.99]], [[2.68, 0.99], [2.57, 0.8], [2.44, 0.45]], [[2.5, 0.35], [2.76, 0.27], [2.97, 0.27]], [[2.97, 0.27], [2.98, 0.6], [3.03, 0.97]]), ...pane);
  fill(part, shape([[2.6, 0.98], [2.3, 1.2]], [[1.6, 0.4], [1.95, 0.4], [2.2, 0.43], [2.36, 0.42]], [[2.36, 0.42], [2.48, 0.72], [2.6, 0.98]]), ...pane);
}

function wing(fill, part, base, tip) {
  fill(part, box(-1, 37, -0.1, 1.1), base, [0, 0.36, 0.1]);
  const across = (l0, l1, c, w = 0.005) => fill(part, box(l0, l1, c - w, c + w), LINE), along = (l, c0, c1, w = 0.022) => fill(part, box(l - w, l + w, c0, c1), LINE);
  fill(part, box(4.5, tip - 2, -0.1, part === 'wingTop' ? 0.12 : 0.05), '#c6cbd2', [0, 0.3, 0.3]); // slats
  across(4.5, tip - 2, part === 'wingTop' ? 0.125 : 0.055); for (const l of [4.5, 12, 15.6, 19.2, 22.8, 26.4, tip - 2]) along(l, 0, part === 'wingTop' ? 0.125 : 0.055);
  across(3, 21, 0.79); across(21, tip - 2.2, 0.76); for (const l of [11, 21, 25.2, tip - 2.2]) along(l, 0.77, 1.05); // flaps and ailerons
  if (part === 'wingTop') { across(5, 20.4, 0.66, 0.003); for (const l of [5, 7.7, 10.4, 12.4, 14.4, 16.4, 18.4, 20.4]) along(l, 0.66, 0.79, 0.014); } // spoilers
  const { le, te, low, top } = FIN; // the flag again on the raised tips, both faces
  fill(part, box(tip, 37, -0.1, 1.1), WHITE, [0, 0.3, 0]);
  flag(fill, part, ([s, h]) => [tip + 0.15 + (h - low) / (top - low) * 2.65, Math.max(-0.1, Math.min(1.1, (s - le(h)) / (te(h) - le(h))))]);
}

// tip: metres along the wing at which the painted tip starts. Returns the two sheets.
export function paintLivery(tip) {
  const sheet = (k) => Object.assign(document.createElement('canvas'), { width: W * k, height: H * k }), paint = sheet(1), mask = sheet(0.5);
  const lay = (canvas, k, part, draw) => { const g = canvas.getContext('2d'), [a, d, e, f, clip] = PARTS[part]; g.save(); g.scale(k, k); g.beginPath(); g.rect(...clip); g.clip(); g.transform(a, 0, 0, d, e, f); draw(g); g.restore(); };
  const fill = (part, path, color, light) => {
    lay(paint, 1, part, (g) => { g.fillStyle = typeof color === 'function' ? color(g) : color; g.fill(path, 'evenodd'); });
    if (light) lay(mask, 0.5, part, (g) => { g.fillStyle = `rgb(${light.map((v) => Math.round(v * 255))})`; g.fill(path, 'evenodd'); });
  };
  const line = (part, path, width, color) => lay(paint, 1, part, (g) => { g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.stroke(path); });
  side(fill, line, 'star', 1); side(fill, line, 'port', 2);
  fill('fin', box(58, 76, 0, 13), WHITE, [0, 0.3, 0]); flag(fill, 'fin');
  const rudder = new Path2D(); rudder.moveTo(66.9, 2); rudder.lineTo(72.35, 11.3); line('fin', rudder, 0.03, 'rgba(70,78,92,.3)');
  wing(fill, 'wingTop', '#ced3d9', tip); wing(fill, 'wingLow', '#b2b8c1', tip);
  fill('tail', box(-1, 12, -0.1, 1.1), '#d6dadf', [0, 0.34, 0]); fill('tail', box(1.4, 9.2, 0.71, 0.722), LINE); fill('tail', box(9.17, 9.23, 0.71, 1.1), LINE);
  fill('cowl', box(-1, 9, -0.1, 1.1), '#1b2c7c', [0, 0.24, 0]); for (const x of [3.75, 3.95]) fill('cowl', box(x - 0.015, x + 0.015, -0.1, 1.1), 'rgba(150,164,214,.35)');
  fill('canoe', box(-0.1, 1.1, -0.1, 1.1), '#bcc2ca', [0, 0.34, 0]); fill('canoe', box(0.925, 1.1, -0.1, 1.1), RED);
  const plain = { lip: ['#d3d6db', [0, 0.2, 0.75]], exhaust: ['#93897f', [0, 0.32, 0.75]], dark: ['#101216', [0, 0.6, 0]], fan: ['#4a505b', [0, 0.28, 0.6]], white: [WHITE, [0, 0.3, 0]], grey: ['#c9ced5', [0, 0.34, 0]], barrel: ['#8d939c', [0, 0.5, 0.1]] };
  TILES.forEach((name, k) => { const [color, light] = plain[name]; for (const [canvas, q, c] of [[paint, 1, color], [mask, 0.5, `rgb(${light.map((v) => Math.round(v * 255))})`]]) { const g = canvas.getContext('2d'); g.fillStyle = c; g.fillRect((2480 + k * 72) * q, 1200 * q, 68 * q, 68 * q); } });
  return { paint, mask };
}

// night: { value: 0..1 }, shared with the other vehicles. The scene fades the aircraft into the haze by darkening color (white here) and raising emissive,
// so everything added on top of the paint, gloss and lamps, has to leave with it: that is what "solid" is for.
export function airlinerMaterial({ paint, mask }, night) {
  const sheet = (canvas, colorSpace) => Object.assign(new THREE.CanvasTexture(canvas), { colorSpace, anisotropy: 8 }), light = sheet(mask, THREE.NoColorSpace);
  const material = lacquer(new THREE.MeshPhysicalMaterial({ map: sheet(paint, THREE.SRGBColorSpace), roughnessMap: light, metalnessMap: light, roughness: 1, metalness: 1, vertexColors: true, clearcoat: 0.5, clearcoatRoughness: 0.12, envMapIntensity: 0.3 }), { rough: 0.12 });
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    shader.uniforms.uPlaneNight = night;
    shader.vertexShader = 'varying vec3 vPlane;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPlane = position;');
    shader.fragmentShader = 'uniform float uPlaneNight; varying vec3 vPlane;\n' + shader.fragmentShader
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float solid = diffuse.r;
        float open = solid * vColor.r * vColor.r;
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directSpecular = min(reflectedLight.directSpecular, directionalLights[0].color * 0.16); // against the sun the wings were one white strip
        #endif
        reflectedLight.directSpecular *= open; reflectedLight.indirectSpecular *= open;
        material.clearcoat *= open * mix(1.0, 0.3, smoothstep(0.31, 0.34, roughnessFactor)); // the wings are satin, only the body and the engines are polished
        // The ground of the sky map is the brown of the streets. Seen and mirrored from the air it is paler: without this the grey wings turned brown.
        float under = 1.0 - smoothstep(-0.7, 0.1, inverseTransformDirection(normal, viewMatrix).y);
        float mirror = 1.0 - smoothstep(-0.3, 0.1, inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix).y);
        vec3 pale = vec3(1.05, 1.0, 0.93), eye = vec3(0.3, 0.59, 0.11);
        reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, pale * dot(reflectedLight.indirectDiffuse, eye), 0.75 * under);
        clearcoatSpecularIndirect = mix(clearcoatSpecularIndirect, pale * dot(clearcoatSpecularIndirect, eye), 0.75 * mirror);`)
      .replace('#include <opaque_fragment>', `
        float flood = (1.0 - smoothstep(-14.6, -13.2, vPlane.x)) * smoothstep(1.1, 1.7, vPlane.y) * (1.0 - 0.55 * smoothstep(1.7, 6.2, vPlane.y)); // two lamps on the tailplane light the flag
        outgoingLight += solid * uPlaneNight * (vec3(1.0, 0.74, 0.42) * 0.78 * texelRoughness.r + diffuseColor.rgb * (vec3(1.0, 0.93, 0.82) * 0.55 * flood + vec3(0.2, 0.16, 0.11) * under)); // cabin, flag, and the lit city below
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key + '|airliner-1';
  return material;
}
