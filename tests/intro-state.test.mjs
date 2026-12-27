import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createIntroState, hasVisited } from '../js/intro-state.js';
import { i18n } from '../js/content.js';

test('loading state publishes monotonic progress and becomes ready and started once', () => {
  const state = createIntroState();
  const seen = [];
  state.subscribe((value) => seen.push(value));
  state.loading('vehicles', 64);
  state.loading('city', 20);
  state.ready();
  state.started();
  assert.deepEqual(seen.map(({ phase }) => phase), ['idle', 'loading', 'loading', 'ready', 'started']);
  assert.equal(seen[2].progress, 64);
  assert.equal(seen[2].stage, 'city');
  assert.equal(state.current.phase, 'started');
});

test('first visit is distinct and storage failures do not prevent the intro', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(hasVisited(storage), false);
  assert.equal(hasVisited(storage), true);
  assert.equal(hasVisited({ getItem() { throw new Error('blocked'); }, setItem() {} }), false);
});

test('loading copy exists in English and Portuguese', () => {
  for (const lang of ['en', 'pt']) {
    assert.match(i18n[lang].ui.intro.loadingProgress, /\{stage\}.*\{percent\}/);
    assert.ok(i18n[lang].ui.intro.firstVisit);
  }
});

test('the city opens for every visitor: no motion setting, device check or button stands in front of it', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.doesNotMatch(read('js/main.js'), /deviceMemory|hardwareConcurrency/);
  for (const path of ['js/main.js', 'js/onboarding/controller.js', 'index.html', 'css/style.css']) assert.doesNotMatch(read(path), /summary-mode|load-experience/, path);
  for (const lang of ['en', 'pt']) assert.equal(i18n[lang].ui.intro.loadExperience, undefined, lang);
});

test('a city that failed stops reporting progress, even when a late asset still arrives', () => {
  const state = createIntroState();
  state.loading('city', 20); state.failed();
  assert.equal(state.current.phase, 'failed');
  state.loading('city', 40);
  assert.equal(state.current.phase, 'failed');
});
