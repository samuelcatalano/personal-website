import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DYES, PARTS, WALKS, IDLES, castCrowd, dyeFor, nativeSpeed, waveClock, waveWeight } from '../js/world/crowd-life.js';
import { crowdPlan } from '../js/world/crowd.js';
import { createBody } from '../js/world/crowd-rig.js';
import { routePoints } from '../js/world/layout.js';
import { stops } from '../js/content.js';

const file = readFileSync(new URL('../assets/npc/people/people.bin', import.meta.url)), size = file.readUInt32LE(4), header = JSON.parse(file.subarray(8, 8 + size));
const people = header.people.map((p) => ({ ...p, body: createBody(p.bind) })), clips = Object.fromEntries(header.clips.map((c) => [c.name, c]));
const plan = crowdPlan(stops, routePoints(stops.length), 1017);
for (const p of plan) p.look.speed *= 1.3; // the desktop pace (scene.js)
const cast = castCrowd(plan, people, clips, (i) => i % 3);

test('every clip the code names is in the pack', () => {
  for (const name of [...Object.values(WALKS).flatMap(Object.keys), ...Object.values(IDLES).flat(), ...Object.values(PARTS).flatMap((p) => Object.values(p).flat())]) assert.ok(clips[name], name);
  for (const p of people) for (const garment of p.wear) assert.ok(DYES[garment], `${p.name}: ${garment}`);
});

test('a person is the same person on every visit', () => assert.deepEqual(castCrowd(plan, people, clips, (i) => i % 3), cast));

test('everybody walks close to the speed their walk was captured at', () => {
  const rates = cast.map((c, i) => plan[i].look.speed / nativeSpeed(clips[c.walk], people[c.model].body, c.width)).sort((a, b) => a - b);
  assert.ok(rates[Math.floor(rates.length * .02)] > .7 && rates[Math.floor(rates.length * .98)] < 1.35, `${rates[0]} to ${rates.at(-1)}`);
  assert.ok(new Set(cast.map((c) => c.walk)).size >= 8, 'neighbours do not march in step');
});

test('kinds, sizes and things carried make sense', () => {
  cast.forEach((c, i) => {
    const kind = people[c.model].kind, wanted = plan[i].look.kind, tall = people[c.model].height * c.height;
    assert.equal(kind === 'woman' || kind === 'girl', wanted === 'woman' || wanted === 'girl', wanted);
    assert.ok(c.child ? tall > 1.15 && tall < 1.5 : tall > 1.6 && tall < 1.98, `${kind} ${tall}`);
    if (c.child) assert.ok(!c.carry && !c.umbrella);
  });
  const share = cast.filter((c) => c.child).length / cast.length;
  assert.ok(share > .06 && share < .18, `children ${share}`);
});

test('two hundred neighbours give well over a hundred looks', () => {
  assert.ok(new Set(cast.slice(0, 200).map((c) => c.model + c.dyes.map((v) => v.toFixed(1)).join())).size > 120);
});

test('cities dress differently: more suits in London, more shorts in São Paulo', () => {
  const count = (name, city) => cast.filter((c, i) => i % 3 === city && people[c.model].name === name).length;
  assert.ok(count('Business_Male_02', 1) > count('Business_Male_02', 0)); assert.ok(count('Male_Adult_01', 0) > count('Male_Adult_01', 2));
});

test('a dye is colour over the cloth\'s own lightness, and nothing when there is no cloth to dye', () => {
  const [r, g, b, on] = dyeFor('#808080', .1); assert.equal(on, 1); assert.ok(Math.abs(r - 2.1586) < 1e-3 && r === g && g === b);
  assert.deepEqual(dyeFor(null, .1), [0, 0, 0, 0]); assert.deepEqual(dyeFor('#808080', 0), [0, 0, 0, 0]);
});

test('nobody starts out beside their own double', () => {
  const at = (i) => ({ x: (i % 40) * 3, z: Math.floor(i / 40) * 5 }), spread = castCrowd(plan, people, clips, () => 1, at); // a square with someone every few metres
  let twins = 0;
  for (let i = 0; i < 400; i++) for (let j = 0; j < i; j++) if (spread[i].model === spread[j].model && !spread[i].child && Math.hypot(at(i).x - at(j).x, at(i).z - at(j).z) < 9) twins++;
  assert.equal(twins, 0);
});

test('a wave at the bus is always finished, comes once per bus, and never snaps', () => {
  const seconds = clips.m_wave_01.frames / clips.m_wave_01.fps, dt = 1 / 60;
  const watch = (until) => { const weights = []; for (let t = 0, g = 0; t < 12; t += dt) { g = waveClock(g, t < until, t < until, dt, seconds); weights.push(waveWeight(g, seconds)); } return weights; };
  const lasts = (weights) => weights.filter((w) => w > 0).length * dt;
  assert.equal(lasts(watch(.6)), 0, 'a passing glance is no wave');
  for (const until of [1, 1.5, 12]) { // walked on early, walked on half way, stayed for the whole visit
    const weights = watch(until);
    assert.ok(Math.abs(lasts(weights) - seconds) < .06, `watched for ${until} s: waved for ${lasts(weights).toFixed(2)} s of ${seconds.toFixed(2)}`);
    for (let i = 1; i < weights.length; i++) assert.ok(Math.abs(weights[i] - weights[i - 1]) < .08);
  }
});
