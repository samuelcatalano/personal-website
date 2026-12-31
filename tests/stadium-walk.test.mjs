import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BODY, COLUMN, FLOORS, HALL, RX, RZ, concourseWalkers, gone, onRing, placeOf } from '../js/world/stadium-walk.js';
import { castCrowd } from '../js/world/crowd-life.js';
import { createBody } from '../js/world/crowd-rig.js';

const walkers = concourseWalkers(), SHOULDER = .14; // half the width of a person in there, in the model's metres

test('everybody in Wembley walks: nobody stands still, turns back or runs', () => {
  assert.ok(walkers.length > 120, `${walkers.length} people`);
  for (const w of walkers) for (let t = 0; t < 120; t += .5) {
    const speed = (gone(w, t + .1) - gone(w, t)) / .1;
    assert.ok(speed > .45 && speed < 1.15, `${speed.toFixed(2)} at ${t} s`);
  }
  assert.ok([1, -1].every((way) => walkers.some((w) => w.way === way)), 'people go both ways');
});

test('they stay between the glass and the inner wall, clear of the columns', () => {
  for (const w of walkers) {
    assert.ok(w.depth - SHOULDER > 0 && w.depth + SHOULDER < HALL, `depth ${w.depth}`);
    assert.ok(Math.abs(w.depth - COLUMN.depth) > SHOULDER + COLUMN.half - .01, `depth ${w.depth} meets the columns`);
  }
});

test('nobody walks through anybody else', () => {
  for (let floor = 0; floor < FLOORS.length; floor++) {
    const here = walkers.filter((w) => w.floor === floor);
    for (let t = 0; t < 900; t += 7.3) {
      const at = here.map((w) => placeOf(w, t));
      for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) {
        const d = Math.hypot(at[i].x - at[j].x, at[i].z - at[j].z);
        assert.ok(d > .26, `floor ${floor}, ${t.toFixed(0)} s: ${d.toFixed(2)} apart`);
      }
    }
  }
});

test('the way round the hall follows the glass at an even pace, facing where it goes', () => {
  for (const depth of [.3, 1.1, 2]) for (let s = 0; s < 100; s += .7) {
    const a = onRing(s, depth), b = onRing(s + .05, depth), step = Math.hypot(b.x - a.x, b.z - a.z);
    assert.ok(Math.abs(step / .05 - 1) < .16, `a step of ${(step / .05).toFixed(2)} at ${s.toFixed(1)}`); // the inner file has the shorter bend
    assert.ok((b.x - a.x) * Math.sin(a.yaw) + (b.z - a.z) * Math.cos(a.yaw) > .99 * step, 'faces the way it goes');
    let glass = Infinity;
    for (let k = 0; k < 2000; k++) { const u = k / 2000 * 2 * Math.PI; glass = Math.min(glass, Math.hypot(RX * Math.cos(u) - a.x, RZ * Math.sin(u) - a.z)); }
    assert.ok(Math.abs(glass - depth) < .03, `${glass.toFixed(2)} from the glass, wanted ${depth}`);
  }
});

test('every head fits under its ceiling', () => {
  const file = readFileSync(new URL('../assets/npc/people/people.bin', import.meta.url)), size = file.readUInt32LE(4), header = JSON.parse(file.subarray(8, 8 + size));
  const people = header.people.map((p) => ({ ...p, body: createBody(p.bind) })), clips = Object.fromEntries(header.clips.map((c) => [c.name, c]));
  const cast = castCrowd(walkers.map((w) => ({ look: { kind: w.kind, speed: w.speed / BODY } })), people, clips);
  cast.forEach((c, i) => {
    const tall = people[c.model].height * c.height * BODY, { room } = FLOORS[walkers[i].floor];
    assert.ok(tall > .7 && tall < room - .1, `${tall.toFixed(2)} under a ceiling of ${room}`);
  });
  assert.ok(new Set(cast.map((c) => c.model)).size > 20, 'many different people');
});
