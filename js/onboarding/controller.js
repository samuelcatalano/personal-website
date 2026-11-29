// Route 83 · Passenger Guide. Teaches the site by doing: each step waits for the real action (scroll, click, hide) the app reports.
// It only observes the page (events.js) and draws one ring and one card (overlay.js). Everything is released when the guide ends.
import { i18n, stops, links } from '../content.js';
import { arrivalDing } from '../sound.js';
import { STEPS, TIPS, idle, reduce } from './steps.js';
import { loadState, saveState, parseMode } from './storage.js';
import { watchEvents } from './events.js';
import { createOverlay } from './overlay.js';
const TIP_GAP_MS = 15000, TIP_SHOW_MS = 8000, ADVANCE_MS = 750; // presentation pacing only: a tip stays up this long, a finished step shows its tick this long
const desktop = () => matchMedia('(min-width: 1024px)').matches;
const journeyTotal = stops.filter((s) => s.section === 'journey').length;
const store = () => { try { return localStorage; } catch { return undefined; } };
export function createOnboarding({ search = location.search } = {}) {
  const storage = store();
  // Owner's choice: every reload (Cmd+Shift+R included), on any host, acts as ?onboarding=force, so the boarding choice shows again. An explicit ?onboarding= still wins.
  const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  let saved = loadState(storage, parseMode(search) ?? (reloaded ? 'force' : null)), machine = idle, watcher = null, before = null, advanceTimer = 0, tipTimer = 0, lastTip = 0, tipId = '';
  const persist = (patch = {}) => { saved = { ...saved, ...patch }; saveState(storage, saved); };
  const ui = () => (document.documentElement.lang.startsWith('pt') ? i18n.pt : i18n.en).ui.onboarding;
  const eligible = () => desktop() && !document.body.classList.contains('summary-mode') && !document.body.classList.contains('no-webgl');
  const introOn = () => document.body.classList.contains('intro-on');
  const overlay = createOverlay({
    onNext: () => send({ type: 'next' }), onBack: () => send({ type: 'back' }), onSkip: () => send({ type: 'dismiss' }),
    onTipClose: () => hideTip(), onPassClose: () => { overlay.hide(); restoreFocus(); },
  });
  const restoreFocus = () => {
    const target = before?.isConnected ? before : document.querySelector('#panel :is(h1, h2)');
    if (target) { if (!target.matches('button, a, [tabindex]')) target.tabIndex = -1; target.focus({ preventScroll: true }); }
    before = null;
  };
  const stepTargets = (step) => {
    const hidden = document.body.classList.contains('ui-hidden');
    let t = step.targets;
    if (t.length && !document.querySelector(t.join(','))) t = step.fallback || t;
    return t;
  };
  const paintStep = () => {
    const step = STEPS[machine.step], hidden = document.body.classList.contains('ui-hidden');
    overlay.showStep({ ui: ui(), index: machine.step, total: STEPS.length, id: step.id, targets: stepTargets(step), place: hidden && step.hiddenPlace ? step.hiddenPlace : step.place, complete: machine.complete, hidden, visual: step.visual, last: machine.step === STEPS.length - 1 });
  };
  function send(action) {
    const prev = machine; machine = reduce(machine, action);
    if (machine === prev) return;
    clearTimeout(advanceTimer);
    if (machine.status === 'finished') return finish();
    if (machine.status === 'dismissed') return end('dismissed');
    persist({ status: 'running', step: machine.step });
    if (machine.step !== prev.step || prev.status !== 'running') { watcher?.rebase(); paintStep(); if (STEPS[machine.step].already?.()) send({ type: 'complete' }); return; }
    if (machine.complete && !prev.complete) { overlay.markComplete(); advanceTimer = setTimeout(() => send({ type: 'next' }), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ADVANCE_MS); }
  }
  const onEvent = (name, value) => {
    if (machine.status === 'running') {
      send({ type: 'event', name });
      if (name === 'ui-hidden' || name === 'ui-restored') paintStep(); // the city step swaps its copy and ring while the interface is hidden
      return;
    }
    tipFor(name, value);
  };
  const begin = (step = 0) => {
    if (machine.status === 'running' || introOn() || !eligible()) return;
    hideTip(); before = document.activeElement; watch();
    machine = idle; send({ type: 'begin', step });
    overlay.card.focus({ preventScroll: true });
  };
  const end = (status) => {
    machine = idle; clearTimeout(advanceTimer);
    overlay.hide(); restoreFocus();
    persist({ status, step: 0 }); release();
  };
  const finish = () => {
    persist({ status: 'done', step: 0 }); machine = idle; clearTimeout(advanceTimer);
    overlay.showPass({ ui: ui(), stops: journeyTotal, cv: links.cv }); overlay.card.focus({ preventScroll: true });
    arrivalDing(); // the bell, only when City Sound is on
    release();
  };
  // ---- contextual tips: one at a time, once each, never over the tour, the intro, a dialog or the hidden interface
  const hideTip = () => { clearTimeout(tipTimer); if (overlay.kind === 'tip') overlay.hide(); tipId = ''; };
  const calm = () => !introOn() && !document.querySelector('dialog[open]') && !document.body.classList.contains('ui-hidden') && machine.status !== 'running' && overlay.kind === '';
  function tipFor(name, value) {
    if (!calm() || Date.now() - lastTip < TIP_GAP_MS) return;
    const tip = TIPS.find((t) => !saved.tips.includes(t.id) && [].concat(t.on).includes(name) && (t.min === undefined || value >= t.min));
    if (!tip || (tip.targets.length && !document.querySelector(tip.targets.join(',')))) return;
    lastTip = Date.now(); tipId = tip.id; persist({ tips: [...saved.tips, tip.id] });
    overlay.showTip({ ui: ui(), id: tip.id, targets: tip.targets, place: tip.place });
    const hold = () => { if (tipId !== tip.id) return; if (overlay.held) tipTimer = setTimeout(hold, 2000); else hideTip(); };
    tipTimer = setTimeout(hold, TIP_SHOW_MS);
  }
  // ponytail: one watcher serves the tour and the tips. It stays only while a tip is still unseen, and is removed for good once every tip has shown.
  const watch = () => { watcher ||= watchEvents(onEvent); };
  function release() { if (machine.status !== 'running' && saved.tips.length >= TIPS.length) { watcher?.stop(); watcher = null; } else if (machine.status !== 'running') watch(); }
  addEventListener('resize', () => overlay.reposition());
  const choice = () => document.querySelector('.intro-guide-choice');
  const showChoice = () => { const c = choice(); if (c) c.hidden = !(saved.status === 'new' && eligible()); };
  showChoice(); document.addEventListener('langchange', () => { if (machine.status === 'running') paintStep(); });
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-howto]')) restart(); });
  function restart() { hideTip(); clearTimeout(advanceTimer); machine = idle; overlay.hide(); begin(0); }
  if (['done', 'dismissed', 'explore'].includes(saved.status)) release();
  return {
    // called once the intro has closed after "Start the Journey"
    boarded() {
      if (!eligible()) return;
      if (saved.status === 'running') { begin(saved.step); return; }
      if (saved.status !== 'new') return;
      const pick = document.getElementById('intro')?.dataset.choice;
      if (pick === 'explore') { persist({ status: 'explore' }); release(); } else begin(0);
    },
    restart,
    notify: (name) => onEvent(name), // events only the app knows about (rain starting)
    get status() { return machine.status === 'running' ? 'running' : saved.status; },
  };
}
