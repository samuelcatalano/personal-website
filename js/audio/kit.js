// The spatial layer's building blocks (desktop): the listener rides the camera, sources sit at world positions (metres) and
// share two reverbs made from decaying noise, a street and a tunnel. No audio files. Voices in ./voices use it.
import { noiseBuffer } from './engine.js';

// Soft saturation for engines and sirens: tanh, normalised.
const CLIP = (() => { const n = 512, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; k[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } return k; })();

export function createKit(a) {
  const { c } = a;
  const gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
  const noise = (rate = 1) => { const s = c.createBufferSource(); s.buffer = noiseBuffer(c); s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s; };
  // sources that start later (scheduled one-shots): nothing runs before its moment
  const toneAt = (type, f, t, end) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); o.stop(end); return o; };
  const noiseAt = (t, end, rate = 1) => { const s = c.createBufferSource(); s.buffer = noiseBuffer(c); s.loop = true; s.playbackRate.value = rate; s.start(t, Math.random() * 2); s.stop(end); return s; };
  const shaper = () => { const w = c.createWaveShaper(); w.curve = CLIP; return w; };
  // a periodic wave from harmonic amplitudes with random phases: engines, horns
  const wave = (amps) => {
    const re = new Float32Array(amps.length + 1), im = new Float32Array(amps.length + 1);
    amps.forEach((v, k) => { const ph = Math.random() * 2 * Math.PI; re[k + 1] = v * Math.cos(ph); im[k + 1] = v * Math.sin(ph); });
    return c.createPeriodicWave(re, im);
  };
  // impulse response: stereo noise under an exponential tail that darkens as it decays (air and walls eat the top first)
  const ir = (secs, pre, bright) => {
    const len = Math.round(c.sampleRate * secs), b = c.createBuffer(2, len, c.sampleRate), p0 = Math.round(c.sampleRate * pre);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let y = 0;
      for (let i = p0; i < len; i++) { const k = (i - p0) / (len - p0); y += bright * (1 - 0.85 * k) * (Math.random() * 2 - 1 - y); d[i] = y * Math.exp(-6.5 * k); }
    }
    return b;
  };
  const send = gain(1), verb = (secs, pre, bright) => { const cv = c.createConvolver(), ret = gain(0); cv.buffer = ir(secs, pre, bright); send.connect(cv).connect(ret).connect(a.mix); return ret; };
  const street = verb(1.8, 0.012, 0.5), tunnel = verb(3.4, 0.03, 0.3);
  const L = c.listener, put = (p, v, t, k) => p.setTargetAtTime(v, t, k);
  return {
    c, gain, filter, osc, noise, toneAt, noiseAt, shaper, wave,
    // the camera is the listener; y is up
    listen(cam, fwd, t) {
      if (L.positionX) { put(L.positionX, cam[0], t, 0.05); put(L.positionY, cam[1], t, 0.05); put(L.positionZ, cam[2], t, 0.05); put(L.forwardX, fwd[0], t, 0.05); put(L.forwardY, fwd[1], t, 0.05); put(L.forwardZ, fwd[2], t, 0.05); L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
      else { L.setPosition(...cam); L.setOrientation(...fwd, 0, 1, 0); }
    },
    space(st, t) { put(street.gain, 0.5 * st.street, t, 0.5); put(tunnel.gain, 0.9 * st.tunnelVerb, t, 0.3); },
    // a positioned source: input -> panner -> out, and a send to the reverbs. hrtf for what is near, equal power for what is far;
    // rolloff 0 keeps only the direction (far voices set their own level and air loss).
    source(out, { ref = 6, rolloff = 1, hrtf = true, wet = 0.25 } = {}) {
      const input = gain(1), p = c.createPanner(), s = gain(wet);
      p.panningModel = hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = rolloff; p.maxDistance = 10000;
      input.connect(p).connect(out); input.connect(s).connect(send);
      const set = (pos, t, how) => {
        if (!p.positionX) { p.setPosition(...pos); return; }
        [p.positionX, p.positionY, p.positionZ].forEach((q, k) => (how === 'ramp' ? q.linearRampToValueAtTime(pos[k], t) : how === 'now' ? q.setValueAtTime(pos[k], t) : q.setTargetAtTime(pos[k], t, 0.05)));
      };
      return { input, panner: p, set, end() { input.disconnect(); p.disconnect(); s.disconnect(); } };
    },
    // the horizontal frame the camera looks along: forward and right, unit length
    frame(fwd) { const n = Math.hypot(fwd[0], fwd[2]) || 1, f = [fwd[0] / n, 0, fwd[2] / n]; return { f, r: [-f[2], 0, f[0]] }; },
  };
}
