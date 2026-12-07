export const SECTION_SHOT = {
  hero: 'hero', journey: 'follow', stack: 'high', articles: 'high', repos: 'high', recs: 'high', contact: 'closing',
};
export function shotFor(kind, bus, { mobile = false, lift = 0, stop } = {}) {
  const k = mobile ? 0.95 : 1;
  const up = mobile ? 0 : 1; // tilt up on desktop to show sky; on mobile the panel already hides the lower frame, so the bus must stay high
  const { x, y, z } = bus;
  switch (kind) {
    case 'hero': return { position: [x + 28 * k, y + 32 * k, z + 45 * k], target: [x + 2, y + 4 + 6 * up, z + 4] };
    case 'follow': {
      const L = lift + (!mobile && stop === 'glasgow' ? 0.8 : 0);
      const london = !mobile && (stop === 'xdesign' || stop === 'olm');
      const pan = london ? (stop === 'xdesign' ? 20 : 8) : 0;
      return {
        position: [x + (20 + 6 * L) * k + (london ? 18 : 0), y + (29 + 10 * L) * k, z + (50 + 14 * L) * k],
        target: [x + 2 + pan, y + 5 + 6 * up + 4 * L, z + 2 - 5 * L], // London's extra parallax separates the wheel and clock tower; lower aim reserves space for the vehicle.
      };
    }
    case 'high': return { position: [x + 30 * k, y + 34 * k, z + 60 * k], target: [x - 6, y + 6 + 7 * up, z - 20] };
    case 'closing': {
      // Desktop dollies in 15% so the waving character gains ~1.2x pixels; any closer crops Wembley's arch legs and stadium.
      const c = mobile ? 1 : 0.85;
      return { position: [x - 7 * k * c, y + 13 * k * c, z + 32 * k * c], target: [x + 1, y + 4.5 + 2 * up, z] }; // aim raised so the arch crown stays inside 1440x900 (audit W-04)
    }
    default: throw new Error(`unknown shot ${kind}`);
  }
}
// Landmark dolly: once the bus has stood still at one of these stops the camera slowly pushes in (pull, fraction of its distance to the bus) while arcing round it (orbit, radians); the aim is untouched, so the landmark stays framed.
export const CINE = { olm: { pull: 0.15, orbit: 0.1 }, reclame: { pull: 0.15, orbit: -0.1 }, contact: { pull: 0.05, orbit: -0.05 } }; // ponytail: eyeballed; the aim is fixed, so a wider orbit pushes the landmark out of frame
export function cinePose(position, bus, e, { pull, orbit }) {
  const u = e * e * (3 - 2 * e), a = orbit * u, c = Math.cos(a), s = Math.sin(a), k = 1 - pull * u;
  const dx = position[0] - bus[0], dz = position[2] - bus[2];
  return [bus[0] + (dx * c - dz * s) * k, bus[1] + (position[1] - bus[1]) * k, bus[2] + (dx * s + dz * c) * k];
}
// The opening crane (js/opening.js) starts here: high above the shot, pulled back along its line of sight and swung a little round
// its aim, looking down on the same point. blendShots(skyOf(shot), shot, k) then lowers it into the shot. rise scales all three (0 = the shot itself).
export const CRANE = { height: 150, back: 0.7, swing: -0.45 }; // metres up, extra share of the horizontal distance, radians round the aim
export function skyOf({ position: p, target: q }, rise = 1) {
  const a = CRANE.swing * rise, c = Math.cos(a), s = Math.sin(a), k = 1 + CRANE.back * rise;
  const dx = (p[0] - q[0]) * k, dz = (p[2] - q[2]) * k;
  return { position: [q[0] + dx * c - dz * s, p[1] + CRANE.height * rise, q[2] + dx * s + dz * c], target: [...q] };
}
const lerp = (a, b, t) => a + (b - a) * t;
function aim({ position: p, target: q }) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const len = Math.hypot(...d) || 1;
  return { yaw: Math.atan2(d[2], d[0]), pitch: Math.asin(d[1] / len), len };
}
export function blendShots(a, b, t, arc = 0) {
  const u = t * t * (3 - 2 * t);
  const A = aim(a), B = aim(b);
  const dyaw = ((B.yaw - A.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const yaw = A.yaw + dyaw * u, pitch = lerp(A.pitch, B.pitch, u), len = lerp(A.len, B.len, u);
  const position = a.position.map((v, i) => lerp(v, b.position[i], u));
  position[1] += Math.sin(Math.PI * u) * arc;
  const target = [
    position[0] + Math.cos(yaw) * Math.cos(pitch) * len,
    position[1] + Math.sin(pitch) * len,
    position[2] + Math.sin(yaw) * Math.cos(pitch) * len,
  ];
  return { position, target };
}
export function spring(state, target, dt, smoothTime) {
  if (dt <= 0 || smoothTime <= 0) return { value: target, velocity: 0 };
  const omega = 2 / smoothTime, x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = state.value - target;
  const temp = (state.velocity + omega * change) * dt;
  const value = target + (change + temp) * exp;
  if ((target - state.value > 0) === (value > target)) return { value: target, velocity: 0 };
  return { value, velocity: (state.velocity - omega * temp) * exp };
}
export const approach = (current, target, dt, rate) =>
  current + Math.max(-rate * dt, Math.min(rate * dt, target - current));
