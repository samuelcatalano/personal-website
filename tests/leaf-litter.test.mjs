import { test } from 'node:test';
import assert from 'node:assert/strict';
import { litterSpots } from '../js/world/leaf-litter-spots.js';

const flat = () => 0.1, region = (x) => (x < 0 ? 'sp' : 'london');
test('every tree drops one patch of leaves, always the same one', () => {
  const trees = [{ x: -5, z: 2, crown: 2.4 }, { x: 40, z: -3, crown: 2.8 }];
  const spots = litterSpots(trees, flat, region);
  assert.equal(spots.length, 2);
  assert.deepEqual(spots, litterSpots(trees, flat, region));
  for (const [i, s] of spots.entries()) assert.ok(Math.hypot(s.x - trees[i].x, s.z - trees[i].z) < 0.5 && s.size < trees[i].crown * 1.5, 'under its own crown, clear of the carriageway');
});
test('leaves lie on the highest surface they touch, so a raised lawn does not swallow them', () => {
  const [spot] = litterSpots([{ x: 0, z: 0, crown: 2.4 }], (x) => (x > 0.3 ? 0.16 : 0.1), region);
  assert.ok(spot.y > 0.16 && spot.y < 0.2);
});
test('trees on decks and podiums keep their own floor', () => {
  const [spot] = litterSpots([{ x: 0, z: 0, crown: 2.4, base: 4.2 }], flat, region);
  assert.ok(spot.y > 4.2 && spot.y < 4.25);
});
test('each city has its own colours: ipe petals in Sao Paulo, plane leaves in London', () => {
  const tint = (x) => new Set(litterSpots(Array.from({ length: 40 }, (_, i) => ({ x: x + i * Math.sign(x), z: i, crown: 2.4 })), flat, region).map((s) => s.tint));
  assert.equal([...tint(-10)].filter((c) => tint(10).has(c)).length, 0);
});
test('a patch shrinks rather than spill onto the carriageway', () => {
  const kerb = (x) => (x > 0.7 ? 0 : 0.1); // road from 0.7 m east of the trunk
  for (let z = 0; z < 30; z++) {
    const [s] = litterSpots([{ x: 0, z, crown: 2.8 }], kerb, region);
    assert.ok(s.x + s.size * 0.45 <= 0.7 + 1e-9, `leaves reach ${(s.x + s.size * 0.45).toFixed(2)} m`); // the drawn leaves end at 0.45 of the quad
  }
});
