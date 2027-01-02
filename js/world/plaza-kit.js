// Planted beds, café parasols and market stalls of the plazas (desktop). They replace slabs on a stick and bare soil (2027-01-01). Built in metres,
// front +z, and instanced by voxel.js beside the plants: plant-mesh.js scales them to its unit box, so callers pass KIT_SIZE (parks.js) back as width, height, depth.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (i, k) => { const n = Math.sin(i * 91.7 + k * 263.3) * 43758.5453; return n - Math.floor(n); };
const paint = (g, color, x = 0, y = 0, z = 0) => {
  const out = g.index ? g.toNonIndexed() : g, n = out.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  out.deleteAttribute('uv'); out.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return out.translate(x, y, z);
};
const box = (w, h, d, color, x, y, z) => paint(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z);
const rod = (r0, r1, h, n, color, x, y, z) => paint(new THREE.CylinderGeometry(r0, r1, h, n), color, x, y + h / 2, z);

// Two drifts of colour over a green mound: from the air a bed reads as a mass of leaves with patches of bloom.
const BLOOMS = { warm: ['#d8402f', '#f0b429', '#f3ede0'], cool: ['#8d5fc2', '#e07aa8', '#f1e9f2'], sun: ['#f2c230', '#f4f0e4', '#e8842e'] };
function bed(tones) {
  const W = 4.9, D = 1.5, top = (x, z) => (0.16 + 0.07 * Math.sin(x * 2.3) * Math.cos(z * 3.1)) * Math.min(1, (D / 2 - Math.abs(z)) * 5 + 0.25) * Math.min(1, (W / 2 - Math.abs(x)) * 5 + 0.25);
  const mound = new THREE.PlaneGeometry(W, D, 16, 5).rotateX(-Math.PI / 2), p = mound.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, top(p.getX(i), p.getZ(i)));
  mound.computeVertexNormals();
  const parts = [paint(mound, '#3f6a33')];
  for (let i = 0; i < 96; i++) { // leaves
    const x = (rnd(i, 1) - 0.5) * (W - 0.3), z = (rnd(i, 2) - 0.5) * (D - 0.3), h = 0.2 + rnd(i, 3) * 0.16;
    parts.push(paint(new THREE.ConeGeometry(0.11 + rnd(i, 4) * 0.05, h, 4, 1, true).rotateZ((rnd(i, 5) - 0.5) * 0.9).rotateX((rnd(i, 6) - 0.5) * 0.9), new THREE.Color('#4d7d3b').lerp(new THREE.Color('#86a955'), rnd(i, 7)), x, top(x, z) + h * 0.35, z));
  }
  for (let i = 0; i < 84; i++) { // blossoms, in drifts along the bed
    const x = (rnd(i, 11) - 0.5) * (W - 0.4), z = (rnd(i, 12) - 0.5) * (D - 0.4), tone = tones[Math.floor((x / W + 0.5 + (rnd(i, 13) - 0.5) * 0.22) * 4.99 + 5) % 3], r = 0.075 + rnd(i, 14) * 0.045;
    parts.push(paint(new THREE.OctahedronGeometry(r).scale(1, 0.6, 1), tone, x, top(x, z) + 0.24 + rnd(i, 15) * 0.1, z));
  }
  return mergeGeometries(parts.map((g) => { if (!g.attributes.normal) g.computeVertexNormals(); return g; }));
}

function parasol() { // the instance colour tints the canvas; pole, table and stools stay dark under it
  const parts = [rod(0.3, 0.34, 0.08, 10, '#3a3d40', 0, 0, 0), rod(0.035, 0.035, 2.62, 6, '#4a4038', 0, 0.06, 0), rod(0.46, 0.46, 0.04, 14, '#f2ede2', 0, 0.72, 0), rod(0.02, 0.05, 0.14, 6, '#4a4038', 0, 2.68, 0)];
  for (let i = 0; i < 8; i++) { // eight gores, every other one a shade darker, each with its valance
    const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2, R = 1.32, e = 2.2, t = 2.74, P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...P(a1, R, e), ...P(a0, R, e), 0, t, 0, ...P(a0, R, e), ...P(a1, R, e), ...P(a1, R * 1.01, e - 0.2), ...P(a0, R, e), ...P(a1, R * 1.01, e - 0.2), ...P(a0, R * 1.01, e - 0.2)], 3));
    g.computeVertexNormals(); parts.push(paint(g, i % 2 ? '#dcd8d0' : '#ffffff'));
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; parts.push(rod(0.19, 0.19, 0.05, 10, '#8a5a34', Math.cos(a) * 0.86, 0.45, Math.sin(a) * 0.86), rod(0.03, 0.16, 0.45, 6, '#3a3d40', Math.cos(a) * 0.86, 0, Math.sin(a) * 0.86)); }
  return mergeGeometries(parts);
}

const FRUIT = ['#e8842e', '#b8322a', '#7ea83a', '#f0c63a', '#5d3d6e', '#d8d2b0'];
function stall(stripe) {
  const oak = '#9a7448', pale = '#c9a873', parts = [box(3.5, 0.82, 0.95, oak, 0, 0, -0.35), box(3.66, 0.06, 1.1, pale, 0, 0.82, -0.35)];
  for (let i = 0; i < 6; i++) parts.push(box(0.03, 0.7, 0.02, '#6f5232', -1.45 + i * 0.58, 0.06, 0.135)); // plank joints
  for (const x of [-1.85, 1.85]) for (const [z, h] of [[-0.95, 2.72], [0.95, 2.2]]) parts.push(box(0.07, h, 0.07, '#4a4038', x, 0, z));
  for (let i = 0; i < 9; i++) { // striped awning on a slope, its scallops over the customers
    const w = 3.9 / 9, x = -1.95 + (i + 0.5) * w, c = i % 2 ? '#f4efe4' : stripe;
    parts.push(paint(new THREE.BoxGeometry(w, 0.035, 2.2).rotateX(0.255), c, x, 2.5, 0.05), paint(new THREE.CylinderGeometry(w / 2, w / 2, 0.03, 8, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2), c, x, 2.2, 1.12));
  }
  const crate = (x, y, z, tone, k) => {
    parts.push(box(0.6, 0.16, 0.44, pale, x, y, z), box(0.52, 0.02, 0.36, '#5f4a30', x, y + 0.16, z));
    for (let i = 0; i < 9; i++) parts.push(paint(new THREE.IcosahedronGeometry(0.085, 0), tone, x - 0.17 + (i % 3) * 0.17 + (rnd(i, k) - 0.5) * 0.03, y + 0.2 + rnd(i, k + 1) * 0.03, z - 0.12 + Math.floor(i / 3) * 0.12));
  };
  for (let i = 0; i < 5; i++) crate(-1.36 + i * 0.68, 0.88, -0.1, FRUIT[i % FRUIT.length], i * 3);
  crate(-1.1, 0, 0.62, FRUIT[3], 20); crate(1.1, 0, 0.62, FRUIT[0], 24); crate(0.42, 0, 0.66, FRUIT[2], 28);
  return mergeGeometries(parts.map((g) => { if (!g.attributes.normal) g.computeVertexNormals(); return g; }));
}

export const KIT = {
  'bed-warm': () => bed(BLOOMS.warm), 'bed-cool': () => bed(BLOOMS.cool), 'bed-sun': () => bed(BLOOMS.sun), parasol,
  'stall-0': () => stall('#a8322c'), 'stall-1': () => stall('#2f7f83'), 'stall-2': () => stall('#7c3b2c'), 'stall-3': () => stall('#3d6b4a'),
};
