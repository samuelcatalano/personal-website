import { MARGIN, outline, loft, patch, lens, slab, rod, assemble } from './bus-shell.js';
import * as THREE from 'three';
// The three buses, measured on photographs straightened to metres (2026-12-31): New Routemaster, First Glasgow Enviro400 and an articulated Caio Millennium.
// Each one is an outline (bus-shell.js) and a drawing of its skin. Coordinates are the ones read on the photographs: x on the sides, z on the ends, y up.
// Glass goes to a second canvas: red = window, red + green = a stairwell open to both decks, blue = a hole for the wheel.
const RUBBER = '#0f1113';
const R = (a0, a1, y0, y1) => [[a0, y0], [a1, y0], [a1, y1], [a0, y1]];
// polygon with rounded corners (a third value on a point overrides the radius there), cut into short steps so it follows the curved wall
function soften(pts, r) {
  const out = [], n = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(p[2] ?? r, da / 2, db / 2);
    if (q < 0.004) { out.push([p[0], p[1]]); return; }
    const s = [p[0] + (a[0] - p[0]) * q / da, p[1] + (a[1] - p[1]) * q / da], e = [p[0] + (b[0] - p[0]) * q / db, p[1] + (b[1] - p[1]) * q / db];
    for (const t of [0, 0.25, 0.5, 0.75, 1]) out.push([0, 1].map((k) => (1 - t) ** 2 * s[k] + 2 * t * (1 - t) * p[k] + t * t * e[k]));
  });
  return steps([...out, out[0]]);
}
const steps = (pts) => pts.flatMap((p, i) => { if (!i) return [p]; const a = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 0.25)); return Array.from({ length: n }, (_, k) => [a[0] + (p[0] - a[0]) * (k + 1) / n, a[1] + (p[1] - a[1]) * (k + 1) / n]); });

function brush(O, L, base) {
  const { s, girth } = O, k = L.px, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const paint = canvas(L.W, L.H), mask = canvas(L.W >> 1, L.H >> 1), P = paint.getContext('2d'), M = mask.getContext('2d');
  P.fillStyle = base; P.fillRect(0, 0, L.W, L.H); M.fillStyle = '#000'; M.fillRect(0, 0, mask.width, mask.height);
  const within = (g, y0, y1, fn) => { const f = g.canvas.width / L.W; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(0, y0 * f, g.canvas.width, (y1 - y0) * f); g.clip(); fn(); g.restore(); };
  const lay = (g, q, fn) => within(g, 0, L.roofRow - MARGIN, () => { for (const d of [0, girth]) { g.setTransform(q, 0, 0, -q, d * q, L.top * q); fn(g); } }); // twice: a shape may run over the seam at the rear offside corner
  const on = (face, pts) => pts.map(([a, y]) => [O.u(face, a, y), y]);
  const area = (g, q, color) => { g.fillStyle = color; g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const stroke = (g, q, w, color) => { Object.assign(g, { strokeStyle: color, lineWidth: w, lineJoin: 'round', lineCap: 'round' }); g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const round = (a, y, r, h = r) => Array.from({ length: 25 }, (_, i) => [a + r * Math.cos(i / 12 * Math.PI), y + h * Math.sin(i / 12 * Math.PI)]);
  const T = {
    paint, mask,
    fill(face, pts, color, r = 0) { const q = on(face, soften(pts, r)); lay(P, k, (g) => area(g, q, color)); },
    solid(face, pts, color, r = 0) { const q = on(face, soften(pts, r)); lay(P, k, (g) => area(g, q, color)); lay(M, k / 2, (g) => area(g, q, '#000')); },
    line(face, pts, w = 0.014, color = 'rgba(0,0,0,.38)') { const q = on(face, steps(pts)); lay(P, k, (g) => stroke(g, q, w, color)); },
    bar(face, pts, w = 0.05, color = RUBBER) { const q = on(face, steps(pts)); lay(P, k, (g) => stroke(g, q, w, color)); lay(M, k / 2, (g) => stroke(g, q, w, '#000')); },
    glass(face, pts, { r = 0.06, rim = 0.03, tall = false } = {}) { const q = on(face, soften(pts, r)); lay(P, k, (g) => { area(g, q, '#000'); stroke(g, q, rim * 2, RUBBER); }); lay(M, k / 2, (g) => area(g, q, tall ? '#ff0' : '#f00')); },
    posts(face, xs, y0, y1, w = 0.06) { for (const x of xs) T.bar(face, [[x, y0], [x, y1]], w); },
    disc(face, a, y, r, color) { T.solid(face, round(a, y, r), color); },
    ring(face, a, y, r, w, color) { T.bar(face, round(a, y, r), w, color); },
    louvre(face, a0, a1, y0, y1, n, back, slit) { T.solid(face, R(a0, a1, y0, y1), back); for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * (i + 0.5) / n; T.line(face, [[a0 + 0.04, y], [a1 - 0.04, y]], (y1 - y0) / n * 0.45, slit); } },
    text(face, str, a, y, h, color, font, align = 'left') { const u = O.u(face, a, y); lay(P, k, (g) => { g.translate(u, y); g.scale(0.01, -0.01); Object.assign(g, { font: font.replace('$', h * 100 + 'px'), fillStyle: color, textAlign: align, textBaseline: 'alphabetic' }); g.fillText(str, 0, 0); }); },
    roof(pts, color) { within(P, L.roofRow - MARGIN, L.H, () => { P.setTransform(k, 0, 0, k, 4 - s.xr * k, L.roofRow + s.hw * k); area(P, pts, color); }); },
    arches() { for (const x of s.axles) for (const f of ['off', 'kerb']) { const q = on(f, round(x, s.wr, s.arch)); lay(P, k, (g) => { area(g, q, RUBBER); stroke(g, q, 0.05, 'rgba(0,0,0,.5)'); }); lay(M, k / 2, (g) => area(g, q, '#00f')); } },
  };
  return T;
}
const both = (fn) => { fn('off'); fn('kerb'); };

// ------------------------------------------------------------------ London: New Routemaster
const LONDON = {
  px: 112, xr: -5.62, xf: 5.6, hw: 1.26, y0: 0.22, yS: 4.12, yE: 4.41, crown: 0.09, roof: [0.38, 0.78, 0.55], f: [0.5, 0.85], r: [0.42, 0.55], lean: 2.2, wr: 0.478, arch: 0.57, axles: [2.93, -3.28],
  nose: [[0.22, -0.06], [0.6, 0], [1.2, 0], [2.5, -0.06], [3.3, -0.12], [3.7, -0.17], [3.98, -0.23], [4.12, -0.25]],
  tail: [[0.22, 0.04], [0.6, 0], [2.7, 0], [3.05, 0.05], [3.35, 0.17], [3.7, 0.42], [4.0, 0.76], [4.12, 0.92]],
  waist: [[0.22, -0.03], [0.5, 0], [2.6, 0], [4.06, -0.04]],
  deck: [0.32, 2.5, 2.66, 4.14], deckNight: [1.1, 2.5, 3.3, 4.42], mid: 2.6, // floor and ceiling of each deck
};
function london(T) {
  const lamp = '#ecebe4';
  // panel joints
  T.line('off', [[-5.5, 1.04], [3.0, 1.04]]); T.line('kerb', [[3.45, 1.0], [1.6, 1.0]]); T.line('kerb', [[0.0, 1.0], [-4.5, 1.0]]);
  for (const x of [-4.16, -2.35, -1.2, 1.55, 3.62]) T.line('off', [[x, 0.26], [x, 1.04]]);
  T.line('off', [[-4.16, 1.04], [-4.16, 3.2]]); T.line('off', [[5.0, 0.26], [5.0, 1.34]]);
  T.louvre('off', -5.14, -4.24, 0.5, 1.72, 17, '#7a2022', '#3a1012'); T.louvre('off', -2.19, -1.48, 0.3, 0.8, 8, '#7a2022', '#3a1012');
  // offside: upper windows, then the stairs that climb from the lower band to the front of the upper deck
  T.glass('off', [[-5.8, 3.34, 0], [1.6, 3.34], [2.27, 4.0], [-5.8, 4.0, 0]]); T.posts('off', [-4.05, -2.31, -1.02, 0.12, 1.5], 3.34, 4.0);
  T.glass('off', [[-4.1, 1.33], [1.62, 1.33, 0], [1.62, 2.2, 0], [-4.1, 2.2]]); T.posts('off', [-2.31, -1.02, 0.12], 1.33, 2.2);
  T.glass('off', [[1.6, 1.33, 0], [1.86, 1.33, 0.12], [2.22, 1.68, 0.1], [3.86, 3.3, 0.1], [4.0, 3.36, 0], [4.0, 4.0, 0], [3.42, 4.0, 0.2], [1.72, 2.26, 0.1], [1.6, 2.2, 0]], { tall: true });
  T.bar('off', [[1.62, 1.33], [1.62, 2.2]], 0.05); T.bar('off', [[2.62, 3.2], [3.16, 3.2]], 0.03); T.bar('off', [[1.95, 2.42], [2.98, 2.42]], 0.03);
  T.glass('off', [[4.0, 3.36, 0], [5.8, 3.36, 0], [5.8, 3.98, 0], [4.0, 4.0, 0]]); T.posts('off', [4.05, 4.72], 3.36, 4.0);
  // kerb side: upper windows, three doors, long lower windows
  T.glass('kerb', [[5.8, 3.34, 0], [-4.72, 3.34, 0.05], [-4.7, 3.62, 0.2], [-4.4, 3.92, 0.2], [-4.0, 4.0, 0.2], [4.6, 4.0, 0], [5.8, 3.98, 0]]); T.posts('kerb', [4.72, 3.98, 2.93, 1.5, 0.17, -1.11, -2.48, -3.7], 3.34, 4.0);
  T.glass('kerb', R(3.48, 1.56, 1.34, 2.3)); T.posts('kerb', [2.24], 1.34, 2.3);
  T.glass('kerb', R(0.04, -4.62, 1.34, 2.34)); T.posts('kerb', [-1.11, -2.48, -3.7], 1.34, 2.34);
  for (const [a, b] of [[4.96, 3.6], [1.5, 0.08]]) { T.solid('kerb', R(a, b, 0.24, 2.4), '#17191c', 0.03); const m = (a + b) / 2; for (const [p, q] of [[a - 0.07, m + 0.035], [m - 0.035, b + 0.07]]) T.glass('kerb', R(p, q, 0.32, 2.32), { r: 0.03, rim: 0.012 }); }
  T.solid('kerb', [[-4.66, 0.27], [-5.8, 0.27], [-5.8, 2.5], [-4.66, 2.5]], RUBBER); T.glass('kerb', R(-4.72, -5.16, 0.34, 2.42), { r: 0.03, tall: true }); T.glass('kerb', [[-5.2, 0.34, 0], [-5.8, 0.34, 0], [-5.8, 2.42, 0], [-5.2, 2.42, 0]], { tall: true });
  T.louvre('kerb', -4.78, -5.36, 2.68, 3.16, 7, '#1a1a1b', '#050505');
  // rear: the glass of the back stairs sweeps from the platform up to the offside upper deck
  T.glass('rear', [[1.4, 3.34, 0], [0.95, 3.12, 0.2], [0.6, 2.72, 0.3], [0.03, 1.56, 0.3], [-0.56, 0.3, 0.05], [-1.4, 0.3, 0], [-1.4, 2.5, 0], [-0.7, 3.06, 0.4], [0.03, 3.52, 0.4], [0.64, 3.86, 0.3], [1.4, 4.0, 0]], { tall: true });
  T.bar('rear', [[-0.62, 0.34], [-0.62, 3.1]], 0.04); T.bar('rear', [[-1.3, 1.02], [-0.3, 1.02]], 0.05);
  T.louvre('rear', -1.02, -0.42, 3.3, 3.62, 5, '#5c181a', '#1c0808');
  for (const y of [0.86, 0.7, 0.54]) T.disc('rear', 0.95, y, 0.075, '#5a0f12');
  T.solid('rear', R(-0.32, 0.24, 0.36, 0.48), '#d9b92c'); T.line('rear', [[0.2, 1.62], [1.0, 1.62]]); T.line('rear', [[0.2, 0.62], [0.2, 1.62]]);
  // front: driver's window, windscreen that drops towards the kerb, black mask under it, blind between the decks
  T.solid('off', [[3.12, 1.35], [3.93, 2.46], [5.8, 2.46], [5.8, 1.35]], RUBBER); T.glass('off', [[3.52, 1.46], [4.04, 1.46], [4.04, 2.34], [4.0, 2.34]], { r: 0.03, rim: 0.01 }); T.glass('off', R(4.12, 5.0, 1.46, 2.34), { r: 0.05, rim: 0.01 });
  T.glass('off', [[5.06, 1.42, 0], [5.8, 1.4, 0], [5.8, 2.44, 0], [5.06, 2.44, 0]]);
  T.solid('kerb', R(5.8, 5.0, 0.24, 2.48), RUBBER); T.glass('kerb', [[5.8, 0.98, 0], [5.06, 1.02, 0], [5.06, 2.44, 0], [5.8, 2.44, 0]]);
  T.solid('front', [[1.4, 1.4], [0.95, 1.24, 0.3], [0.6, 1.05, 0.3], [0, 0.72, 0.3], [-0.6, 0.45, 0.3], [-1.4, 0.24, 0], [-1.4, 2.48, 0], [1.4, 2.48, 0]], RUBBER);
  T.glass('front', [[1.4, 1.4, 0], [0.7, 1.3, 0.3], [0, 1.16, 0.3], [-0.7, 1.03, 0.3], [-1.4, 0.98, 0], [-1.4, 2.44, 0], [1.4, 2.44, 0]]);
  T.bar('front', [[0.95, 1.3], [0.3, 1.98]], 0.025); T.bar('front', [[-0.15, 1.14], [-0.75, 1.9]], 0.025);
  T.glass('front', [[1.4, 3.36, 0], [-1.4, 3.36, 0], [-1.4, 3.98, 0], [1.4, 3.98, 0]]); T.bar('front', [[-1.0, 3.5], [1.0, 3.5]], 0.02, '#2a2d30');
  T.solid('front', R(1.0, -1.0, 2.62, 3.2), RUBBER, 0.07);
  for (const z of [0.82, -0.94]) { T.disc('front', z, 0.7, 0.185, z > 0 ? '#7d2022' : '#24272a'); T.disc('front', z, 0.7, 0.165, '#c6cacd'); T.disc('front', z, 0.7, 0.14, '#3d4246'); }
  T.disc('front', 0.98, 0.44, 0.045, lamp); T.solid('front', R(0.14, -0.38, 0.36, 0.47), lamp);
  // small marks: roundel, side markers
  for (const [f, x, y] of [['off', -0.28, 0.79], ['kerb', -1.72, 0.74]]) { T.ring(f, x, y, 0.16, 0.055, lamp); T.solid(f, R(x - 0.26, x + 0.26, y - 0.04, y + 0.04), lamp); }
  for (const x of [-2.6, -0.8, 1.35, 3.5]) both((f) => { if (f === 'off' || x < 0) T.disc(f, x, 0.78, 0.032, '#d9851c'); });
}

// ------------------------------------------------------------------ Glasgow: Enviro400 in the First Glasgow colours
const GLASGOW = {
  px: 112, xr: -5.5, xf: 5.45, hw: 1.27, y0: 0.26, yS: 4.1, yE: 4.25, crown: 0.05, roof: [0.2, 0.4, 0.26], f: [0.42, 0.55], r: [0.3, 0.32], lean: 1.6, wr: 0.478, arch: 0.58, axles: [2.6, -3.03],
  nose: [[0.26, -0.12], [0.45, -0.03], [0.9, 0], [1.3, -0.03], [2.4, -0.13], [3.0, -0.17], [3.6, -0.27], [4.1, -0.45]],
  tail: [[0.26, 0.04], [0.6, 0], [3.0, 0], [3.5, 0.05], [3.85, 0.16], [4.1, 0.34]],
  waist: [[0.26, -0.02], [0.5, 0], [2.7, 0], [4.1, -0.03]],
  deck: [0.32, 2.42, 2.6, 4.16], deckNight: [1.1, 2.55, 3.1, 4.45], mid: 2.6,
};
function glasgow(T) {
  const indigo = '#4d5794', lilac = '#a3acd6', white = '#e3e5f0', slope = (t0, t1) => [[t0, 0], [t1, 0], [t1 - 4.6, 4.6], [t0 - 4.6, 4.6]];
  // indigo tail, white stripe, lilac stripe: 45 degree bands, the same on both sides and across the roof
  both((f) => { T.fill(f, [[-7, 0], [-0.55, 0], [-5.15, 4.6], [-7, 4.6]], indigo); T.fill(f, slope(-0.55, -0.2), '#eff0f7'); T.fill(f, slope(-0.2, 0.3), lilac); });
  T.fill('rear', R(-1.5, 1.5, 0, 4.7), indigo); T.roof(R(-7, -4.78, -1.4, 1.4), indigo); T.roof(R(-4.78, -4.43, -1.4, 1.4), '#eff0f7'); T.roof(R(-4.43, -3.93, -1.4, 1.4), lilac);
  // window bands
  T.glass('off', R(-5.24, 4.93, 3.13, 4.03), { r: 0.2 }); T.posts('off', [-3.5, -2.05, -0.75, 0.57, 2.05, 3.55], 3.13, 4.03, 0.07);
  T.glass('kerb', R(4.66, -5.28, 3.13, 4.03), { r: 0.2 }); T.posts('kerb', [3.14, 1.62, 0.19, -1.05, -2.29, -3.81], 3.13, 4.03, 0.07);
  T.glass('off', [[-4.33, 2.27], [1.12, 2.27], [1.12, 1.33], [-3.7, 1.33, 0.12], [-4.22, 1.62, 0.12], [-4.33, 1.82, 0.12]]); T.posts('off', [-3.43, -2.05, -0.75, 0.4], 1.33, 2.27, 0.07);
  T.glass('kerb', [[3.14, 2.27], [-4.65, 2.27], [-4.65, 1.78, 0.12], [-4.5, 1.58, 0.12], [-4.0, 1.34, 0.12], [3.14, 1.34]]); T.posts('kerb', [1.6, 0.19, -1.05, -2.29, -3.6], 1.34, 2.27, 0.07);
  T.glass('off', R(3.78, 5.0, 1.32, 2.24)); T.posts('off', [4.36], 1.32, 2.24, 0.03); T.solid('off', R(3.02, 3.36, 1.42, 1.75), '#23262e', 0.05); T.solid('off', R(3.96, 4.18, 1.06, 1.22), '#23262e', 0.03);
  T.solid('kerb', R(4.8, 3.4, 0.28, 2.34), '#15171a', 0.03); T.glass('kerb', R(4.72, 4.14, 0.34, 2.26), { r: 0.03, rim: 0.01 }); T.glass('kerb', R(4.06, 3.48, 0.34, 2.26), { r: 0.03, rim: 0.01 });
  // panel joints, louvres, name of the city
  both((f) => { T.line(f, [[-5.4, 0.66], [f === 'off' ? 5.0 : 3.3, 0.66]], 0.012, 'rgba(30,34,60,.4)'); for (const x of [-4.4, -2.05, 0.2, 1.5]) T.line(f, [[x, 0.3], [x, 1.28]], 0.012, 'rgba(30,34,60,.3)'); });
  T.louvre('off', -5.38, -4.5, 0.4, 1.17, 10, '#3b4377', '#171a33'); T.louvre('kerb', -4.55, -5.38, 0.5, 1.05, 7, '#3b4377', '#171a33'); T.louvre('kerb', -4.95, -5.38, 1.2, 1.56, 5, '#3b4377', '#171a33');
  const font = '600 $ "Avenir Next", Futura, "Century Gothic", Inter, sans-serif';
  T.text('off', 'Glasgow', 0.28, 0.8, 0.42, '#434c8e', font, 'center'); T.text('kerb', 'Glasgow', 0.26, 0.8, 0.42, '#434c8e', font, 'center');
  // face: one black shape from the upper windscreen to the bumper, pinched between the decks, over a smile
  const half = [[1.21, 4.08], [1.1, 3.7], [1.0, 3.34], [1.0, 2.96], [1.1, 2.68], [1.18, 2.46], [1.2, 2.2], [1.18, 1.36], [0.92, 1.18], [0.46, 1.07], [0, 1.04]], face = [...half, ...half.slice(0, -1).reverse().map(([z, y]) => [-z, y])];
  T.line('front', half.slice(7).concat(half.slice(7, -1).reverse().map(([z, y]) => [-z, y])).map(([z, y]) => [z, y - 0.07]), 0.08, indigo);
  T.solid('front', face, RUBBER, 0.14);
  T.glass('front', [[1.15, 4.02], [1.05, 3.7], [0.95, 3.34], [0.95, 3.08], [-0.95, 3.08], [-0.95, 3.34], [-1.05, 3.7], [-1.15, 4.02]], { r: 0.1, rim: 0.01 });
  T.glass('front', [[1.13, 2.42], [1.15, 2.2], [1.12, 1.42], [0.88, 1.28], [0.45, 1.18], [0, 1.15], [-0.45, 1.18], [-0.88, 1.28], [-1.12, 1.42], [-1.15, 2.2], [-1.13, 2.42]], { r: 0.1, rim: 0.01 });
  T.bar('front', [[1.05, 2.44], [0.35, 2.36]], 0.03); T.bar('front', [[-0.05, 2.44], [-0.75, 2.36]], 0.03);
  for (const q of [1, -1]) {
    T.solid('front', [[1.19, 1.27], [0.97, 1.25], [0.64, 0.66], [0.86, 0.7], [1.12, 0.92]].map(([z, y]) => [z * q, y]), '#16181b', 0.05);
    for (const [z, y] of [[1.06, 1.1], [0.95, 0.93], [0.83, 0.77]]) { T.disc('front', z * q, y, 0.07, '#8d949a'); T.disc('front', z * q, y, 0.055, '#2c3034'); }
  }
  T.solid('front', [[-0.78, 0.48], [0.78, 0.48], [0.98, 0.3], [-0.98, 0.3]], '#17191c', 0.04); T.solid('front', R(-0.26, 0.26, 0.42, 0.53), '#ecebe4');
  // back: upper window, number panel, engine cover
  T.glass('rear', R(-0.9, 0.9, 3.16, 3.96), { r: 0.14 }); T.solid('rear', R(-0.62, 0.62, 2.55, 2.88), RUBBER, 0.05); T.line('rear', [...R(-0.98, 0.98, 0.62, 2.3), [-0.98, 0.62]], 0.016, 'rgba(10,12,30,.55)');
  T.louvre('rear', -0.8, 0.8, 1.1, 1.7, 8, '#3b4377', '#171a33'); T.solid('rear', R(-0.26, 0.26, 0.74, 0.85), '#d9b92c'); T.fill('rear', R(-1.5, 1.5, 0, 0.56), '#2b3052');
  for (const q of [1, -1]) T.solid('rear', R(q * 1.0, q * 1.17, 1.02, 1.98), '#1a1c22', 0.05);
  for (const x of [-2.45, -1.5, 0.45, 3.2]) both((f) => T.disc(f, x, 0.72, 0.03, '#d9851c'));
}

// ------------------------------------------------------------------ Sao Paulo: articulated Caio Millennium, dark green and off-white
const PAULO = {
  px: 100, xr: -8.38, xf: 8.38, hw: 1.24, y0: 0.3, yS: 2.87, yE: 3.0, crown: 0.05, roof: [0.2, 0.2, 0.18], f: [0.26, 0.42], r: [0.26, 0.4], lean: 1.2, wr: 0.48, arch: 0.56, axles: [5.75, 1.15, -5.25], gap: [-1.7, -0.1],
  nose: [[0.3, -0.08], [0.55, 0], [1.2, 0], [2.55, -0.08], [2.87, -0.13]], tail: [[0.3, -0.02], [0.8, 0], [1.9, 0.02], [2.87, 0.13]], waist: [[0.3, -0.02], [0.5, 0], [1.4, 0], [2.87, -0.04]],
  deck: [0.36, 2.72, 9, 10], deckNight: [1.12, 2.95, 9, 10], mid: 8,
};
function saoPaulo(T) {
  const green = '#19754f', ice = '#e6e8dc', silver = '#aeb3b0', band = '#1b1e20';
  both((f) => {
    T.fill(f, [[4.72, 0], [9, 0], [9, 3.3], [4.95, 3.3], [4.72, 2.8]], green); T.fill(f, R(-7.62, -9, 0.84, 3.3), green);
    T.fill(f, [[3.75, 0.3], [2.35, 0.3], [1.2, 1.4], [2.6, 1.4]], silver); T.fill(f, [[-3.1, 0.3], [-4.5, 0.3], [-5.9, 1.7], [-4.5, 1.7]], silver);
    T.solid(f, R(8.02, -0.1, 1.36, 2.8), band, 0.03); T.solid(f, R(-1.7, -7.56, 1.64, 2.8), band, 0.03);
    T.line(f, [[8.2, 0.52], [-8.2, 0.52]], 0.012, 'rgba(0,0,0,.3)');
  });
  T.fill('rear', R(-1.5, 1.5, 0.84, 3.3), green); T.roof(R(5.0, 9, -1.4, 1.4), green); T.roof(R(-9, -8.0, -1.4, 1.4), green);
  // sliding windows: one frame, the upper third opens
  const pane = (f, a, b, y0 = 1.44, y1 = 2.72) => { T.glass(f, R(a, b, y0, y1), { r: 0.07, rim: 0.02 }); const y = y1 - (y1 - y0) * 0.36, m = (a + b) / 2; T.bar(f, [[a, y], [b, y]], 0.03, '#2b2f31'); T.bar(f, [[m, y], [m, y1]], 0.03, '#2b2f31'); };
  const door = (f, a, b, y0 = 0.38) => { T.solid(f, R(a, b, y0, 2.76), '#131517', 0.04); const m = (a + b) / 2, d = Math.sign(b - a); for (const [p, q] of [[a + d * 0.07, m - d * 0.03], [m + d * 0.03, b - d * 0.07]]) T.glass(f, R(p, q, y0 + 0.1, 2.64), { r: 0.03, rim: 0.01 }); };
  // left side, as photographed: driver's window, then doors for the stops in the middle of the avenue
  T.glass('kerb', [[7.62, 1.3], [6.74, 1.3], [6.74, 2.62], [7.62, 2.62]], { r: 0.08 }); T.bar('kerb', [[7.18, 1.3], [7.18, 2.2]], 0.03, '#2b2f31'); T.bar('kerb', [[7.62, 2.2], [6.74, 2.2]], 0.03, '#2b2f31');
  for (const [a, b] of [[6.6, 5.36], [3.73, 2.6], [2.53, 1.47], [1.33, 0.12]]) pane('kerb', a, b);
  T.glass('kerb', R(5.27, 4.95, 1.44, 2.72), { r: 0.05, rim: 0.02 }); door('kerb', 4.72, 3.82); door('kerb', -1.86, -2.96); door('kerb', -6.3, -7.46, 0.42);
  for (const [a, b] of [[-3.08, -4.34], [-4.46, -5.94]]) pane('kerb', a, b, 1.72);
  // right side: the doors at the kerb
  door('off', 7.8, 6.72); door('off', 3.6, 2.42); door('off', -1.9, -3.05); door('off', -6.3, -7.46, 0.42);
  for (const [a, b] of [[6.6, 5.2], [5.08, 3.72], [2.3, 1.18], [1.06, 0.04]]) pane('off', a, b);
  for (const [a, b] of [[-3.18, -4.44], [-4.56, -6.16]]) pane('off', a, b, 1.72);
  both((f) => { pane(f, -7.68, -8.2, 2.2, 2.66); T.louvre(f, -7.7, -8.16, 0.95, 2.04, 12, '#0c3b29', '#03110c'); });
  // front: one dark surround holds the blind and the two-piece windscreen; round lamps in silver corners; pale bumper
  T.solid('front', R(1.3, -1.3, 1.22, 2.99), green); T.solid('front', R(1.17, -1.17, 1.23, 2.98), '#292d30', 0.15); both((f) => T.fill(f, R(8.1, 9, 1.0, 3.3), green));
  T.glass('front', R(1.11, 0.02, 1.35, 2.53), { r: 0.1, rim: 0.015 }); T.glass('front', R(-0.02, -1.11, 1.35, 2.53), { r: 0.1, rim: 0.015 }); T.bar('front', [[0, 1.35], [0, 2.53]], 0.045);
  for (const z of [0.9, -0.12]) { T.bar('front', [[z, 2.56], [z - 0.3, 1.9]], 0.022); T.bar('front', [[z - 0.05, 2.56], [z - 0.33, 1.96]], 0.016); T.bar('front', [[z - 0.22, 2.24], [z - 0.3, 1.56]], 0.022); }
  T.solid('front', R(0.88, -0.88, 2.6, 2.94), RUBBER, 0.03); for (const q of [1, -1]) T.disc('front', q * 1.04, 2.78, 0.038, '#eef0ea');
  T.solid('front', [[1.4, 1.25], [-1.4, 1.25], [-1.4, 0.92], [-0.9, 0.86], [-0.45, 0.8], [0, 0.78], [0.45, 0.8], [0.9, 0.86], [1.4, 0.92]], green, 0.05);
  for (const q of [1, -1]) {
    T.solid('front', [[1.4, 1.14], [0.98, 1.18], [0.72, 0.94], [0.8, 0.84], [1.4, 0.82]].map(([z, y]) => [z * q, y]), '#b6babb', 0.05);
    T.disc('front', q * 1.0, 0.99, 0.12, '#6d7377'); T.disc('front', q * 1.0, 0.99, 0.105, '#d9dcd6'); T.disc('front', q * 1.17, 1.08, 0.04, '#e08a1e'); T.disc('front', q * 0.83, 0.92, 0.035, '#4b5054');
  }
  T.ring('front', 0, 1.0, 0.065, 0.016, '#c9cdcd'); T.line('front', [[-0.8, 0.44], [0.8, 0.44]], 0.02, 'rgba(0,0,0,.25)'); T.solid('front', R(-0.2, 0.2, 0.54, 0.67), '#a3222a');
  // back: wide window over a smile, lamps in pale triangles, bumper
  T.glass('rear', [[1.02, 2.86], [-1.02, 2.86], [-0.95, 1.98], [-0.5, 1.88], [0, 1.85], [0.5, 1.88], [0.95, 1.98]], { r: 0.12, rim: 0.06 });
  for (const q of [1, -1]) { T.solid('rear', [[1.2, 1.66], [1.22, 0.9], [0.96, 0.9], [0.92, 1.02]].map(([z, y]) => [z * q, y]), '#c3c7c6', 0.03); for (const [y, z] of [[1.34, 1.13], [1.18, 1.09], [1.02, 1.06]]) T.disc('rear', z * q, y, 0.066, '#4c0d10'); }
  T.solid('rear', R(-0.2, 0.2, 0.9, 1.03), '#a3222a'); T.line('rear', [[-1.2, 0.84], [1.2, 0.84]], 0.02, 'rgba(0,0,0,.35)'); T.line('rear', [...R(-0.8, 0.8, 1.1, 1.76), [-0.8, 1.1]], 0.012, 'rgba(0,0,0,.3)');
}

// ------------------------------------------------------------------ parts bolted on
const tilt = (g, x, y, z, ry = 0, rx = 0) => g.rotateX(rx).rotateY(ry).translate(x, y, z);
const face = (w, h, d, r) => slab(w, d, h, r, 0.02).rotateX(Math.PI / 2).rotateY(Math.PI / 2); // slab stood up, broad face towards +x: w across, h high, d deep
const mirror = (x, y, z, h, arm) => { const q = Math.sign(z); return { head: face(0.24, h, 0.11, 0.07).translate(x, y, z), arm: rod([[x - 0.32, arm, q * 1.2], [x - 0.12, arm + 0.02, z - q * 0.04], [x, arm - 0.05, z], [x, y + h * 0.3, z]], 0.018) }; };
const top = (s, x, w, h, d) => slab(w, h, d, 0.14, 0.03).translate(x, s.yE + s.crown - 0.03, 0);
function bellows([x0, x1], hw, y0, y1, n = 9) {
  const ring = (x, e) => { const w = hw - e, b = y0 + e * 0.6, t = y1 - e, r = 0.16, out = []; for (const [cy, cz, a0] of [[t - r, w - r, 0], [t - r, -(w - r), 1], [b + r, -(w - r), 2], [b + r, w - r, 3]]) for (let k = 0; k <= 3; k++) { const a = (a0 + k / 3) * Math.PI / 2; out.push([x, cy + r * Math.sin(a), cz + r * Math.cos(a)]); } return out; };
  const P = [], N = n * 2; for (let i = 0; i <= N; i++) P.push(ring(x0 + (x1 - x0) * i / N, i % 2 ? 0 : 0.13));
  const p = [], c3 = []; for (let i = 0; i < N; i++) for (let k = 0; k < 16; k++) { const j = (k + 1) % 16, [a, b, c, d] = [P[i][k], P[i + 1][k], P[i + 1][j], P[i][j]]; p.push(...a, ...b, ...c, ...a, ...c, ...d); const [e, f] = i % 2 ? [1, 0.16] : [0.16, 1]; for (const t of [e, f, f, e, f, e]) c3.push(t, t, t); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(c3, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return g;
}
const across = (O, z0, z1, y0, y1, lift) => patch(O, O.u('front', z0, y0), O.u('front', z1, y0), y0, y1, lift);
const lamps = (O, end, list, lift) => list.flatMap(([z, y, r]) => [z, -z].map((q) => lens(O, O.u(end, q, y), y, r, lift)));
const PARTS = {
  london: (O) => {
    const a = mirror(5.42, 2.12, 1.46, 0.42, 2.62), b = mirror(5.42, 2.12, -1.46, 0.42, 2.62), s = O.s;
    return {
      BusMirror: [a.head, b.head], BusTrim: [a.arm, b.arm, rod([[5.0, 3.32, -1.28], [5.3, 3.36, -1.4], [5.28, 3.8, -1.38], [4.9, 4.02, -1.24]], 0.016)],
      BusPod: [top(s, 1.85, 2.3, 0.1, 1.3), top(s, 3.7, 1.1, 0.09, 1.15), top(s, -2.2, 0.9, 0.06, 0.8)],
      BusDisplay: [across(O, 0.93, -0.93, 2.68, 3.14), patch(O, O.u('kerb', 3.42, 2.2), O.u('kerb', 2.4, 2.2), 2.04, 2.27, 0.012)],
      BusHeadlight: [0.82, -0.94].map((z) => lens(O, O.u('front', z, 0.7), 0.7, 0.1)),
      BusTaillight: [[0.95, 0.86], [0.95, 0.7], [-0.98, 0.86], [-0.98, 0.7]].map(([z, y]) => lens(O, O.u('rear', z, y), y, 0.06)),
    };
  },
  glasgow: (O) => {
    const a = mirror(5.3, 2.02, 1.46, 0.36, 2.44), b = mirror(5.3, 2.02, -1.46, 0.36, 2.44), s = O.s;
    return {
      BusMirror: [a.head, b.head], BusTrim: [a.arm, b.arm], BusMetal: [rod([[4.5, 4.28, -1.02], [4.95, 4.24, -1.2], [5.16, 3.9, -1.32], [5.28, 3.4, -1.34], [5.3, 3.05, -1.2]], 0.02, 20)],
      BusPod: [top(s, 1.1, 0.9, 0.05, 0.8), top(s, -2.6, 0.9, 0.05, 0.8), slab(0.3, 0.1, 0.2, 0.05, 0.02).translate(4.35, s.yE + 0.01, 0.8)],
      BusDisplay: [across(O, 0.78, -0.78, 2.5, 2.88, 0.014), patch(O, O.u('rear', -0.3, 2.7), O.u('rear', 0.3, 2.7), 2.6, 2.83, 0.012, 2), patch(O, O.u('kerb', 3.06, 2.1), O.u('kerb', 2.0, 2.1), 1.98, 2.23, 0.012)],
      BusHeadlight: lamps(O, 'front', [[1.06, 1.1, 0.045], [0.95, 0.93, 0.045], [0.83, 0.77, 0.035]]),
      BusTaillight: lamps(O, 'rear', [[1.085, 1.8, 0.06], [1.085, 1.55, 0.06], [1.085, 1.2, 0.06]]),
    };
  },
  'sao-paulo': (O) => {
    const a = mirror(8.42, 1.72, 1.36, 0.5, 2.5), b = mirror(8.42, 1.72, -1.36, 0.5, 2.5), s = O.s;
    return {
      BusMirror: [a.head, b.head], BusTrim: [a.arm, b.arm], BusBellows: [bellows(s.gap, s.hw - 0.02, 0.36, 2.98)],
      BusPod: [top(s, 4.0, 1.3, 0.12, 1.2), top(s, 1.4, 0.8, 0.06, 0.8), top(s, -3.4, 1.3, 0.12, 1.2), top(s, -6.4, 0.8, 0.06, 0.8)],
      BusDisplay: [across(O, 0.84, -0.84, 2.64, 2.9)],
      BusHeadlight: lamps(O, 'front', [[1.0, 0.99, 0.08]]), BusTaillight: lamps(O, 'rear', [[1.13, 1.34, 0.055], [1.09, 1.18, 0.055]]),
    };
  },
};
const SPECS = { london: [LONDON, london, '#9e2a2b'], glasgow: [GLASGOW, glasgow, '#e3e5f0'], 'sao-paulo': [PAULO, saoPaulo, '#e6e8dc'] };
// Builds one bus as the vehicle loader expects it: a group with a mesh per material role and a node per wheel.
export function buildBusBody(name) {
  const [s, draw, base] = SPECS[name], O = outline(s), L = loft(O), T = brush(O, L, base);
  draw(T); T.arches();
  const far = { off: O.x0, kerb: O.at[5] + O.x0, k: L.px / L.W, top: L.top, ky: L.px / L.H }; // where a point of either side lies on the canvas: the glass looks the opposite window up
  const group = assemble(O, L, PARTS[name](O), { name, paint: T.paint, mask: T.mask, room: [s.xr, s.xf + 0.03], deck: s.deck, deckNight: s.deckNight, mid: s.mid, far });
  if (s.gap) group.userData.joint = { x: (s.gap[0] + s.gap[1]) / 2, front: s.gap[1], rear: s.gap[0] };
  return group;
}
