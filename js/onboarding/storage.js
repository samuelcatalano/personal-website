// Passenger Guide persistence: one small JSON record, versioned. A broken or blocked storage falls back to a fresh in-memory state.
export const VERSION = 1;
export const KEY = 'samuel-portfolio-onboarding';
export const STATUS = ['new', 'running', 'done', 'dismissed', 'explore'];
export const fresh = () => ({ v: VERSION, status: 'new', step: 0, tips: [] });
// ?onboarding=force (show the choice again) | reset (forget everything) | skip (mark as dismissed)
export const parseMode = (search = '') => { const v = new URLSearchParams(search).get('onboarding'); return ['force', 'reset', 'skip'].includes(v) ? v : null; };
const valid = (s) => s && s.v === VERSION && STATUS.includes(s.status) && Number.isInteger(s.step) && s.step >= 0 && Array.isArray(s.tips);
export function loadState(storage, mode = null) {
  if (mode === 'force' || mode === 'reset') { if (mode === 'reset') try { storage?.removeItem(KEY); } catch { /* storage blocked */ } return fresh(); }
  let state = fresh();
  try { const raw = JSON.parse(storage?.getItem(KEY) ?? 'null'); if (valid(raw)) state = raw; } catch { /* unreadable: start fresh */ }
  return mode === 'skip' ? { ...state, status: 'dismissed' } : state;
}
export function saveState(storage, state) { try { storage?.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ } }
