import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIPS, tipFits } from '../js/onboarding/steps.js';
import { changeKind, createPanelTransition } from '../js/panel-transition.js';

const tip = (id) => TIPS.find((t) => t.id === id);
const here = (section, extra) => ({ section, uiHidden: false, requestHidden: true, ...extra });

test('a section tip is on screen only in its own section', () => {
  assert.equal(tipFits(tip('stack'), here('stack')), true);
  for (const other of ['hero', 'journey', 'articles', 'repos', 'recs', 'contact']) assert.equal(tipFits(tip('stack'), here(other)), false, other);
});

test('tips leave with the interface and with the control they point at', () => {
  assert.equal(tipFits(tip('night'), here('journey')), true);
  assert.equal(tipFits(tip('night'), here('journey', { uiHidden: true })), false);
  assert.equal(tipFits(tip('stopRequest'), here('journey')), false);
  assert.equal(tipFits(tip('stopRequest'), here('journey', { requestHidden: false })), true);
});

test('only a change of section or stop moves', () => {
  assert.equal(changeKind(null, { section: 'hero', i: 0 }), null);
  assert.equal(changeKind({ section: 'journey', i: 2 }, { section: 'journey', i: 2 }), null);
  assert.equal(changeKind({ section: 'journey', i: 2 }, { section: 'journey', i: 5 }), 'stop');
  assert.equal(changeKind({ section: 'journey', i: 2 }, { section: 'stack', i: 15 }), 'section');
});

// A stand-in for the browser: callbacks are run by hand, so the order of a rapid double navigation can be forced.
function fakeDom({ supported = true } = {}) {
  const callbacks = [], skipped = [];
  const panel = { addEventListener() {}, offsetHeight: 100, dataset: {}, classList: { add() {}, remove() {} }, getBoundingClientRect: () => ({ top: 0, bottom: 900 }), animate: () => ({ cancel() {} }) };
  const body = { querySelector: () => null, querySelectorAll: () => [], append() {} };
  if (supported) body.startViewTransition = (cb) => {
    callbacks.push(cb);
    const never = new Promise(() => {});
    return { ready: never, finished: never, updateCallbackDone: never, skipTransition: () => skipped.push(cb) };
  };
  return { panel, body, callbacks, skipped };
}
const env = { wide: () => true, reduced: () => false, hidden: () => false, now: () => 10_000 };
const change = { kind: 'section', from: { i: 0 }, to: { i: 1 }, deliberate: true };

test('a superseded transition never draws over the newer one', () => {
  const dom = fakeDom(), drawn = [];
  const go = createPanelTransition(dom.panel, dom.body, env);
  go(change, () => drawn.push('first'));
  go(change, () => drawn.push('second'));
  dom.callbacks[0]();
  assert.deepEqual(drawn, [], 'the stale callback is inert');
  dom.callbacks[1]();
  assert.deepEqual(drawn, ['second']);
  assert.equal(dom.skipped.length, 1);
});

test('a stop change moves on the live page: no snapshot, with or without the API', () => {
  for (const supported of [true, false]) {
    const dom = fakeDom({ supported }), drawn = [];
    createPanelTransition(dom.panel, dom.body, env)({ ...change, kind: 'stop' }, (o) => drawn.push(o.css));
    assert.deepEqual(drawn, [false]);
    assert.equal(dom.callbacks.length, 0);
  }
});

test('without the API the view is drawn at once and keeps the CSS entry', () => {
  const dom = fakeDom({ supported: false }), drawn = [];
  createPanelTransition(dom.panel, dom.body, env)(change, (o) => drawn.push(o.css));
  assert.deepEqual(drawn, [true]);
});

test('reduced motion, a hidden tab and a plain redraw are instant, with no CSS entry where the API exists', () => {
  for (const [name, e, c] of [['reduced', { ...env, reduced: () => true }, change], ['hidden', { ...env, hidden: () => true }, change], ['redraw', env, null]]) {
    const dom = fakeDom(), drawn = [];
    createPanelTransition(dom.panel, dom.body, e)(c, (o) => drawn.push(o.css));
    assert.deepEqual(drawn, [false], name);
    assert.equal(dom.callbacks.length, 0, name);
  }
});

test('scroll that rushes through stops skips the motion; a click does not', () => {
  const dom = fakeDom();
  let t = 0;
  const go = createPanelTransition(dom.panel, dom.body, { ...env, now: () => t });
  const scroll = { ...change, deliberate: false };
  t = 1000; go(scroll, () => {});
  t = 1100; go(scroll, () => {});
  assert.equal(dom.callbacks.length, 1);
  t = 1150; go(change, () => {});
  assert.equal(dom.callbacks.length, 2);
});

test('moving on from a tool highlight gives the pale marks their colour back; marks that stay pale do not move', () => {
  const play = (stillPale) => {
    const dom = fakeDom(), lit = [];
    let drawn = false;
    const row = (name, pale) => ({ classList: { contains: () => (drawn ? stillPale : pale) }, querySelectorAll: () => [{ animate: () => lit.push(name) }] });
    const rows = [row('uses the tool', false), row('does not', true)];
    dom.body.querySelectorAll = () => rows;
    createPanelTransition(dom.panel, dom.body, env)({ kind: 'stop', deliberate: true }, () => { drawn = true; });
    return lit;
  };
  assert.deepEqual(play(false), ['does not']);
  assert.deepEqual(play(true), []);
});

test('what the transition captured stays in the page, unseen, until it ends (Chrome 156 aborts when it leaves)', async () => {
  const dom = fakeDom(), el = (id) => ({ id, style: {}, remove() { kept = kept.filter((k) => k !== this); } });
  let kept = [], page = { title: el('old title'), board: el('old board') }, end;
  dom.body.querySelector = (sel) => (sel.includes('.led.board') ? page.board : sel.includes('h2') ? page.title : null);
  dom.body.append = (...els) => kept.push(...els);
  dom.body.startViewTransition = (cb) => {
    dom.callbacks.push(cb);
    const never = new Promise(() => {});
    return { ready: never, updateCallbackDone: never, finished: new Promise((done) => { end = done; }), skipTransition() {} };
  };
  const old = page;
  createPanelTransition(dom.panel, dom.body, env)(change, () => { page = { title: el('new title'), board: null }; });
  assert.equal(old.title.style.viewTransitionName, 'panel-title');
  dom.callbacks[0]();
  assert.deepEqual(kept.map((k) => k.id), ['old title', 'old board']);
  for (const k of kept) assert.match(k.style.cssText, /view-transition-name: none.*display: block.*visibility: hidden.*position: absolute/);
  assert.equal(page.title.style.viewTransitionName, 'panel-title', 'the new title carries the name on');
  end(); await new Promise((r) => setImmediate(r));
  assert.deepEqual(kept, []);
});
