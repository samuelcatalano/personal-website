import test from 'node:test';
import assert from 'node:assert/strict';
import { benchSeats, propSeats, sceneObstacles, stageScenes } from '../js/world/crowd-scenes.js';

const bench = (x, z, f, wide = true) => { // as parks.js draws it: three seat slats, three back slats on side f
  const B = (u, v, y, lu, h, lv) => wide ? { x: x + u, y, z: z + v, w: lu, h, d: lv } : { x: x + v, y, z: z + u, w: lv, h, d: lu };
  return [-1, 0, 1].flatMap((s) => [B(0, s * .15, .45, 1.6, .075, .12), B(0, f * .2, .58 + (s + 1) * .12, 1.6, .085, .08)]);
};
const face = (yaw) => [Math.sin(yaw), Math.cos(yaw)].map((v) => Math.round(v) + 0);

test('benches are read from the boxes, facing away from their back', () => {
  const seats = benchSeats([...bench(10, 5, 1), ...bench(-20, 8, -1), ...bench(40, -3, 1, false), { x: 0, y: .45, z: 0, w: 3, h: .075, d: .12 }]);
  assert.equal(seats.length, 3);
  for (const [i, [x, z, look]] of [[10, 5, [0, -1]], [-20, 8, [0, 1]], [40, -3, [-1, 0]]].entries()) { assert.ok(Math.hypot(seats[i].x - x, seats[i].z - z) < 1e-6); assert.deepEqual(face(seats[i].yaw), look); }
});

test('shelter benches face the road and café chairs face their table, at any angle', () => {
  for (const yaw of [0, .7, 2.4]) {
    const [shelter, a, b] = propSeats([{ kind: 'shelter', x: 0, z: 0, yaw }, { kind: 'cafe', x: 10, z: 0, yaw }, { kind: 'bin', x: 3, z: 3, yaw }]);
    assert.ok(Math.sin(shelter.yaw) * shelter.x + Math.cos(shelter.yaw) * shelter.z < -.2, 'towards the open side, over the bench');
    for (const c of [a, b]) { const dx = 10 - c.x, dz = -c.z, d = Math.hypot(dx, dz); assert.ok((Math.sin(c.yaw) * dx + Math.cos(c.yaw) * dz) / d > .999); }
  }
});

const seats = Array.from({ length: 40 }, (_, i) => ({ x: i * 5, z: 0, yaw: i, height: .525, length: 1.6 }));
const planter = (x, z, r) => { const dx = Math.max(0, Math.abs(x - 100) - 3), dz = Math.max(0, Math.abs(z - 30) - 1); return Math.hypot(dx, dz) > r; }; // one planter in an open square
const scene = stageScenes({ seats, squares: [{ x0: 80, x1: 120, z0: 20, z1: 40 }], sights: [{ x: 100, z: 0, r: 8 }], allows: planter });

test('scenes: some benches are taken, never by more people than fit, and nobody stands inside anything', () => {
  const sitting = scene.filter((p) => p.act.type === 'sit');
  assert.ok(sitting.length > 12 && sitting.length < 60);
  for (const s of seats) assert.ok(sitting.filter((p) => Math.hypot(p.path.x - s.x, p.path.z - s.z) < 1).length <= 2);
  for (const p of scene.filter((q) => q.act.type !== 'sit')) assert.ok(planter(p.path.x, p.path.z, .1), p.act.type);
});

test('people in a conversation face each other', () => {
  const groups = Map.groupBy ? Map.groupBy(scene.filter((p) => p.act.type === 'talk'), (p) => p.act.group) : new Map([[0, []]]);
  for (const g of groups.values()) {
    if (!g.length) continue;
    assert.equal(g.length, g[0].act.size); const cx = g.reduce((s, p) => s + p.path.x, 0) / g.length, cz = g.reduce((s, p) => s + p.path.z, 0) / g.length;
    for (const p of g) { const dx = cx - p.path.x, dz = cz - p.path.z, d = Math.hypot(dx, dz); assert.ok(d > .35 && d < .8); assert.ok((p.path.fx * dx + p.path.fz * dz) / d > .99); }
  }
});

test('photographers look at the sight; the same city always gets the same scenes', () => {
  for (const p of scene.filter((q) => q.act.type === 'photo')) { const dx = 100 - p.path.x, dz = -p.path.z, d = Math.hypot(dx, dz); assert.ok((p.path.fx * dx + p.path.fz * dz) / d > .99); }
  assert.deepEqual(stageScenes({ seats, squares: [{ x0: 80, x1: 120, z0: 20, z1: 40 }], sights: [{ x: 100, z: 0, r: 8 }], allows: planter }), scene);
});

test('walkers get one obstacle per talking group and none for a seat', () => {
  const talk = new Set(scene.filter((p) => p.act.type === 'talk').map((p) => p.act.group)).size, single = scene.filter((p) => !['talk', 'sit'].includes(p.act.type)).length;
  assert.equal(sceneObstacles(scene).length, talk + single);
});
