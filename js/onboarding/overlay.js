// The Passenger Guide's DOM: one tail (.ob-tail) aiming at a real control, one ticket-style card (step, tip or pass). Static copy only (js/content.js), so innerHTML is safe here.
// The root never blocks the page: only the card itself takes pointer events, so the real controls stay clickable.
const GAP = 14, MARGIN = 12;
const MODE_ICON = {
  auto: '<svg viewBox="0 0 40 12" aria-hidden="true" focusable="false"><path d="M2 6h36" /><path d="m33 2 5 4-5 4" /></svg>',
  guided: '<svg viewBox="0 0 40 12" aria-hidden="true" focusable="false"><path d="M2 6h36" stroke-dasharray="5 4" /><circle cx="8" cy="6" r="2.6" /><circle cx="22" cy="6" r="2.6" /><circle cx="36" cy="6" r="2.6" /></svg>',
  manual: '<svg viewBox="0 0 40 12" aria-hidden="true" focusable="false"><path d="M12 3 6 6l6 3M28 3l6 3-6 3" /></svg>',
};
const SCROLL_CUE = `<picture class="intro-scroll-cue ob-mouse" aria-hidden="true"><source media="(prefers-reduced-motion: no-preference)" srcset="assets/ui/mouse-scroll.gif?v=2"><img class="intro-mouse-reference" src="assets/ui/mouse-scroll-spritesheet.png?v=2" width="1960" height="610" alt="" draggable="false"></picture>`;
const rectOf = (selectors) => { // union of the visible targets, clipped to the panel when a target lives inside it
  let r = null;
  const panel = document.getElementById('panel')?.getBoundingClientRect();
  for (const sel of selectors) for (const el of document.querySelectorAll(sel)) {
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    const clip = panel && el.closest('#panel') ? { left: Math.max(b.left, panel.left), top: Math.max(b.top, panel.top), right: Math.min(b.right, panel.right), bottom: Math.min(b.bottom, panel.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    if (clip.right <= clip.left || clip.bottom <= clip.top) continue;
    r = r ? { left: Math.min(r.left, clip.left), top: Math.min(r.top, clip.top), right: Math.max(r.right, clip.right), bottom: Math.max(r.bottom, clip.bottom) } : clip;
  }
  return r;
};
export function createOverlay({ onNext, onBack, onSkip, onTipClose, onPassClose }) {
  const root = document.createElement('div');
  root.className = 'ob'; root.hidden = true;
  root.innerHTML = '<i class="ob-tail" hidden></i><section class="ob-card" tabindex="-1" hidden></section><p class="ob-live sr-only" aria-live="polite"></p>';
  document.body.append(root);
  const tail = root.querySelector('.ob-tail'), card = root.querySelector('.ob-card'), live = root.querySelector('.ob-live');
  let current = null; // what the last show*() asked for, so reposition() can redo the placement
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reposition = () => {
    if (!current) return;
    const r = current.targets?.length ? rectOf(current.targets) : null;
    const big = r && root.dataset.kind === 'tip' && (r.right - r.left) * (r.bottom - r.top) > 24000; // a tip points only at small controls; its card sits beside a large area
    const w = card.offsetWidth, h = card.offsetHeight, vw = innerWidth, vh = innerHeight;
    let x = (vw - w) / 2, y = vh - h - 76; // 'bottom': centered above the hide pill
    if (r) {
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      if (current.place === 'below') { x = cx - w / 2; y = r.bottom + GAP + 6; }
      else if (current.place === 'above') { x = cx - w / 2; y = r.top - h - GAP - 6; }
      else if (current.place === 'top') { x = (vw - w) / 2; y = MARGIN + 6; }
      else if (current.place === 'right') { x = r.right + GAP + 6; y = Math.min(Math.max(cy - h / 2, 84), vh - h - MARGIN); }
    } else if (current.place === 'center') { x = (vw - w) / 2; y = (vh - h) / 2; }
    const cl = Math.min(Math.max(x, MARGIN), vw - w - MARGIN), ct = Math.min(Math.max(y, MARGIN), vh - h - MARGIN);
    card.style.left = `${cl}px`; card.style.top = `${ct}px`;
    // the tail aims from the card's edge at the target's centre; the target itself is never dimmed or outlined
    const side = r && !big && { below: 'up', above: 'down', right: 'left' }[current.place];
    tail.hidden = !side;
    if (side) {
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, clamp = (v, a, b) => Math.min(Math.max(v, a), b);
      const tx = clamp(cx, cl + 22, cl + w - 22) - 8, ty = clamp(cy, ct + 22, ct + h - 22) - 8;
      tail.dataset.side = side;
      Object.assign(tail.style, side === 'left' ? { left: `${cl - 8}px`, top: `${ty}px` } : { left: `${tx}px`, top: side === 'up' ? `${ct - 8}px` : `${ct + h - 8}px` });
    }
  };
  const open = (kind, html, opts, label) => {
    current = opts; root.hidden = false; card.hidden = false;
    card.className = `ob-card ob-${kind.split(' ').join(' ob-')}`; root.dataset.kind = kind.split(' ')[0]; card.innerHTML = html; card.setAttribute('aria-label', label);
    card.classList.remove('in'); void card.offsetWidth; if (!reduced()) card.classList.add('in');
    reposition();
  };
  const pips = (n, step, complete) => Array.from({ length: n }, (_, i) => `<i class="${i < step || (i === step && complete) ? 'on' : i === step ? 'here' : ''}"></i>`).join('');
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ob]'); if (!b) return;
    ({ next: onNext, back: onBack, skip: onSkip, tip: onTipClose, pass: onPassClose })[b.dataset.ob]?.();
  });
  card.addEventListener('keydown', (e) => { // Esc closes the card, except while the interface is hidden: there it belongs to "bring the interface back"
    if (e.key === 'Escape' && !document.body.classList.contains('ui-hidden')) ({ step: onSkip, tip: onTipClose, pass: onPassClose })[root.dataset.kind]?.();
  });
  // the card keeps focus-within pause for tips: hovering or focusing it holds the tip on screen
  card.addEventListener('pointerenter', () => { root.dataset.hold = '1'; });
  card.addEventListener('pointerleave', () => { delete root.dataset.hold; });
  return {
    root, card,
    showStep({ ui, index, total, id, targets, place, complete, hidden, visual, last }) {
      const s = ui.steps[id], body = hidden && s.bodyHidden ? s.bodyHidden : s.body;
      const modes = visual === 'modes' ? `<ul class="ob-modes">${s.modes.map(([k, name, text]) => `<li>${MODE_ICON[k]}<b>${name}</b><span>${text}</span></li>`).join('')}</ul>` : '';
      const compact = hidden && place === 'top'; // interface hidden: a slim line, so the city stays in view
      const cue = visual === 'scroll' ? `<div class="ob-cue">${SCROLL_CUE}<span class="ob-keys"><kbd>←</kbd><kbd>→</kbd></span><span class="ob-cue-text">${s.cue}</span></div>` : '';
      open(compact ? 'step compact' : 'step', `
        <header class="ob-head"><b class="ob-badge">83</b><span class="ob-brand">${ui.brand}</span><span class="ob-pips" aria-hidden="true">${pips(total, index, complete)}</span></header>
        <div class="ob-body"><p class="ob-count">${ui.step.replace('{n}', index + 1).replace('{total}', total)}</p><h2>${s.title}</h2><p>${body}</p>${cue}${modes}
          <p class="ob-done" ${complete ? '' : 'hidden'}><span aria-hidden="true">✓</span> ${ui.done}</p></div>
        <footer class="ob-foot"><button type="button" class="ob-link" data-ob="skip">${ui.skip}</button><span>${index ? `<button type="button" class="ob-btn" data-ob="back">${ui.back}</button>` : ''}<button type="button" class="ob-btn ob-primary${complete ? ' ready' : ''}" data-ob="next">${last ? ui.last : ui.next}</button></span></footer>`,
      { targets, place }, ui.region);
      live.textContent = `${ui.step.replace('{n}', index + 1).replace('{total}', total)}: ${s.title}. ${body}`;
    },
    showTip({ ui, id, targets, place }) {
      const text = ui.tips[id];
      open('tip', `<span class="ob-badge" aria-hidden="true">83</span><p>${text}</p><button type="button" class="ob-x" data-ob="tip" aria-label="${ui.closeTip}">×</button>`, { targets, place }, text);
      live.textContent = text;
    },
    showPass({ ui, stops, cv }) {
      const p = ui.pass;
      open('pass', `<div class="ob-pass-top"><b class="ob-badge">83</b><span class="ob-brand">${p.title}</span></div>
        <div class="ob-pass-body"><p class="ob-stamp" aria-hidden="true">${p.stamp}</p><h2 class="sr-only">${p.stamp}</h2><p>${p.line}</p><p class="ob-route">${p.route.replace('{stops}', stops)}</p><p class="ob-tools">${p.tools}</p></div>
        <footer class="ob-foot"><a class="ob-link" href="${cv}" download>${p.cv}</a><button type="button" class="ob-btn ob-primary ready" data-ob="pass">${p.go}</button></footer>`, { targets: [], place: 'center' }, p.title);
      live.textContent = `${p.title}. ${p.stamp}. ${p.line}`;
    },
    markComplete() { card.querySelector('.ob-done')?.removeAttribute('hidden'); card.querySelector('[data-ob="next"]')?.classList.add('ready'); card.querySelector('.ob-pips')?.classList.add('ok'); },
    hide() { current = null; root.hidden = true; card.hidden = true; tail.hidden = true; card.innerHTML = ''; delete root.dataset.kind; delete root.dataset.hold; },
    reposition,
    get kind() { return root.dataset.kind || ''; },
    get held() { return !!root.dataset.hold || card.contains(document.activeElement); },
    destroy() { root.remove(); },
  };
}
