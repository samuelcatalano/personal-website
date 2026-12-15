import test from 'node:test';
import assert from 'node:assert/strict';
import { skyOf, blendShots, shotFor } from '../js/world/camera.js';
import { OPENING, cardText } from '../js/opening.js';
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

test('both visits finish drawing the route and hold the settled title before descending to São Paulo', () => {
  for (const profile of [OPENING.first, OPENING.returning]) {
    assert.ok(profile.titleIn < profile.settled);
    assert.equal(profile.hold, 3.5);
    assert.equal(profile.titleOut, profile.settled + profile.hold);
    assert.ok(profile.move > profile.titleOut);
    assert.ok(profile.reveal > profile.move);
    assert.ok(profile.fade > 0 && profile.crane > profile.fade);
  }
  assert.equal(OPENING.reduced.hold, 3.5);
  assert.equal(OPENING.reduced.crane, 0);
  assert.equal(OPENING.reduced.rise, 0);
});

test('the two film title lines read as one accessible sentence in both languages', () => {
  assert.equal(cardText(i18n.en.ui), 'Every career has a journey');
  assert.equal(cardText(i18n.pt.ui), 'Toda carreira é uma jornada');
});
