// The people who are not walking: on benches and at café tables, waiting at bus shelters, talking in the squares, photographing the sights.
// Pure data (no three.js). scene.js passes what the city built; people.js takes the result as standing people the walkers steer around, and
// crowd3d.js plays each one's part (`act`).
import { random } from './crowd-life.js';
import { makeLook } from './crowd.js';

const SLAT = 1.6, BACK = .2; // a park bench (parks.js): length, and the distance from its middle seat slat to its lowest back slat
const long = (b) => b.w > b.d, is = (b, y, h, thin) => Math.abs(b.y - y) < 1e-3 && Math.abs(b.h - h) < 1e-3 && Math.abs(Math.max(b.w, b.d) - SLAT) < 1e-3 && Math.abs(Math.min(b.w, b.d) - thin) < 1e-3;
// Park benches are plain boxes in the city's list. The back says which way people face. A seat: middle point, heading, height, length.
export function benchSeats(boxes) {
  const key = (x, z) => `${Math.round(x * 20)},${Math.round(z * 20)}`, slats = new Map();
  for (const b of boxes) if (is(b, .45, .075, .12)) for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) slats.set(key(b.x + dx * .05, b.z + dz * .05), b);
  const seats = [];
  for (const b of boxes) if (is(b, .58, .085, .08)) for (const s of [-1, 1]) {
    const x = b.x + (long(b) ? 0 : s * BACK), z = b.z + (long(b) ? s * BACK : 0), slat = slats.get(key(x, z)), further = slats.get(key(x + (x - b.x) * .75, z + (z - b.z) * .75));
    if (slat && further && Math.hypot(slat.x - x, slat.z - z) < .06) { seats.push({ x, z, yaw: Math.atan2(x - b.x, z - b.z), height: .525, length: SLAT }); break; }
  }
  return seats;
}
// Shelter benches and the two chairs of a pavement café (street-props-mesh.js), in world space.
export function propSeats(props) {
  const seats = [];
  for (const p of props) {
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = (x, z) => ({ x: p.x + x * c + z * s, z: p.z - x * s + z * c });
    if (p.kind === 'shelter') seats.push({ ...at(0, .26), yaw: p.yaw + Math.PI, height: .55, length: 2.2, shelter: p });
    if (p.kind === 'cafe') for (const side of [-1, 1]) seats.push({ ...at(side * .65, 0), yaw: Math.atan2(-side * c, side * s), height: .48, length: .4, table: p });
  }
  return seats;
}

export const ROOMY = .8; // metres of bench per person
const person = (r, look, x, z, yaw, act, y) => ({ look, s0: r(), act, path: { type: 'idle', name: 'scene', x, z, fx: Math.sin(yaw), fz: Math.cos(yaw), ...(y === undefined ? {} : { y }) } });

// seats: from the functions above and the plazas; squares: [{ x0, x1, z0, z1 }]; sights: [{ x, z, r }]; allows(x, z, radius): is the ground free.
export function stageScenes({ seats, squares = [], sights = [], allows, seed = 4243 }) {
  const r = random(seed), out = [], taken = [];
  let group = 0;
  const adult = () => { let look; do look = makeLook(r); while (look.height < 1.5); return look; };
  const lonely = (x, z, d) => taken.every(([a, b]) => Math.hypot(a - x, b - z) > d);
  const byTable = new Map();
  for (const seat of seats) if (seat.table) byTable.set(seat.table, [...(byTable.get(seat.table) ?? []), seat]);
  for (const pair of byTable.values()) { // café: mostly couples in conversation, sometimes one person with a coffee
    if (r() > .72) continue;
    const both = pair.length > 1 && r() < .75, id = group++;
    pair.slice(0, both ? 2 : 1).forEach((s, k) => out.push(person(r, adult(), s.x, s.z, s.yaw, { type: 'sit', seat: s.height, cup: r() < .5, ...(both ? { group: id, role: k, size: 2 } : {}) }, s.y)));
  }
  for (const s of seats) {
    if (s.table || r() > (s.shelter ? .6 : .55)) continue;
    const room = Math.min(2, Math.floor(s.length / ROOMY)), n = room > 1 && r() < .48 ? 2 : 1, id = group++, cx = Math.cos(s.yaw), cz = -Math.sin(s.yaw), side = n > 1 ? 0 : (r() < .5 ? -1 : 1) * Math.min(.4, s.length / 2 - .4);
    const close = n > 1 && r() < .7; // two people who know each other talk; two strangers do not
    for (let k = 0; k < n; k++) {
      const a = n > 1 ? (k ? .42 : -.42) : side;
      out.push(person(r, adult(), s.x + cx * a, s.z + cz * a, s.yaw, { type: 'sit', seat: s.height, text: !close && r() < .35, ...(close ? { group: id, role: k, size: 2 } : {}) }, s.y));
    }
    if (s.shelter && r() < .7) { // someone on their feet at the kerb side, looking out for the bus
      const x = s.x + Math.sin(s.yaw) * .75 + cx * .9, z = s.z + Math.cos(s.yaw) * .75 + cz * .9;
      if (allows(x, z, .12)) out.push(person(r, adult(), x, z, s.yaw + (r() - .5) * .8, { type: 'wait', text: r() < .5 }));
    }
  }
  for (const q of squares) { // groups of two or three beside a planter, a tree or a lamp, where they leave the way free
    const want = Math.min(3, Math.round((q.x1 - q.x0) * (q.z1 - q.z0) / 190));
    for (let tries = 0, made = 0; tries < 90 && made < want; tries++) {
      const x = q.x0 + r() * (q.x1 - q.x0), z = q.z0 + r() * (q.z1 - q.z0);
      if (!allows(x, z, .8) || allows(x, z, 1.9) || !lonely(x, z, 6)) continue;
      const n = r() < .45 ? 3 : 2, turn = r() * 6.283, id = group++, reach = n > 2 ? .62 : .5;
      for (let k = 0; k < n; k++) { const a = turn + k * 6.283 / n; out.push(person(r, adult(), x + Math.sin(a) * reach, z + Math.cos(a) * reach, a + Math.PI, { type: 'talk', group: id, role: k, size: n }, q.y)); }
      taken.push([x, z]); made++;
    }
  }
  for (const s of sights) for (let tries = 0, made = 0; tries < 60 && made < 2; tries++) { // a photographer or two in front of each sight
    const a = r() * 6.283, d = s.r + 6 + r() * 26, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d;
    if (z < s.z || !allows(x, z, .6) || !lonely(x, z, 5)) continue; // from the street side, where the visitor sees them
    out.push(person(r, adult(), x, z, Math.atan2(s.x - x, s.z - z), { type: 'photo' }));
    taken.push([x, z]); made++;
  }
  return out;
}
// What walkers must keep clear of: a talking group is one obstacle, a single standing person a small one. Seated people sit inside furniture that already is one.
export function sceneObstacles(people) {
  const groups = new Map(), out = [];
  for (const { act, path } of people) {
    if (act.type === 'talk') groups.set(act.group, [...(groups.get(act.group) ?? []), path]);
    else if (act.type !== 'sit') out.push({ x: path.x, z: path.z, r: .25 });
  }
  for (const g of groups.values()) out.push({ x: g.reduce((s, p) => s + p.x, 0) / g.length, z: g.reduce((s, p) => s + p.z, 0) / g.length, r: .7 });
  return out;
}
