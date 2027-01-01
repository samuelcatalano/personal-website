import assert from 'node:assert/strict';
import test from 'node:test';
import { stops } from '../js/content.js';
import { buildCity } from '../js/world/city.js';
import { routePoints } from '../js/world/layout.js';
import { PALETTE as P } from '../js/world/palette.js';
import { allLampSpots, POOL_Y } from '../js/world/street-lamp.js';

const pts = routePoints(stops.length), segment = (u) => Math.min(Math.floor(u * (pts.length - 1)), pts.length - 2), curve = {
  getPointAt(u) { const i = segment(u), f = u * (pts.length - 1) - i, a = pts[i], b = pts[i + 1]; return { x: a.x + (b.x - a.x) * f, y: 0, z: a.z + (b.z - a.z) * f }; },
  getTangentAt(u) { const i = segment(u), x = pts[i + 1].x - pts[i].x, z = pts[i + 1].z - pts[i].z, k = Math.hypot(x, z); return { x: x / k, z: z / k }; },
};

// The light of a lamp is one flat pool (lamps.js). The pavements were once raised above it, and most lamps lit only the road and the grass.
test('the light of a street lamp lies above every pavement and kerb it reaches', () => {
  const paving = [], { lamps } = buildCity((x, y, z, w, h, d, color, ry = 0) => { if ([P.pave, P.paverWarm, P.gravel, P.road].includes(color) && y + h > 0 && y + h < 0.3) paving.push({ x, z, w, d, ry, top: y + h }); }, stops, pts, curve);
  let lit = 0, highest = 0;
  for (const [x, z, scale = 1] of [...lamps, ...allLampSpots()]) for (const b of paving) {
    const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = x - b.x, dz = z - b.z; // the lamp in the slab's own axes
    if (Math.hypot(Math.max(0, Math.abs(c * dx - s * dz) - b.w / 2), Math.max(0, Math.abs(s * dx + c * dz) - b.d / 2)) > 5 * scale) continue;
    lit++; highest = Math.max(highest, b.top);
  }
  assert.ok(lit > 1000, `${lit} slabs under the lamps`);
  assert.ok(highest < POOL_Y, `a slab at ${highest.toFixed(3)} m buries the light at ${POOL_Y} m`);
});
