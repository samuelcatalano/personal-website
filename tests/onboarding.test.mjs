import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadState, saveState, parseMode, fresh, KEY, VERSION } from '../js/onboarding/storage.js';
import { STEPS, TIPS, idle, reduce } from '../js/onboarding/steps.js';
import { i18n } from '../js/content.js';
const mem = (init = {}) => { const d = { ...init }; return { d, getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); }, removeItem: (k) => { delete d[k]; } }; };

test('parseMode accepts only force, reset and skip', () => {
  assert.equal(parseMode('?weather=rain&onboarding=force'), 'force');
  assert.equal(parseMode('?onboarding=reset'), 'reset');
  assert.equal(parseMode('?onboarding=skip'), 'skip');
  assert.equal(parseMode('?onboarding=nope'), null);
  assert.equal(parseMode(''), null);
});
test('storage round-trips, ignores other versions and survives blocked or corrupt storage', () => {
  const s = mem(); saveState(s, { ...fresh(), status: 'running', step: 3, tips: ['night'] });
  assert.deepEqual(loadState(s), { v: VERSION, status: 'running', step: 3, tips: ['night'] });
  assert.equal(loadState(mem({ [KEY]: JSON.stringify({ v: 99, status: 'done', step: 0, tips: [] }) })).status, 'new');
  assert.equal(loadState(mem({ [KEY]: '{oops' })).status, 'new');
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  assert.equal(loadState(blocked).status, 'new'); assert.doesNotThrow(() => saveState(blocked, fresh()));
  assert.equal(loadState(undefined).status, 'new');
});
test('onboarding modes: force ignores storage, reset clears it, skip dismisses', () => {
  const done = { v: VERSION, status: 'done', step: 0, tips: ['stack'] }, s = mem({ [KEY]: JSON.stringify(done) });
  assert.equal(loadState(s).status, 'done');
  assert.equal(loadState(s, 'skip').status, 'dismissed');
  assert.equal(loadState(s, 'force').status, 'new'); assert.ok(s.d[KEY]);
  assert.equal(loadState(s, 'reset').status, 'new'); assert.equal(s.d[KEY], undefined);
});
test('state machine: a step completes only on its own event, then advances, goes back, dismisses and finishes', () => {
  let s = reduce(idle, { type: 'begin' });
  assert.deepEqual(s, { status: 'running', step: 0, complete: false });
  assert.equal(reduce(s, { type: 'event', name: 'ride-start' }), s, 'an unrelated event changes nothing');
  s = reduce(s, { type: 'event', name: 'scroll-forward' }); assert.equal(s.complete, true);
  s = reduce(s, { type: 'next' }); assert.deepEqual(s, { status: 'running', step: 1, complete: false });
  assert.equal(reduce(s, { type: 'back' }).step, 0);
  assert.equal(reduce(reduce(idle, { type: 'begin' }), { type: 'back' }).step, 0, 'cannot go before the first step');
  assert.equal(reduce(s, { type: 'dismiss' }).status, 'dismissed');
  const last = reduce(idle, { type: 'begin', step: STEPS.length - 1 });
  assert.equal(reduce(last, { type: 'next' }).status, 'finished');
  assert.equal(reduce(idle, { type: 'next' }), idle, 'nothing moves while idle');
  assert.equal(reduce(idle, { type: 'begin', step: 99 }).step, STEPS.length - 1, 'a saved step out of range is clamped');
});
test('the guide has at most six steps and every step and tip has copy in both languages', () => {
  assert.equal(STEPS.length, 5);
  for (const lang of ['en', 'pt']) {
    const o = i18n[lang].ui.onboarding;
    for (const st of STEPS) { assert.ok(o.steps[st.id]?.title && o.steps[st.id]?.body, `${lang} step ${st.id}`); }
    for (const t of TIPS) assert.ok(o.tips[t.id], `${lang} tip ${t.id}`);
    assert.ok(i18n[lang].ui.controlHowTo && o.pass.go && o.boardTitle && o.guide && o.explore);
    assert.equal(o.steps.ride.modes.length, 2); assert.ok(o.pass.cv && o.pass.tools);
  }
  assert.deepEqual(Object.keys(i18n.en.ui.onboarding).sort(), Object.keys(i18n.pt.ui.onboarding).sort());
  assert.equal(new Set(TIPS.map((t) => t.id)).size, TIPS.length);
});
test('index.html carries the boarding choice, the Options entry and the stylesheet', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /class="intro-guide-choice" hidden/);
  assert.match(html, /data-onb-choice="guide"/); assert.match(html, /data-onb-choice="explore"/);
  assert.match(html, /data-howto/);
  assert.match(html, /css\/onboarding\.css/);
});
test('the ride options sit on the body of the ticket, not on the stub that holds the boarding choice', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), at = (cls) => html.indexOf(`class="${cls}"`);
  assert.ok(at('intro-map') < at('intro-ride-preview') && at('intro-ride-preview') < at('intro-side'));
  assert.ok(at('intro-guide-choice') > at('intro-side'));
});
