// The five steps of the Passenger Guide, the contextual tips, and the pure state machine that moves between steps.
// `done` is a semantic event name (see events.js): the step completes only when the app confirms it, never on a timer.
// `targets` are the real controls the spotlight rings; `place` says where the card sits next to them.
export const STEPS = [
  { id: 'move', done: 'scroll-forward', targets: [], place: 'bottom', visual: 'scroll' },
  { id: 'stops', done: 'journey-open', targets: ['[data-nav="journey"]'], place: 'below', already: () => document.getElementById('panel')?.dataset.section === 'journey' },
  { id: 'time', done: 'stop-pick', targets: ['#panel .stops'], place: 'right', fallback: ['[data-nav="journey"]'] },
  { id: 'ride', done: 'ride-start', targets: ['[data-quick]', '[data-auto]'], place: 'below', visual: 'modes' },
  { id: 'city', done: 'ui-restored', targets: ['#ui-restore'], place: 'above', hiddenPlace: 'top' }, // the real "Hide the interface · H" pill; while hidden the card shrinks to a line at the top so the city stays in view
];
// One tip each, shown once, when the visitor first meets the feature. `on` is an event name, or a list of them (and an optional minimum value).
// `section` ties a tip to one panel section; `use` is the control whose click means the visitor no longer needs it.
export const TIPS = [
  { id: 'stopRequest', on: 'request-visible', targets: ['#stop-request'], place: 'above', use: '#stop-request' },
  { id: 'stack', on: 'section:stack', section: 'stack', targets: ['#panel .lines'], place: 'right', use: '#panel [data-tool]' },
  { id: 'writing', on: 'section:articles', section: 'articles', targets: ['#panel .rows'], place: 'right', use: '#panel[data-section="articles"] a[target]' },
  { id: 'code', on: 'section:repos', section: 'repos', targets: ['#panel .rows'], place: 'right', use: '#panel[data-section="repos"] a[target]' },
  { id: 'contact', on: 'section:contact', section: 'contact', targets: ['#panel .reasons'], place: 'right', use: '#panel .reasons a' },
  { id: 'postcard', on: 'progress', min: 3, targets: ['[data-options]'], place: 'below', use: '[data-photo], [data-photo-link]' },
  { id: 'night', on: 'progress', min: 5, targets: ['[data-theme]'], place: 'below', use: '[data-theme]' },
  { id: 'weather', on: ['rain', 'city:gla'], targets: [], place: 'bottom' }, // the first rain in any city explains the odds; arriving in Glasgow is the fallback for a dry ride
  { id: 'lang', on: 'progress', min: 7, targets: ['.controls [data-lang]'], place: 'below', use: '[data-lang]' },
];
// Whether a tip belongs on screen right now. The one rule for showing it and for keeping it there.
export const tipFits = (tip, { section, uiHidden, requestHidden }) => !uiHidden && (!tip.section || tip.section === section) && !(tip.id === 'stopRequest' && requestHidden);
export const idle = { status: 'idle', step: 0, complete: false };
export function reduce(s, a, total = STEPS.length) {
  if (a.type === 'begin') return { status: 'running', step: Math.min(Math.max(a.step ?? 0, 0), total - 1), complete: false };
  if (s.status !== 'running') return s;
  switch (a.type) {
    case 'event': return !s.complete && STEPS[s.step].done === a.name ? { ...s, complete: true } : s;
    case 'complete': return s.complete ? s : { ...s, complete: true };
    case 'next': return s.step + 1 >= total ? { ...s, status: 'finished' } : { status: 'running', step: s.step + 1, complete: false };
    case 'back': return s.step > 0 ? { status: 'running', step: s.step - 1, complete: false } : s;
    case 'dismiss': return { ...s, status: 'dismissed' };
    default: return s;
  }
}
