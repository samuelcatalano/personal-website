import { stops, SECTIONS, sectionStart, i18n, boardFor } from './content.js';
import { createTransitMap } from './transit-map.js';
import { watchScroll, stopMarks, nearestStop, scrollYForStop, progressFromScroll, navLock } from './scroll.js';
import { routePoints, STOP_SPACING } from './world/layout.js';
import { initUI } from './ui.js';
import { createIntro, loadingLine } from './intro.js';
import { createAutoRide, travelMs } from './autoride.js';
import { whenSettled, loadState, onLoadChange } from './world/load-progress.js';
import { preloadBootAssets } from './boot-assets.js';
import { introState } from './intro-state.js';
import { createRefresher } from './fresh-modules.js';
import { makePostcard, makeTicket, download } from './postcard.js';
import { enabled, setEnabled, setVeil } from './audio/engine.js';
import { fireworksBangs } from './sound.js';
import { createOnboarding } from './onboarding/controller.js';
import { discardOpening, filmEnd, playOpening, preloadOpening } from './opening.js';
import { createEntrance, mountEntrance } from './entrance/entrance.js';
const n = stops.length;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// The career clock and its film are for wide screens: phones and tablets keep the ticket (mobile work is paused), and so does an older page served from the cache beside newer modules
const cinematic = matchMedia('(min-width: 1024px)').matches && !!document.getElementById('entrance');
if (cinematic) mountEntrance();
const introDebug = new URLSearchParams(location.search).has('debugIntro');
const navigationStart = performance.getEntriesByType('navigation')[0]?.startTime ?? 0;
const logIntroTiming = (event = 'event') => { if (introDebug) console.debug(`[intro-timing] ${event}: ${Math.round(performance.now() - navigationStart)}ms`); };
logIntroTiming('navigation start');
const pts = routePoints(n), marks = stopMarks(pts);
// one scroll budget per metre of road: a normal 30 m stop = 100vh, longer roads scroll proportionally longer
const length = pts.reduce((a, q, i) => a + (i ? Math.hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z) : 0), 0);
document.getElementById('track').style.height = `${100 + (length / STOP_SPACING) * 100}vh`;
const H = () => document.documentElement.scrollHeight;
let world = null, progress = 0;
const lock = navLock();
let unlock;
const gapFrom = marks[stops.findIndex((s) => s.id === 'reclame')], gapTo = marks[stops.findIndex((s) => s.id === 'move')];
let previewed = false;
const previewPostcard = async () => { // the thumbnail on the return ticket: one frame of Wembley, a moment after the bus has arrived
  if (previewed || !world?.snapshot) return; previewed = true;
  try { await new Promise((r) => setTimeout(r, 1800)); ui.setPostcardPreview(URL.createObjectURL(await world.snapshot())); } catch { previewed = false; } // a failed frame is tried again on the next arrival
};
// Fireworks over Wembley for a visitor who reached every career stop: once per visit, desktop and full motion only
// (phones keep their shipped behaviour; reduced motion freezes the scene clock). The panel's closing line says the same in words.
let celebrated = false;
const celebrate = () => {
  if (celebrated || !world?.celebrate || reducedMotion || !matchMedia('(min-width: 1024px)').matches || !ui.complete()) return;
  celebrated = true;
  fireworksBangs(world.celebrate());
};
let near = -1; // the stop the bus was nearest to last time
let active = 0; // the stop the panel shows; the hero bus's destination board reads it
const lang = () => (document.documentElement.lang.startsWith('pt') ? 'pt' : 'en');
const transit = createTransitMap(document.querySelector('.transit'));
// the destination board and, at the last stop, the transit diagram of the drive both follow the stop the panel shows
const showBoard = () => { const b = boardFor(stops[active], lang()); if (b) world?.setBoard(...b); world?.setStadium?.(i18n[lang()].ui.led.final); transit.show(!!world && active === n - 1, lang()); };
let notifyRain = () => {}; // the Passenger Guide hears that it is raining (set once it exists); it shows its weather tip once, when the screen is calm
const follow = (p) => {
  const k = nearestStop(p, n, marks), jumping = lock.pending();
  // stops the bus drives through count as visited, even one a fast scroll skipped; a menu or keyboard jump counts only where it lands
  if (k !== near) { if (!jumping) ui.passed(near < 0 ? k : near, k); near = k; }
  const a = lock.filter(k); if (a !== null) { if (jumping) ui.passed(a, a); ui.setActive(a); active = a; showBoard(); if (a === n - 1) { previewPostcard(); celebrate(); } } // a menu or keyboard jump counts its landing stop once it lands
  const m = (gapTo - gapFrom) * 0.15; // the long São Paulo to London stretch with the tunnel
  ui.note('gap', p > gapFrom + m && p < gapTo - m);
  const raining = !!world?.raining;
  ui.note('rain', raining);
  if (raining) notifyRain();
};
// stop-to-stop jumps glide on an ease curve (same timing as the auto-ride) instead of snapping, so the bus never lurches; a wheel or touch takes over at once
let glideId = 0;
const glideTo = (y1) => {
  const id = ++glideId, y0 = scrollY, dur = reducedMotion ? 0 : travelMs(Math.abs(y1 - y0)) * 1.15, t0 = performance.now();
  if (!dur) { scrollTo({ top: y1 }); return; }
  const tick = (now) => {
    if (id !== glideId) return;
    const k = Math.min(1, (now - t0) / dur);
    scrollTo(0, y0 + (y1 - y0) * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
// a held arrow keeps the page rolling, as holding the wheel would: speed eases in and out, the wheel or a touch takes over at once
const HOLD_SPEED = 560; // px/s of scroll, roughly one stop every 1.6 s
let holdDir = 0, holdSpeed = 0, holdRaf = 0, holdLast = 0;
const holdTick = (now) => {
  holdRaf = 0;
  const dt = holdLast ? Math.min(0.05, (now - holdLast) / 1000) : 0; holdLast = now;
  holdSpeed += (holdDir * HOLD_SPEED - holdSpeed) * Math.min(1, dt * 2.6);
  if (dt && Math.abs(holdSpeed) > 0.5) scrollBy(0, holdSpeed * dt);
  if (holdDir || Math.abs(holdSpeed) > 8) holdRaf = requestAnimationFrame(holdTick); else { holdSpeed = 0; holdLast = 0; }
};
const hold = (dir) => {
  if (dir === holdDir) return;
  holdDir = dir;
  if (dir && !reducedMotion) { glideId++; lock.clear(); }
  if (!holdRaf && (dir && !reducedMotion || holdSpeed)) { holdLast = 0; holdRaf = requestAnimationFrame(holdTick); }
};
// an arrow press scrolls like one mouse-wheel notch: NOTCH px, smoothly, and a held arrow rolls on through hold()
const NOTCH = 100; // ponytail: one wheel notch in Chrome on this machine; another mouse or a trackpad scrolls by its own amount
const nudge = (dir) => {
  glideId++; holdDir = 0; holdSpeed = 0; lock.clear(); // as the wheel does: a glide in flight stops and the menu lock lets go
  scrollBy({ top: dir * NOTCH, behavior: reducedMotion ? 'auto' : 'smooth' });
};
const goto = (i) => {
  lock.set(i);
  ui.setActive(i, true);
  glideTo(scrollYForStop(i, n, H(), innerHeight, marks));
  clearTimeout(unlock);
  unlock = setTimeout(lock.clear, 8000); // ponytail: 8 s covers the slowest observed jump (~6 s); make it distance-based if routes grow
};
const hash = location.hash.slice(1); // read before the UI rewrites it
// Developer view: D, or the button in Credits, opens live telemetry of the 3D city. Desktop only; the module loads on first use.
const devView = () => { if (world && matchMedia('(min-width: 1024px)').matches) import('./devmode.js').then((m) => m.toggle(world)); };
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-dev]')) { document.getElementById('credits')?.close(); devView(); } });
const ui = initUI({ onGoto: goto, onHold: hold, onNudge: nudge, onTheme: (t) => world?.setTheme(t), onFocusStop: (list) => world?.highlight(list.map((i) => stops[i].id)), onDev: devView });
for (const ev of ['wheel', 'touchstart']) addEventListener(ev, () => { glideId++; holdDir = 0; holdSpeed = 0; lock.clear(); }, { passive: true });
const autoBtn = document.querySelector('[data-auto]'), quickBtn = document.querySelector('[data-quick]'), stopBtn = document.getElementById('stop-request');
let quick = false;
const ride = createAutoRide({
  ys: () => stops.map((_, i) => scrollYForStop(i, n, H(), innerHeight, marks)),
  dwell: () => (quick ? 1600 : 3400), // quick tour with reduced motion: every stop, snapped, 1.6 s each
  cruise: () => quick && !reducedMotion, // quick tour: one steady pass over the whole route (no stops)
  hold: () => ui.speaking(),
  keep: (e) => !!e.target?.closest?.('#stop-request, .ob, #dev') || (e.type === 'keydown' && ['b', 'B', 'd', 'D'].includes(e.key)), // B requests a stop; D and the developer view leave the ride running
  onState: (on) => { autoBtn.setAttribute('aria-pressed', String(on && !quick)); quickBtn.setAttribute('aria-pressed', String(on && quick)); stopBtn.hidden = !on || quick; }, instant: reducedMotion,
});
// "Request stop" (button or B) while the full auto-ride runs: the bus lingers at the next stop, like a pulled cord
const requestStop = () => {
  if (!ride.on || quick) return;
  ride.linger(8000); ui.say('stop', 3000);
  stopBtn.setAttribute('aria-pressed', 'true'); setTimeout(() => stopBtn.setAttribute('aria-pressed', 'false'), 3000);
};
stopBtn.addEventListener('click', requestStop);
document.addEventListener('keydown', (e) => { if ((e.key === 'b' || e.key === 'B') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest?.('input, textarea')) requestStop(); });
function toggleRide(nextQuick) {
  const stopping = ride.on && quick === nextQuick;
  ride.stop();
  lock.clear();
  if (stopping) return;
  quick = nextQuick;
  if (quick) scrollTo(0, 0);
  ride.toggle();
  ui.holdTight();
}
autoBtn.addEventListener('click', () => toggleRide(false));
quickBtn.addEventListener('click', () => toggleRide(true));
const toastEl = document.getElementById('toast'); let toastTimer;
const toast = (text) => { // postcard saved: visible for ~2 s, every time (the recap and live-region find only fire once)
  toastEl.textContent = text; toastEl.hidden = false; requestAnimationFrame(() => toastEl.classList.add('show'));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.classList.remove('show'); setTimeout(() => { toastEl.hidden = true; }, 300); }, 2200);
};
const photoBtn = document.querySelector('[data-photo]');
photoBtn.addEventListener('click', async () => {
  if (!world || photoBtn.disabled) return;
  photoBtn.disabled = true;
  try {
    const caption = ui.caption(), blob = await makePostcard(await world.snapshot(), caption, location.host + location.pathname.replace(/\/$/, ''), ui.stamps());
    download(blob, `samuel-catalano-${caption.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')}.png`);
    sound?.shutter();
    toast((document.documentElement.lang.startsWith('pt') ? i18n.pt : i18n.en).ui.photoSaved);
    ui.discover('postcard');
  } catch (err) { console.warn('postcard failed:', err); } finally { photoBtn.disabled = false; }
});
// The return ticket's second button (desktop): the route as a PNG to share. It draws no 3D view.
document.addEventListener('click', async (e) => {
  const btn = e.target.closest?.('[data-ticket]');
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  try {
    const d = ui.ticket();
    download(await makeTicket(d, location.host + location.pathname.replace(/\/$/, '')), 'samuel-catalano-route-83.png');
    sound?.shutter();
    toast(i18n[d.lang].ui.ticket.saved);
  } catch (err) { console.warn('ticket failed:', err); } finally { btn.disabled = false; }
});
// Sound is on by default; the visitor's choice is remembered on this device. The driver module loads on first use.
const soundBtn = document.querySelector('[data-sound]');
let sound = null;
const setSound = (v, save = true) => {
  soundBtn.setAttribute('aria-pressed', String(v));
  if (save) try { localStorage.setItem('sound', v ? 'on' : 'off'); } catch { /* storage blocked */ }
  setEnabled(v); // inside the click or key press: browsers only start audio from a gesture
  if (v && !sound && !document.body.classList.contains('intro-on')) import('./audio/index.js')
    .then((m) => {
      if (!enabled()) return;
      sound ||= m.createSound({ stops, marks, progress: () => progress, night: () => ui.theme === 'night', world: () => world, music: () => musicOn });
      if (/[?&]qa\b/.test(location.search)) globalThis.__qaSound = sound;
    })
    .catch(() => {});
};
soundBtn.addEventListener('click', () => setSound(soundBtn.getAttribute('aria-pressed') !== 'true'));
// Music (desktop): off by default and remembered on this device. It plays through the Sound mix, so turning it on turns sound on too.
const musicBtn = document.querySelector('[data-music]');
let musicOn = false;
try { musicOn = localStorage.getItem('music') === 'on'; } catch { /* storage blocked */ }
musicBtn?.setAttribute('aria-pressed', String(musicOn));
musicBtn?.addEventListener('click', () => {
  musicOn = !musicOn; musicBtn.setAttribute('aria-pressed', String(musicOn));
  try { localStorage.setItem('music', musicOn ? 'on' : 'off'); } catch { /* storage blocked */ }
  if (musicOn && soundBtn.getAttribute('aria-pressed') !== 'true') setSound(true);
});
// Start the score when the intro closes, unless the visitor turned music or sound off on an earlier visit.
// Not saved: only the visitor's own toggle is remembered, so a stored 'off' is always their choice. Options shows it on.
const autoMusic = () => {
  let saved = null;
  try { saved = localStorage.getItem('music'); } catch { /* storage blocked */ }
  if (musicOn || !musicBtn || saved === 'off' || soundBtn.getAttribute('aria-pressed') !== 'true') return;
  musicOn = true; musicBtn.setAttribute('aria-pressed', 'true');
};
let soundPref = null;
try { soundPref = localStorage.getItem('sound'); } catch { /* storage blocked */ }
if (soundPref !== 'off') { // on by default (nothing chosen yet counts as on); it still waits for the first click or key press of this visit
  soundBtn.setAttribute('aria-pressed', 'true');
  const wake = (e) => {
    removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true);
    if (!e.target.closest?.('[data-sound]') && soundBtn.getAttribute('aria-pressed') === 'true') setSound(true, false);
  };
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
}
document.addEventListener('click', (e) => { if (e.target.closest?.('button, a')) sound?.tick(); });
const target = SECTIONS.includes(hash) ? sectionStart(hash) : stops.findIndex((s) => s.id === hash);
if (target > 0 || SECTIONS.includes(hash)) addEventListener('load', () => requestAnimationFrame(() => {
  if (scrollY === 0) {
    goto(target);
    world?.jump(progressFromScroll(scrollY, H(), innerHeight));
  }
}), { once: true });
if (hash) addEventListener('load', () => requestAnimationFrame(() => history.replaceState(null, '', location.pathname + location.search)), { once: true }); // a typed #stop link is used once, then the address goes back to the plain URL
let restTimer = 0; // the bus is at rest once scrolling has paused for a moment: the stop it reached rings its bell (ui.atRest)
watchScroll((p) => {
  progress = p;
  clearTimeout(restTimer); restTimer = setTimeout(() => ui.atRest(), 450);
  if (!world) follow(p);
  world?.setProgress(p);
});
const DRIVE = 0.03; // share of the route the intro lets the visitor drive (about one stop)
const onboarding = createOnboarding();
notifyRain = () => onboarding.notify('rain');
let boarded = false;
const intro = (cinematic ? createEntrance : createIntro)(document.getElementById('intro'), {
  onDrive: (p) => world?.setProgress(p === null ? progress : p * DRIVE),
  onBoard: () => { boarded = true; },
  onClose: () => {
    discardOpening(); if (cinematic) world?.film(null);
    if (enabled()) setSound(true, false); // the boarding gesture already unlocked the audio context
    setVeil(1, 0.5);
    if (boarded) { if (cinematic) autoMusic(); ui.callingAt(); onboarding.boarded(); }
  },
  // The opening runs inside the same dialog, and ends on the picture the live city shows next.
  opening: ({ reduced }) => {
    if (!world) return Promise.resolve();
    world.jump(progress);
    return playOpening(document.getElementById('intro'), { still: reduced, end: filmEnd(progress, ui.theme === 'night'), city: (state) => world.film(state) });
  },
});
const loading = document.getElementById('loading');
const loadingText = loading?.querySelector('[data-i18n="loading"]');
const paintLoadState = ({ phase, stage, progress }) => {
  document.body.dataset.loadState = phase;
  if (!loading || !loadingText) return;
  loading.hidden = phase !== 'loading';
  if (phase === 'loading') {
    const ui = (document.documentElement.lang.startsWith('pt') ? i18n.pt : i18n.en).ui;
    loadingText.textContent = loadingLine(ui, stage, progress);
  }
};
intro.state.subscribe(paintLoadState);
onLoadChange(() => { const { ratio, stage } = loadState(); introState.loading(stage || 'city', ratio * 100); });
document.addEventListener('langchange', () => { paintLoadState(introState.current); showBoard(); });
const hasWebGL = () => { try { const gl = document.createElement('canvas').getContext('webgl2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl; } catch { return false; } };
performance.setResourceTimingBufferSize?.(1000); // the default keeps 250 entries, fewer than a full visit loads
const refresher = createRefresher({
  storage: (() => { try { return sessionStorage; } catch { return null; } })(), reload: () => location.reload(),
  loaded: () => performance.getEntriesByType('resource').map((e) => e.name).filter((url) => url.startsWith(location.origin) && /\.js(\?|$)/.test(url)),
});
const recoverCity = async () => intro.active && refresher.recover(); // only behind the entrance: nobody loses their place in the panel to a reload
addEventListener('error', (e) => { if (/\/js\/world\//.test(e.filename ?? '')) recoverCity(); }); // mismatched modules can also fail later, on every frame
const beginWorld = () => {
  document.body.classList.add('world-loading');
  if (matchMedia('(min-width: 768px)').matches) preloadBootAssets(); // ponytail: desktop only, phones keep the old load order (mobile work is paused)
  setVeil(0); // the city stays silent until the intro closes
  intro.start();
  import('./world/scene.js')
    .then((m) => m.createWorld(document.getElementById('world'), stops, {
      reducedMotion, onProgress: follow, onPick: (id) => (id === 'bus' ? ui.say('horn') : goto(stops.findIndex((s) => s.id === id))),
    }))
    .then(async (w) => {
      world = w; w.setProgress(progress); w.setTheme(ui.theme); showBoard(); document.body.classList.add('world-ready'); performance.mark('world-ready'); // the developer view reads both marks
      await new Promise((resolve) => {
        const frame = () => requestAnimationFrame(() => requestAnimationFrame(resolve));
        frame(); setTimeout(resolve, 250);
      });
      logIntroTiming('first scene ready'); intro.ready(); logIntroTiming('CTA enabled');
      if (intro.active) ui.readyToDepart();
      if (intro.active && cinematic && !reducedMotion) preloadOpening(); // about 12 MB, once the city can be boarded: it never delays the clock
      whenSettled().then(() => { document.body.classList.add('world-settled'); performance.mark('world-settled'); introState.ready(); refresher.settled(); logIntroTiming('all assets loaded'); if (cinematic && intro.active) world.film('covered'); }); // complete, and nothing of it shows behind the clock: it rests
    })
    .catch(async (err) => {
      console.warn('3D world unavailable:', err);
      if (await recoverCity()) return; // old files had run beside new ones: the page is reloading with a matching set
      introState.failed(); intro.dismiss(); document.body.classList.add('no-webgl');
    });
};
// Owner rule: the city opens for every visitor, whatever their motion setting or device. The page is left with the panel alone only when the browser has no WebGL or the city fails to load.
if (hasWebGL()) beginWorld(); else document.body.classList.add('no-webgl');
document.documentElement.dataset.booted = ''; // the entrance, or the panel alone, is on screen: css/entrance.css uncovers the page

// A second visit loads the 3D assets from the cache (sw.js); ?nosw skips it for tests and captures
if ('serviceWorker' in navigator && !/[?&]nosw\b/.test(location.search)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}), { once: true });
