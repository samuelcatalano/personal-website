// The career clock plays inside the boarding dialog: the whole city rolled into one round world, turning back from the last job to the first stop,
// then opening out and landing on the live city's own first shot. It is a film because no visitor's machine could draw it live
// (tools/opening/clock renders it out of this same city). Its first second is drawn by the live clock of the entrance, so it starts without a cut.
import { i18n } from './content.js';

// Seconds. settled: the clock has come to rest, São Paulo on top. landed: the camera stands on the first shot, and the city takes over.
// still: how long the picture stays when the film cannot or should not move. ratio and fov: the frame it was rendered in.
export const FILM = { seconds: 9, settled: 5.3, landed: 8.5, fade: 0.5, still: 3.5, skip: 0.4, wait: 4, stall: 1.5, ratio: 1.6, fov: 40 };
const language = () => (document.documentElement.lang.startsWith('pt') ? 'pt' : 'en');
export const cardText = (ui) => ui.opening.card.join(' ');
export const filmFiles = (lang) => ({ film: `assets/opening/clock-${lang}.mp4?v=4`, still: `assets/opening/clock-${lang}.webp?v=4` }); // the still is used by css/cinema.css and css/entrance.css
// It comes down in São Paulo, at sunrise. A visit that starts further along the route (a link to a stop, a reload) or with the night theme leaves from the clock instead.
export const filmEnd = (progress, night = false) => (progress < 0.01 && !night ? FILM.landed : FILM.settled);
// The film covers the window like a background picture. This much zoom gives the live camera the same framing in a window of any shape.
const reach = (degrees) => Math.tan((degrees * Math.PI) / 360);
export const filmZoom = (aspect, fov) => (reach(fov) / reach(FILM.fov)) * Math.max(1, aspect / FILM.ratio);

let loaded = null; // { lang, video }
export function preloadOpening() { // while the visitor is on the clock; again when the language changes
  const lang = language();
  if (loaded?.lang === lang) return;
  discardOpening();
  loaded = { lang, video: Object.assign(document.createElement('video'), { muted: true, playsInline: true, disablePictureInPicture: true, preload: 'auto', src: filmFiles(lang).film }) };
  document.addEventListener('langchange', preloadOpening);
}
export function discardOpening() { // the visitor left without the film (Skip to CV): stop the download
  document.removeEventListener('langchange', preloadOpening);
  if (loaded) release(loaded.video);
  loaded = null;
}
const release = (video) => { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); };
const modifiers = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'];

// still: no motion, the picture and the title only. end: where the city takes over (filmEnd).
// city('covered' | 'landing' | null): nothing of the city shows; it is about to, framed like the film; it is back beside the panel
export function playOpening(root, { still = false, end = FILM.landed, city = () => {} } = {}) {
  if (!still) preloadOpening();
  const video = still ? null : loaded.video, tagline = root.querySelector('.opening-tagline'), skipButton = root.querySelector('.opening-skip'), inputs = new AbortController();
  document.removeEventListener('langchange', preloadOpening);
  loaded = null;
  return new Promise((resolve) => {
    let timer, raf, closed = false, leaving = false, awake = false, seen = 0, seenAt = performance.now();
    const paint = () => { const ui = i18n[language()].ui; tagline.textContent = cardText(ui); skipButton.textContent = ui.opening.skip; };
    const finish = () => {
      if (closed) return;
      closed = true; clearTimeout(timer); cancelAnimationFrame(raf); inputs.abort();
      if (video) release(video);
      skipButton.hidden = true;
      city(null);
      resolve();
    };
    const wake = () => { if (awake) return; awake = true; city(video && end === FILM.landed ? 'landing' : null); };
    const leave = (seconds) => {
      if (leaving || closed) return;
      leaving = true; clearTimeout(timer); cancelAnimationFrame(raf); wake();
      root.style.setProperty('--opening-fade', `${seconds}s`); root.classList.add('uncarded');
      timer = setTimeout(finish, seconds * 1000);
    };
    const hold = () => { if (leaving || closed) return; cancelAnimationFrame(raf); wake(); root.classList.add('opening-still'); timer = setTimeout(leave, FILM.still * 1000, FILM.fade); };
    const watch = (now) => {
      if (video.currentTime !== seen) { seen = video.currentTime; seenAt = now; }
      if (seen >= end) return leave(FILM.fade);
      if (seen > end - 1) wake(); // a second to draw its first frames before anyone sees them
      const quiet = (now - seenAt) / 1000;
      if (!seen && quiet > FILM.wait) return hold(); // a slow connection gets the picture and the title
      if (seen && quiet > FILM.stall) return leave(FILM.fade);
      raf = requestAnimationFrame(watch);
    };
    const skip = () => leave(FILM.skip);
    paint();
    const byKeyboard = Boolean(document.activeElement?.matches?.(':focus-visible')); // read before the entrance hides with its focused button
    root.classList.add('cinema');
    skipButton.hidden = false; skipButton.setAttribute('aria-describedby', tagline.id); skipButton.focus({ preventScroll: true, focusVisible: byKeyboard }); // no ring for someone who came with the mouse
    const { signal } = inputs;
    for (const name of ['pointerdown', 'wheel', 'touchstart']) addEventListener(name, skip, { capture: true, passive: true, signal });
    addEventListener('keydown', (event) => { if (!modifiers.includes(event.key) && !event.repeat) skip(); }, { capture: true, signal });
    skipButton.addEventListener('click', skip, { signal });
    root.addEventListener('close', finish, { signal });
    document.addEventListener('langchange', paint, { signal });
    if (!video) { hold(); return; }
    city('covered');
    root.querySelector('.opening-frame').append(video);
    video.addEventListener('ended', () => leave(FILM.fade), { signal }); // a hidden tab stops the frame clock, not the film
    raf = requestAnimationFrame(watch); // not after play(): that promise never settles when the film never arrives
    video.play().catch(hold);
  });
}
