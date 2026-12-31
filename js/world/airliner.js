import * as THREE from 'three';
import { FIN, uv, tile, paintLivery } from './airliner-livery.js';
// The airliner of the flyover on desktop: a British Airways A350-1000 measured on photographs (tools/vehicles/a330/README.md), gear up and wings bent as in flight.
// Built in real metres, s = metres aft of the nose, y = to the right, h = up from the axis of the fuselage, and then scaled to the length of the A330 it replaces,
// because the flight (plane-path.js) was cleared for an aircraft of that size. Phones, a failed build and ?fx=-plane keep a330.glb.
const LENGTH = 73.78, SCALE = 40 / LENGTH, { PI, sin, cos, min, max, hypot, abs } = Math;
const lerp = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Smooth curve through [x, value] pairs that never overshoots them (monotone cubic)
function curve(T) {
  const n = T.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((T[i + 1][1] - T[i][1]) / (T[i + 1][0] - T[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= T[0][0]) return T[0][1]; if (x >= T[n - 1][0]) return T[n - 1][1];
    let i = 0; while (x > T[i + 1][0]) i++;
    const w = T[i + 1][0] - T[i][0], t = (x - T[i][0]) / w, u = 1 - t;
    return u * u * (1 + 2 * t) * T[i][1] + u * u * t * w * m[i] + t * t * (3 - 2 * t) * T[i + 1][1] - t * t * u * w * m[i + 1];
  };
}
const span = (a, b, step) => { const n = Math.ceil((b - a) / step - 1e-9); return Array.from({ length: n }, (_, i) => a + (b - a) * i / n); };

// Fuselage: crown, keel and half width along its length
const crown = curve([[0, -1.46], [0.1, -1.09], [0.3, -0.79], [0.5, -0.59], [1, -0.15], [1.5, 0.2], [2, 0.6], [2.5, 1.04], [3, 1.43], [3.5, 1.72], [4, 1.97], [4.5, 2.19], [5, 2.37], [6, 2.61], [7, 2.75], [8, 2.85], [10, 2.96], [12, 3.01], [15, 3.04], [54, 3.04], [57, 2.98], [60, 2.87], [62, 2.73], [64, 2.53], [66, 2.33], [68, 2.15], [70, 1.95], [71.7, 1.71], [72.3, 1.63]]);
const keel = curve([[0, -1.46], [0.1, -1.83], [0.3, -2.03], [0.5, -2.15], [0.9, -2.31], [1.5, -2.48], [2, -2.6], [3, -2.81], [4, -2.94], [5, -3.02], [7, -3.05], [50, -3.05], [52, -3.02], [54, -2.93], [56, -2.73], [58, -2.4], [60, -1.97], [62, -1.49], [64, -1.02], [66, -0.57], [68, -0.12], [70, 0.38], [71.7, 0.83], [72.3, 0.95]]);
const half = curve([[0, 0], [0.1, 0.45], [0.3, 0.79], [0.5, 1.01], [1, 1.4], [1.5, 1.7], [2, 1.94], [3, 2.31], [4, 2.56], [5, 2.74], [6, 2.86], [8, 2.95], [10, 2.98], [54, 2.98], [57, 2.87], [60, 2.62], [62, 2.36], [64, 2.03], [66, 1.67], [68, 1.27], [70, 0.86], [71.7, 0.46], [72.3, 0.34]]);
const STATIONS = [0, 0.02, 0.06, 0.13, 0.23, 0.36, 0.52, 0.7, ...span(0.88, 5, 0.26), ...span(5, 9, 0.6), ...span(9, 24, 2.5), ...span(24, 47, 0.75), ...span(47, 53, 2), ...span(53, 72.3, 0.7), 72.3];
// Fairing under the wing: from s 24 to 46 the lower half swells to a wider, flatter belly
function belly(s, y, h, a) {
  const k = ease(24.2, 28.6, s) * (1 - ease(41.2, 46.4, s)) * ease(PI * 0.5, PI * 0.66, a);
  return k > 0 ? [lerp(y, 3.32 * sin(a) ** 0.7, k), lerp(h, -0.15 - 3.4 * abs(cos(a)) ** 0.7, k)] : [y, h];
}
// Wing: y, leading and trailing edge, height of the leading edge, drop to the trailing edge, thickness. From 30 m on it curls up into the tip.
const WING = [[2.1, 22.4, 38.9, -1.72, 0.74, 0.12], [2.55, 23.5, 38.95, -1.68, 0.74, 0.13], [3, 24.65, 39, -1.63, 0.72, 0.138], [3.5, 25.55, 39.02, -1.58, 0.69, 0.14], [4.2, 26.32, 39.06, -1.53, 0.65, 0.137], [5, 26.92, 39.1, -1.47, 0.6, 0.133], [6.9, 28.2, 39.22, -1.27, 0.47, 0.124], [8.9, 29.6, 39.42, -1, 0.33, 0.116], [10.8, 30.92, 39.78, -0.7, 0.22, 0.11],
  [13.5, 32.79, 40.7, -0.22, 0.14, 0.107], [16, 34.52, 41.6, 0.25, 0.1, 0.104], [18.5, 36.25, 42.51, 0.76, 0.06, 0.101], [20.55, 37.67, 43.26, 1.2, 0.04, 0.099], [22.6, 39.08, 44.01, 1.66, 0.02, 0.097], [24.6, 40.47, 44.75, 2.12, 0, 0.096], [26.3, 41.64, 45.37, 2.52, 0, 0.095], [28, 42.82, 46, 2.93, 0, 0.094],
  [29.5, 43.9, 46.55, 3.3, 0, 0.092], [30.2, 44.55, 46.9, 3.52, 0, 0.09], [30.8, 45.25, 47.25, 3.8, 0, 0.088], [31.3, 45.95, 47.62, 4.17, 0, 0.086], [31.7, 46.6, 48, 4.62, 0, 0.085], [32, 47.25, 48.42, 5.12, 0, 0.085], [32.2, 47.95, 48.85, 5.6, 0, 0.085], [32.32, 48.65, 49.25, 5.95, 0, 0.085], [32.375, 49.5, 49.62, 6.15, 0, 0.08]]
  .map(([y, a, b, h, drop, tc]) => ({ le: [a, y, h], te: [b, y, h - drop], tc, camber: 0.012 }));
const TAIL = [[0.6, 64.4, 70.5, 0.72], [1.7, 65.35, 70.86, 0.9], [2.4, 65.86, 71.1, 1.02], [5, 67.8, 72.03, 1.46], [8.2, 70.2, 73.18, 2], [8.9, 70.78, 73.45, 2.12], [9.3, 71.35, 73.6, 2.19], [9.53, 72, 73.7, 2.23], [9.63, 73.2, 73.76, 2.25]].map(([y, a, b, h]) => ({ le: [a, y, h], te: [b, y, h], tc: 0.1, camber: 0 }));
const FINS = [[1.6, 60.4], [2.55, 60.9], [2.72, 61.35], [2.95, 62.12], [3.3, 62.62], ...[4.14, 5.6, 7.4, 9.2, 10.5].map((h) => [h, FIN.le(h)]), [10.95, 70.24], [11.2, 70.62], [11.36, 71.05], [11.46, 71.75]].map(([h, a]) => ({ le: [a, 0, h], te: [FIN.te(h), 0, h], tc: 0.098, camber: 0 }));
const ENGINE = { y: 10.5, h: -3.02, s: 25.3 };
// Where the wing curls: metres along it, which is also how its paint is laid out
const along = (list) => { let l = list[0].le[1]; return list.map((p, i) => { if (i) l += hypot(p.te[1] - list[i - 1].te[1], p.te[2] - list[i - 1].te[2]); return l; }); };
const TIP = along(WING)[WING.findIndex((p) => p.le[2] > 4)];

function build() {
  const P = [], N = [], U = [], C = [], I = [], seams = [];
  // Grid of points { at: [s, y, h], uv, ao }. Patches of one group share their normals where they touch, so a body made of halves has no seam; '' keeps an edge sharp.
  const patch = (rows, cols, point, flip, group = '') => {
    const base = P.length / 3, id = (i, j) => base + i * cols + j;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const { at: [s, y, h], uv: [u, v], ao = 1, edge = '' } = point(i, j);
      P.push((LENGTH / 2 - s) * SCALE, h * SCALE, y * SCALE); N.push(0, 0, 0); U.push(u, v); C.push(ao, ao, ao); seams.push(group && group + edge);
    }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) for (const t of [[id(i, j), id(i, j + 1), id(i + 1, j + 1)], [id(i, j), id(i + 1, j + 1), id(i + 1, j)]]) I.push(...(flip ? [t[0], t[2], t[1]] : t));
  };
  // Closed body from its top, bottom and half width along s
  const body = (group, stations, top, bottom, wide, paint, { y = 0, n = 24, push, ao } = {}) => {
    for (const k of [1, -1]) patch(stations.length, n + 1, (i, j) => {
      const s = stations[i], a = PI * j / n, t = top(s), b = bottom(s);
      let q = j === n ? 0 : wide(s) * sin(a), h = (t + b) / 2 + (t - b) / 2 * cos(a);
      if (push) [q, h] = push(s, q, h, a);
      return { at: [s, y + k * q, h], uv: paint(s, h, k, a), ao: ao?.(s, q, h) };
    }, k > 0, group);
  };
  // Lifting surface through sections; both faces, mirrored for the left side
  const wing = (group, list, paint, { ao, sides = [1, -1], m = 12 } = {}) => {
    const l = along(list);
    for (const k of sides) for (const face of [1, -1]) patch(list.length, m + 1, (i, j) => {
      const { le, te, tc, camber } = list[i], a = list[max(0, i - 1)], b = list[min(list.length - 1, i + 1)], x = (1 - cos(PI * j / m)) / 2, chord = te[0] - le[0];
      let dy = b.le[1] + b.te[1] - a.le[1] - a.te[1], dh = b.le[2] + b.te[2] - a.le[2] - a.te[2]; const d = hypot(dy, dh); dy /= d; dh /= d;
      const thick = 5 * tc * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) * chord, lift = camber * 4 * x * (1 - x) * chord + face * (j === 0 || j === m ? 0 : thick);
      return { at: [lerp(le[0], te[0], x), k * (lerp(le[1], te[1], x) - dh * lift), lerp(le[2], te[2], x) + dy * lift], uv: paint(l[i], x, face, k, lerp(le[0], te[0], x), le[2]), ao: ao?.(l[i], face), edge: j === m ? face : '' };
    }, k * face < 0, group);
  };
  // Turned part round an engine axis: rows of [metres aft of the lip, radius]
  const turned = (group, side, rows, paint, { n = 40, ao = () => 1 } = {}) => patch(rows.length, n + 1, (i, j) => {
    const [x, r] = rows[i], a = 2 * PI * j / n;
    return { at: [ENGINE.s + x, side * ENGINE.y + (j === n ? 0 : r * sin(a)), ENGINE.h + r * cos(a)], uv: paint(x, j / n), ao: ao(x) };
  }, true, group && group + side);

  body('hull', STATIONS, crown, keel, half, (s, h, k) => uv(k > 0 ? 'star' : 'port', s, h), { n: 32, push: belly, ao: (s, y, h) => 1 - 0.3 * ease(27, 30, s) * (1 - ease(38, 41, s)) * ease(-0.6, -1.7, h) });
  { const at = (s, r) => (i, j) => ({ at: [s[i], r[i] * half(72.3) * sin(2 * PI * j / 24), (crown(72.3) + keel(72.3)) / 2 + r[i] * half(72.3) * cos(2 * PI * j / 24)], uv: tile(i ? 'dark' : 'exhaust'), ao: i ? 0.2 : 1 }); patch(3, 25, at([72.3, 72.3, 72], [1, 0.78, 0]), true); }
  const plain = (name) => () => tile(name);
  body('dome', span(52.3, 54.7, 0.2).concat(54.7), curve([[52.3, 2.98], [52.6, 3.17], [53.1, 3.31], [53.6, 3.35], [54.1, 3.29], [54.5, 3.13], [54.7, 2.98]]), () => 2.7, curve([[52.3, 0], [52.7, 0.52], [53.5, 0.82], [54.3, 0.5], [54.7, 0]]), plain('white'), { n: 14 });
  const shade = (l, face) => face > 0 ? lerp(0.84, 1, ease(3, 5, l)) : lerp(0.6, 0.94, ease(3, 10, l));
  wing('wing', WING, (l, x, face) => uv(face > 0 ? 'wingTop' : 'wingLow', l, x), { ao: shade, m: 14 });
  wing('tail', TAIL, (l, x) => uv('tail', l, x), { ao: (l, face) => face > 0 ? 1 : 0.8 });
  wing('fin', FINS, (l, x, face, k, s, h) => uv('fin', s, h), { sides: [1] });
  for (const [s, h, up] of [[18.5, 3.02, 1], [38.8, 3.02, 1], [59.2, 2.88, 0.55], [22.2, -3, -0.9], [51.6, -3, -0.7]]) wing('', [0, 1].map((t) => ({ le: [s + 0.34 * t * abs(up), 0, h + 0.44 * up * t], te: [s + 0.42 + 0.2 * t * abs(up), 0, h + 0.44 * up * t], tc: 0.12, camber: 0 })), plain(up > 0 ? 'white' : 'dark'), { sides: [1], m: 4 }); // antennas
  for (const k of [1, -1]) {
    // nacelle: barrel, polished lip, cowl, then the dark inside of the nozzle, the hot core and its plug
    turned('cowl', k, [[1.75, 1.49], [1.2, 1.475], [0.6, 1.48], [0.2, 1.545]], plain('barrel'), { ao: (x) => lerp(0.95, 0.3, ease(0.1, 1.5, x)) });
    turned('cowl', k, [[0.2, 1.545], [0.06, 1.61], [0, 1.69], [0.05, 1.765], [0.2, 1.83], [0.42, 1.88]], plain('lip'));
    turned('cowl', k, [[0.42, 1.88], [0.8, 1.925], [1.5, 1.955], [2.5, 1.96], [3.7, 1.93], [4.8, 1.85], [5.9, 1.7], [7.05, 1.49]], (x, a) => uv('cowl', x, a), { ao: () => 1 });
    turned('', k, [[7.05, 1.49], [7.0, 1.45], [6, 1.42], [5.2, 1.2]], plain('dark'), { ao: () => 0.25 });
    turned('core', k, [[5.2, 1.2], [6.2, 1.1], [7.1, 0.93], [7.9, 0.7], [7.9, 0.65]], plain('exhaust'), { n: 28 });
    turned('plug', k, [[7.6, 0.52], [8.2, 0.42], [8.9, 0.22], [9.3, 0.02]], plain('exhaust'), { n: 20, ao: () => 0.55 });
    turned('', k, [[1.8, 0.01], [1.8, 1.49]], plain('dark'), { ao: () => 0.25 }); // behind the fan
    for (let b = 0; b < 22; b++) for (const back of [false, true]) patch(5, 2, (i, j) => { // blades, twisted towards the tip
      const r = lerp(0.42, 1.475, i / 4), a = k * (b / 22 * 2 * PI) + (j - 0.5) * 0.25 + 0.16 * (i / 4) ** 2, x = 1.3 + (j ? 0.34 : 0) * lerp(1.1, 0.7, i / 4) + 0.1 * (i / 4) ** 2;
      return { at: [ENGINE.s + x, k * ENGINE.y + r * sin(a), ENGINE.h + r * cos(a)], uv: tile('fan'), ao: lerp(0.2, 0.42, i / 4) }; // from the side a real intake is just dark: brighter blades looked like torn paper
    }, back);
    turned('spinner', k, [[1.35, 0.44], [1.1, 0.36], [0.85, 0.22], [0.7, 0.01]].reverse(), plain('dark'), { n: 20, ao: () => 0.5 });
    body('pylon' + k, span(27.4, 37.4, 0.6).concat(37.4), curve([[27.4, -1.15], [28.4, -0.95], [29.6, -0.78], [30.8, -0.6], [31.8, -0.55], [33, -0.85], [37.4, -1.2]]), curve([[27.4, -1.25], [29.5, -1.4], [31.6, -1.7], [32.6, -2.3], [33.6, -2.1], [35.4, -1.6], [37.4, -1.25]]), curve([[27.4, 0.01], [28.3, 0.2], [30, 0.34], [33.4, 0.34], [35.6, 0.2], [37.4, 0.01]]), plain('grey'), { y: k * ENGINE.y, n: 12, ao: (s, y, h) => lerp(0.62, 1, ease(-1.7, -0.9, h)) });
    // fairings of the flap tracks, red at the end
    for (const [y, a, b] of [[7.6, 34.2, 40.35], [12.9, 35.9, 41.5], [17.5, 37.9, 43.2]]) {
      const i = WING.findIndex((p) => p.le[1] > y), q = (y - WING[i - 1].le[1]) / (WING[i].le[1] - WING[i - 1].le[1]), mix = (e, c) => lerp(WING[i - 1][e][c], WING[i][e][c], q), t = (s) => (s - a) / (b - a);
      const mid = (s) => lerp(mix('le', 2), mix('te', 2), (s - mix('le', 0)) / (mix('te', 0) - mix('le', 0))) - lerp(0.42, 0.16, ease(0.1, 0.8, t(s))), fat = (s) => sin(PI * min(1, max(0, t(s))) ** 0.8) ** 0.62;
      body('canoe' + k + y, span(a, b, 0.3).concat(b), (s) => mid(s) + 0.24 * fat(s), (s) => mid(s) - 0.44 * fat(s), (s) => 0.29 * fat(s), (s, h, q, c) => uv('canoe', t(s), 0.5), { y: k * y, n: 10, ao: (s, q, h) => lerp(0.68, 0.95, ease(a + 2, b, s)) });
    }
  }

  // Normals: every face adds to its corners, then corners of one group at the same place share the sum
  const e = [0, 0, 0], f = [0, 0, 0], sum = new Map(), n = P.length / 3;
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; for (let q = 0; q < 3; q++) { e[q] = P[b + q] - P[a + q]; f[q] = P[c + q] - P[a + q]; }
    const x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const v of [a, b, c]) for (let q = 0; q < 3; q++) N[v + q] += x[q];
  }
  const place = (i) => seams[i] + '|' + [0, 1, 2].map((q) => Math.round(P[i * 3 + q] * 2000)).join();
  for (let i = 0; i < n; i++) if (seams[i]) { const k = place(i), t = sum.get(k) ?? [0, 0, 0]; for (let q = 0; q < 3; q++) t[q] += N[i * 3 + q]; sum.set(k, t); }
  for (let i = 0; i < n; i++) { const t = seams[i] ? sum.get(place(i)) : N.slice(i * 3, i * 3 + 3), d = hypot(...t); for (let q = 0; q < 3; q++) N[i * 3 + q] = d > 1e-12 ? t[q] / d : q === 1 ? 1 : 0; } // a zero normal is a NaN pixel, and bloom turns one into a black block
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(I); return g;
}

// Lamps: red on the left tip, green on the right one, white strobes on both and on the tail
function lamps() {
  const dots = (list) => {
    const p = [], c = [], color = new THREE.Color();
    for (const [s, y, h, hex, r = 0.1] of list) { const ball = new THREE.IcosahedronGeometry(r, 1).translate((LENGTH / 2 - s) * SCALE, h * SCALE, y * SCALE); color.set(hex); p.push(...ball.attributes.position.array); for (let i = 0; i < ball.attributes.position.count; i++) c.push(color.r, color.g, color.b); }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  };
  const [s, y, h] = [44.75, 30.6, 3.78];
  return { nav: dots([[s, -y, h, '#ff2a2a'], [s, y, h, '#33ff66']]), strobe: dots([[s + 0.6, -y - 0.25, h + 0.1, '#ffffff', 0.12], [s + 0.6, y + 0.25, h + 0.1, '#ffffff', 0.12], [72.5, 0, 1.3, '#ffffff', 0.12]]) };
}
export const airlinerShape = () => ({ geometry: build(), lights: lamps() });

// dress: the two painted sheets -> the material (vehicle-assets.js, which knows the sky and the hour)
export function buildAirliner(dress) {
  const { geometry, lights } = airlinerShape(), group = new THREE.Group(), mesh = new THREE.Mesh(geometry, dress(paintLivery(TIP)));
  mesh.name = 'Airliner'; group.add(mesh); group.userData.lights = lights;
  return group;
}
