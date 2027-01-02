// The career clock: the whole route rolled round one wheel, one day from the first job to the current one. This is where everything stands.
// The live clock of the entrance and the opening film (tools/opening/clock) read the same numbers, so one can take over from the other.
export const R = 183, LEN = 2 * Math.PI * R, X0 = -315; // the whole career is one full turn; X0: the left end of Sao Paulo
export const REST = 700; // what stands on top when the clock is at rest: the current job, where the film starts too
export const MINI_X = -255.45; // the wheel turns about this line of the city, so the film can land on the first stop
export const DIAL = { z: 75, top: -14.2, depth: 168 }; // the flat face: its plane, and the band of it that is printed
export const LINE = { y: -27, half: 2.75, stop: 4.1 }; // the route on the dial: below the rim, half its width, the radius of a stop
export const CAMERA = { eye: [MINI_X, 24, 488], target: [MINI_X, -104, -30], fov: 38 }; // the film's first shot

// The world in three pictures, taken out of the city by tools/opening/clock/render.py: a 360 degree sky, the buildings, and the clock with its trees.
export const WORLD = { sky: 'assets/opening/world-sky.avif?v=3', city: 'assets/opening/world-city.avif?v=3', dial: 'assets/opening/world-dial.avif?v=3' };
// How the pictures were taken: from far away through a long lens, straight at the clock. half: what one picture holds, from its centre.
// lift: the rows of the city further back stand a little higher, so streets and roofs show above the trees. deep: the plane the buildings are drawn on.
export const PICTURE = { far: 3000, half: 268, cut: 66.6, lift: .15, deep: -10, settled: -80, alt: 260 };

const unit = (v) => { const n = Math.hypot(...v); return v.map((a) => a / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function axes({ eye, target }) { const z = unit(eye.map((e, i) => e - target[i])), x = unit(cross([0, 1, 0], z)); return { x, y: cross(z, x), z }; }
const reach = (fov) => Math.tan((fov * Math.PI) / 360);
// Where the picture lies in a window, in CSS pixels: its centre, and the length of one unit of slope. 'rest': the whole clock, towers included; a narrow window
// crops sky, never the clock. 'film': as the film lies, covering the window from its centre.
export function framing(name, w, h, fov = CAMERA.fov) {
  if (name === 'film') return { x: w / 2, y: h / 2, scale: Math.max(h, w / 1.6) / 2 / reach(fov) };
  const fits = Math.min(h, w / 1.2);
  return { x: w / 2, y: h / 2 + fits * .024, scale: (fits * .93) / 2 / reach(fov) }; // stepped back a little, with the axis where the film has it
}
export function onScreen(point, view, camera = CAMERA) { const { x, y, z } = axes(camera), d = point.map((v, i) => v - camera.eye[i]), dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], away = -dot(z); return [view.x + (view.scale * dot(x)) / away, view.y - (view.scale * dot(y)) / away]; }
