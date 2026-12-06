// Original score, optional (Options > Music, off by default; desktop). The leitmotif in ./physics.js is scheduled a bar ahead on
// the audio clock, in three arrangements that crossfade with the mood's region weights:
//   São Paulo: bossa nova (nylon guitar, upright bass, brushes, a soft flute)
//   London:    electric piano over pads, synth bass, kick, rim and shaker
//   Glasgow:   the tune in D Dorian on pads and a drone, harp arpeggios, a whistle and a low frame-drum pulse
// Moving brings the rhythm section in; at a stop only harmony and melody play. Every other pass the A section is improvised
// from the chord tones. Announcements and the Wembley crowd duck it; night darkens it. Instruments are synthesised here:
// Karplus-Strong strings (rendered once per note into a buffer), FM electric piano, detuned-saw pads.
import { SCORE, CHORD_AT, ROOT_AT, toMode, midiHz } from './physics.js';

const BEAT = 60 / SCORE.bpm, BAR = 4 * BEAT;
const TRIM = { sp: 1, ldn: 0.74, gla: 1 }; // the three arrangements measured to the same level (London's kick made it 2.5 dB louder)
export function createMusic(a) {
  const { c } = a;
  const gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const noiseBuf = (() => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  // out -> night low-pass -> mix (the Sound toggle and the compressor); a small hall around it
  const out = gain(0), dark = filter('lowpass', 12000, 0.5), hall = c.createConvolver(), wet = gain(0.22);
  hall.buffer = (() => { const len = Math.round(c.sampleRate * 2.2), b = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { y += 0.4 * (Math.random() * 2 - 1 - y); d[i] = y * Math.exp((-6 * i) / len); } } return b; })();
  out.connect(dark).connect(a.mix); out.connect(hall).connect(wet).connect(a.mix);
  const ens = { sp: gain(0), ldn: gain(0), gla: gain(0) };
  for (const g of Object.values(ens)) g.connect(out);
  // --- instruments (each node is made at its note and released after it)
  const cache = new Map();
  const ks = (m, secs, bright) => { // Karplus-Strong: a noise burst through a delay line that averages itself away
    const key = `${m}:${secs}:${bright}`;
    if (cache.has(key)) return cache.get(key);
    const sr = c.sampleRate, len = Math.round(sr * secs), b = c.createBuffer(1, len, sr), d = b.getChannelData(0), n = Math.max(2, Math.round(sr / midiHz(m))), ring = new Float32Array(n);
    let y = 0;
    for (let i = 0; i < n; i++) { y += bright * (Math.random() * 2 - 1 - y); ring[i] = y; } // a soft pluck for nylon, a brighter one for the harp
    for (let i = 0, j = 0; i < len; i++) { const k = (j + 1) % n; d[i] = ring[j]; ring[j] = 0.4985 * (ring[j] + ring[k]); j = k; }
    cache.set(key, b);
    return b;
  };
  const buf = (b, t, v, dest) => { const s = c.createBufferSource(), g = gain(v); s.buffer = b; s.connect(g).connect(dest); s.start(t); s.onended = () => g.disconnect(); };
  const env = (g, t, v, att, dur, rel) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.setValueAtTime(v, t + Math.max(att, dur)); g.gain.linearRampToValueAtTime(0, t + Math.max(att, dur) + rel); };
  const tone = (type, f, t, end, dest) => { const o = osc(type, f); o.connect(dest); o.start(t); o.stop(end); return o; };
  const guitar = (notes, t, v, dest) => notes.forEach((m, i) => buf(ks(m, 1.8, 0.3), t + i * 0.013, v, dest)); // a thumb-and-fingers strum, low to high
  const harp = (m, t, v, dest) => buf(ks(m, 2.6, 0.75), t, v, dest);
  const upright = (m, t, v, dest) => buf(ks(m, 1.3, 0.22), t, v, dest);
  const epiano = (m, t, dur, v, dest) => { // FM: a sine modulated at its own pitch, the index falling after the hammer
    const f = midiHz(m), g = gain(0), mg = gain(0), end = t + dur + 1.4;
    const car = tone('sine', f, t, end, g); tone('sine', f, t, end, mg); mg.connect(car.frequency); g.connect(dest);
    mg.gain.setValueAtTime(f * 2.4, t); mg.gain.setTargetAtTime(f * 0.3, t, 0.22);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.setTargetAtTime(v * 0.35, t + 0.01, 0.45); g.gain.setTargetAtTime(0, t + dur, 0.3);
    car.onended = () => { g.disconnect(); mg.disconnect(); };
  };
  const pad = (notes, t, dur, v, cut, dest) => {
    const g = gain(0), lp = filter('lowpass', cut, 0.6); lp.connect(g).connect(dest);
    for (const m of notes) for (const det of [-8, 7]) tone('sawtooth', midiHz(m), t, t + dur + 2, lp).detune.value = det;
    env(g, t, v, 0.9, dur, 1.6); setTimeout(() => g.disconnect(), (t - c.currentTime + dur + 2.2) * 1000);
  };
  const lead = (m, t, dur, v, breath, dest) => { // flute or whistle: triangle and octave, delayed vibrato, breath noise
    const f = midiHz(m), g = gain(0), lp = filter('lowpass', 3400), vg = gain(0), end = t + dur + 0.4;
    g.connect(lp).connect(dest);
    const oct = gain(0.12), tri = tone('triangle', f, t, end, g); oct.connect(g); tone('sine', f * 2, t, end, oct);
    tone('sine', 5.3, t, end, vg); vg.connect(tri.frequency); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.5, dur));
    const n = c.createBufferSource(), ng = gain(breath); n.buffer = noiseBuf; n.loop = true; n.connect(filter('bandpass', f * 2, 3)).connect(ng).connect(g); n.start(t); n.stop(end);
    env(g, t, v, 0.06, dur * 0.92, 0.15); setTimeout(() => { g.disconnect(); vg.disconnect(); oct.disconnect(); }, (end - c.currentTime + 0.2) * 1000);
  };
  const hit = (t, v, type, f, q, len, dest) => { // brushes, rim, shaker: a filtered noise burst
    const n = c.createBufferSource(), g = gain(0); n.buffer = noiseBuf; n.connect(filter(type, f, q)).connect(g).connect(dest);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.02, len / 3)); g.gain.setTargetAtTime(0, t + len / 3, len / 3);
    n.start(t, Math.random() * 0.5); n.stop(t + len * 2); n.onended = () => g.disconnect();
  };
  const drum = (t, v, f0, f1, len, dest) => { const g = gain(0), o = tone('sine', f0, t, t + len + 0.1, g); g.connect(dest); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6); g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + 0.01, len / 3); o.onended = () => g.disconnect(); };
  // --- one bar of each arrangement
  const notesIn = (bar) => SCORE.melody.filter(([b]) => b === bar);
  const improvise = (region, bar) => { // a few chord tones on the off-beats, an octave up
    const out = [];
    for (let k = 0; k < 8; k++) if (Math.random() < 0.3) { const ch = CHORD_AT(region, bar, k / 2); out.push([bar, k / 2, ch[Math.floor(Math.random() * ch.length)] + 12, 0.5]); }
    return out;
  };
  const melodyFor = (region, n) => { const bar = n % SCORE.bars, free = Math.floor(n / SCORE.bars) % 2 === 1 && bar < 8; return free ? improvise(region, bar) : notesIn(bar).map(([b, k, m, d]) => [b, k, region === 'gla' ? toMode(m) : m, d]); };
  const bars = {
    sp(n, t, groove, night) {
      const bar = n % SCORE.bars, d = ens.sp;
      for (const k of bar % 2 ? [1, 2.5] : [0, 1.5, 3]) guitar(CHORD_AT('sp', bar, k), t + k * BEAT, 0.11, d);
      if (groove) {
        const r0 = ROOT_AT('sp', bar, 0), r2 = ROOT_AT('sp', bar, 2);
        upright(r0, t, 0.5, d); upright(r2 === r0 ? r0 + 7 : r2, t + 2 * BEAT, 0.42, d);
        for (let k = 0; k < 8; k++) hit(t + k * BEAT * 0.5, (k % 4 === 2 ? 0.07 : 0.035) * (night ? 0.6 : 1), 'bandpass', 5200, 0.8, 0.14, d);
      }
      for (const [, k, m, len] of melodyFor('sp', n)) lead(m, t + k * BEAT, len * BEAT, 0.09, 0.05, d);
    },
    ldn(n, t, groove, night) {
      const bar = n % SCORE.bars, d = ens.ldn;
      for (const [k, len] of [[0, 1.5], [2.5, 1.2]]) for (const m of CHORD_AT('ldn', bar, k)) epiano(m, t + k * BEAT, len * BEAT, 0.035, d);
      pad(CHORD_AT('ldn', bar, 0).map((m) => m - 12), t, BAR, 0.02, 1300, d);
      if (groove) {
        for (const k of [0, 1.5, 2.5]) { const o = gain(0); o.connect(d); tone('triangle', midiHz(ROOT_AT('ldn', bar, k) + 12), t + k * BEAT, t + k * BEAT + 0.5, o); env(o, t + k * BEAT, 0.12, 0.01, 0.3, 0.12); }
        for (const k of [0, 2]) drum(t + k * BEAT, night ? 0.25 : 0.4, 110, 42, 0.35, d);
        for (const k of [1, 3]) hit(t + k * BEAT, 0.07, 'bandpass', 1900, 4, 0.05, d);
        for (let k = 0; k < 8; k++) hit(t + k * BEAT * 0.5, 0.018, 'highpass', 7500, 0.7, 0.05, d);
      }
      for (const [, k, m, len] of melodyFor('ldn', n)) epiano(m + 12, t + k * BEAT, len * BEAT, 0.07, d);
    },
    gla(n, t, groove) {
      const bar = n % SCORE.bars, d = ens.gla, ch = CHORD_AT('gla', bar, 0);
      pad(ch, t, BAR, 0.03, 1100, d);
      pad([38, 45], t, BAR, 0.025, 600, d); // the drone: D and A
      const arp = [...ch, ...ch.slice(1, -1).reverse()];
      for (let k = 0; k < 8; k += groove ? 1 : 2) harp(arp[k % arp.length] + 12, t + k * BEAT * 0.5, 0.09, d);
      if (groove) for (const k of [0, 2]) drum(t + k * BEAT, 0.22, 95, 58, 0.4, d);
      for (const [, k, m, len] of melodyFor('gla', n)) lead(m + 12, t + k * BEAT, len * BEAT, 0.07, 0.09, d);
    },
  };
  let n = 0, next = 0, playing = false, groove = 0;
  return {
    // on: the Music toggle; w: region weights {sp, ldn, gla}; move: 0..1 how fast the hero goes; night 0..1; duck 0..1
    update({ on, w, move, night, duck }) {
      const t = c.currentTime;
      out.gain.setTargetAtTime(on ? 0.08 * (1 - 0.7 * duck) : 0, t, on ? 0.8 : 0.4); // background only: about 14 dB under the city bed (owner, 2026-12-06)
      dark.frequency.setTargetAtTime(12000 - 7000 * night, t, 1);
      for (const k of Object.keys(ens)) ens[k].gain.setTargetAtTime(Math.sqrt(w[k]) * TRIM[k], t, 1.2); // equal power across the tunnel
      groove += ((move > 0.08 ? 1 : 0) - groove) * 0.08;
      if (!on) { playing = false; return; }
      if (!playing || next < t - 0.1) { playing = true; next = t + 0.12; n = n - (n % SCORE.bars); } // (re)start at the top of the tune
      while (next < t + 0.6) {
        for (const k of Object.keys(bars)) if (w[k] > 0.02) bars[k](n, next, groove > 0.5, night > 0.5);
        n++; next += BAR;
      }
    },
  };
}
