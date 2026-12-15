// The panel's one transition coordinator. The panel surface stays live and only changes height. Between sections its content (.panel-body)
// runs an element-scoped view transition, so the 3D canvas, the header and the arrival blind are never captured. Between stops nothing is
// captured: the "you are here" marker slides along the route line and the card takes its new height. The navigation state is already set
// when this is called: `draw` only paints it, and the newest call always wins. Below desktop the view is drawn at once with the old CSS
// entry, as it is for sections where Element.startViewTransition is missing. The section motion is in style.css (::view-transition-*).

const RAPID_MS = 240; // scroll that changes the view faster than this is only passing through
const SIZE = { duration: 280, easing: 'cubic-bezier(.22, 1, .36, 1)' }; // the same pace as --vt-move in style.css
const TEXT = { duration: 200, easing: SIZE.easing };

export const changeKind = (from, to) => (!from ? null : from.section !== to.section ? 'section' : from.i !== to.i ? 'stop' : null);

export function createPanelTransition(panel, body, env = {}) {
  const {
    wide = () => matchMedia('(min-width: 1024px)').matches,
    reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    hidden = () => document.hidden || document.body.classList.contains('ui-hidden') || document.body.classList.contains('intro-on'),
    now = () => performance.now(),
  } = env;
  let live = null, pending = null, sizing = null, last = -Infinity, named = null, leaving = [];

  const draw = (css) => { const run = pending; pending = null; run?.({ css }); };
  // The title carries over between sections (on the profile, with its avatar: the name alone would cross it). The name is set just before
  // a capture and taken away when the transition ends.
  const mark = () => {
    const el = body.querySelector(':scope > h2, :scope > .profile-head');
    if (el) { el.style.viewTransitionName = 'panel-title'; named = el; }
  };
  const settle = () => {
    if (named) named.style.viewTransitionName = '';
    named = null; panel.classList.remove('vt-on'); delete panel.dataset.vt;
    for (const el of leaving.splice(0)) el.remove();
  };
  // Chrome 156 aborts the whole transition when an element it has captured leaves the page or loses its box, so the old title and board
  // stay behind, unseen and out of the flow, until settle(). display: the board has none outside the profile.
  const keep = (els) => {
    for (const el of els) el.style.cssText = 'view-transition-name: none; display: block; visibility: hidden; position: absolute; top: 0; left: 0';
    body.append(...els); leaving = els;
  };
  const resize = (from) => {
    const next = panel.offsetHeight;
    if (next !== from) sizing = panel.animate([{ height: `${from}px` }, { height: `${next}px` }], SIZE);
  };
  // Between stops, on the live page. `height` is the panel's before the redraw.
  const glide = (height) => {
    const dot = () => body.querySelector('.stops .on .node');
    const was = dot()?.getBoundingClientRect(), card = body.querySelector('.current-stop')?.offsetHeight;
    const rows = () => [...body.querySelectorAll('.stops li')], isPale = (row) => row.classList.contains('dim'), pale = rows().map(isPale);
    draw(false);
    resize(height);
    rows().forEach((row, i) => { // the bus left the stops of a Stack tool: the pale marks regain their colour
      if (pale[i] && !isPale(row)) for (const mark of row.querySelectorAll('.node, .mono')) mark.animate([{ opacity: 0.3, filter: 'grayscale(1)' }, { opacity: 1, filter: 'grayscale(0)' }], SIZE);
    });
    const next = body.querySelector('.current-stop');
    if (!next) return;
    const grown = next.offsetHeight;
    if (card && card !== grown) next.animate([{ height: `${card}px`, overflow: 'clip' }, { height: `${grown}px`, overflow: 'clip' }], SIZE);
    for (const el of next.children) el.animate([{ opacity: 0.25, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], TEXT); // never from blank
    // measured after the card animation starts, so the marker leaves from where it was even while the list is still moving
    const marker = dot(), is = marker?.getBoundingClientRect();
    if (was && is) marker.animate([{ transform: `translate(${was.x - is.x}px, ${was.y - is.y}px)` }, { transform: 'none' }], SIZE);
  };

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

  // change: null for a plain redraw, else { kind, deliberate }. update({ css }) paints the current state.
  return (change, update) => {
    const rapid = change && !change.deliberate && now() - last < RAPID_MS;
    if (change) last = now();
    const api = typeof body.startViewTransition === 'function' && wide();
    const height = panel.offsetHeight; // mid-resize when interrupted: the next resize starts from what is on screen
    pending = update;
    live?.skipTransition(); live = null;
    settle();
    const still = !change || rapid || !wide() || reduced() || hidden();
    sizing?.cancel(); sizing = null;
    if (!still && change.kind === 'stop') return glide(height);
    if (still || !api) return draw(!api);
    panel.dataset.vt = change.kind; panel.classList.add('vt-on');
    mark();
    let vt;
    try {
      vt = body.startViewTransition(() => {
        if (live !== vt) return; // overtaken: the newer call draws
        sizing?.cancel(); sizing = null;
        const captured = [named, body.querySelector('.led.board')].filter(Boolean);
        settle(); panel.dataset.vt = change.kind; panel.classList.add('vt-on');
        draw(false); mark(); keep(captured); resize(height);
      });
    } catch { settle(); return draw(false); }
    live = vt;
    vt.ready.catch((e) => { if (e.name !== 'AbortError') console.warn(e); }); // AbortError: skipped for a newer one
    vt.updateCallbackDone.catch((e) => console.error(e));
    vt.finished.catch(() => {}).finally(() => { if (live === vt) { live = null; settle(); } });
  };
}
