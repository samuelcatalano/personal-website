import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { shotFor } from '../js/world/camera.js';
import { FILM, cardText, filmEnd, filmFiles, filmZoom } from '../js/opening.js';
import { LEN, MINI, X0, hoursAt, liveAt, poseAt, weightsAt } from '../tools/opening/clock/timeline.js';
import { CAMERA, REST, WORLD } from '../js/entrance/clock.js';
import { FRAGMENT } from '../js/entrance/painter.js';
import { i18n, stops } from '../js/content.js';
import { createWeather } from '../js/world/weather.js';
import { createMood } from '../js/world/mood.js';
import { LOOKS } from '../js/world/city-looks.js';
import { routePoints } from '../js/world/layout.js';

const near = (a, b, e = 1e-6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < e);
const first = shotFor('hero', { x: MINI[0], y: MINI[1], z: MINI[2] });

// What the film shows and the site can change without touching the film. A difference here means the film is out of date:
// run tools/opening/clock/render.py, look at the result, then copy the new value from the failing test.
const RENDERED = { shot: 'f90102e8af', light: 'ffbdb2f2aa', words: '6b2fc7f12f', clock: 'e1ba606c69' };
const mark = (value) => createHash('sha1').update(JSON.stringify(value, (_, v) => (typeof v === 'number' ? +v.toFixed(3) : v))).digest('hex').slice(0, 10);

test('the film still matches the city it was rendered from: first shot, first light, every word on the dial, and the live clock it opens with', () => {
  assert.deepEqual({
    shot: mark(first), light: mark(LOOKS.entry),
    words: mark([stops.map((s) => s.year).filter((y) => /^\d{4}$/.test(y)), ...['en', 'pt'].map((l) => [i18n[l].ui.cities, i18n[l].ui.opening.card])]),
    clock: mark([FRAGMENT, ...Object.values(WORLD).map((url) => createHash('sha1').update(readFileSync(new URL(`../${url.split('?')[0]}`, import.meta.url))).digest('hex'))]),
  }, RENDERED);
});

test('the film ends standing still on the first shot, so the live city can take over', () => {
  for (const t of [FILM.landed, FILM.seconds]) {
    const pose = poseAt(t);
    assert.ok(near(pose.eye, first.position) && near(pose.target, first.target), `at ${t} s the film stands at ${pose.eye}`);
    assert.deepEqual([pose.fov, pose.curve, pose.title], [FILM.fov, 0, 0], 'flat ground, the site\'s own lens, no title left');
  }
  assert.ok(FILM.landed + FILM.fade <= FILM.seconds, 'the picture is still there while it fades');
});

test('the film starts as the live clock at rest, and the rendered city takes over only while the wheel is already turning', () => {
  const start = poseAt(0); assert.ok(near(start.eye, CAMERA.eye) && near(start.target, CAMERA.target)); assert.deepEqual([start.fov, start.x, start.title], [CAMERA.fov, REST, 0]);
  assert.equal(liveAt(0), 1); assert.equal(liveAt(1.2), 1); assert.equal(liveAt(1.9), 0);
  const speed = (t) => Math.abs(poseAt(t + 1 / 60).x - poseAt(t - 1 / 60).x); assert.ok(speed(.5) < .01 && speed(1.4) > 1.5, `the wheel turns ${speed(1.4).toFixed(1)} m per frame when the change begins`);
});

test('the career is one full turn of the clock, and it comes to rest with the first stop on top', () => {
  const route = routePoints(stops.length), jobs = route.filter((_, i) => /^\d{4}$/.test(stops[i].year));
  assert.ok(route[0].x > X0 && jobs.at(-1).x < X0 + LEN, 'every dated stop has its own place on the rim');
  assert.ok(Math.abs(poseAt(FILM.settled).x - MINI[0]) < .01 && poseAt(FILM.settled).dive < .01, 'at rest, and the camera has barely started down');
  assert.ok(Math.abs(poseAt(0).x - jobs.at(-1).x) < 1, 'it starts from the last job');
});

test('each hour of the day hands over to the next with no dark gap, and the landing is all sunrise', () => {
  for (let x = X0; x < X0 + LEN; x += 3) assert.ok(Math.abs(weightsAt(x).reduce((a, b) => a + b) - 1) < 1e-9, `the light at ${x} adds up to one`);
  assert.deepEqual(weightsAt(700, 1), [1, 0, 0, 0, 0]);
  assert.deepEqual(hoursAt(FILM.landed), ['sunrise']);
  assert.ok(hoursAt(0).includes('night') && hoursAt(0).includes('sunrise'), 'the first picture holds the night and the morning after it');
});

test('there is one film and one still for each language, light enough for the ticket wait', () => {
  for (const lang of ['en', 'pt']) {
    const { film, still } = filmFiles(lang);
    assert.match(film, new RegExp(`-${lang}\\.mp4`)); assert.match(still, new RegExp(`-${lang}\\.webp`));
    const size = (url) => statSync(new URL(`../${url.split('?')[0]}`, import.meta.url)).size / 1e6;
    assert.ok(size(film) < 14, `${film} weighs ${size(film).toFixed(1)} MB`);
    assert.ok(size(still) < .7, `${still} weighs ${size(still).toFixed(2)} MB`);
  }
});

test('a point of the city is in the same place in the film and in the live picture, whatever the shape of the window', () => {
  for (const [w, h] of [[1440, 900], [1920, 1080], [3440, 1440], [1200, 900], [1024, 820]]) {
    const fov = Math.max(40, Math.min(65, Math.atan(.48 / (w / h)) * 360 / Math.PI)), tan = (deg) => Math.tan(deg * Math.PI / 360); // the lens scene.js uses in this window
    const cover = Math.max(w / FILM.ratio, h), inFilm = .2 / tan(FILM.fov) * cover / 2, live = .2 / tan(fov) * filmZoom(w / h, fov) * h / 2; // pixels above the centre
    assert.ok(Math.abs(inFilm - live) < 1e-6, `${w} x ${h}: ${inFilm.toFixed(1)} px in the film, ${live.toFixed(1)} px live`);
  }
});

test('only a visit that starts at the first stop sees the clock come down to its street', () => {
  assert.equal(filmEnd(0), FILM.landed);
  assert.equal(filmEnd(.4), FILM.settled, 'further along the route the film leaves from the clock, not from a street in São Paulo');
  assert.equal(filmEnd(0, true), FILM.settled, 'the film lands at sunrise: with the night theme on, it leaves from the clock too');
});

test('behind the film the journey opens on a clear sunrise, and the weather the visit drew arrives after the first stop', () => {
  const weather = createWeather({ random: () => 0, clearStart: true }), mood = createMood(stops, { weather, reducedMotion: true }), stop = 1 / (stops.length - 1);
  assert.equal(weather.sp.state, 'rain', 'this visit drew rain for São Paulo');
  assert.deepEqual([weather.entry.state, weather.entry.rain, weather.entry.wet], ['clear', 0, 0]);
  assert.equal(mood(0).rain, 0); assert.equal(mood(0).wet, 0);
  assert.equal(mood(3 * stop).rain, weather.sp.rain);
  assert.equal(createWeather({ random: () => 0 }).entry.state, 'rain', 'without the film (phones, tablets) nothing changes');
  assert.equal(createWeather({ override: 'rain', clearStart: true }).entry.state, 'rain', '?weather= still decides everything');
});

test('the two title lines read as one sentence in both languages', () => {
  assert.equal(cardText(i18n.en.ui), 'Every career has a journey');
  assert.equal(cardText(i18n.pt.ui), 'Toda carreira é uma jornada');
});
