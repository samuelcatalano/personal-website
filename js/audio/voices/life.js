// Life around the route: people talking (indistinct), church bells and the birds and insects that tell São Paulo from Britain.
// Talkers are four synthetic voices: a glottal buzz through two vowel formants, syllable by syllable (phrase in ../physics.js),
// low-passed and in the reverb so no word is ever understood. Bells: the Sé's pair of bells in São Paulo, change ringing in London.
import { phrase, plainHunt } from '../physics.js';

const BELL = [[0.5, 0.45, 1], [1, 1, 0.75], [1.19, 0.45, 0.55], [1.5, 0.3, 0.4], [2, 0.5, 0.32], [2.51, 0.2, 0.22], [3, 0.16, 0.16]]; // [ratio, level, decay share]: hum, prime, minor third, fifth, nominal and up
export function createLife(kit, bus, live) {
  const { c, gain, filter, osc, noise, toneAt } = kit;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const around = (view, near, far, y = 1.6) => { const az = rnd(0, 2 * Math.PI), d = rnd(near, far); return [view.cam[0] + Math.cos(az) * d, y, view.cam[2] + Math.sin(az) * d]; };
  const later = (family, dur, nodes, src) => { live[family] = (live[family] ?? 0) + 1; setTimeout(() => { live[family]--; nodes.forEach((n) => { try { n.stop?.(); } catch { /* stopped */ } n.disconnect(); }); src?.end(); }, (dur + 0.3) * 1000); };
  // --- talkers
  const talkers = Array.from({ length: 4 }, (_, i) => {
    const src = kit.source(bus.people, { ref: 4, wet: 0.45 }), out = gain(0), voice = gain(0), f0 = [105, 125, 190, 215][i];
    const buzz = osc('sawtooth', f0), f1 = filter('bandpass', 600, 6), f2 = filter('bandpass', 1500, 9), air = filter('lowpass', 1900);
    buzz.connect(voice); voice.connect(f1).connect(air); voice.connect(f2).connect(gain(0.7)).connect(air);
    const hiss = noise(), cons = gain(0); hiss.connect(filter('highpass', 3200)).connect(cons).connect(air); // consonants
    air.connect(out).connect(src.input);
    return { src, out, voice, buzz, f1, f2, cons, f0, next: 0 };
  });
  const speak = (p, view, lang, t) => {
    p.src.set(around(view, 4, 14), t, 'now');
    const words = phrase(lang, Math.random, p.f0 * rnd(0.92, 1.08));
    for (const s of words) {
      const at = t + s.t;
      p.buzz.frequency.setTargetAtTime(s.f0, at, 0.03); p.f1.frequency.setTargetAtTime(s.f1, at, 0.02); p.f2.frequency.setTargetAtTime(s.f2, at, 0.02);
      p.voice.gain.setTargetAtTime(0.5 * s.v, at, 0.015); p.voice.gain.setTargetAtTime(0, at + s.dur * 0.75, 0.025);
      if (Math.random() < 0.6) { p.cons.gain.setTargetAtTime(0.12, at - 0.02, 0.005); p.cons.gain.setTargetAtTime(0, at + 0.01, 0.01); }
    }
    const end = words.at(-1); p.next = t + end.t + end.dur + rnd(0.4, 2.2); // a pause, then the next phrase
  };
  // --- one bell strike, far away
  const strike = (out, f, t, level, decay) => { // each partial rings down on its own: the hum longest, the upper ones quickly
    for (const [ratio, amp, share] of BELL) {
      const len = decay * share, g = gain(0), o = toneAt('sine', f * ratio, t, t + len * 1.6 + 0.05);
      o.connect(g).connect(out); o.onended = () => g.disconnect();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * amp, t + 0.004); g.gain.setTargetAtTime(0, t + 0.006, len / 4);
    }
  };
  const chirp = (src, t, pts, level, fm = 0) => { // pts: [[s, hz], ...] as one gliding whistle; fm > 0 gives a buzzy, kiskadee-like edge
    const o = osc('sine', pts[0][1]), g = gain(0), end = pts.at(-1)[0];
    pts.forEach(([s, hz]) => o.frequency.linearRampToValueAtTime(hz, t + s));
    if (fm) { const m = osc('sine', pts[0][1] * 0.5), mg = gain(pts[0][1] * fm); m.connect(mg).connect(o.frequency); m.stop(t + end + 0.05); }
    o.connect(g).connect(src.input);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.015); g.gain.setValueAtTime(level, t + end - 0.02); g.gain.linearRampToValueAtTime(0, t + end);
    o.stop(t + end + 0.05);
  };
  return {
    talk(view, st) {
      const t = c.currentTime, lang = st.lang ? 'pt' : 'en';
      for (const p of talkers) {
        p.out.gain.setTargetAtTime(st.walla * 0.35, t, 0.5);
        if (st.walla > 0.02 && t + 0.25 > p.next) speak(p, view, lang, Math.max(t + 0.05, p.next));
      }
    },
    // São Paulo: the Sé's two bells swung by hand, unevenly. London: a band ringing the plain hunt on six bells, with the
    // handstroke gap (a beat's rest at every second row).
    peal(view, br, level) {
      const src = kit.source(bus.landmarks, { hrtf: false, rolloff: 0, wet: 0.7 }), out = gain(1), t0 = c.currentTime + 0.1;
      src.set(around(view, 250, 450, 30), t0, 'now'); out.connect(filter('lowpass', 3200)).connect(src.input);
      let t = t0;
      if (br) for (let k = 0; k < 14; k++) { strike(out, k % 2 ? 196 : 247, t, level, 4.5); t += rnd(0.55, 0.95); }
      else {
        const tower = [587, 554, 494, 440, 392, 370]; // D major, treble down to the fifth-heaviest
        plainHunt(6).forEach((row, i) => { row.forEach((b) => { strike(out, tower[b - 1] * 0.5, t, level * 0.6, 3.2); t += 0.21; }); if (i % 2) t += 0.21; });
      }
      later('far', t - t0 + 4, [out], src);
    },
    bemtevi(view, level) { // "bem-te-VI": two short notes, then a long falling one
      const src = kit.source(bus.ambience, { ref: 10, wet: 0.3 }), t = c.currentTime + 0.05;
      src.set(around(view, 18, 45, 8), t, 'now');
      chirp(src, t, [[0, 2050], [0.09, 2250]], level, 0.4); chirp(src, t + 0.15, [[0, 2300], [0.08, 2500]], level, 0.4); chirp(src, t + 0.33, [[0, 3100], [0.1, 3000], [0.3, 2350]], level, 0.5);
      later('birds', 0.8, [], src);
    },
    blackbird(view, level) { // a fluting phrase of a few glides
      const src = kit.source(bus.ambience, { ref: 10, wet: 0.35 }), t = c.currentTime + 0.05;
      src.set(around(view, 20, 50, 9), t, 'now');
      let s = 0;
      for (let k = 0, n = 3 + Math.floor(Math.random() * 4); k < n; k++) { const a = rnd(1600, 2600), len = rnd(0.12, 0.3); chirp(src, t + s, [[0, a], [len * 0.6, a * rnd(1.05, 1.3)], [len, a * rnd(0.8, 1.1)]], level); s += len + rnd(0.04, 0.12); }
      later('birds', s + 0.3, [], src);
    },
    pigeon(view, level) { // "croo-COO-oo"
      const src = kit.source(bus.ambience, { ref: 5, wet: 0.25 }), t = c.currentTime + 0.05, o = osc('sine', 520), vib = osc('sine', 7), g = gain(0);
      src.set(around(view, 8, 22, 4), t, 'now');
      vib.connect(gain(14)).connect(o.frequency); o.connect(filter('lowpass', 900)).connect(g).connect(src.input);
      for (const [s, hz, len, v] of [[0, 520, 0.28, 0.6], [0.36, 610, 0.42, 1], [0.86, 480, 0.4, 0.5]]) {
        o.frequency.setValueAtTime(hz, t + s); g.gain.setValueAtTime(0, t + s); g.gain.linearRampToValueAtTime(level * v, t + s + 0.06); g.gain.linearRampToValueAtTime(0, t + s + len);
      }
      later('birds', 1.4, [o, vib, g], src);
    },
    cicadas(view, level) { // a chorus swells, holds and dies away
      const src = kit.source(bus.ambience, { ref: 12, wet: 0.2 }), t = c.currentTime + 0.05, n = noise(), am = osc('square', rnd(170, 210)), pulse = gain(0.5), g = gain(0), dur = rnd(9, 14);
      src.set(around(view, 15, 40, 6), t, 'now');
      n.connect(filter('bandpass', rnd(4300, 5200), 6)).connect(pulse).connect(g).connect(src.input); am.connect(gain(0.5)).connect(pulse.gain);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 3); g.gain.setValueAtTime(level, t + dur - 4); g.gain.linearRampToValueAtTime(0, t + dur);
      later('birds', dur, [n, am, g], src);
    },
  };
}
