// The entrance on wide screens is the career clock itself, with the words set on its dial. It turns from the first job to the current one while the city is built;
// then the visitor turns it by hand, and boarding hands the same picture to the opening film. Phones and tablets keep the ticket (js/intro.js).
import { ding, releaseSounds } from '../sound.js';
import { i18n, links, stops } from '../content.js';
import { hasVisited, introState } from '../intro-state.js';
import { DIAL, MINI_X, R, framing, onScreen } from './clock.js';
import { FIRST, dialWords, places } from './career.js';
import { createPull } from './turning.js';

const USUAL = 7300, KEPT = 'entrance-ms'; // how long the city takes, in ms: a usual visit, then what this device took last time
const WORDS = 200, PATIENCE = 2500; // ms: the words are gone before the clock moves; the film does not wait longer than this for it
const FORWARD = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }, SLIDER = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ' ': 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 }; // down goes on along the route, as scrolling does; a slider counts up

export function mountEntrance(root = document.getElementById('intro')) { // before the page's words are painted
  root.querySelector('.intro-card').replaceWith(document.getElementById('entrance').content);
  root.setAttribute('aria-labelledby', 'entrance-name'); root.setAttribute('aria-describedby', 'entrance-role');
  document.querySelector('link[href*="entrance"][media]').media = 'all'; // a window made narrower keeps the screen it opened with
}

// opening({ reduced }): plays the film inside this dialog (js/opening.js) and resolves when it is over
export function createEntrance(root, { onBoard = () => {}, onClose = () => {}, opening = () => Promise.resolve() } = {}) {
  const $ = (selector) => root.querySelector(selector), face = $('.entrance'), canvas = $('.entrance-clock'), slider = $('.entrance-year'), progress = $('.entrance-loading'), announcer = $('.entrance-news');
  const plates = [...face.querySelectorAll('.plate')], motion = matchMedia('(prefers-reduced-motion: reduce)'), pull = createPull(), inputs = new AbortController(), { signal } = inputs;
  let active = false, leaving = false, touched = false, index = 0, said = '', worker = null, began = 0, held = null, keyed = -Infinity, unsubscribe = () => {};
  const lang = () => (document.documentElement.lang.startsWith('pt') ? 'pt' : 'en'), isReady = () => ['ready', 'started'].includes(introState.current.phase), tell = (type, value) => worker?.postMessage({ type, value });
  const size = () => ({ w: face.clientWidth, h: face.clientHeight, ratio: Math.min(2, devicePixelRatio) });

  function paint() {
    const { ui, stops: told } = i18n[lang()], { stage } = introState.current, ready = isReady(), stop = stops[FIRST + index], copy = told[stop.id];
    face.dataset.says = !ready ? 'loading' : touched ? 'stop' : 'hint';
    $('#entrance-stage').textContent = ui.intro.stages[stage] ?? ui.intro.stages.city; progress.setAttribute('aria-valuenow', ready ? 100 : Math.min(99, Math.round(introState.current.progress * .99)));
    $('.entrance-hint span').textContent = matchMedia('(pointer: coarse)').matches ? ui.intro.t_turn : ui.intro.turn;
    const name = copy.company ?? copy.title, role = stop.brand ? copy.role : copy.place; $('.entrance-stop b').textContent = name; $('.entrance-stop span').textContent = role;
    slider.setAttribute('aria-label', ui.intro.routeLabel); slider.setAttribute('aria-disabled', String(!ready)); slider.setAttribute('aria-valuenow', index + 1); slider.setAttribute('aria-valuetext', [stop.year, name, copy.place].join(', '));
    $('.entrance-links').setAttribute('aria-label', ui.intro.direct); const start = $('[data-intro-skip]'); start.textContent = ui.intro.start; start.disabled = !ready; for (const plate of plates) plate.setAttribute('aria-disabled', String(!ready));
    const news = ready ? 'ready' : stage || 'city'; if (said !== news) { said = news; announcer.textContent = ready ? ui.intro.loaded : $('#entrance-stage').textContent; }
  }
  const onLang = () => { said = ''; paint(); worker?.postMessage({ type: 'words', words: dialWords(lang()) }); };

  const still = () => { worker?.terminate(); worker = null; face.dataset.clock = 'still'; }; // no live clock in this browser: the film's first picture stands in for it (css/entrance.css)
  function wind() {
    const fit = () => root.style.setProperty('--u', `${Math.min(face.clientHeight, face.clientWidth / 1.2) / 900}px`); // one pixel of a 1440 x 900 window: everything on the dial is set in it
    fit(); new ResizeObserver(() => { fit(); worker?.postMessage({ type: 'size', size: size() }); }).observe(face);
    let expected = USUAL; try { expected = Math.min(30000, Math.max(2000, Number(localStorage.getItem(KEPT)) || USUAL)); } catch { /* storage blocked */ }
    try {
      worker = new Worker(new URL('./clock.worker.js', import.meta.url), { type: 'module' }); const drawing = canvas.transferControlToOffscreen();
      worker.postMessage({ type: 'init', canvas: drawing, size: size(), words: dialWords(lang()), places, expected, still: motion.matches, base: document.baseURI, font: new URL('assets/fonts/hammersmith-one-latin.woff2', document.baseURI).href }, [drawing]);
    } catch { still(); return; }
    worker.onerror = still;
    worker.onmessage = ({ data }) => {
      if (data.type === 'drawn') { began = performance.now(); face.dataset.clock = 'live'; }
      else if (data.type === 'at') { index = data.index; paint(); }
      else if (data.type === 'left') dismiss({ reveal: true });
      else if (data.type === 'failed') { console.warn('the live clock stopped:', data.why); still(); if (leaving) dismiss({ reveal: true }); }
    };
  }

  // ---- turning the years by hand
  const turn = (type, value) => { if (!active || leaving || !worker || !isReady()) return false; if (!touched) { touched = true; paint(); } tell(type, value); return true; };
  const angle = ({ clientX, clientY }) => { const { w, h } = size(), [x, y] = onScreen([MINI_X, -R, DIAL.z], framing('rest', w, h)), box = face.getBoundingClientRect(); return Math.atan2(clientX - box.left - x, box.top + y - clientY); };
  function listen() {
    root.addEventListener('wheel', (e) => { if (e.ctrlKey) return; e.preventDefault(); const n = pull((Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 34 : 1), e.timeStamp); if (n) turn('step', n); }, { passive: false, signal });
    document.addEventListener('keydown', (e) => { // the keys that scroll turn the clock, and never the page behind it
      if (e.altKey || e.ctrlKey || e.metaKey || (e.key === ' ' && e.target.closest?.('button, a'))) return;
      const n = (e.target === slider ? SLIDER : FORWARD)[e.key], to = { Home: 0, End: places.length - 1 }[e.key]; if (!n && to === undefined) return;
      e.preventDefault(); if (e.repeat && e.timeStamp - keyed < 150) return; // a held key turns at a walking pace
      keyed = e.timeStamp; if (n) turn('step', n); else turn('go', to);
    }, { signal });
    canvas.addEventListener('pointerdown', (e) => { if (e.button || !turn('grab')) return; held = angle(e); canvas.setPointerCapture(e.pointerId); face.classList.add('held'); }, { signal });
    canvas.addEventListener('pointermove', (e) => { if (held === null) return; const now = angle(e), by = Math.atan2(Math.sin(now - held), Math.cos(now - held)); held = now; turn('drag', -by * R); }, { signal });
    for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { if (held === null) return; held = null; face.classList.remove('held'); turn('drop'); }, { signal });
    for (const plate of plates) plate.addEventListener('click', () => board(plate.dataset.onbChoice));
    $('[data-intro-direct]').addEventListener('click', () => { if (leaving) return; dismiss(); document.querySelector('.profile-more')?.setAttribute('open', ''); }); // recruiters: straight to the HTML profile, no waiting for the city
    root.addEventListener('cancel', (e) => { e.preventDefault(); if (isReady() && !leaving) dismiss(); }); // Esc waits for the first renderable scene
    root.addEventListener('close', () => dismiss(), { signal }); // a browser closes a dialog on the second Esc whatever the page says
  }

  function board(choice) {
    if (!active || leaving || !isReady()) return;
    leaving = true; if (choice) root.dataset.choice = choice;
    introState.started(); root.dataset.started = 'true'; document.body.classList.add('journey-started'); face.classList.add('leaving'); onBoard(); ding();
    setTimeout(() => { if (motion.matches || !worker) dismiss({ reveal: true }); else tell('leave'); }, WORDS); setTimeout(() => dismiss({ reveal: true }), PATIENCE);
  }
  function dismiss({ reveal = false } = {}) {
    if (!active) return;
    active = false; unsubscribe(); document.removeEventListener('langchange', onLang);
    const close = () => {
      inputs.abort(); // only now: a visitor who scrolls or presses a key during the film must not move the page behind it
      releaseSounds(); worker?.terminate(); worker = null; canvas.remove(); // the clock gives its share of the graphics card back
      root.close(); document.body.classList.remove('intro-on'); document.body.classList.add('intro-arrive');
      const heading = document.querySelector('#panel :is(h1, h2)'); if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
      onClose();
    };
    if (reveal) opening({ reduced: motion.matches }).then(close); else close();
  }

  return {
    start() {
      active = true; document.body.classList.add('intro-on'); root.showModal(); root.focus({ preventScroll: true }); // the dialog itself: nothing on it can be pressed yet
      try { root.dataset.returning = String(hasVisited(localStorage)); } catch { /* storage blocked */ }
      for (const a of face.querySelectorAll('[data-link]')) a.href = links[a.dataset.link];
      wind(); listen(); document.addEventListener('langchange', onLang); unsubscribe = introState.subscribe(paint);
    },
    ready() {
      introState.ready(); tell('ready');
      if (began) try { localStorage.setItem(KEPT, String(Math.round(performance.now() - began))); } catch { /* storage blocked */ }
      if (active && (document.activeElement === root || document.activeElement === document.body)) plates.find((plate) => plate.offsetParent)?.focus({ preventScroll: true, focusVisible: false }); // keyboard users land on the button that just opened; the ring waits for their first key
    },
    dismiss,
    get active() { return active; },
    get state() { return introState; },
  };
}
