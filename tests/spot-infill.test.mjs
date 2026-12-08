import assert from 'node:assert/strict';
import test from 'node:test';
import { stops as liveStops } from '../js/content.js';
import { buildCity } from '../js/world/city.js';
import { buildBackdrop } from '../js/world/backdrop.js';
import { PARKS, SQUARES } from '../js/world/parks.js';
import { walkPaths } from '../js/world/crowd.js';
import { SPOT_INFILL } from '../js/world/spot-infill.js';
import { routePoints, legacyStops, LEGACY_GAPS, east, eastAdd, stretch, stopIndex, LANDMARKS, glasgowSites, riverStart, riverEnd, RIVER_Z } from '../js/world/layout.js';
import { RIVER_WIDTH } from '../js/world/underwater-profile.js';

const stops = legacyStops(liveStops), pts = routePoints(stops.length);
const curve = { getPointAt(u) {
  const f = u * (pts.length - 1), i = Math.min(Math.floor(f), pts.length - 2), t = f - i;
  return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, z: pts[i].z + (pts[i + 1].z - pts[i].z) * t };
}, getTangentAt(u) {
  const i = Math.min(Math.floor(u * (pts.length - 1)), pts.length - 2), x = pts[i + 1].x - pts[i].x, z = pts[i + 1].z - pts[i].z, k = Math.hypot(x, z);
  return { x: x / k, z: z / k };
} };
// The owner raised these past the foreground cap (2026-12-07); the hero shot was checked with them in place.
const RAISED = new Set(['spot-infill-a10-0', 'spot-infill-a10-1']);
// The owner filled the block behind the Glasgow museum (2026-12-08), inside its and the university's setbacks; nothing else is relaxed for it.
const setbackOk = id => /^spot-infill-g8/.test(id);
const bounds = p => [p.x - p.width / 2, p.x + p.width / 2, p.z - p.depth / 2, p.z + p.depth / 2];
const hit = (a, b, e = 0) => a[0] < b[1] + e && b[0] - e < a[1] && a[2] < b[3] + e && b[2] - e < a[3];
const box = b => [b[0] - b[3] / 2, b[0] + b[3] / 2, b[2] - b[5] / 2, b[2] + b[5] / 2];

test('spot infill lots stay clear of each other, fixed infill, skyline, water, public space and landmark setbacks', () => {
  const plots = [], backdrop = [];
  buildCity(() => {}, stops, pts, curve, () => {}, undefined, p => plots.push(p));
  buildBackdrop(eastAdd((...b) => backdrop.push(b), stretch), stops, routePoints(stops.length, LEGACY_GAPS));
  const added = plots.filter(p => p.id.startsWith('spot-infill-'));
  assert.equal(added.length, SPOT_INFILL.length);
  const X = k => pts[stopIndex(stops, LANDMARKS[k])].x, { museum, uni } = glasgowSites(stops, pts);
  const open = [...PARKS, ...SQUARES].map(p => { const d = east((p.x0 + p.x1) / 2) - (p.x0 + p.x1) / 2; return [p.x0 + d, p.x1 + d, p.z0, p.z1]; });
  open.push(...walkPaths(stops, pts).filter(p => p.rect).map(({ rect: r }) => [r.x0, r.x1, r.z0, r.z1]),
    [X('masp') - 27, X('masp') + 27, -80, 12], [X('se') - 25, X('se') + 25, -80, 40],
    Object.assign([museum.x - museum.w / 2 - 6, museum.x + museum.w / 2 + 6, -145, museum.z + museum.d / 2 + 5], { setback: true }),
    [riverStart(stops, pts), riverEnd(stops, pts), RIVER_Z - RIVER_WIDTH / 2, RIVER_Z + RIVER_WIDTH / 2], // water
    Object.assign([uni.x - uni.w / 2 - 17, uni.x + uni.w / 2 + 17, uni.z - uni.d / 2 - 17, uni.z + uni.d / 2 + 17], { setback: true }));
  for (const p of added) {
    const b = bounds(p);
    // ponytail: legacy lots, trees and props follow this fixture's straight-line route (metres off the real curve), so only
    // fixed-coordinate lots are checked here; clearance from legacy lots, urban roads and the bridge street was checked on the live scene.
    for (const q of plots) if (q !== p && /^(spot|urban)-infill-|^gap-fill-/.test(q.id)) assert.ok(!hit(b, bounds(q), 1.5), `${p.id} overlaps ${q.id}`);
    for (const q of backdrop) if (q[1] + q[4] > .35) assert.ok(!hit(b, box(q), 1), `${p.id} overlaps the skyline`);
    for (const r of open) if (!(r.setback && setbackOk(p.id))) assert.ok(!hit(b, r, .5), `${p.id} enters protected public space`);
    if (p.z > -35 && !RAISED.has(p.id)) assert.ok(p.height <= 9.6 + 1e-9, `${p.id} blocks foreground sightlines`);
  }
});
