// Where the opening film goes: the map's geography, the route and the camera path. No Three.js here, so Node can check the framing.
export const FRAME = { width: 1280, height: 800 }, FOV = 37;
const longitudeScale = FRAME.width / 142, latitudeScale = FRAME.height / 111;
export const MAP = { width: 199 * longitudeScale, height: 150 * latitudeScale }; // 137° W to 62° E, 85° N to 65° S
export const project = (longitude, latitude) => [(longitude + 137) * longitudeScale, (85 - latitude) * latitudeScale];
export const CITIES = { sp: project(-46.633, -23.55), ldn: project(-0.127, 51.507), gla: project(-4.25, 55.86) };

// Each leg bows to the left of its travel: the crossing stays at sea past Spain, and the two British legs open into a loop.
const STEPS = 96;
function leg(from, to, bow) {
  const a = CITIES[from], b = CITIES[to];
  const bend = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * bow, (a[1] + b[1]) / 2 - (b[0] - a[0]) * bow];
  const at = (p) => a.map((v, i) => v * (1 - p) ** 2 + bend[i] * 2 * p * (1 - p) + b[i] * p * p);
  return { from, to, points: Array.from({ length: STEPS + 1 }, (_, i) => at(i / STEPS)) };
}
export const ROUTES = [leg('sp', 'ldn', 0.27), leg('ldn', 'gla', 0.34), leg('gla', 'ldn', 0.34)];

const view = (target, offset, targetHeight = 0) => ({ target, offset, targetHeight });
const atlantic = view([894.4, 524.7], [-3, 1065, 440]);
const kingdom = view(project(-7.3, 56.5), [-12, 186, 118]);
export const PIN_TOP = 14.5; // the top of São Paulo's pin, which the camera looks at: the pin ends in the middle of the picture
const arrival = view(CITIES.sp, [-86, 288, 236], PIN_TOP);

export const smooth = (n) => { const p = Math.min(1, Math.max(0, n)); return p * p * (3 - 2 * p); };
const blend = (a, b, p) => a * (1 - p) + b * p;
// Height changes by ratio and, unless told otherwise, the ground moves with it, so a zoom looks even. climb lifts the middle of a long flight.
function travel(a, b, p, climb = 0, ground) {
  const from = Math.hypot(...a.offset), to = Math.hypot(...b.offset), ratio = to / from;
  const g = ground ?? (p === 1 ? 1 : (ratio ** p - 1) / (ratio - 1));
  const way = a.offset.map((v, i) => blend(v / from, b.offset[i] / to, p));
  const reach = (from * ratio ** p * (1 + climb * 4 * p * (1 - p))) / Math.hypot(...way);
  return view(a.target.map((v, i) => blend(v, b.target[i], g)), way.map((v) => v * reach), blend(a.targetHeight, b.targetHeight, g));
}
// shown: the part of the frame inside the window, in frame pixels. An ultrawide window cuts the top and the bottom, so the camera starts
// further back; an almost square one cuts the sides, so the close-up moves over until London's name fits.
export function viewAt({ approach, move, reveal, descend, climb }, t, shown = [FRAME.width, FRAME.height]) {
  const back = Math.min(1.2, Math.max(1, 640 / shown[1])), aside = Math.max(0, 1162 - (FRAME.width + shown[0]) / 2);
  const far = { ...atlantic, offset: atlantic.offset.map((v) => v * back) };
  const close = { ...kingdom, target: [kingdom.target[0] + aside / 5.3, kingdom.target[1]] };
  const start = approach ? travel(far, close, smooth((t - approach[0]) / (approach[1] - approach[0]))) : far;
  if (t <= move) return start;
  // Over São Paulo by the time the circle opens, and still coming down while it does
  return travel(start, arrival, smooth((t - move) / descend), climb, smooth((t - move) / (reveal - move)));
}

// The flight brings São Paulo to landing, the point of the frame where the city shows its vehicle: how far the picture has slid to get there.
export function slideAt({ move, reveal }, t, landing) {
  const late = move + (reveal - move) * 0.35; // not at once: from the north a slide would show the map's edge
  const p = t <= move ? 0 : smooth((t - late) / (reveal - late));
  return [(FRAME.width / 2 - landing[0]) * p, (FRAME.height / 2 - landing[1]) * p];
}
export const REACH = [0.33, 0.12]; // landing stays within these shares of the window's width and height from its middle
