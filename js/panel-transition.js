// The panel's one transition coordinator. The panel surface stays live and only changes height; its content (.panel-body) runs an
// element-scoped view transition, so the 3D canvas, the header and the arrival blind are never captured. The navigation state is already
// set when this is called: `draw` only paints it, and the newest call always wins. Without Element.startViewTransition (and below desktop)
// the view is drawn at once with the old CSS entry. Motion itself is in style.css (::view-transition-*).
import { stops } from './content.js';

const RAPID_MS = 240; // scroll that changes the view faster than this is only passing through
const SIZE = { duration: 280, easing: 'cubic-bezier(.22, 1, .36, 1)' }; // the same pace as --vt-move in style.css

export const changeKind = (from, to) => (!from ? null : from.section !== to.section ? 'section' : from.i !== to.i ? 'stop' : null);

export function createPanelTransition(panel, body, env = {}) {
  const {
    wide = () => matchMedia('(min-width: 1024px)').matches,
    reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    hidden = () => document.hidden || document.body.classList.contains('ui-hidden') || document.body.classList.contains('intro-on'),
    now = () => performance.now(),
  } = env;
  let live = null, pending = null, sizing = null, last = -Infinity, named = [];

  const draw = (css) => { const run = pending; pending = null; run?.({ css }); };
  // ---- shared identities: set just before a capture, taken away when the transition ends
  const name = (el, id, group = '') => { if (!el) return; el.style.viewTransitionName = id; el.style.viewTransitionClass = group; named.push(el); };
  const surface = (host, id) => { // an empty box the size of the card or row: CSS draws the outline on the group, so it never stretches
    const el = host.appendChild(Object.assign(document.createElement('i'), { className: 'vt-surface' }));
    el.setAttribute('aria-hidden', 'true'); name(el, id, 'stop-box');
  };
  const clean = () => {
    for (const el of named) { if (el.className === 'vt-surface') el.remove(); else el.style.viewTransitionName = el.style.viewTransitionClass = ''; }
    named = [];
  };
  const shows = (el) => { // a target clipped by the panel would fly in from outside it, so it takes no part
    if (!el) return false;
    const r = el.getBoundingClientRect(), p = panel.getBoundingClientRect();
    return r.height > 0 && r.top >= p.top && r.bottom <= p.bottom;
  };
  // The title carries over between sections (on the profile, with its avatar: the name alone would cross it). Between stops, the card and one timeline row trade places: `row` is the stop the card
  // is about to become (before the redraw) or the one it just was (after it).
  const mark = (kind, row) => {
    if (kind === 'section') { name(body.querySelector(':scope > h2, :scope > .profile-head'), 'panel-title'); return; }
    name(body.querySelector('.stops'), 'stop-list'); // it shifts when the card changes height
    const card = body.querySelector('.current-stop');
    if (card && shows(card.querySelector('h3'))) {
      const { id } = stops[+card.dataset.stop];
      name(card.querySelector('h3'), `stop-name-${id}`, 'stop-name to-card');
      surface(card, `stop-box-${id}`);
      for (const [sel, part] of [['.role', 'role'], ['small', 'meta'], [':scope > p:not(.role)', 'text']]) name(card.querySelector(sel), `stop-${part}`, 'stop-detail');
    }
    const item = body.querySelector(`[data-goto="${row}"]`);
    if (shows(item)) {
      const { id } = stops[row];
      name(item.querySelector('.nm'), `stop-name-${id}`, 'stop-name to-row');
      surface(item, `stop-box-${id}`);
    }
  };
  const settle = () => { clean(); panel.classList.remove('vt-on'); delete panel.dataset.vt; };

  // Captured content cannot be hit while it moves (pointer-events on ::view-transition does not help), so a click then lands on the bare
  // panel: end the motion and hand the click to what is under the pointer.
  let grabbed = false;
  panel.addEventListener('pointerdown', () => { grabbed = !!live; });
  panel.addEventListener('click', (e) => {
    if (!grabbed || (e.target !== panel && e.target !== body)) return;
    grabbed = false;
    live?.skipTransition();
    document.elementFromPoint(e.clientX, e.clientY)?.closest('a, button, summary')?.click();
  });

  // change: null for a plain redraw, else { kind, from: {i}, to: {i}, deliberate }. update({ css }) paints the current state.
  return (change, update) => {
    const rapid = change && !change.deliberate && now() - last < RAPID_MS;
    if (change) last = now();
    const api = typeof body.startViewTransition === 'function' && wide();
    const height = panel.offsetHeight; // mid-resize when interrupted: the next resize starts from what is on screen
    pending = update;
    live?.skipTransition(); live = null;
    settle();
    const instant = () => { sizing?.cancel(); sizing = null; draw(!api); };
    if (!change || rapid || !api || reduced() || hidden()) return instant();
    panel.dataset.vt = change.kind; panel.classList.add('vt-on');
    mark(change.kind, change.to.i);
    let vt;
    try {
      vt = body.startViewTransition(() => {
        if (live !== vt) return; // overtaken: the newer call draws
        sizing?.cancel(); sizing = null;
        clean(); draw(false); mark(change.kind, change.from.i);
        const next = panel.offsetHeight;
        if (next !== height) sizing = panel.animate([{ height: `${height}px` }, { height: `${next}px` }], SIZE);
      });
    } catch { settle(); return instant(); }
    live = vt;
    vt.ready.catch((e) => { if (e.name !== 'AbortError') console.warn(e); }); // AbortError: skipped for a newer one
    vt.updateCallbackDone.catch((e) => console.error(e));
    vt.finished.catch(() => {}).finally(() => { if (live === vt) { live = null; settle(); } });
  };
}
