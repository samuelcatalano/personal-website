// The map plays inside the boarding dialog. Its São Paulo aperture opens onto the live world.
import { i18n } from './content.js';

const titleIn = 3.04, settled = titleIn + .51, hold = 3.5;
const titleOut = settled + hold, move = titleOut + .34;
const full = { titleIn, settled, hold, titleOut, move, reveal: move + .60, fade: .78, crane: 1.68, rise: .12 };
export const OPENING = {
  first: full, returning: full, reduced: { hold, fade: .35, crane: 0, rise: 0 }, skip: .4,
};
export const cardText = copy => copy.opening.card.join(' ');
const ignore = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'];

let boarding;
export function preloadOpening() {
  if (boarding) return;
  const controller = new AbortController();
  const ready = import('./opening-film.js').then(async film => {
    controller.signal.throwIfAborted();
    return { film, assets: await film.prepare(controller.signal) };
  }).catch(() => null);
  boarding = { controller, ready };
}

export function playOpening(root, { kind = 'first', crane = () => {}, onSound = () => {}, onMusic = () => {} } = {}) {
  preloadOpening();
  const load = boarding;
  boarding = null;
  const profile = OPENING[kind];
  const frame = root.querySelector('.opening-frame'), skipButton = root.querySelector('.opening-skip');
  const tagline = root.querySelector('.opening-tagline');
  let copy, film, filmTime = 0, timer, musicTimer, raf, closed = false, skipping = false, music = false;
  let resolveEnd;
  const ended = new Promise(resolve => { resolveEnd = resolve; });
  const inputs = new AbortController();
  const startMusic = () => { if (!music) { music = true; onMusic(); } };
  function paint() {
    copy = i18n[document.documentElement.lang.startsWith('pt') ? 'pt' : 'en'].ui;
    tagline.textContent = cardText(copy);
    skipButton.textContent = copy.opening.skip;
    film?.draw(filmTime, copy);
  }
  function stop() {
    clearTimeout(timer);
    clearTimeout(musicTimer);
    cancelAnimationFrame(raf);
    load.controller.abort();
  }
  function finish() {
    if (closed) return;
    closed = true;
    stop();
    inputs.abort();
    crane(1, profile.rise);
    startMusic();
    film?.dispose();
    skipButton.hidden = true;
    resolveEnd();
  }
  function fade(seconds) {
    root.style.setProperty('--opening-fade', seconds + 's');
    root.classList.add('revealed', 'uncarded');
    timer = setTimeout(finish, seconds * 1000);
  }
  function skip() {
    if (skipping || closed) return;
    skipping = true;
    stop();
    crane(1, profile.rise);
    startMusic();
    onSound(OPENING.skip);
    root.classList.add('skipped');
    fade(OPENING.skip);
  }
  function draw(time) {
    filmTime = time;
    film?.draw(time, copy);
  }
  function animate(from, to, render, next) {
    const start = performance.now();
    function step(now) {
      const time = Math.min(to, from + (now - start) / 1000);
      render(time);
      if (time < to) raf = requestAnimationFrame(step);
      else next();
    }
    raf = requestAnimationFrame(step);
  }
  function start(result) {
    if (skipping || closed) return;
    clearTimeout(timer);
    if (result) {
      try { film = result.film.createFilm(frame, result.assets, full); }
      catch { /* A second WebGL context is optional. Keep the bilingual title and live world. */ }
    }
    root.classList.toggle('opening-fallback', !film);
    root.classList.add('carded');
    const still = kind === 'reduced' || !film;
    crane(still ? 1 : 0, profile.rise);
    if (still) {
      draw(full.settled);
      timer = setTimeout(() => fade(OPENING.reduced.fade), profile.hold * 1000);
      return;
    }
    draw(0);
    animate(0, full.settled, draw, () => {
      // Anchor the hold to the frame which actually painted the settled title.
      timer = setTimeout(() => {
        animate(full.titleOut, full.reveal + full.crane, time => {
          if (time >= full.reveal) {
            root.classList.add('revealed');
            crane((time - full.reveal) / full.crane, full.rise);
          }
          if (film && time < full.reveal + full.fade) draw(time);
          else if (film) {
            root.classList.add('uncarded');
            film.dispose();
            film = null;
          }
        }, finish);
      }, full.hold * 1000);
    });
  }
  root.classList.add('cinema');
  skipButton.hidden = false;
  paint();
  skipButton.setAttribute('aria-describedby', tagline.id);
  skipButton.focus({ preventScroll: true });
  for (const name of ['pointerdown', 'wheel', 'touchstart']) {
    addEventListener(name, skip, { capture: true, passive: true, signal: inputs.signal });
  }
  addEventListener('keydown', event => { if (!ignore.includes(event.key) && !event.repeat) skip(); }, { capture: true, signal: inputs.signal });
  skipButton.addEventListener('click', skip, { signal: inputs.signal });
  root.addEventListener('close', finish, { signal: inputs.signal });
  document.addEventListener('langchange', paint, { signal: inputs.signal });
  onSound(kind === 'reduced' ? .8 : 2);
  musicTimer = setTimeout(startMusic, kind === 'reduced' ? 300 : 1000);
  // Do not leave the ticket on black if a map request stalls.
  timer = setTimeout(() => { load.controller.abort(); start(null); }, 5000);
  load.ready.then(result => { if (!load.controller.signal.aborted) start(result); });
  return ended;
}
