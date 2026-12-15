import { test } from 'node:test';
import assert from 'node:assert/strict';
import { i18n, stops } from '../js/content.js';
import { routeStrip } from '../js/ui.js';
import { createTicketShow } from '../js/return-ticket.js';

// A stand-in for the panel: each part records its classes, and the test decides when a part is in view and when its motion ends.
function fakeTicket() {
  const lit = { strip: 14, passport: 3 }; // visited stops and stamped cities on the ticket
  const part = (name) => {
    const classes = new Set(), ends = [];
    return {
      classes, finish: () => ends.splice(0).forEach((end) => end()),
      classList: { add: (c) => classes.add(c), replace: (a, b) => classes.delete(a) && classes.add(b) },
      querySelectorAll: () => ({ length: lit[name] }),
      getAnimations: () => [{ finished: new Promise((end) => ends.push(end)) }],
    };
  };
  const dom = { lit, redraw() { this.strip = part('strip'); this.passport = part('passport'); } };
  dom.redraw();
  const body = { querySelector: (sel) => (sel.endsWith('.route-strip') ? dom.strip : dom.passport) };
  const watching = [];
  class Observer {
    constructor(callback) { this.callback = callback; }
    observe(el) { this.el = el; watching.push(this); }
    disconnect() { const i = watching.indexOf(this); if (i >= 0) watching.splice(i, 1); }
  }
  const show = createTicketShow({}, body, Observer);
  const see = (el) => watching.filter((o) => o.el === el).forEach((o) => o.callback([{ isIntersecting: true }]));
  return { dom, show, see, watching };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test('the ticket waits for the bus to stop, then plays the route before the stamps', async () => {
  const { dom, show, see, watching } = fakeTicket();
  show.mount();
  assert.deepEqual([...dom.strip.classes, ...dom.passport.classes], ['wait', 'wait']);
  assert.equal(watching.length, 0, 'nothing is watched while the bus is still on its way');
  show.dock();
  see(dom.passport);
  assert.ok(dom.passport.classes.has('wait'), 'the stamps never go first');
  see(dom.strip);
  assert.deepEqual([...dom.strip.classes], ['play']);
  assert.ok(dom.passport.classes.has('wait'));
  dom.strip.finish(); await tick();
  see(dom.passport);
  assert.deepEqual([...dom.passport.classes], ['play']);
});

test('a redraw never replays a part, and a part not seen yet still plays', async () => {
  const { dom, show, see } = fakeTicket();
  show.mount(); show.dock(); see(dom.strip);
  dom.redraw(); show.mount(); // the language changed while the route was lighting up
  assert.equal(dom.strip.classes.size, 0, 'already played: drawn finished');
  assert.ok(dom.passport.classes.has('wait'));
  see(dom.passport);
  assert.deepEqual([...dom.passport.classes], ['play']);
  dom.redraw(); show.mount();
  assert.equal(dom.strip.classes.size + dom.passport.classes.size, 0);
});

test('a visitor who jumps straight to the end still gets the show after riding the route', () => {
  const { dom, show, see, watching } = fakeTicket();
  Object.assign(dom.lit, { strip: 0, passport: 0 });
  show.mount(); show.dock();
  assert.equal(dom.strip.classes.size + dom.passport.classes.size, 0, 'nothing to light up: nothing waits');
  assert.equal(watching.length, 0);
  Object.assign(dom.lit, { strip: 5, passport: 1 }); dom.redraw(); show.mount(); see(dom.strip);
  assert.deepEqual([...dom.strip.classes], ['play']);
  dom.strip = dom.passport = null; show.mount(); // off to another section, for more stops
  dom.lit.strip = 14; dom.redraw(); show.mount();
  assert.ok(dom.strip.classes.has('wait'));
  assert.equal(watching.length, 0, 'it waits for the bus again');
  show.dock(); see(dom.strip);
  assert.deepEqual([...dom.strip.classes], ['play']);
});

test('a late report from a replaced observer does not skip the stamps', () => {
  const { dom, show, watching } = fakeTicket();
  show.mount(); show.dock();
  const stale = watching[0];
  show.dock();
  stale.callback([{ isIntersecting: true }]);
  assert.ok(dom.strip.classes.has('wait'));
});

test('starting the route again lets the ticket play again, once the bus is back', () => {
  const { dom, show, see, watching } = fakeTicket();
  show.mount(); show.dock(); see(dom.strip);
  show.reset(); dom.redraw(); show.mount();
  assert.ok(dom.strip.classes.has('wait'));
  assert.equal(watching.length, 0);
  show.dock(); see(dom.strip);
  assert.deepEqual([...dom.strip.classes], ['play']);
});

test('the route strip numbers its stops in order, so the line can run through them', () => {
  const strip = routeStrip(i18n.en, { seen: new Set() });
  const order = [...strip.matchAll(/--i:(\d+)/g)].map((m) => +m[1]);
  assert.deepEqual(order, stops.filter((s) => s.section === 'journey').map((_, i) => i));
});
