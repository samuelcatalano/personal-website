import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// js/world/bus-shell.js up to the mesh code, without three.js: the map between a measured picture and the unrolled wall.
const source = readFileSync(new URL('../js/world/bus-shell.js', import.meta.url), 'utf8').split('const geo =')[0].replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const context = vm.createContext({ THREE: { Vector3: class { constructor(x, y, z) { Object.assign(this, { x, y, z }); } } } });
vm.runInContext(source, context);
const O = context.outline({ xr: -5.62, xf: 5.6, hw: 1.26, f: [0.5, 0.85], r: [0.42, 0.55], lean: 2.2, nose: [[0.2, -0.06], [1.2, 0], [4.06, -0.34]], tail: [[2.7, 0], [4.06, 0.85]] });

test('what is drawn at a measured point lands on that point of the bus', () => {
  for (const y of [0.4, 1.5, 2.6, 3.3, 4.0]) {
    for (const x of [-4.3, -3.28, -1, 0, 1.62, 2.93, 4.6]) for (const side of ['off', 'kerb']) {
      const p = O.point(O.u(side, x, y), y);
      assert.ok(Math.abs(p.x - x) < 2e-3, `${side} x ${x} at y ${y} landed on ${p.x.toFixed(3)}`);
      assert.equal(Math.sign(p.z), side === 'off' ? 1 : -1);
    }
    for (const z of [-1.1, -0.6, 0, 0.3, 1.0]) for (const end of ['front', 'rear']) {
      const p = O.point(O.u(end, z, y), y);
      assert.ok(Math.abs(p.z - z) < 4e-3, `${end} z ${z} landed on ${p.z.toFixed(3)}`);
      assert.equal(Math.sign(p.x), end === 'front' ? 1 : -1);
    }
  }
});
test('the unrolled wall reads left to right all the way round and closes on itself', () => {
  const u = [O.u('off', 0, 1), O.u('front', 0, 1), O.u('kerb', 0, 1), O.u('rear', 0, 1)];
  assert.deepEqual([...u].sort((a, b) => a - b), u);
  assert.ok(O.u('kerb', -2, 1) > O.u('kerb', 2, 1) && O.u('front', -0.5, 1) > O.u('front', 0.5, 1), 'text on any face is not mirrored');
  const a = O.point(0, 1), b = O.point(O.girth, 1);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-6);
});
