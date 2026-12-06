import test from 'node:test';
import assert from 'node:assert/strict';
import { burstPlan, PALETTE, MAX_BURSTS, SHOW, RISE } from '../js/world/fireworks-plan.js';

const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647); // Park–Miller: the same plan every run

test('every fireworks plan fits the shader slots, the show length and the stadium band', () => {
  for (const seed of [1, 7, 42, 2024, 99991]) {
    const plan = burstPlan(seeded(seed));
    assert.ok(Array.isArray(plan) && plan.length >= 3 && plan.length <= MAX_BURSTS, `seed ${seed}: ${plan?.length} bursts`);
    plan.forEach((b, i) => {
      assert.ok(b.t >= RISE && b.t <= SHOW, `seed ${seed}: burst ${i} at ${b.t} s`);
      assert.ok(i === 0 || b.t >= plan[i - 1].t, `seed ${seed}: sorted by t`);
      assert.ok(Math.abs(b.x) <= 1 && b.y >= 0 && b.y <= 1, `seed ${seed}: burst ${i} inside the band`);
      assert.ok(Number.isInteger(b.color) && b.color >= 0 && b.color < PALETTE.length, `seed ${seed}: colour ${b.color}`);
    });
  }
});
