// Who walks where inside Wembley. Pure data and arithmetic, no three.js, in the model's own metres (the site draws the model 1.25 times as large).
// A place is a function of the time alone: nothing has to run while the stadium is out of sight, and two people can never end up in one spot.
import { random } from './crowd-life.js';

export const RX = 20.54, RZ = 13.24, FACETS = 48; // the facade's ellipse and its flat panes, tools/landmarks/wembley/build_wembley.py
export const HALL = 2.3, COLUMN = { depth: .84, half: .1 }; // behind the glass: the inner wall, and a row of columns
export const DOORS = [.5, 1, 2.15, 2.65]; // angles of the street doors that face the visitor
export const BODY = .7; // a person in there against one in the street
// Street level is only seen through the doors. people: how many walk in each file.
export const FLOORS = [{ y: .05, room: 2.45, people: 8 }, { y: 2.6, room: 1.6, people: 24 }, { y: 4.55, room: 2.4, people: 24 }];
// Three streams a floor, two files each: depth of the first file, the way it goes, its pace.
const STREAMS = [[.28, 1, .8], [1.08, -1, .74], [1.7, 1, .7]], ABREAST = .3;

// `depth` behind the glass at angle u of the ellipse, and which way is out
export function behind(u, depth) {
  const nx = Math.cos(u) / RX, nz = Math.sin(u) / RZ, l = Math.hypot(nx, nz);
  return { x: RX * Math.cos(u) - depth * nx / l, z: RZ * Math.sin(u) - depth * nz / l, nx: nx / l, nz: nz / l };
}
const STEPS = 360, run = new Float64Array(STEPS + 1); // distance round the middle of the hall, by angle
for (let i = 1, a = behind(0, HALL / 2); i <= STEPS; i++) { const b = behind(i / STEPS * 2 * Math.PI, HALL / 2); run[i] = run[i - 1] + Math.hypot(b.x - a.x, b.z - a.z); a = b; }
const LENGTH = run[STEPS];

// The place s metres round the hall, facing the way s grows. ponytail: s is measured in the middle, so in the bends the outer file is up to 15% faster than its feet.
export function onRing(s, depth) {
  s = (s % LENGTH + LENGTH) % LENGTH;
  let lo = 0, hi = STEPS;
  while (hi - lo > 1) { const mid = lo + hi >> 1; if (run[mid] <= s) lo = mid; else hi = mid; }
  const angle = (lo + (s - run[lo]) / (run[hi] - run[lo])) / STEPS * 2 * Math.PI;
  return { ...behind(angle, depth), angle, yaw: Math.atan2(-RX * Math.sin(angle), RZ * Math.cos(angle)) };
}

export function concourseWalkers(seed = 19) {
  const r = random(seed), list = [];
  FLOORS.forEach(({ people }, floor) => {
    for (const [depth, way, speed] of STREAMS) for (let k = 0; k < people; k++) {
      const one = (file, place) => { // the pace swells and sinks a little, everybody at a time of their own, so a file never looks like a belt
        const beat = .12 + .18 * r();
        return { floor, depth: depth + file * ABREAST, way, speed, start: (place + .2 * (r() - .5)) / people * LENGTH, drift: .09 / beat, beat, sway: 2 * Math.PI * r(), kind: kind(r()) };
      };
      const first = one(0, k), other = one(1, k + .3); // close enough to its own number that no neighbour in the file is ever caught up
      list.push(first, r() < .45 ? { ...first, depth: other.depth, start: first.start + .12, kind: other.kind } : other); // almost half of them walk with a friend
    }
  });
  return list;
}
const kind = (x) => x < .05 ? 'girl' : x < .1 ? 'boy' : x < .52 ? 'woman' : 'man';

const walked = (w, t) => w.speed * t + w.drift * Math.sin(w.beat * t + w.sway);
export const gone = (w, t) => walked(w, t) - walked(w, 0); // metres on foot since the start
export function placeOf(w, t) {
  const at = onRing(w.start + w.way * walked(w, t), w.depth);
  if (w.way < 0) at.yaw += Math.PI;
  return at;
}
