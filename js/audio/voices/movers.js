// Things that move past: cars, diesel cabs and motoboys on the street in front of the camera, with true Doppler and distance;
// distant sirens, jets and trains. Each is scheduled whole when it starts (path, pitch and level on the audio clock), so the
// driver only decides when. ponytail: paths are straight lines laid out from the camera's view, not the scene's own traffic;
// follow the traffic objects (underpass-traffic.js) if a car must be heard exactly where it is seen.
import { doppler, siren } from '../physics.js';

const STEP = 0.1; // s between scheduled points
export function createMovers(kit, bus, live) {
  const { c, gain, filter, osc, noise, noiseAt, shaper, wave } = kit;
  const rnd = (a, b) => a + Math.random() * (b - a);
  // schedule a straight path: p(t) = a + u·t (m, m/s) over dur s; returns the Doppler factor at each step for the pitch
  const travel = (src, a0, u, dur, ear, t0) => {
    const f = [];
    for (let k = 0; k * STEP <= dur; k++) {
      const s = k * STEP, p = [a0[0] + u[0] * s, a0[1] + u[1] * s, a0[2] + u[2] * s];
      src.set(p, t0 + s, k ? 'ramp' : 'now'); f.push(doppler(p, u, ear));
    }
    return f;
  };
  const bend = (param, base, f, t0) => f.forEach((k, i) => (i ? param.linearRampToValueAtTime(base * k, t0 + i * STEP) : param.setValueAtTime(base * k, t0)));
  const swell = (g, t0, dur, peak, inn = 0.25, out = 0.25) => { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + dur * inn); g.gain.setValueAtTime(peak, t0 + dur * (1 - out)); g.gain.linearRampToValueAtTime(0, t0 + dur); };
  const done = (family, nodes, src, dur) => { live[family] = (live[family] ?? 0) + 1; setTimeout(() => { live[family]--; nodes.forEach((n) => { try { n.stop?.(); } catch { /* stopped */ } n.disconnect(); }); src.end(); }, (dur + 0.3) * 1000); };
  const TIMBRE = { // firing Hz, harmonics, low-pass, tyre level
    car: [70, [1, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08], 900, 1],
    cab: [52, [1, 0.9, 0.8, 0.55, 0.45, 0.3, 0.25, 0.15], 1300, 1], // London diesel cab: lower and rattlier
    moto: [118, [1, 0.9, 0.85, 0.7, 0.6, 0.5, 0.4, 0.3, 0.25, 0.2], 2600, 0.5], // a 150 cc single at high revs
  };
  return {
    // a vehicle along the street in front of the camera, left to right or back
    pass(view, kind, level) {
      const { f, r } = kit.frame(view.fwd), side = Math.random() < 0.5 ? 1 : -1, d = rnd(9, 24), half = 60, v = kind === 'moto' ? rnd(14, 20) : rnd(9, 15), dur = (2 * half) / v;
      const a0 = [0, 1, 2].map((k) => view.cam[k] + f[k] * d - r[k] * side * half), u = r.map((x) => x * side * v); a0[1] = 1;
      const [fire, amps, cut, tyre] = TIMBRE[kind], t0 = c.currentTime + 0.05, src = kit.source(bus.traffic, { ref: 7, wet: 0.3 });
      const o = osc('sine', fire), lp = filter('lowpass', cut, 1), tyres = noise(0.7), tl = filter('bandpass', 700, 0.6), g = gain(0);
      o.setPeriodicWave(wave(amps));
      o.connect(shaper()).connect(lp).connect(g); tyres.connect(tl).connect(gain(0.6 * tyre)).connect(g); g.connect(src.input);
      const k = travel(src, a0, u, dur, view.cam, t0);
      bend(o.frequency, fire * rnd(0.9, 1.15), k, t0); bend(tyres.playbackRate, 0.7, k, t0);
      if (kind === 'moto') o.frequency.setTargetAtTime(fire * 1.35, t0 + dur * 0.4, 0.4); // the motoboy opens the throttle as he passes
      swell(g, t0, dur, level, 0.15, 0.15);
      done('passes', [o, tyres, g], src, dur);
    },
    // a siren far off, crossing a slice of the city: the British two-tone or the Brazilian wail
    siren(view, kind, level) {
      const az = rnd(0, 2 * Math.PI), dist = rnd(280, 520), dur = rnd(10, 15), t0 = c.currentTime + 0.05, src = kit.source(bus.traffic, { hrtf: false, rolloff: 0, wet: 0.9 });
      const a0 = [view.cam[0] + Math.cos(az) * dist, 8, view.cam[2] + Math.sin(az) * dist], u = [-Math.sin(az) * 14, 0, Math.cos(az) * 14];
      const o = osc('sawtooth', 800), o2 = osc('square', 800), bp = filter('bandpass', 1000, 0.9), air = filter('lowpass', 2000), g = gain(0);
      o.connect(bp); o2.connect(gain(0.3)).connect(bp); bp.connect(shaper()).connect(air).connect(g).connect(src.input);
      const k = travel(src, a0, u, dur, view.cam, t0);
      for (let s = 0; s <= dur; s += 0.05) { const hz = siren(kind, s) * k[Math.min(k.length - 1, Math.round(s / STEP))]; o.frequency.setValueAtTime(hz, t0 + s); o2.frequency.setValueAtTime(hz, t0 + s); }
      swell(g, t0, dur, level, 0.4, 0.45);
      done('far', [o, o2, g], src, dur);
    },
    // a jet crossing high and far: broadband roar with a thin whine, falling in pitch as it goes
    jet(view, level) {
      const az = rnd(0, 2 * Math.PI), dur = rnd(18, 26), t0 = c.currentTime + 0.05, src = kit.source(bus.traffic, { hrtf: false, rolloff: 0, wet: 0.5 });
      const a0 = [view.cam[0] + Math.cos(az) * 1500, 450, view.cam[2] + Math.sin(az) * 1500], u = [-Math.cos(az) * 120, 0, -Math.sin(az) * 120];
      const roar = noise(0.6), lp = filter('lowpass', 900), hump = filter('peaking', 380, 1); hump.gain.value = 6;
      const whine = osc('sine', 3300), g = gain(0);
      roar.connect(lp).connect(hump).connect(g); whine.connect(gain(0.015)).connect(g); g.connect(src.input);
      const k = travel(src, a0, u, dur, view.cam, t0);
      bend(roar.playbackRate, 0.6, k, t0); bend(whine.frequency, 3300, k, t0);
      swell(g, t0, dur, level, 0.45, 0.4);
      done('far', [roar, whine, g], src, dur);
    },
    // a train somewhere beside the route: London's electric whine and wheels over joints, or São Paulo's CPTM horn
    train(view, br, level) {
      const az = rnd(0, 2 * Math.PI), dur = rnd(11, 15), t0 = c.currentTime + 0.05, src = kit.source(bus.traffic, { hrtf: false, rolloff: 0, wet: 0.6 });
      const a0 = [view.cam[0] + Math.cos(az) * 220, 2, view.cam[2] + Math.sin(az) * 220], u = [-Math.sin(az) * 16, 0, Math.cos(az) * 16];
      const rumble = noise(0.4), lp = filter('lowpass', 220), g = gain(0), nodes = [rumble, g];
      rumble.connect(lp).connect(g); g.connect(src.input);
      travel(src, a0, u, dur, view.cam, t0);
      for (let s = 0.4; s < dur - 0.5; s += 20 / 16) for (const off of [0, 2.4 / 16]) { // a bogie's two axles over each rail joint
        const at = t0 + s + off, tk = noiseAt(at, at + 0.15), bp = filter('bandpass', 1100, 2), e = gain(0);
        tk.connect(bp).connect(e).connect(g); e.gain.setValueAtTime(0.5, at); e.gain.setTargetAtTime(0, at + 0.004, 0.02);
      }
      if (br) { // two blasts on a three-chime horn
        for (const f of [311, 392, 466]) {
          const h = osc('sawtooth', f), hg = gain(0); h.connect(filter('lowpass', 1600)).connect(hg).connect(g); nodes.push(h);
          for (const [at, len] of [[dur * 0.3, 1.2], [dur * 0.3 + 1.6, 0.6]]) { hg.gain.setValueAtTime(0, t0 + at); hg.gain.linearRampToValueAtTime(0.12, t0 + at + 0.05); hg.gain.setValueAtTime(0.12, t0 + at + len); hg.gain.linearRampToValueAtTime(0, t0 + at + len + 0.1); }
        }
      } else {
        const w = osc('sine', 320), wg = gain(0.05); w.connect(wg).connect(g); nodes.push(w);
        w.frequency.setValueAtTime(320, t0); w.frequency.linearRampToValueAtTime(880, t0 + dur * 0.5); w.frequency.linearRampToValueAtTime(420, t0 + dur);
      }
      swell(g, t0, dur, level, 0.35, 0.35);
      done('far', nodes, src, dur);
    },
  };
}
