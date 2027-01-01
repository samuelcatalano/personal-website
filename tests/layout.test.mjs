import { test } from 'node:test';
import assert from 'node:assert/strict';
import { furnitureSpots, ROAD, borderAt, underCover } from '../js/world/layout.js';

test('furnitureSpots: one sign anchor per stop, former plaque clearance only with a brand', () => {
  const curve = { getPointAt: (t) => ({ x: t * 100, z: 0 }), getTangentAt: () => ({ x: 1, z: 0 }) };
  const spots = furnitureSpots([{ brand: {} }, {}, { brand: {} }], curve);
  assert.equal(spots.filter((s) => s.kind === 'sign').length, 3);
  assert.deepEqual(spots.find((s) => s.kind === 'clearance').xz, [7, 11.5]);
  assert.deepEqual(spots.find((s) => s.kind === 'sign' && s.i === 0).xz, [-5, ROAD.furniture]);
});

test('traffic changes at a region border on the side of the passage the player cannot see', () => {
  const arch = { t: 0.5, speed: 1000, back: 6.5, own: 13 }; // 1000 m of road per unit of t
  assert.equal(borderAt(arch, 0.4), 0.5, 'the centre, before the player gets there');
  assert.ok(Math.abs(borderAt(arch, 0.6) - 0.4935) < 1e-12, '6.5 m before it once the player is past');
  assert.ok(Math.abs(borderAt(arch, 0.6, true) - 0.487) < 1e-12, 'further back in the lane nearer the camera');
  assert.ok(underCover(arch, 0.4935, 0.6) && !underCover(arch, 0.5, 0.6), 'and only there is a change allowed in view');
});
