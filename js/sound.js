// The intro's synthesized sounds use the boarding gesture to start audio.
// They play on the shared engine's direct output (js/audio/engine.js) whatever the Sound toggle says, and stop for good when the intro closes.
import { audio, enabled, release, tone, noiseBuffer } from './audio/engine.js';
let released = false;
export const releaseSounds = () => { released = true; release(); };
// London bell: two sine partials with a fast decay.
const BELL = [[1568, 1], [2352, 0.33]];
export const ding = () => {
  if (released) return;
  try { const a = audio(); if (a) tone(a.c, a.direct, BELL, { decay: 1.1 }); } catch { /* no audio available */ }
};
// Short, irregular pulses suggest paper separating along the perforation.
export const tearPaper = () => {
  if (released) return;
  try {
    const a = audio(); if (!a) return;
    const c = a.c, t = c.currentTime, src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    src.buffer = noiseBuffer(c);
    filter.type = 'bandpass'; filter.Q.value = 0.65;
    filter.frequency.setValueAtTime(3200, t);
    filter.frequency.exponentialRampToValueAtTime(1450, t + 0.29);
    for (const [offset, peak] of [[0, .16], [.039, .10], [.086, .13], [.141, .075], [.207, .105], [.274, .08]]) {
      gain.gain.setValueAtTime(.003, t + offset);
      gain.gain.exponentialRampToValueAtTime(peak, t + offset + .004);
      gain.gain.exponentialRampToValueAtTime(.003, t + offset + .026);
    }
    gain.gain.exponentialRampToValueAtTime(.0001, t + .34);
    src.connect(filter).connect(gain).connect(a.direct);
    src.start(t, Math.random(), .34);
  } catch { /* no audio available */ }
};
// The same bell when the bus comes to rest at a stop. It runs through the UI bus, so the Sound toggle governs it; `ding` stays intro-only.
export const arrivalDing = () => {
  if (!enabled()) return;
  try { const a = audio(); if (a) tone(a.c, a.bus.ui, BELL, { decay: 1.1 }); } catch { /* no audio available */ }
};
// Pneumatic door hiss: a burst of high-passed noise with a quick attack and a long decay.
export const hiss = () => {
  if (released) return;
  try {
    const a = audio(); if (!a) return;
    const c = a.c, t = c.currentTime, len = Math.floor(c.sampleRate * 0.6), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 1.5;
    const src = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 2200;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    src.connect(hp).connect(g).connect(a.direct); src.start(t);
  } catch { /* no audio available */ }
};
// Fireworks over Wembley: one low thump per burst, scheduled on the audio clock from the burst times (s from now).
// The bang reaches the bus a moment after the flash. UI bus, so the Sound toggle governs it.
// ponytail: one voice per burst, capped by the plan's MAX_BURSTS; no crackle layer.
export const fireworksBangs = (times) => {
  if (!enabled()) return;
  try {
    const a = audio(); if (!a) return;
    const c = a.c, noise = noiseBuffer(c);
    for (const t0 of times) {
      const t = c.currentTime + Math.max(0, t0) + 0.35, src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noise; lp.type = 'lowpass'; lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(110, t + 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      src.connect(lp).connect(g).connect(a.bus.ui); src.start(t, Math.random(), 1.2);
    }
  } catch { /* no audio available */ }
};
