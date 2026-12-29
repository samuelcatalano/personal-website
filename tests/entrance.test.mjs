import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { i18n, stops } from '../js/content.js';
import { FILM } from '../js/opening.js';
import { LEN, MINI_X, R, REST, X0, WORLD, framing, onScreen } from '../js/entrance/clock.js';
import { FIRST, LAST, dialWords, places } from '../js/entrance/career.js';
import { createPull, createTurning, pace } from '../js/entrance/turning.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const FRAME = 1000 / 60, USUAL = 7300;
// plays the clock from `from` to `to` in ms, one screen frame at a time; `on` holds what happens when
function play(turning, from, to, on = {}) {
  const seen = [], due = Object.entries(on).map(([at, f]) => [Number(at), f]);
  for (let now = from; now <= to; now += FRAME) {
    while (due.length && due[0][0] <= now) due.shift()[1]();
    seen.push({ now, ...turning.at(now) });
  }
  return seen;
}
const rested = () => { const t = createTurning({ places, expected: USUAL }); play(t, 0, 4000, { 20: () => t.ready() }); return t; };

test('while the city is built the clock keeps an even pace, and it never says it is there before it is', () => {
  for (let u = 0; u < 12; u += .01) { assert.ok(pace(u + .01) >= pace(u), `it never turns back (${u})`); assert.ok(pace(u) < .95, `the current job is still ahead after ${u} usual loading times`); }
  const steps = [.2, .4, .6, .8].map((u) => pace(u + .01) - pace(u));
  assert.ok(steps.every((s) => Math.abs(s - steps[0]) < 1e-9), 'the same speed until close to the end');
  assert.ok(pace(1) > .85 && pace(1) < .95, `a usual visit is nearly there when the city is ready: ${pace(1)}`);
});

test('when the city is ready the clock runs on to the current job, whether that took a moment or half a minute', () => {
  for (const ready of [40, 2500, 7200, 30000]) {
    const t = createTurning({ places, expected: USUAL }), seen = play(t, 0, ready + 2600, { [ready]: () => t.ready() });
    assert.equal(seen[0].x, places[0], 'it starts from the first job');
    seen.forEach((s, i) => assert.ok(!i || s.x >= seen[i - 1].x - 1e-6, `ready after ${ready} ms: it turned back at ${Math.round(s.now)} ms`));
    const there = seen.find((s) => s.mode === 'free');
    assert.ok(there && there.now - ready < 2300, `ready after ${ready} ms: there ${Math.round(there?.now - ready)} ms later`);
    assert.equal(seen.at(-1).x, REST); assert.equal(seen.at(-1).index, places.length - 1);
  }
});

test('the line is inked up to the hand while loading, and runs to its end instead of jumping there', () => {
  const t = createTurning({ places, expected: USUAL }), loading = play(t, 0, 5000);
  assert.ok(loading.every((s) => Math.abs(s.inked - (s.x - X0)) < 1e-6));
  t.ready(); play(t, 5000, 5100); t.step(1); // the visitor turns it before it has arrived
  const after = play(t, 5100, 6500), biggest = Math.max(...after.slice(1).map((s, i) => s.inked - after[i].inked));
  assert.ok(biggest < .2 * LEN, `no arc is coloured in one frame: ${Math.round(biggest)} of ${Math.round(LEN)}`);
  assert.equal(after.at(-1).inked, LEN);
});

test('one step is one stop, and after the current job comes the first one again', () => {
  const t = rested(), land = () => play(t, 5000, 6500).at(-1);
  t.step(1); const round = land();
  assert.equal(round.index, 0); assert.ok(Math.abs(round.x - (places[0] + LEN)) < .02, 'it goes on in the same direction');
  t.step(-1); assert.equal(land().index, places.length - 1); assert.ok(Math.abs(t.at(6600).x - REST) < .02);
  for (let i = 0; i < places.length; i++) { t.step(1); assert.equal(land().index, i, 'every stop has its turn'); }
  t.go(3); assert.equal(land().index, 3);
});

test('let go of the clock and it comes to rest on a stop', () => {
  const t = rested(); t.grab(); let now = 5000;
  for (let i = 0; i < 20; i++) { t.drag(-14); now += FRAME; t.at(now); } // about 90 degrees back in time
  t.drop(); const end = play(t, now, now + 2000).at(-1);
  assert.ok(places.some((p) => Math.abs(p - end.x) < .02), `it stopped at ${end.x}`); assert.ok(end.index < places.length - 1);
});

test('Start does not wait for the clock: from anywhere it is back on the film\'s first picture within a second', () => {
  for (const where of ['on its way', 'at rest', 'on another stop']) {
    const t = where === 'on its way' ? createTurning({ places, expected: USUAL }) : rested(); let now = 5000;
    if (where === 'on its way') { play(t, 0, 3000); t.ready(); now = 3000; } else if (where === 'on another stop') { t.go(4); play(t, 5000, 6500); now = 6500; }
    t.leave(); const seen = play(t, now, now + 1100), gone = seen.find((s) => s.mode === 'gone');
    assert.ok(gone && gone.now - now < 1050, `${where}: ${Math.round(gone?.now - now)} ms`);
    assert.ok(Math.abs(((gone.x - REST) % LEN + LEN * 1.5) % LEN - LEN / 2) < 1e-6, `${where}: it left from ${gone.x}`);
    assert.ok(seen.every((s, i) => !i || s.out >= seen[i - 1].out) && gone.out === 1, 'the camera moves in with it');
  }
});

test('without motion the clock stands on the current job, and only the line fills', () => {
  const t = createTurning({ places, expected: USUAL, still: true }), seen = play(t, 0, 6000);
  assert.ok(seen.every((s) => s.x === REST)); assert.ok(seen.at(-1).inked > seen[10].inked + 300);
  t.ready(); assert.equal(play(t, 6000, 6060).at(-1).mode, 'free');
  t.step(-1); assert.equal(play(t, 6100, 6140).at(-1).x, places.at(-2), 'a step is a cut');
  t.leave(); assert.equal(play(t, 6200, 6240).at(-1).mode, 'gone');
});

test('one notch of the wheel is one stop; a flick on a trackpad does not spin the clock', () => {
  const stopsOf = (deltas, gap) => { const pull = createPull(); return deltas.reduce((sum, d, i) => sum + pull(d, i * gap), 0); };
  assert.equal(stopsOf([100], 0), 1); assert.equal(stopsOf([-120], 0), -1);
  assert.equal(stopsOf([100, 100, 100], 50), 3, 'three quick notches');
  assert.equal(stopsOf([4], 0), 1, 'the first notch of a Mac mouse is a few pixels');
  const flick = [4, 12, 30, 60, 90, 110, ...Array.from({ length: 60 }, (_, k) => Math.round(104 * .93 ** k))];
  assert.ok(stopsOf(flick, 16) >= 1 && stopsOf(flick, 16) <= 3, `${stopsOf(flick, 16)} stops`);
  assert.equal(stopsOf([0, 0], 16), 0);
});

test('the dial names every year and city of the career once, above their own stops', () => {
  const dated = stops.slice(FIRST, LAST + 1);
  assert.ok(dated.every((s) => /^\d{4}$/.test(s.year)) && places.length === dated.length && Math.abs(places.at(-1) - REST) < 1e-9);
  for (const lang of ['en', 'pt']) {
    const words = dialWords(lang), years = words.filter((w) => /^\d{4}$/.test(w.text)), cities = words.filter((w) => !years.includes(w)), names = i18n[lang].ui.cities;
    assert.deepEqual(years.map((w) => w.text), [...new Set(dated.map((s) => String(s.year)))]);
    assert.deepEqual(cities.map((w) => w.text), [names.sp, names.ldn, names.gla, names.ldn]);
    for (const w of words) assert.ok(w.x > X0 && w.x < X0 + LEN);
    years.sort((a, b) => a.x - b.x).forEach((w, i) => { if (i) assert.ok((w.x - years[i - 1].x) * (R + w.y) / R > w.size * 2.3, `${years[i - 1].text} and ${w.text} do not touch`); });
  }
});

test('at rest the whole clock stands inside the window, and the film takes over in its own framing', () => {
  for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1080], [1280, 640], [1024, 768], [1100, 1300]]) {
    const view = framing('rest', w, h), at = (x, y, z = 75) => onScreen([MINI_X + x, y, z], view);
    const [, tower] = at(0, 74, -10), [left] = at(-R - 6, -R), [right] = at(R + 6, -R), [, axis] = at(0, -R);
    assert.ok(tower > 0 && left > 0 && right < w && axis < h * .9, `${w} x ${h}: tower ${Math.round(tower)}, sides ${Math.round(left)} to ${Math.round(right)}, axis ${Math.round(axis)}`);
    assert.ok(Math.abs(at(0, 0)[0] - w / 2) < 1e-6, 'in the middle');
    const film = framing('film', w, h), cover = Math.max(h, w / FILM.ratio);
    assert.deepEqual([film.x, film.y], [w / 2, h / 2]); assert.ok(Math.abs(film.scale - cover / 2 / Math.tan(19 * Math.PI / 180)) < 1e-9, 'the film covers the window from its centre');
  }
});

test('the three pictures of the world are there, and light enough to arrive before the city', () => {
  const sizes = Object.values(WORLD).map((url) => statSync(new URL(`../${url.split('?')[0]}`, import.meta.url)).size / 1e6);
  assert.equal(sizes.length, 3); assert.ok(sizes.reduce((a, b) => a + b) < 1.6, `${sizes.map((s) => s.toFixed(2)).join(' + ')} MB`);
  assert.match(read('sw.js'), /STATIC = [^\n]*avif/, 'a second visit takes them from the cache');
  assert.match(read('tools/copy-build-assets.mjs'), /'\.avif'/, 'and the optional build carries them');
});

test('the entrance waits in a template, so phones and tablets keep the ticket exactly as it was', () => {
  const html = read('index.html'), template = html.match(/<template id="entrance">([\s\S]*?)<\/template>/)?.[1] ?? '';
  assert.ok(html.indexOf('class="intro-card"') < html.indexOf('<template id="entrance">'), 'the ticket is still the page\'s own markup');
  for (const need of ['role="slider"', 'role="progressbar"', 'aria-live="polite"', 'data-guide-choice hidden', 'data-onb-choice="guide"', 'data-onb-choice="explore"', 'data-intro-skip', 'data-intro-direct', 'data-lang', 'data-link="cv"', 'data-link="linkedin"', 'data-link="github"', 'data-i18n="intro.owner"', 'data-i18n="intro.sub"', 'data-i18n="intro.resume"']) assert.ok(template.includes(need), `${need} is in the entrance`);
  assert.match(html, /<link rel="stylesheet" href="css\/entrance\.css" media="\(min-width: 1024px\)">/);
  for (const lang of ['en', 'pt']) for (const key of ['turn', 't_turn', 'resume']) assert.ok(i18n[lang].ui.intro[key], `intro.${key} in ${lang}`);
});

test('the clock stands on the page from the first paint, and lets go of it once the entrance is open', () => {
  const css = read('css/entrance.css');
  assert.match(css, /--first-look: url\(data:image\/webp;base64,[\w+/=]{1000,16000}\)/, 'run tools/opening/clock/first_look.py');
  assert.match(css, /@media \(scripting: enabled\) \{ html:not\(\[data-booted\]\) body::after \{[^}]*animation: page-out 0s 8s forwards/, 'without scripts there is no cover, and a page whose scripts failed comes out by itself');
  assert.ok(read('js/main.js').includes("document.documentElement.dataset.booted = ''"), 'the page uncovers itself');
});
