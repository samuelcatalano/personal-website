import test from 'node:test';
import assert from 'node:assert/strict';
import { skyOf, blendShots, shotFor } from '../js/world/camera.js';
import { OPENING, cardText } from '../js/opening.js';
import { CITIES, FOV, FRAME, MAP, PIN_TOP, REACH, ROUTES, project, slideAt, viewAt } from '../js/opening-path.js';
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

const length = (profile) => profile.reveal + profile.fade;
test('a first visit tells the whole route in about six seconds; a return visit skips the drawing, not the story', () => {
  const { first, returning, reduced } = OPENING;
  assert.ok(length(first) <= 6, `first visit lasts ${length(first)} s`);
  assert.ok(length(returning) >= 4 && length(returning) <= 5, `return visit lasts ${length(returning)} s`); // two seconds were too short (owner, 2026-12-15)
  assert.ok(returning.routes.every(([, end]) => end <= 0), 'a returning passenger finds the route already drawn');
  assert.deepEqual(viewAt(returning, returning.settled), viewAt(first, first.settled), 'both stop at the same close-up for the title');
  for (const profile of [first, returning]) {
    assert.ok(profile.settled >= profile.routes.at(-1)[1], 'the route is complete when the title settles');
    assert.ok(profile.hold >= 1.2 && profile.titleOut === profile.settled + profile.hold, 'the settled title stays long enough to read');
  }
  for (const profile of [first, returning]) {
    assert.ok(profile.titleOut <= profile.move && profile.move < profile.reveal);
    assert.equal(profile.crane, profile.fade, 'the panel arrives as soon as the circle is open');
  }
  assert.equal(reduced.hold, 3.5);
  assert.equal(reduced.crane, 0);
  assert.equal(reduced.rise, 0);
});

// The film camera, without Three.js: look from target + offset at the target, 37 degrees tall, in the 1280 x 800 frame.
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));
function lens({ target, offset, targetHeight }) {
  const at = [target[0], targetHeight, target[1]], eye = [target[0] + offset[0], offset[1], target[1] + offset[2]];
  const forward = unit(sub(at, eye)), right = unit(cross(forward, [0, 1, 0])), up = cross(right, forward);
  const focal = FRAME.height / 2 / Math.tan((FOV * Math.PI) / 360);
  return {
    screen: ([x, z], y = 0) => { const d = sub([x, y, z], eye), k = focal / dot(d, forward); return [FRAME.width / 2 + dot(d, right) * k, FRAME.height / 2 - dot(d, up) * k]; },
    ground: ([x, y]) => { const d = forward.map((v, i) => v * focal + right[i] * (x - FRAME.width / 2) - up[i] * (y - FRAME.height / 2)); return d[1] < 0 ? [eye[0] - (d[0] * eye[1]) / d[1], eye[2] - (d[2] * eye[1]) / d[1]] : null; },
  };
}
const span = (view) => { const { screen } = lens(view), a = screen(CITIES.ldn), b = screen(CITIES.gla); return Math.hypot(a[0] - b[0], a[1] - b[1]); };

test('the film moves in on the United Kingdom, clear of the title, and ends over São Paulo', () => {
  const { first } = OPENING, close = viewAt(first, first.settled);
  assert.ok(span(close) > 3.5 * span(viewAt(first, 0)), 'London to Glasgow is drawn several times larger than from afar');
  for (const city of ['ldn', 'gla']) {
    const [x, y] = lens(close).screen(CITIES[city]);
    assert.ok(x > 720 && x < 1060 && y > 250 && y < 640, `${city} is in view on wide and narrow screens: ${x}, ${y}`);
  }
  for (const profile of [first, OPENING.returning]) assert.deepEqual(viewAt(profile, 99).target, CITIES.sp);
});

test('the circle opens on the vehicle: São Paulo is already there when it starts', () => {
  for (const profile of [OPENING.first, OPENING.returning]) {
    for (const landing of [[838, 408], [500, 480]]) {
      const [x, y] = lens(viewAt(profile, profile.reveal)).screen(CITIES.sp, PIN_TOP), [dx, dy] = slideAt(profile, profile.reveal, landing);
      assert.ok(Math.hypot(x - dx - landing[0], y - dy - landing[1]) < 4, `São Paulo is at ${x - dx}, ${y - dy}, the vehicle at ${landing}`);
    }
  }
});

// What the window shows of the 1280 x 800 frame: 16:10, 16:9, an ultrawide monitor and an almost square window
const WINDOWS = [[1280, 800], [1280, 720], [1280, 536], [880, 800]];
test('every city and its name stay inside the window, whatever its shape', () => {
  const inside = ([x, y], [w, h], right) => x > 640 - w / 2 + 12 && x + right < 640 + w / 2 && Math.abs(y - 400) < h / 2 - 12;
  for (const shown of WINDOWS) {
    const far = lens(viewAt(OPENING.first, 0, shown)), near = lens(viewAt(OPENING.first, OPENING.first.settled, shown));
    for (const [city, right] of [['sp', 120], ['ldn', 110], ['gla', 12]]) assert.ok(inside(far.screen(CITIES[city]), shown, right), `${city} from afar in ${shown}: ${far.screen(CITIES[city])}`);
    for (const [city, right] of [['ldn', 110], ['gla', 12]]) assert.ok(inside(near.screen(CITIES[city]), shown, right), `${city} up close in ${shown}: ${near.screen(CITIES[city])}`);
  }
});

test('the camera never sees past the edge of the map, wherever the vehicle waits on screen', () => {
  const { width, height } = FRAME, sides = [-1, 0, 1];
  const landings = sides.flatMap((x) => sides.map((y) => [width * (0.5 + x * REACH[0]), height * (0.5 + y * REACH[1])]));
  for (const shown of WINDOWS) {
    const [left, top] = [(width - shown[0]) / 2, (height - shown[1]) / 2], right = width - left, bottom = height - top;
    for (const profile of Object.values(OPENING).filter((p) => p.routes)) {
      for (let t = 0; t <= 7; t += 0.05) {
        const { ground } = lens(viewAt(profile, t, shown));
        for (const landing of landings) {
          const [dx, dy] = slideAt(profile, t, landing);
          for (const [x, y] of [[left, top], [right, top], [left, bottom], [right, bottom]]) {
            const hit = ground([x + dx, y + dy]);
            assert.ok(hit && hit[0] > 0 && hit[1] > 0 && hit[0] < MAP.width && hit[1] < MAP.height, `corner ${x},${y} of ${shown} at ${t.toFixed(2)} s, landing on ${landing}: ${hit}`);
          }
        }
      }
    }
  }
});

test('the route is one smooth line: no elbow, and it stays at sea past Spain', () => {
  const heading = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (const { from, to, points } of ROUTES) {
    assert.deepEqual([points[0], points.at(-1)], [CITIES[from], CITIES[to]]);
    for (let i = 2; i < points.length; i++) assert.ok(Math.abs(heading(points[i - 1], points[i]) - heading(points[i - 2], points[i - 1])) < 0.05);
  }
  const west = project(-9.6, 0)[0], north = project(0, 44)[1], south = project(0, 37)[1];
  for (const [x, y] of ROUTES[0].points) if (y > north && y < south) assert.ok(x < west, 'west of the Spanish and Portuguese coast');
});

test('the two film title lines read as one accessible sentence in both languages', () => {
  assert.equal(cardText(i18n.en.ui), 'Every career has a journey');
  assert.equal(cardText(i18n.pt.ui), 'Toda carreira é uma jornada');
  assert.deepEqual([i18n.en.ui.opening.ocean, i18n.pt.ui.opening.ocean], ['Atlantic Ocean', 'Oceano Atlântico']);
});
