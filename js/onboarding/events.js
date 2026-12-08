// Turns what the app really does (scroll, clicks, DOM state) into semantic events for the guide. Nothing here changes the page.
// Every listener and observer is collected so stop() removes them all when the guide ends.
export function watchEvents(emit) {
  const off = [], doc = document;
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); off.push(() => target.removeEventListener(type, fn, opts)); };
  const watch = (el, config, fn) => { if (!el) return; const m = new MutationObserver(fn); m.observe(el, config); off.push(() => m.disconnect()); };
  let base = scrollY, hidden = doc.body.classList.contains('ui-hidden');
  const MOVE = 60; // px: below one wheel notch or arrow press (about 100), so one deliberate move counts
  on(window, 'scroll', () => { const d = scrollY - base; if (d >= MOVE) emit('scroll-forward'); else if (d <= -MOVE) emit('scroll-back'); }, { passive: true });
  on(doc, 'click', (e) => { if (e.target.closest?.('[data-goto], [data-next]')) emit('stop-pick'); if (e.target.closest) emit('use', e.target); }, true);
  const panel = doc.getElementById('panel');
  watch(panel, { attributes: true, attributeFilter: ['data-section'] }, () => { const s = panel.dataset.section; emit(`section:${s}`); if (s === 'journey') emit('journey-open'); });
  for (const b of doc.querySelectorAll('[data-auto], [data-quick]')) watch(b, { attributes: true, attributeFilter: ['aria-pressed'] }, () => { if (b.getAttribute('aria-pressed') === 'true') emit('ride-start'); });
  watch(doc.body, { attributes: true, attributeFilter: ['class'] }, () => { const h = doc.body.classList.contains('ui-hidden'); if (h !== hidden) { hidden = h; emit(h ? 'ui-hidden' : 'ui-restored'); } });
  let city = doc.body.dataset.city; // the bus crossing into another city
  watch(doc.body, { attributes: true, attributeFilter: ['data-city'] }, () => { if (doc.body.dataset.city !== city) { city = doc.body.dataset.city; emit(`city:${city}`); } });
  const nav = doc.querySelector('[data-nav="journey"]');
  watch(nav, { childList: true, subtree: true, characterData: true }, () => { const m = /(\d+)\/\d+/.exec(nav.textContent); if (m) emit('progress', +m[1]); });
  const request = doc.getElementById('stop-request');
  watch(request, { attributes: true, attributeFilter: ['hidden'] }, () => emit(request.hidden ? 'request-hidden' : 'request-visible'));
  return { rebase() { base = scrollY; }, stop() { off.forEach((f) => f()); off.length = 0; } };
}
