// The opening, after Start the Journey (desktop): the ticket's doors open, the blurred city behind it dims to black, the city fades in by ear, a title card,
// then the picture fades up while the camera cranes down from the sky to the hero shot. It plays inside the intro dialog, so the
// site stays behind body.intro-on (panel, passport stamp, Passenger Guide) until it ends. Any click, key, wheel or touch skips it.
import { i18n, stops } from './content.js';

// Seconds from the moment the doors open (Start + the 0.9 s bell before it). Tune here.
//   sound: city fade-in on black · music: score starts · card: [in, out] of the title card · reveal: picture starts to fade up
//   fade: how long the fade from black takes · crane: how long the camera takes to come down (from reveal) · rise: crane height, 0..1
export const OPENING = {
  first: { sound: 1.6, music: 1.0, card: [0.5, 3.6], reveal: 3.8, fade: 2.2, crane: 4.2, rise: 1 }, // ~8 s (+0.9 s bell)
  returning: { sound: 0.8, music: 0.3, card: [0.3, 2.4], reveal: 2.5, fade: 1.2, crane: 1.9, rise: 0.4 }, // ~4.4 s: the card a little shorter, then a short drop
  reduced: { sound: 0.8, music: 0.3, card: null, reveal: 0.4, fade: 1.2, crane: 0, rise: 0 }, // a plain fade from black onto the hero shot
  skip: 0.4, // seconds the black takes to clear when skipped
};
export const openingLength = (p) => p.reveal + Math.max(p.fade, p.crane);
const FIRST = stops.find((s) => s.section === 'journey');
export const cardText = (t) => t.opening.card.replace('{city}', t.cities.sp).replace('{year}', FIRST.year);
// The name as the title: each letter knows its distance from the middle one, so cinema.css can ease them apart with transforms.
export const titleLetters = (name) => [...name].map((ch, i, all) => `<span style="--i:${i - (all.length - 1) / 2}">${ch}</span>`).join('');
const IGNORE = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab']; // Tab reaches the Skip button instead of skipping

// root: the intro dialog. crane(k, rise): the 3D camera, 0 in the sky .. 1 on the shot. onSound(seconds): lift the sound veil. onMusic(): start the score.
export function playOpening(root, { kind = 'first', crane = () => {}, onSound = () => {}, onMusic = () => {} } = {}) {
  const p = OPENING[kind], lead = p.card?.[0] ?? 0, timers = [];
  let t0 = performance.now();
  const card = root.querySelector('.opening-card'), skipBtn = root.querySelector('.opening-skip');
  const paint = () => { // also on a language change mid-sequence
    const L = i18n[document.documentElement.lang.startsWith('pt') ? 'pt' : 'en'];
    card.querySelector('b').innerHTML = titleLetters(L.sections.hero.title); card.querySelector('small').textContent = cardText(L.ui); skipBtn.textContent = L.ui.opening.skip;
  };
  paint();
  let raf = 0, music = false, done = false, end;
  const at = (s, f) => timers.push(setTimeout(f, s * 1000));
  const startMusic = () => { if (!music) { music = true; onMusic(); } };
  const tick = () => {
    const k = Math.min(1, Math.max(0, ((performance.now() - t0) / 1000 - p.reveal) / p.crane));
    crane(k, p.rise);
    raf = k < 1 ? requestAnimationFrame(tick) : 0;
  };
  const listeners = [['pointerdown', skip], ['wheel', skip], ['touchstart', skip], ['keydown', (e) => { if (!IGNORE.includes(e.key) && !e.repeat) skip(); }]];
  function finish() {
    if (done) return;
    done = true;
    timers.forEach(clearTimeout); cancelAnimationFrame(raf); crane(1, p.rise); startMusic();
    for (const [type, f] of listeners) removeEventListener(type, f, true);
    document.removeEventListener('langchange', paint); skipBtn.hidden = true;
    end();
  }
  function skip() {
    if (done || root.classList.contains('skipped')) return;
    timers.forEach(clearTimeout); timers.length = 0; cancelAnimationFrame(raf); raf = 0;
    crane(1, p.rise); startMusic(); onSound(OPENING.skip); // the sound keeps ramping, just sooner: nothing is cut
    root.style.setProperty('--opening-fade', `${OPENING.skip}s`);
    root.classList.add('uncarded', 'skipped', 'revealed');
    at(OPENING.skip, finish);
  }
  return new Promise((resolve) => {
    end = resolve;
    root.classList.add('cinema');
    root.style.setProperty('--opening-fade', `${p.fade}s`);
    skipBtn.hidden = false; skipBtn.onclick = () => skip();
    skipBtn.focus({ preventScroll: true }); // the Start button is gone: keyboard and screen reader users land on Skip
    for (const [type, f] of listeners) addEventListener(type, f, { capture: true, passive: true });
    root.addEventListener('close', finish, { once: true }); // the browser may force a modal closed (repeated Esc): end cleanly
    document.addEventListener('langchange', paint);
    onSound(p.sound);
    at(p.music, startMusic);
    // The card first, then the camera: its first frames up in the sky hold the page for up to a second. By then the card is painted and its
    // motion runs on the compositor, over the black, so nobody sees the stall and the card stays its full time.
    at(lead, () => {
      if (p.card) root.classList.add('carded');
      raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => {
        raf = 0; t0 = performance.now() - lead * 1000;
        crane(p.crane ? 0 : 1, p.rise);
        if (p.card) at(p.card[1] - lead, () => root.classList.add('uncarded')); // .carded stays: its motion runs on under the fade instead of snapping back
        at(p.reveal - lead, () => { root.classList.add('revealed'); if (p.crane) raf = requestAnimationFrame(tick); });
        at(openingLength(p) - lead, finish);
      }); });
    });
  });
}
