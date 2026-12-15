// The map plays inside the boarding dialog. It ends over São Paulo, where a circle opens on the city's own vehicle.
import { i18n } from './content.js';

// Seconds of film. routes: when each leg is drawn. approach: the move in on the United Kingdom. move: the flight back starts; it is over
// São Paulo at reveal, where a circle opens onto the city, and down at move + descend. The city's own crane lands with the circle (fade),
// so the panel can follow at once.
const fade = 0.75, drawn = [[-2, -1], [-2, -1], [-2, -1]];
const film = (settled, hold, start) => {
  const titleOut = settled + hold, move = titleOut + 0.08;
  return { ...start, titleIn: settled - 0.51, titleAt: [150, 372], settled, hold, titleOut, move, reveal: move + 1.16, descend: 1.45, climb: 0.8, fade, crane: fade, rise: 0.12 };
};
export const OPENING = {
  first: film(2.66, 1.3, { routes: [[0.15, 1.3], [1.45, 1.95], [2, 2.5]], approach: [0.45, 2.1] }),
  // A returning passenger has made this trip: the route is already drawn and the camera is already on its way to the United Kingdom.
  returning: film(1.06, 1.35, { routes: drawn, approach: [-0.9, 0.9] }),
  reduced: { routes: drawn, titleIn: -1, titleAt: [730, 570], titleOut: Infinity, hold: 3.5, move: Infinity, fade: 0.35, crane: 0, rise: 0 },
  skip: 0.4,
};
const words = () => i18n[document.documentElement.lang.startsWith('pt') ? 'pt' : 'en'].ui;
export const cardText = copy => copy.opening.card.join(' ');
const ignore = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'];

let boarding;
// Builds the film ahead: while the visitor reads the ticket (js/main.js), or at the latest when they board.
export function preloadOpening() {
  if (boarding) return;
  const controller = new AbortController();
  const ready = import('./opening-film.js').then((module) => module.buildFilm(controller.signal)).then((film) => {
    try {
      controller.signal.throwIfAborted(); // the visitor left while it was being built
      film.draw(OPENING.first.settled, words(), OPENING.first); // every part once, out of sight: shaders and geometry are ready for the first real frame
      return film;
    } catch { film.dispose(); return null; }
  }).catch(() => null);
  boarding = { controller, ready };
}
export function discardOpening() { // the visitor left the ticket without the film (Skip to CV)
  boarding?.controller.abort();
  boarding?.ready.then((film) => film?.dispose());
  boarding = null;
}

// hero(): where the city's camera sees its vehicle, in window pixels, or null
export function playOpening(root, { kind = 'first', crane = () => {}, hero = () => null, onSound = () => {}, onMusic = () => {} } = {}) {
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
    copy = words();
    tagline.textContent = cardText(copy);
    skipButton.textContent = copy.opening.skip;
    film?.draw(filmTime, copy, profile, hero());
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
    film = null;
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
    fade(OPENING.skip);
  }
  function draw(time) {
    filmTime = time;
    film?.draw(time, copy, profile, hero());
  }
  function animate(from, to, render, next) {
    const start = performance.now();
    function step(now) {
      const time = Math.min(to, from + Math.max(0, now - start) / 1000);
      render(time);
      if (time < to) raf = requestAnimationFrame(step);
      else next();
    }
    raf = requestAnimationFrame(step);
  }
  function start(result) {
    if (skipping || closed) { result?.dispose(); return; }
    clearTimeout(timer);
    film = result; // null without a second WebGL context or the map files: the bilingual title and the live world carry on
    film?.show(frame);
    root.classList.toggle('opening-fallback', !film);
    root.classList.add('carded');
    const still = kind === 'reduced' || !film;
    crane(still ? 1 : 0, profile.rise);
    draw(0);
    if (still) {
      timer = setTimeout(() => fade(OPENING.reduced.fade), (kind === 'returning' ? profile.hold : OPENING.reduced.hold) * 1000);
      return;
    }
    const play = () => animate(0, profile.settled, draw, () => {
      // Anchor the hold to the frame which actually painted the settled title.
      timer = setTimeout(() => {
        animate(profile.titleOut, profile.reveal + profile.fade, time => {
          if (time >= profile.reveal) {
            root.classList.add('revealed');
            crane((time - profile.reveal) / profile.crane, profile.rise);
          }
          draw(time);
        }, finish);
      }, profile.hold * 1000);
    });
    // The first picture can take a tenth of a second to reach the screen. The clock starts once it is there, so the film never opens with a jump.
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(play); });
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
  load.ready.then(result => { if (load.controller.signal.aborted) result?.dispose(); else start(result); });
  return ended;
}
