import test from 'node:test';
import assert from 'node:assert/strict';
import { skyOf, blendShots, shotFor } from '../js/world/camera.js';
import { OPENING, openingLength, cardText, titleLetters } from '../js/opening.js';
import { readFileSync } from 'node:fs';
import { i18n } from '../js/content.js';

const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

test('the opening crane starts high above the hero shot and lands exactly on it', () => {
  const hero = shotFor('hero', { x: 10, y: 0, z: -5 });
  const sky = skyOf(hero);
  assert.ok(sky.position[1] > hero.position[1] + 100, 'starts well above the shot');
  assert.deepEqual(sky.target, hero.target, 'looks at the same point');
  assert.ok(close(skyOf(hero, 0).position, hero.position), 'rise 0 is the shot itself');
  const end = blendShots(sky, hero, 1);
  assert.ok(close(end.position, hero.position) && end.target.every((v, i) => Math.abs(v - hero.target[i]) < 1e-6), 'no jump at the end');
});

test('opening timings: ~8-9 s first visit with the bell, about half of it returning, no crane with reduced motion', () => {
  const bell = 0.9;
  assert.ok(openingLength(OPENING.first) + bell >= 8 && openingLength(OPENING.first) + bell <= 9);
  assert.ok(openingLength(OPENING.returning) >= 3 && openingLength(OPENING.returning) <= 4.5);
  for (const k of ['first', 'returning']) assert.ok(OPENING[k].card && OPENING[k].card[1] <= OPENING[k].reveal, `${k}: the card shows, and leaves before the picture fades up`);
  assert.equal(OPENING.reduced.crane, 0);
  for (const L of ['en', 'pt']) assert.ok(cardText(i18n[L].ui) && !/[{}]/.test(cardText(i18n[L].ui)), `${L}: no placeholder left in the opening card`);
});

test('the name is the title of the opening: first on the card, then the route line, then the phrase', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<p class="opening-card" aria-hidden="true"><b><\/b><span class="opening-line"><i><\/i><\/span><small><\/small><\/p>/);
  const name = titleLetters(i18n.en.sections.hero.title);
  assert.equal(name.replace(/<[^>]+>/g, ''), 'Samuel Catalano');
  assert.ok(name.includes('--i:-7"') && name.includes('--i:0"') && name.includes('--i:7"'), 'the letters open evenly from the middle one');
});

test('the card stays long enough to read: three seconds on a first visit, two when returning', () => {
  const shown = ({ card }) => card[1] - card[0];
  assert.ok(shown(OPENING.first) >= 3 && shown(OPENING.returning) >= 2);
});
