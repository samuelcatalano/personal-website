import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// js/world/airliner.js and its sheet of paint, without three.js or a canvas: the shape and where the paint falls on it.
class Geometry {
  attributes = {};
  setAttribute(name, a) { this.attributes[name] = a; return this; }
  setIndex(i) { this.index = i; }
}
class Ball { // stands in for a lamp: one point, at its centre
  translate(...p) { this.attributes = { position: { array: p, count: 1 } }; return this; }
}
const THREE = { BufferGeometry: Geometry, IcosahedronGeometry: Ball, Float32BufferAttribute: class { constructor(array, size) { Object.assign(this, { array, size, count: array.length / size }); } }, Color: class { set(hex) { [this.r, this.g, this.b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); } } };
const context = vm.createContext({ THREE, Math });
for (const file of ['airliner-livery', 'airliner']) vm.runInContext(readFileSync(new URL(`../js/world/${file}.js`, import.meta.url), 'utf8').replace(/^import .*;$/gm, '').replace(/^export (?=const|function)/gm, '').replace(/^const /gm, 'var '), context);
const { geometry, lights } = context.airlinerShape(), P = geometry.attributes.position, N = geometry.attributes.normal, point = (i) => [0, 1, 2].map((q) => P.array[i * 3 + q]);

test('the airliner fits the space the flight was cleared for', () => {
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  for (let i = 0; i < P.count; i++) point(i).forEach((v, q) => { lo[q] = Math.min(lo[q], v); hi[q] = Math.max(hi[q], v); });
  assert.ok(Math.abs(hi[0] - lo[0] - 40) < 0.1, `as long as the A330 before it: ${(hi[0] - lo[0]).toFixed(2)} m`);
  assert.ok(lo[1] > -2.8 && hi[1] < 7.2 && hi[2] < 19.1 && lo[2] > -19.1, `box ${lo.map((v) => v.toFixed(2))} to ${hi.map((v) => v.toFixed(2))}`);
  assert.ok(Math.abs(hi[2] + lo[2]) < 1e-3, 'both wings alike');
});
test('no corner has a zero normal, which bloom would turn into a black block', () => {
  for (let i = 0; i < N.count; i++) assert.ok(Math.hypot(N.array[i * 3], N.array[i * 3 + 1], N.array[i * 3 + 2]) > 0.99, `corner ${i} at ${point(i)}`);
});
test('the paint reads the right way round on both sides', () => {
  const { uv } = context; // letters are drawn left to right on the sheet
  assert.ok(uv('star', 9, 0)[0] > uv('star', 20, 0)[0], 'right side: from the tail to the nose');
  assert.ok(uv('port', 9, 0)[0] < uv('port', 20, 0)[0], 'left side: from the nose to the tail');
  assert.ok(uv('star', 9, 0)[1] !== uv('port', 9, 0)[1], 'each side has its own paint');
  const U = geometry.attributes.uv.array;
  for (let i = 0; i < P.count; i++) assert.ok(U[i * 2] >= 0 && U[i * 2] <= 1 && U[i * 2 + 1] >= 0 && U[i * 2 + 1] <= 1, `corner ${i} is off the sheet`);
});
test('red lamp on the left wingtip, green on the right one', () => {
  const { position: p, color: c } = lights.nav.attributes, at = (i) => [0, 1, 2].map((q) => p.array[i * 3 + q]);
  assert.ok(c.array[0] > c.array[1] && at(0)[2] < 0 && c.array[4] > c.array[3] && at(1)[2] > 0); // z is to the right of the nose
  for (const i of [0, 1]) { let gap = Infinity; for (let k = 0; k < P.count; k++) gap = Math.min(gap, Math.hypot(...point(k).map((v, q) => v - at(i)[q]))); assert.ok(gap < 0.4, `lamp ${i} floats ${gap.toFixed(2)} m from the wing`); }
});
