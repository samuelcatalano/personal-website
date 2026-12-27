import assert from 'node:assert/strict';
import test from 'node:test';
import { stops } from '../js/content.js';
import { swapAt, scotRange } from '../js/world/layout.js';
import { createMood, createNightGoal } from '../js/world/mood.js';
import { createWeather } from '../js/world/weather.js';

const n = stops.length, clearWeather = createWeather({ override: 'clear' }), moodAt = createMood(stops, { weather: clearWeather }), sw = swapAt(stops), [g0, g1] = scotRange(stops), u = 1 / (n - 1);
const snap = (t) => JSON.parse(JSON.stringify(moodAt(t)));
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], sat = (c) => Math.max(...c) - Math.min(...c);

test('clear-weather mood: warm São Paulo, cool return London, blue-hour Glasgow', () => {
  const sp = snap(sw - 3 * u), lon = snap((g1 + 1) / 2), gla = snap((g0 + g1) / 2); // London here is the return leg, which keeps the cool overcast
  assert.deepEqual([sp.rain, lon.rain, gla.rain], [0, 0, 0]);
  assert.ok(sp.light[2] < lon.light[2] && sp.sun > lon.sun, 'SP light is warmer and stronger');
  assert.ok(gla.zen[2] > gla.zen[0] * 2 && gla.hor[2] > gla.hor[0] && gla.light[0] > gla.light[2], 'Glasgow is blue hour with a last warm key');
  assert.ok(gla.fogFar < lon.fogFar && gla.fogNear < lon.fogNear, 'Glasgow keeps the denser fog');
  assert.deepEqual([gla.lit, lon.lit, sp.lit, snap(9 * u).lit], [0.75, 0, 0, 0], 'only the dusk turns the city lights on by day');
  assert.ok(sp.gain[0] > sp.gain[2] && lon.gain[2] > lon.gain[0] && lon.sat < sp.sat, 'warm SP, cool London grade');
  assert.ok(lon.shadow < sp.shadow, 'London softer shadows than SP');
  assert.ok(lum(gla.zen) < lum(lon.zen) + 0.2 && gla.cloudOp > 0);
});

test('outbound London is late afternoon; the return leg keeps the cool look, also in rain', () => {
  const out = snap(9 * u), back = snap(15 * u);
  assert.ok(out.light[0] - out.light[2] > 0.5 && out.fill[2] > out.fill[0], 'gold key against a blue sky fill');
  assert.deepEqual([back.sun, back.sunElev, back.sat, back.gain], [1.15, 17, 0.95, [0.99, 1, 1.03]]);
  const rainy = createMood(stops, { weather: createWeather({ override: 'rain' }) }), copy = (t) => JSON.parse(JSON.stringify(rainy(t)));
  const wetOut = copy(9 * u), wetBack = copy(15 * u);
  assert.ok(wetOut.light[0] > wetOut.light[2] && wetBack.light[0] < wetBack.light[2], 'the rain keeps a gold key outbound only');
  for (const v of [wetOut, wetBack]) for (const c of [v.gain, v.lift, v.light]) assert.ok(c.every((x) => Number.isFinite(x)) && v.gain.every((x) => x > 0.9), 'the rain grade stays valid');
});

test('São Paulo goes from sunrise to a clear morning; nights and phones keep their light', async () => {
  const { PHONE_LOOKS } = await import('../js/world/city-looks.js');
  const dawn = snap(0), morning = snap(3 * u), phone = createMood(stops, { weather: clearWeather, looks: PHONE_LOOKS });
  assert.ok(dawn.sunElev < morning.sunElev && dawn.golden > 0 && morning.golden === 0, 'the sun climbs and loses its sunrise colour');
  assert.ok(morning.hor[2] > morning.hor[0] && dawn.hor[0] > dawn.hor[2], 'peach horizon, then blue');
  assert.deepEqual([dawn.nightElev, morning.nightElev, snap(9 * u).nightElev, snap(15 * u).nightElev], [14, 13, 17, 17]); // the moon key before the day arc
  for (const [t, golden] of [[0, 0.32], [3 * u, 0.32], [9 * u, 0]]) assert.equal(phone(t).golden, golden);
  assert.equal(phone((g0 + g1) / 2).lit, 0);
  assert.equal(phone(1).dark, 0);
});

test('night falls by itself on the way back; the button still decides', () => {
  for (const stop of [13, 14, 15, 16, 17, 18, 19]) assert.equal(snap(stop * u).dark, 1, `stop ${stop} is at night`);
  for (const stop of [0, 4, 7, 9, 11]) assert.equal(snap(stop * u).dark, 0, `stop ${stop} is not`);
  const goal = createNightGoal();
  goal.setTheme('day'); // the saved theme: not a request for day at Wembley
  assert.deepEqual([goal.at(0), goal.at(1)], [0, 1]);
  goal.setTheme('night'); assert.equal(goal.at(1), 1);
  goal.setTheme('day'); assert.deepEqual([goal.at(1), goal.at(0.4)], [0, 0], 'a click inside the dark stretch holds the day');
  goal.at(0); assert.equal(goal.at(1), 1, 'and leaving the stretch gives the night back to the journey');
  goal.setTheme('night'); assert.equal(goal.at(0), 1);
});

test('mood is continuous across every boundary', () => {
  for (const b of [sw, g0, (g0 + g1) / 2, g1]) for (let d = -1; d <= 1; d += 0.01) { // mid-Glasgow is where outbound London hands over to the return leg
    const a = snap(b + d * u), c = snap(b + d * u + 1e-4);
    for (const k of Object.keys(a)) [].concat(a[k]).forEach((v, i) => assert.ok(Math.abs(v - [].concat(c[k])[i]) < 0.01 * Math.max(1, Math.abs(v)), `${k} jumps near ${b}`)); // relative: fog distances are in metres
  }
});

test('output object is reused', () => assert.equal(moodAt(0), moodAt(0.5)));

test('runtime climate transitions ease colour and rain while reduced motion snaps', () => {
  const mixed = { sp: clearWeather.sp, lon: createWeather({ override: 'rain' }).lon, gla: clearWeather.gla };
  const smooth = createMood(stops, { weather: mixed }), instant = createMood(stops, { weather: mixed, reducedMotion: true });
  smooth(0, 0); instant(0, 0);
  const target = createMood(stops, { weather: mixed })(.5);
  const first = smooth(.5, 1 / 60);
  assert.ok(first.rain > 0 && first.rain < target.rain * .1);
  const reference = first;
  for (let i = 0; i < 600; i++) smooth(.5, 1 / 60);
  assert.ok(reference.rain > target.rain * .98);
  assert.deepEqual(instant(.5, 1 / 60), target);
});

test('audio region transitions settle faster than the visual mood', () => {
  const visual = createMood(stops, { weather: clearWeather });
  const audio = createMood(stops, { weather: clearWeather, regionSmoothTime: 0.8 });
  visual(0, 0); audio(0, 0);
  const visualStep = visual(sw, 0.1), audioStep = audio(sw, 0.1);
  assert.ok(audioStep.rl > visualStep.rl, 'London ambience should follow the route sooner');
  assert.ok(Math.abs(audioStep.rs + audioStep.rl + audioStep.rg - 1) < 1e-9, 'city weights stay energy-neutral');
});

test('weather data blends continuously with regional mood', () => {
  for (const b of [sw, g0, g1]) for (let d = -1; d <= 1; d += 0.01) {
    const a = snap(b + d * u), c = snap(b + d * u + 1e-4);
    for (const k of ['cover', 'wet', 'storm', 'fall', 'wind', 'rain']) {
      assert.ok(Number.isFinite(a[k]) && Number.isFinite(c[k]), `${k} is numeric`);
      assert.ok(Math.abs(a[k] - c[k]) < 0.01, `${k} jumps near ${b}`);
    }
  }
});

test('rainy palettes apply at entry and in each city with darker light and shorter fog', () => {
  const rainyMood = createMood(stops, { weather: createWeather({ override: 'rain' }) });
  const places = [0, 2 * u, (sw + g0) / 2, (g0 + g1) / 2];
  for (const t of places) {
    const m = JSON.parse(JSON.stringify(rainyMood(t))), clear = snap(t);
    assert.ok(m.rain > 0 && m.cover === 1 && m.wet === 1);
    assert.ok(m.sun < clear.sun && m.fogFar < clear.fogFar && m.sat <= clear.sat);
  }
  const expectedZen = [0x384d62, 0x384d62, 0x4b5d70, 0x33406a].map((hex) => [hex >> 16, (hex >> 8) & 255, hex & 255].map((v) => v / 255));
  places.forEach((t, i) => assert.deepEqual(JSON.parse(JSON.stringify(rainyMood(t).zen)), expectedZen[i]));
});

test('default mood factories use the same visit weather', () => {
  const a = createMood(stops), b = createMood(stops);
  for (const t of [0, 0.25, 0.5, 0.75, 1]) assert.deepEqual(JSON.parse(JSON.stringify(a(t))), JSON.parse(JSON.stringify(b(t))));
});

test('phones keep the pre-look light: old fog, key and clear-day grade', async () => {
  const { PHONE_LOOKS } = await import('../js/world/city-looks.js');
  const phone = createMood(stops, { weather: clearWeather, looks: PHONE_LOOKS, reducedMotion: true });
  const sp = phone(0.2), near = sp.fogNear, far = sp.fogFar, grade = [sp.sat, sp.contrast, ...sp.gain];
  assert.deepEqual([near, far, sp.sunElev, sp.exposure, sp.clouds, sp.rim], [195, 962, 23, 1, 0, 0]); // 150/740 m x the old fogK 1.3
  assert.deepEqual(grade, [1.08, 1.04, 1.015, 1, 0.98]);
});
