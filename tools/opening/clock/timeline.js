// Where everything is at second t of the opening film, the career clock. Shared by the renderer (clock.js), the compositor (composite.html) and the tests.
// The career lies flat along x. The film rolls it round a cylinder of radius R, turns it back to the first stop, and lets the curve go to zero
// while the camera comes down to the street.
import { shotFor } from '../../../js/world/camera.js';
import { FILM } from '../../../js/opening.js';
import { CAMERA, DIAL, LEN, MINI_X, PICTURE, R, REST, X0 } from '../../../js/entrance/clock.js'; // the film starts from the live clock of the entrance: both read the same numbers

export { DIAL, LEN, R, X0 };
export const FRONT = 77; // the front of the rim (z)
export const MINI = [MINI_X, 0, 1.69]; // where the Mini waits at the first stop, and what stands on top of the clock when it comes to rest

const clamp = (v) => Math.min(1, Math.max(0, v));
export const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10); };
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

const START = REST, wide = CAMERA, near = { eye: [MINI[0], 58, 432], target: [MINI[0], -91, -28], fov: 37 };
// The film ends on the site's own first shot, so the live city can take over from its last frame
const landing = (() => { const { position, target } = shotFor('hero', { x: MINI[0], y: MINI[1], z: MINI[2] }); return { eye: position, target, fov: FILM.fov }; })();

export function poseAt(t) {
  const s = t - .5, dive = ease(4.55, 7.95, s), push = smooth(-.5, 5.1, s), x = START + (MINI[0] - START) * ease(.25, 4.75, s);
  const eye = mix(mix(wide.eye, near.eye, push), landing.eye, dive), target = mix(mix(wide.target, near.target, push), landing.target, ease(0, .8, dive));
  eye[1] += Math.sin(Math.PI * dive) * 40;
  const roll = (1 - dive) ** 1.7 / R, curve = roll < 2e-5 ? 0 : roll;
  return { t, x, dive, eye, target, fov: (wide.fov + (near.fov - wide.fov) * push) * (1 - dive) + landing.fov * dive, curve, turn: curve ? -(x - MINI[0]) * roll : 0, title: smooth(.35, 1.05, t) * (1 - smooth(4.3, 4.9, s)) };
}

// The film opens with the live clock's own picture, so the page hands over to it without a seam. The rendered city takes over while the wheel is already turning
export const liveAt = (t) => 1 - smooth(1.25, 1.85, t);
// How the three pictures of the live clock are taken (PICTURE in js/entrance/clock.js): the wheel at rest, straight on, through a very long lens
export const STRAIGHT = { t: 0, x: START, dive: 0, eye: [MINI_X, -R, PICTURE.far], target: [MINI_X, -R, 0], fov: Math.atan(PICTURE.half / (PICTURE.far - DIAL.z)) * 360 / Math.PI, curve: 1 / R, turn: -(START - MINI_X) / R, title: 0 };

// One day along the career. Each hour lights its own stretch and is rendered on its own: the stop whose look it uses, the middle of its stretch,
// what it draws, and where it takes over from the hour before. The night hands back to the sunrise where the career loops.
export const HOURS = [
  { id: 'sunrise', stop: 0, middle: -255, draws: [785 - LEN, -130], from: 785, to: 850 },
  { id: 'morning', stop: 4, middle: -100, draws: [-205, 60], from: -205, to: -130 },
  { id: 'golden', stop: 9, middle: 130, draws: [-25, 390], from: -25, to: 60 },
  { id: 'dusk', stop: 12.2, middle: 430, draws: [235, 640], from: 235, to: 390 },
  { id: 'night', stop: 16.6, middle: 700, draws: [545, 850], from: 545, to: 640 },
];
export const DAWN = [.34, .72]; // share of the dive over which the sunrise spreads to the whole city
export function weightsAt(x, dive = 0) {
  const u = (v) => ((v - HOURS[0].from) % LEN + LEN) % LEN, at = u(x), rise = HOURS.map((h) => smooth(u(h.from), u(h.from) + h.to - h.from, at)), dawn = smooth(...DAWN, dive);
  return rise.map((r, i) => { const w = i === 4 ? rise[4] + (at <= 65 ? 1 - rise[0] : 0) : r * (1 - rise[i + 1]); return w + ((i ? 0 : 1) - w) * dawn; });
}

export function lens({ eye, target, fov }) {
  const unit = (v) => v.map((q) => q / Math.hypot(...v)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const z = unit(eye.map((v, i) => v - target[i])), x = unit(cross([0, 1, 0], z));
  return { x, y: cross(z, x), z, k: Math.tan(fov * Math.PI / 360) };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const bend = ({ curve, turn }, x, y) => { if (!curve) return [x, y]; const r = 1 / curve, a = (x - MINI[0]) * curve + turn; return [MINI[0] + (r + y) * Math.sin(a), (r + y) * Math.cos(a) - r]; };
const flat = ({ curve, turn }, x, y) => { if (!curve) return [x, y]; const r = 1 / curve, dx = x - MINI[0], dy = y + r; return [(Math.atan2(dx, dy) - turn) / curve + MINI[0], Math.hypot(dx, dy) - r]; };

// Hours with anything to show in the frame at t
export function hoursAt(t) {
  const pose = poseAt(t), c = lens(pose), top = weightsAt(pose.x, pose.dive), most = HOURS.map(() => 0);
  for (let i = 0; i <= 32; i++) for (let j = 0; j <= 20; j++) {
    const u = (i / 16 - 1) * c.k * FILM.ratio, v = (j / 10 - 1) * c.k, ray = c.x.map((q, n) => q * u + c.y[n] * v - c.z[n]), k = (30 - pose.eye[2]) / ray[2];
    if (k <= 0) { most[0] = 1; continue; }
    const [x, height] = flat(pose, pose.eye[0] + ray[0] * k, pose.eye[1] + ray[1] * k), deep = smooth(-15, -95, height);
    weightsAt(x, pose.dive).forEach((w, n) => { most[n] = Math.max(most[n], w * (1 - deep) + top[n] * deep); });
  }
  return HOURS.map((h) => h.id).filter((_, i) => most[i] > .06);
}

// How many moments to average for one frame: enough that a fast turn leaves no gaps between them
export function samplesAt(t) {
  const at = (pose, x, z) => { const c = lens(pose), [bx, by] = bend(pose, x, 12), d = [bx - pose.eye[0], by - pose.eye[1], z - pose.eye[2]], w = -dot(c.z, d); return w > 1 ? [dot(c.x, d) / w / c.k * 600, dot(c.y, d) / w / c.k * 600] : null; };
  const a = poseAt(t), b = poseAt(t + .5 / 30); let most = 0;
  for (const dx of [-60, 0, 60]) for (const z of [-60, 20, 66]) { const p = at(a, a.x + dx, z), q = at(b, a.x + dx, z); if (p && q && Math.abs(p[0]) < 1100 && Math.abs(p[1]) < 700) most = Math.max(most, Math.hypot(p[0] - q[0], p[1] - q[1])); }
  return Math.min(18, Math.max(7, Math.ceil(most / 2.6)));
}
