import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Body of a bus as one skin: a wall that runs once around the plan outline, closed by a roof. The skin is painted flat, in metres (bus-skins.js):
// the wall unrolled (offside, front, kerb side, rear) with the plan of the roof under it. x forward, y up, z right; "off" is the +z side, "kerb" the -z side.
const HALF = Math.PI / 2;
export const MARGIN = 14; // px of its own colour round each region of the skin, so distant mip levels do not mix wall and roof
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const tab = (T, y) => { // [[y, value], ...], straight lines between
  if (!T || y <= T[0][0]) return T ? T[0][1] : 0;
  for (let k = 1; k < T.length; k++) if (y <= T[k][0]) return lerp(T[k - 1][1], T[k][1], (y - T[k - 1][0]) / (T[k][0] - T[k - 1][0]));
  return T[T.length - 1][1];
};
// quarter ellipse from the side wall (angle 0) to the end wall (90 degrees), with its arc length both ways
function quarter(a, b, n = 48) {
  const len = [0];
  for (let k = 1; k <= n; k++) { const p = HALF * (k - 1) / n, q = HALF * k / n; len.push(len[k - 1] + Math.hypot(a * (Math.sin(q) - Math.sin(p)), b * (Math.cos(q) - Math.cos(p)))); }
  return {
    len: len[n],
    at: (t) => { const i = clamp(t / HALF, 0, 1) * n, k = Math.min(n - 1, Math.floor(i)); return lerp(len[k], len[k + 1], i - k); },
    inv: (l) => { let k = 1; while (k < n && len[k] < l) k++; return HALF * (k - 1 + clamp((l - len[k - 1]) / (len[k] - len[k - 1]), 0, 1)) / n; },
  };
}

// spec: xr, xf (ends at belt height), hw (half width), f / r: [length, width] of the front / rear corner curves, nose / tail / waist: offsets by height
export function outline(s) {
  const [ax, az] = s.f, [bx, bz] = s.r, lean = s.lean ?? 2.4, F = quarter(ax, az), R = quarter(bx, bz), fz = s.hw - az, rz = s.hw - bz;
  const x0 = s.xr + bx, x1 = s.xf - ax, A = x1 - x0, at = [0];
  for (const l of [A, F.len, 2 * fz, F.len, A, R.len, 2 * rz, R.len]) at.push(at[at.length - 1] + l);
  const girth = at[8], a1 = x1 - lean, a0 = x0 + lean, M1 = lean + ax, M0 = lean + bx;
  // a raked nose or tail only moves the last metres of the wall: the middle keeps its true x
  const bend = (x, n, t) => x + n * clamp((x - a1) / M1, 0, 1) + t * clamp((a0 - x) / M0, 0, 1);
  const unbend = (x, n, t) => x > a1 ? (x + n * a1 / M1) / (1 + n / M1) : x < a0 ? (x - t * a0 / M0) / (1 - t / M0) : x;
  const along = (x) => x > x1 ? A + F.at(Math.asin(clamp((x - x1) / ax, 0, 1))) : x < x0 ? -R.at(Math.asin(clamp((x0 - x) / bx, 0, 1))) : x - x0;
  // face coordinates as measured on a straight-on picture (x on the sides, z on the ends) -> metres along the unrolled wall
  const u = (face, a, y) => {
    if (face === 'off' || face === 'kerb') { const d = along(unbend(a, tab(s.nose, y), tab(s.tail, y))); return face === 'off' ? d : at[5] - d; }
    const w = face === 'front' ? fz : rz, e = face === 'front' ? az : bz, arc = (z) => Math.acos(clamp((Math.abs(z) - w) / e, 0, 1));
    if (face === 'front') return a > w ? at[1] + F.at(arc(a)) : a < -w ? at[4] - F.at(arc(a)) : at[2] + w - a;
    return a > w ? girth - R.at(arc(a)) : a < -w ? at[5] + R.at(arc(a)) : at[6] + w + a;
  };
  const base = (d) => {
    d = ((d % girth) + girth) % girth;
    let k = 0; while (k < 7 && d > at[k + 1]) k++;
    const l = d - at[k];
    if (k === 0) return [x0 + l, s.hw];
    if (k === 4) return [x1 - l, -s.hw];
    if (k === 2) return [s.xf, fz - l];
    if (k === 6) return [s.xr, l - rz];
    if (k < 4) { const a = F.inv(k === 1 ? l : F.len - l), z = fz + az * Math.cos(a); return [x1 + ax * Math.sin(a), k === 1 ? z : -z]; }
    const a = R.inv(k === 5 ? l : R.len - l), z = rz + bz * Math.cos(a);
    return [x0 - bx * Math.sin(a), k === 7 ? z : -z];
  };
  const point = (d, y) => { const [x, z] = base(d); return new THREE.Vector3(bend(x, tab(s.nose, y), tab(s.tail, y)), y, z * (1 + tab(s.waist, y) / s.hw)); };
  const normal = (d, y, e = 0.02) => new THREE.Vector3().subVectors(point(d + e, y), point(d - e, y)).cross(new THREE.Vector3().subVectors(point(d, y + e), point(d, y - e))).normalize();
  return { s, at, girth, x0, x1, bend, base, u, point, normal };
}

const geo = (p, n, uv, index) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index); return g;
};
const flip = (g) => { const a = g.index.array, n = g.attributes.normal.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } for (let i = 0; i < n.length; i++) n[i] = -n[i]; return g; };

// Lofts the skin. s.gap: [rear x, front x] leaves the body open there (the bellows of an articulated bus).
export function loft(O) {
  const { s, at, girth, base, bend, x0 } = O, d = new Set();
  [12, 8, 6, 8, 12, 7, 4, 7].forEach((n, k) => { for (let i = 0; i < n; i++) d.add(+(lerp(at[k], at[k + 1], i / n)).toFixed(4)); });
  for (const x of s.gap ?? []) { d.add(+(x - x0).toFixed(4)); d.add(+(at[5] - (x - x0)).toFixed(4)); }
  const cols = [...d].sort((a, b) => a - b).concat(girth), bases = cols.map((c, i) => base(i === cols.length - 1 ? 0 : c));
  const [iS, iF, iR] = s.roof, nS = tab(s.nose, s.yS), tS = tab(s.tail, s.yS), wS = tab(s.waist, s.yS);
  const ys = [...new Set([s.y0, s.yS, ...Array.from({ length: 24 }, (_, i) => 0.4 + i * 0.2).filter((y) => y > 2.4 && y < s.yS - 0.05), ...[s.nose, s.tail, s.waist ?? []].flat().map((r) => r[0]).filter((y) => y > s.y0 && y < s.yS)])].sort((a, b) => a - b);
  const rows = ys.map((y) => ({ v: y, at: ([x, z]) => [bend(x, tab(s.nose, y), tab(s.tail, y)), y, z * (1 + tab(s.waist, y) / s.hw)] }));
  const K = 6, CUT = 3; let v = s.yS;
  const edge = (k, q = 0) => ([x, z]) => {
    const c = 1 - Math.cos(HALF * k / K), X = bend(x, nS - iF * c, tS + iR * c), Z = z * (s.hw + wS - iS * c) / s.hw * (1 - q);
    const lift = q && s.crown * (1 - (1 - q) ** 2) * ease(Math.min(X - (s.xr + tS + iR), s.xf + nS - iF - X) / 1.2);
    return [X, s.yS + (s.yE - s.yS) * Math.sin(HALF * k / K) + lift, Z];
  };
  for (let k = 1; k <= K; k++) { v += Math.hypot(iS * (Math.cos(HALF * (k - 1) / K) - Math.cos(HALF * k / K)), (s.yE - s.yS) * (Math.sin(HALF * k / K) - Math.sin(HALF * (k - 1) / K))); rows.push({ v, at: edge(k) }); }
  for (const q of [0.35, 0.7, 1]) rows.push({ v, at: edge(K, q) });
  const P = rows.map((r) => bases.map((b) => new THREE.Vector3(...r.at(b)))), N = P.map((r) => r.map(() => new THREE.Vector3())), n = cols.length - 1;
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let r = 0; r + 1 < P.length; r++) for (let c = 0; c < n; c++) {
    const f = e1.subVectors(P[r + 1][c + 1], P[r][c]).cross(e2.subVectors(P[r + 1][c], P[r][c + 1])).clone();
    for (const [i, j] of [[r, c], [r, c + 1], [r + 1, c + 1], [r + 1, c]]) { N[i][j].add(f); if (j === 0) N[i][n].add(f); if (j === n) N[i][0].add(f); }
  }
  for (const r of N) for (const q of r) if (q.lengthSq() > 1e-12) q.normalize(); else q.set(0, 1, 0); // where the ends of the roof close on one point no face has an area: a zero normal there is a NaN pixel, and bloom spreads it into black blocks
  const cut = ys.length - 1 + CUT, px = s.px, top = rows[cut].v + 0.02, W = Math.ceil(girth * px), roofRow = Math.ceil((top - s.y0) * px) + 2 * MARGIN, H = roofRow + Math.ceil(2 * s.hw * px) + MARGIN;
  const open = (c) => { const m = base((cols[c] + cols[c + 1]) / 2); return s.gap && Math.abs(m[1]) > s.hw - 1e-6 && m[0] > s.gap[0] && m[0] < s.gap[1]; };
  const skin = (r0, r1, uv) => {
    const p = [], nn = [], t = [], ix = [], w = n + 1;
    for (let r = r0; r <= r1; r++) for (let c = 0; c <= n; c++) { const a = P[r][c], b = N[r][c]; p.push(a.x, a.y, a.z); nn.push(b.x, b.y, b.z); t.push(...uv(r, c, a)); }
    for (let r = 0; r < r1 - r0; r++) for (let c = 0; c < n; c++) if (!open(c)) { const a = r * w + c; ix.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
    return geo(p, nn, t, ix);
  };
  const wall = skin(0, cut, (r, c) => [cols[c] * px / W, 1 - (top - rows[r].v) * px / H]);
  const roof = skin(cut, P.length - 1, (r, c, a) => [((a.x - s.xr) * px + 4) / W, 1 - (roofRow + (a.z + s.hw) * px) / H]);
  // floor pan and, at an open gap, the two bulkheads
  const strip = (A, B, up) => { const p = [], nn = [], t = [], ix = []; A.forEach((a, i) => { p.push(...a.toArray(), ...B[i].toArray()); nn.push(...up, ...up); t.push(0, 0, 0, 0); if (i) { const k = i * 2; ix.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } }); return geo(p, nn, t, ix); };
  const dark = [];
  const pan = strip(P[0], P[0].map((a) => new THREE.Vector3(a.x, a.y, 0)), [0, -1, 0]); if (s.gap) pan.setIndex([...pan.index.array].filter((_, i) => !open(Math.floor(i / 6)))); dark.push(pan.clone(), flip(pan));
  for (const x of s.gap ?? []) {
    const a = cols.indexOf(+(x - x0).toFixed(4)), b = cols.indexOf(+(at[5] - (x - x0)).toFixed(4)), wallAt = strip(P.map((r) => r[a]), P.map((r) => r[b]), [x === s.gap[0] ? 1 : -1, 0, 0]);
    dark.push(wallAt, flip(wallAt.clone()));
  }
  return { hull: mergeGeometries([wall, roof]), dark, W, H, px, top, roofRow };
}

// ---- parts laid on the wall or bolted to it ----
export function patch(O, u0, u1, y0, y1, lift = 0.01, nu = 8, nv = 2) { // glTF-style uv (v = 0 at the top), as the destination boards expect
  const p = [], nn = [], t = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = lerp(u0, u1, i / nu), y = lerp(y0, y1, j / nv), n = O.normal(a, y), q = O.point(a, y).addScaledVector(n, lift);
    p.push(q.x, q.y, q.z); nn.push(n.x, n.y, n.z); t.push(i / nu, 1 - j / nv);
    if (i && j) { const k = j * (nu + 1) + i, w = nu + 1; ix.push(k - w - 1, k - w, k, k - w - 1, k, k - 1); }
  }
  return geo(p, nn, t, ix);
}
export function lens(O, u, y, r, lift = 0.012, h = r, n = 18) {
  const c = O.point(u, y), m = O.normal(u, y), p = [...c.clone().addScaledVector(m, lift + 0.012).toArray()], nn = [...m.toArray()], t = [0.5, 0.5], ix = [];
  for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, q = O.point(u + r * Math.cos(a), y + h * Math.sin(a)).addScaledVector(m, lift); p.push(...q.toArray()); nn.push(...m.toArray()); t.push(0, 0); if (k) ix.push(0, k, k + 1); }
  return geo(p, nn, t, ix);
}
// rounded slab with softened edges, centred on x and z, standing on y = 0
export function slab(w, h, d, r = 0.08, soft = 0.03) {
  const s = new THREE.Shape(), a = w / 2 - soft, b = d / 2 - soft; r = Math.min(r, a, b);
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * soft), bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelSegments: 2, curveSegments: 4 }).rotateX(-HALF).translate(0, soft, 0);
  g.setIndex([...Array(g.attributes.position.count).keys()]); return g;
}
export const rod = (pts, r = 0.02, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), n, r, 6);
const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(HALF); // profile [radius, z], outwards = +z
// Tyre, steel rim and hub. Front wheels carry a proud hub, rear ones (twin tyres) a deep dish.
function wheel(R, rear) {
  const k = R / 0.478, sc = (P) => P.map(([r, z]) => [r * k, z]);
  const tyre = lathe(sc([[0.3, -0.14], [0.45, -0.14], [0.478, -0.1], [0.478, 0.04], [0.472, 0.085], [0.45, 0.125], [0.4, 0.142], [0.33, 0.128], [0.29, 0.085]]), 30);
  const rim = lathe(sc(rear ? [[0.3, 0.095], [0.285, 0.1], [0.27, 0.06], [0.262, -0.07], [0.2, -0.085], [0.13, -0.06], [0.125, 0.0], [0.06, 0.012], [0, 0.012]] : [[0.3, 0.095], [0.285, 0.1], [0.268, 0.07], [0.25, 0.035], [0.2, 0.03], [0.165, 0.062], [0.12, 0.066], [0.115, 0.115], [0.07, 0.128], [0, 0.128]]), 26);
  const bolts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; bolts.push(new THREE.CylinderGeometry(0.014 * k, 0.016 * k, 0.035, 6).rotateX(HALF).translate(0.168 * k * Math.cos(a), 0.168 * k * Math.sin(a), rear ? -0.06 : 0.07)); }
  return { BusRubber: tyre, BusWheel: rim, BusMetal: mergeGeometries(bolts) };
}
const role = (g, name) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.material.name = name; return m; };
// parts: { role: [geometry, ...] }. Returns the scene the vehicle loader expects: one mesh per role plus wheel nodes FL FR (ML MR) RL RR.
export function assemble(O, L, parts, skin) {
  const { s } = O, group = new THREE.Group(), all = { BusTrim: [...L.dark], ...Object.fromEntries(Object.entries(parts).filter(([k]) => k !== 'BusTrim')) };
  all.BusTrim.push(...(parts.BusTrim ?? []));
  const names = s.axles.length === 3 ? ['F', 'M', 'R'] : ['F', 'R'], front = wheel(s.wr, false), rear = wheel(s.wr, true), deep = 0.52;
  const low = Math.asin((s.y0 - s.wr) / s.arch), span = Math.PI - 2 * low; // the wells stop at the skirt
  s.axles.forEach((x, i) => { for (const side of [1, -1]) {
    all.BusTrim.push(flip(new THREE.CylinderGeometry(s.arch, s.arch, deep, 24, 1, true, HALF - low - span, span).rotateX(-HALF).rotateY(Math.PI).translate(x, s.wr, side * (s.hw - deep / 2 - 0.004))), new THREE.CircleGeometry(s.arch, 24, low, span).rotateY(side > 0 ? 0 : Math.PI).translate(x, s.wr, side * (s.hw - deep)));
    const node = new THREE.Group(); node.name = names[i] + (side > 0 ? 'R' : 'L'); node.position.set(x, s.wr, side * (s.hw - 0.17));
    for (const [k, g] of Object.entries(i ? rear : front)) node.add(role(side > 0 ? g : g.clone().rotateY(Math.PI), k));
    group.add(node);
  } });
  const hull = role(L.hull, 'BusHull'); hull.material.userData.skin = skin; group.add(hull);
  for (const [k, g] of Object.entries(all)) if (g.length) group.add(role(mergeGeometries(g.map((q) => { const o = q.index ? q : q.clone().setIndex([...Array(q.attributes.position.count).keys()]); return o; })), k));
  group.updateMatrixWorld(true);
  return group;
}
