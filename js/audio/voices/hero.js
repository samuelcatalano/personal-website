// The hero vehicle, heard where it is: its engine through the gears (drivetrain in ../physics.js), the London bus's hybrid motor
// and the turbo of the diesels, tyres that rumble on a dry road and hiss on a wet one, and rain ticking on its windows and roof.
import { drivetrain, MINI, BUS } from '../physics.js';

export function createHero(kit, bus) {
  const { c, gain, filter, osc, noise, shaper, wave } = kit;
  const src = kit.source(bus.vehicles, { ref: 8, wet: 0.12 });
  // an engine: the firing frequency through a low-pass that opens with load, plus exhaust rasp pulsed at the same rate
  const engine = (amps, rasp) => {
    const o = osc('sine', 30), am = osc('square', 30), lp = filter('lowpass', 600, 1.4), out = gain(0), pulse = gain(0.5), bp = filter('bandpass', 90, 1.1);
    o.setPeriodicWave(wave(amps));
    o.connect(shaper()).connect(lp).connect(out).connect(src.input);
    noise().connect(bp).connect(pulse).connect(gain(rasp)).connect(lp);
    am.connect(gain(0.5)).connect(pulse.gain); // the rasp comes in bursts, one per combustion
    return { o, am, bp, lp, out };
  };
  const mini = engine([1, 0.85, 0.6, 0.55, 0.4, 0.32, 0.25, 0.2, 0.14, 0.11, 0.08, 0.06], 0.7);
  const diesel = engine([1, 0.95, 0.75, 0.5, 0.4, 0.28, 0.2, 0.13, 0.08, 0.05], 1.2);
  const turbo = osc('sine', 2200), turboG = gain(0); turbo.connect(turboG).connect(src.input);
  const motor = osc('triangle', 200), motorG = gain(0); motor.connect(filter('lowpass', 1800)).connect(motorG).connect(src.input); // hybrid drive
  // tyres: low rumble on dry asphalt; on a wet one a band of hiss whose pitch climbs with speed
  const dry = gain(0), dryLp = filter('lowpass', 260); noise(0.5).connect(dryLp).connect(dry).connect(src.input);
  const wet = gain(0), wetBp = filter('bandpass', 3200, 0.5); noise().connect(wetBp).connect(wet).connect(src.input);
  // rain on the glass: a faint sheen, plus single drops (one-shots below)
  const sheen = gain(0); noise().connect(filter('bandpass', 4600, 1.6)).connect(sheen).connect(src.input);
  const drop = (t) => {
    const g = gain(0), knock = Math.random() < 0.18;
    const s = knock ? noise() : osc('sine', 2400 + Math.random() * 3600), f = knock ? filter('lowpass', 420) : filter('bandpass', 5000, 3);
    s.connect(f).connect(g).connect(src.input);
    const dur = knock ? 0.05 : 0.008 + Math.random() * 0.03, peak = knock ? 0.12 : 0.025 + Math.random() * 0.03;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.002); g.gain.setTargetAtTime(0, t + 0.003, dur / 3);
    s.stop(t + dur * 4); s.onended = () => g.disconnect();
  };
  let gear = 0, lastV = 0, debt = 0;
  return {
    // view: the scene's audioView(); st: audioState; dt in seconds
    update(view, st, dt) {
      const t = c.currentTime, v = Math.min(view.speed, 45), accel = dt ? Math.max(-6, Math.min(6, (v - lastV) / dt)) : 0, on = view.mini ? mini : diesel, off = view.mini ? diesel : mini;
      lastV = v;
      src.set(view.hero, t);
      const spec = view.mini ? MINI : BUS, d = drivetrain(spec, v, accel, gear), shift = d.gear !== gear;
      gear = d.gear;
      const k = shift ? 0.03 : 0.07; // a gear change drops the revs quickly
      on.o.frequency.setTargetAtTime(d.fire, t, k); on.am.frequency.setTargetAtTime(d.fire, t, k); on.bp.frequency.setTargetAtTime(d.fire * 3, t, k);
      on.lp.frequency.setTargetAtTime((view.mini ? 450 : 200) + d.load * (view.mini ? 2800 : 1100) + d.rpm * (view.mini ? 0.25 : 0.4), t, 0.08);
      on.out.gain.setTargetAtTime(st.heroEngine * (0.4 + 0.6 * d.load) * (shift ? 0.6 : 1), t, 0.06);
      off.out.gain.setTargetAtTime(0, t, 0.1);
      const boost = view.mini ? 0 : d.load * (d.rpm / BUS.red);
      turboG.gain.setTargetAtTime(st.heroEngine * 0.05 * boost, t, 0.2); turbo.frequency.setTargetAtTime(1700 + 2900 * boost, t, 0.25);
      motorG.gain.setTargetAtTime(!view.mini && !view.glasgow ? st.heroEngine * 0.07 * Math.min(1, v / 6) : 0, t, 0.15); // London's hybrid
      motor.frequency.setTargetAtTime(80 + v * 26, t, 0.1);
      const roll = Math.min(1, v / 12), wetK = Math.min(1, view.wet);
      dry.gain.setTargetAtTime(st.tyres * roll * (1 - 0.6 * wetK), t, 0.1); dryLp.frequency.setTargetAtTime(150 + v * 16, t, 0.1);
      wet.gain.setTargetAtTime(st.tyres * 0.6 * roll * wetK, t, 0.1); wetBp.frequency.setTargetAtTime(2200 + v * 110, t, 0.1);
      sheen.gain.setTargetAtTime(st.windowRain * 0.04, t, 0.4);
      for (debt += st.windowRain * 26 * dt; debt >= 1; debt--) drop(t + Math.random() * dt);
    },
  };
}
