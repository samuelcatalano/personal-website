import { ROAD as RD, furnitureSpots, LEGACY_GAPS as GAPS, GAP_TOTAL, legacyStops, SWAP_GAP, east, eastAdd, routePoints, routeCurve, STOP_SPACING, RIVER_Z, LANDMARKS, LONDON_EYE_X_OFFSET, rng, riverEnd, riverStart, stopIndex, ukStart, regions, towerX, underpassFrames, UNDERPASS, swapTunnelFrame } from './layout.js';
import { house } from './houses.js';
import { RIVER_RUN } from './underwater-profile.js';
import { phoneBox } from './phone.js';
import { lampPost, lampPoolAt } from './street-lamp.js';
import { swapPlazaLights } from './swap-plaza-spots.js';
import { PALETTE as P } from './palette.js';
import { buildBlocks, buildGapFill } from './blocks.js';
import { buildUrbanInfill } from './urban-infill.js';
import { buildSpotInfill } from './spot-infill.js';
import { buildParks } from './parks.js';
import { buildCountry } from './country.js';
import { hazeTone } from './backdrop.js';
import { buildGlasgowEdges } from './glasgow.js';
import { applyArchitectureLayoutOffset } from './layout-data.js';
import { fxOn } from './fx.js';
const PATCH = P.patch, ROAD = P.road, LINE = P.cream;
const BANK = P.taupe, PATH = P.stone, CREAM = P.cream;
// Round 2: the candy hues (terracotta, ochre, mint, salmon, sky blue) are pulled toward stone for ordinary mid/high-rise lots only; chroma 0.78 in the UK, 0.86 in Brazil (warmer). Same length and order, so the r() sequence and every layout stay put. Townhouses (houses.js) keep their approved palette.
const mute = (k, ...hexes) => hexes.map((h) => hazeTone(h, k));
const [UK_TERRA, UK_OCHRE, UK_MINT, UK_SALMON, UK_SKY] = mute(0.78, P.terracotta, P.ochre, P.mint, P.salmon, P.skyBlue);
const [BR_TERRA, BR_OCHRE, BR_MINT, BR_SALMON, BR_SKY] = mute(0.86, P.terracotta, P.ochre, P.mint, P.salmon, P.skyBlue);
const UK_WALLS = [CREAM, '#d8d0c2', P.stone, UK_TERRA, UK_OCHRE, UK_MINT, UK_SALMON, UK_SKY, P.offWhite];
const BR_WALLS = [P.stone, '#d8d0c2', '#bdb3a4', P.concreteDark, P.concreteMid, BR_TERRA, BR_OCHRE, BR_MINT, BR_SALMON, BR_SKY, P.offWhite];
const ROOF = P.roof, ROOFS = [P.brick, P.roof, P.oak, P.steel], // ponytail: tint by position keeps r() sequence
   GLASS = P.glass, WINDOW_LIT = P.lit;
export const CLEAR = 4.5;
const TRUNK = P.trunk, LEAF = P.leaf, LEAF_SHADE = P.grass;
function townhouse(add, x, z, side, br, r, roofStacks) {
  const w = 9, d = 7, floors = side === 1 ? 2 : br ? 2 + (r() < 0.25) : 2 + (r() < 0.6 ? 1 : 0);
  const h = floors * 2.8, wall = (br ? BR_WALLS : UK_WALLS)[Math.floor(r() * (br ? BR_WALLS.length : UK_WALLS.length))];
  const face = z - side * (d / 2 + 0.08);
  add(x, 0, z, w, h, d, wall);
  add(x, 0, z, w + 0.2, 0.38, d + 0.2, ROOF);
  add(x, h - 0.25, z, w + 0.45, 0.3, d + 0.45, CREAM);
  const rc = ROOFS[Math.abs(Math.round(x * 0.37 + z * 0.11)) % ROOFS.length];
  add(x, h, z, w, 0.42, d + 0.7, rc); // roof abuts its neighbour: no coplanar overlap
  add(x, h + 0.42, z, w * 0.74, 0.32, d * 0.72, rc);
  const stacks = roofStacks && side === 1;
  if (!br && r() < 0.5) { const sx = r() < 0.5 ? -2.4 : 2.4; if (!stacks) add(x + sx, h + 0.7, z, 0.65, 1.1, 0.7, ROOF); }
  if (stacks) {
    for (const dx of [-(w * 0.37 - 0.5), w * 0.37 - 0.5]) {
      add(x + dx, h + 0.74, z, 0.9, 1.1, 0.7, BANK);
      add(x + dx, h + 1.84, z, 0.3, 0.35, 0.3, ROOF);
    }
    add(x, h + 0.74, z - side * (d * 0.36 - 0.12), w * 0.74, 0.28, 0.16, CREAM);
  }
  for (const dx of [-w / 2 + 0.18, w / 2 - 0.18]) add(x + dx, 0.42, face, 0.22, h - 0.72, 0.18, BANK);
  for (let floor = 0; floor < floors; floor++) {
    add(x, 0.42 + floor * 2.8, face, w + 0.06, 0.12, 0.22, BANK);
    for (const dx of [-2.15, 2.15]) {
      const y = 0.65 + floor * 2.8, lit = r() < 0.08;
      add(x + dx, y, face, 1.5, 1.9, 0.16, CREAM);
      add(x + dx, y + 0.18, face - side * 0.1, 1.12, 1.48, 0.08, lit ? WINDOW_LIT : GLASS);
      add(x + dx, y + 0.18, face - side * 0.15, 0.12, 1.52, 0.12, BANK);
      add(x + dx, y + 0.86, face - side * 0.15, 1.16, 0.12, 0.12, BANK);
      add(x + dx, y + 0.08, face - side * 0.2, 1.7, 0.18, 0.42, BANK);
      if (br && floor > 0) add(x + dx, y - 0.18, face - side * 0.24, 1.65, 0.16, 0.5, PATH);
    }
  }
  add(x, 0.12, face, 1.55, 2.38, 0.2, CREAM);
  add(x, 0.25, face - side * 0.14, 1.12, 2.02, 0.1, ROOF);
  add(x, 1.7, face - side * 0.21, 0.18, 0.18, 0.08, WINDOW_LIT);
  add(x, 2.48, face - side * 0.12, 1.7, 0.2, 0.34, BANK);
  add(x, 0.22, face - side * 0.12, 1.72, 0.18, 0.34, BANK);
  return { kind: 'terrace', x, z, width: w, depth: d, height: h + (stacks ? 2.2 : 1.3) };
}
const FULL_CROWNS = !globalThis.matchMedia || globalThis.matchMedia('(min-width: 768px)').matches; // desktop only (see REALISM in textures.js); phones keep the shipped crowns
const broadleaf = (r) => ({ h: 2.6 + r() * 0.6, crown: FULL_CROWNS ? 2.25 + r() * 0.6 : 1.8 + r() * 0.5 }); // ~25% fuller street crowns; radius stays <= 1.45 m, inside the 2.3 m pavement clearance to the plots
// Crown shapes by variant: [x, z] scale of the crown. Variant 0 is the street tree everywhere else; the start park's trees pick 0-2 (parks.js).
const TREE_SHAPES = [[1, 1], [1, 1], [1.12, 0.9]];
export function tree(add, x, z, { h, crown, base = 0.1, variant = 0 }) {
  const [sx, sz] = TREE_SHAPES[variant % 3], m = variant % 2 ? -1 : 1, cx = crown * sx, cz = crown * sz; // odd variants mirror the side lobes
  add(x, base, z, 0.32, h - base, 0.32, TRUNK); // starts on the paving top: no coplanar sides with it
  add(x, h - 0.4, z, cx, 1.1, cz, LEAF);
  // side lobes wider, still inside the crown radius (offset + radius <= crown); same box count and heights
  add(x - m * cx * 0.22, h + 0.2, z + m * cz * 0.16, cx * 0.6, 1, cz * 0.6, LEAF_SHADE);
  add(x + m * cx * 0.2, h + 0.15, z - m * cz * 0.2, cx * 0.56, 0.9, cz * 0.56, LEAF);
}
const ROAD_RUNOUT = 24; // metres of carriageway past the last stop
// Samples along the curve every ~`step` m (curve param is per stop, so count follows each segment's length)
const ticks = (pts, step) => [...pts.slice(1).flatMap((q, s) => {
  const m = Math.ceil(Math.hypot(q.x - pts[s].x, q.z - pts[s].z) / step);
  return Array.from({ length: m }, (_, k) => (s + k / m) / (pts.length - 1));
}), 1];
// The legacy (gap-less) route with the caller's curve type; a test's plain polyline object gets a polyline.
const legacyCurve = (curve, lp) => curve.points ? routeCurve({ CatmullRomCurve3: curve.constructor, Vector3: curve.points[0].constructor }, lp) : (() => {
  const seg = (u) => { const f = u * (lp.length - 1), i = Math.min(Math.floor(f), lp.length - 2); return [lp[i], lp[i + 1], f - i]; };
  return { getPointAt: (u) => { const [a, b, t] = seg(u); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; },
    getTangentAt: (u) => { const [a, b] = seg(u), l = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; } };
})();
// The city: the road itself follows the real route; everything seeded (frontage, lamps, trees, kiosks, blocks, parks, country, Glasgow) is generated on the
// legacy route and moved by east() (layout.js), so SWAP_GAP never changes a draw or a position id. ponytail: anything spanning the legacy border moves whole.
export function buildCity(add, stops, pts, curve, onTree, onBuildingPlot, onArchitecturePlot, onPublicRealm) {
  const emitArchitecturePlot = onArchitecturePlot && (plot => onArchitecturePlot(applyArchitectureLayoutOffset(plot)));
  const pilotCrossings = buildRoad(add, stops, pts, curve);
  const legacy = legacyStops(stops), lp = routePoints(legacy.length, GAPS), mv = (p) => ({ ...p, x: east(p.x) }); // the city map is the legacy road
  if (!SWAP_GAP) return { lamps: buildLegacy(add, legacy, lp, legacyCurve(curve, lp), onTree, onBuildingPlot, emitArchitecturePlot, onPublicRealm), pilotCrossings };
  const lamps = buildLegacy(eastAdd(add), legacy, lp, legacyCurve(curve, lp), onTree && ((x, ...a) => onTree(east(x), ...a)), onBuildingPlot && ((p) => onBuildingPlot(mv(p))),
    emitArchitecturePlot && ((p) => emitArchitecturePlot(mv(p))), onPublicRealm && ((z) => { const d = east((z.x0 + z.x1) / 2) - (z.x0 + z.x1) / 2; onPublicRealm({ ...z, x0: z.x0 + d, x1: z.x1 + d }); }));
  buildGapFill(add, emitArchitecturePlot); // the strip SWAP_GAP opened (real coordinates, own rng)
  buildUrbanInfill(add, emitArchitecturePlot);
  buildSpotInfill(add, emitArchitecturePlot); // owner-picked empty spots (real coordinates, own rng)
  const f = swapTunnelFrame(curve, stops); // the plaza over the tunnel (swap-plaza.js): the fingerpost's lantern lights the whole plaza
  lampPoolAt(f.x, f.z, 1.8);
  for (const [lx, lz, k] of swapPlazaLights()) lampPoolAt(f.x + f.tx * lx - f.tz * lz, f.z + f.tz * lx + f.tx * lz, k); // lamps, phone box, newsstand and cart on the plaza's rim
  return { lamps: lamps.map(([x, z]) => [east(x), z]), pilotCrossings };
}
// Ground skirt, river banks, carriageway (with the pilot crossings) and kerb/pavement strips along the real route; no rng.
function buildRoad(add, stops, pts, curve) {
  const span = pts.length * STOP_SPACING + GAP_TOTAL + 120;
  // Skirt: ground runs 600 m past both route ends and 300 m south, so no sky shows under the skyline at the hero's left edge.
  // ponytail: flat pave to the fog; real terrain/horizon dressing if the camera ever tilts to the world's rim.
  add(GAP_TOTAL / 2, -1, 100, span + 1200, 1, 400, P.pave);
  const x0 = riverStart(stops, pts), rEnd = riverEnd(stops, pts), mid = (x0 + rEnd) / 2, len = rEnd - x0;
  const pilotX0 = pts[stopIndex(stops, LANDMARKS.eye)].x + 12, pilotX1 = towerX(stops, pts) - 20;
  // quay and path stay continuous at the viaduct crossings: the river bridge (underpass.js riverBridge) passes over them at 3.6 m or more
  for (const side of [-1, 1]) {
    const edge = RIVER_Z + side * 12;
    add(mid, -0.08, edge, len, 0.18, 2.2, BANK);
    add(mid, 0.02, edge + side * 2.1, len - 0.1, 0.12, 3.2, PATH);
    for (let x = x0 + 7, k = 0; x < rEnd; x += 18, k++) {
      const z = edge + side * 3.1;
      if (FULL_CROWNS && fxOn('quay') && add.plant) { // a low stone planter: clipped hedge, then a looser shrub at alternate ends (?fx=-quay restores the two boxes)
        const end = k % 2 ? -1 : 1, tint = [P.white, P.offWhite, P.gravel][k % 3], px = k ? x : x - 1.9; // the first one makes room for a foot of the Ponte Estaiada
        add(px, 0.14, z, 2.7, 0.36, 0.86, P.stone); add(px, 0.5, z, 2.54, 0.03, 0.7, P.dirt);
        for (const dx of [-0.42, 0.36]) add.plant('hedge', px - end * 0.36 + dx, 0.52, z, 0.92, 0.52, 0.66, tint, dx * 0.2);
        add.plant('shrub', px + end * 0.92, 0.52, z, 0.72, 0.74, 0.7, tint, k * 1.7);
        continue;
      }
      add(x, 0.02, edge + side * 3.1, 1.2, 0.42, 0.7, PATCH);
      add(x + 1.3, 0.02, edge + side * 3.1, 0.55, 0.7, 0.55, LEAF);
    }
  }
  let crossings = 0;
  const pilotCrossings = []; // curve u of each pilot crossing; roadmarks.js keeps longitudinal paint clear of them
  ticks(pts, 1.4).forEach((u, i) => {
    if (i % 2) return;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    add(p.x, -0.18, p.z, 2 * RD.half, 0.24, 2 * RD.half, ROAD); // top 0.06: 1 cm under the 0.07 pavements/tiles/lawns that overlap it
    // painted lines: roadmarks.js
    if (crossings < 2 && p.x >= (crossings ? pilotX1 - 4 : pilotX0 + 4) && p.x <= pilotX1 - 2) {
      for (let k = -2; k <= 2; k++) {
        const x = p.x + t.x * k * 0.8, z = p.z + t.z * k * 0.8;
        add(x, -0.035, z, Math.abs(t.x) >= Math.abs(t.z) ? 0.45 : 2 * RD.half, 0.02, Math.abs(t.x) >= Math.abs(t.z) ? 2 * RD.half : 0.45, LINE);
      }
      crossings++; pilotCrossings.push(u);
    }
  });
  for (const [i, u] of ticks(pts, 0.7).entries()) {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const nx = -t.z, nz = t.x;
    const pilot = p.x >= pilotX0 + 1.65 && p.x <= pilotX1 - 1.65;
    for (const side of [-1, 1]) {
      const ry = Math.atan2(-t.z, t.x), len = 0.95, lap = (i % 2) * 0.002; // segments follow the tangent and overlap their neighbours: no stair-steps or gaps on curves; every other one 2 mm higher, or the turned paving of both flickered where they overlap
      add(p.x + nx * side * RD.curb, 0.07, p.z + nz * side * RD.curb, len, 0.1 + lap, RD.padIn - RD.half, P.pave, ry);
      const mid = (RD.padIn + RD.padOut) / 2, px = p.x + nx * side * mid, pz = p.z + nz * side * mid;
      add(px, -0.02, pz, len, 0.12 + lap, RD.padOut - RD.padIn, P.paverWarm, ry);
      if (pilot && i % 9 === 0) add(px, 0.12, pz, 0.55, 0.004, 0.55, P.gravel);
    }
  }
  // The carriageway used to stop dead at the last stop (Wembley): run it on past the end along the final tangent, with its kerbs.
  // ponytail: plain asphalt, no paint and no junction; connect it to urban-roads.js if the street is ever extended for real.
  const tEnd = curve.getTangentAt(1), pEnd = curve.getPointAt(1), ryEnd = Math.atan2(-tEnd.z, tEnd.x);
  for (let d = 2; d <= ROAD_RUNOUT; d += 2) {
    const x = pEnd.x + tEnd.x * d, z = pEnd.z + tEnd.z * d;
    add(x, -0.18, z, 2 * RD.half, 0.24, 2 * RD.half, ROAD);
    for (const side of [-1, 1]) {
      const nx = -tEnd.z * side, nz = tEnd.x * side, mid = (RD.padIn + RD.padOut) / 2;
      add(x + nx * RD.curb, 0.07, z + nz * RD.curb, 2.3, 0.1, RD.padIn - RD.half, P.pave, ryEnd);
      add(x + nx * mid, -0.02, z + nz * mid, 2.3, 0.12, RD.padOut - RD.padIn, P.paverWarm, ryEnd);
    }
  }
  return pilotCrossings;
}
// Everything seeded, in whatever route coordinates it is given (legacy when SWAP_GAP is set); returns the lamp positions.
function buildLegacy(add, stops, pts, curve, onTree, onBuildingPlot, onArchitecturePlot, onPublicRealm) {
  // No tree on the Estaiada deck, ramps or junction (all callers draw first, so the rng stays aligned). Deck runs x = ex (far bank to river), bends to the avenue at ex - 8 (landmark-geometry.js estaiadaRoute).
  const ex = pts[stopIndex(stops, LANDMARKS.estaiada)].x, ex0 = ex - 16, ex1 = ex + 7, ez0 = RIVER_Z - 43, ez1 = pts[stopIndex(stops, LANDMARKS.estaiada)].z + 1;
  const onEstaiada = (x, z) => x > ex0 && x < ex1 && z > ez0 && z < ez1; // ponytail: bbox, not per-segment distance
  // Overpass corridors: the embankment road runs across the route to +-UNDERPASS.end; nothing of the countryside/Glasgow edge may stand on it (cars drive there)
  // River leg of a crossing (underpass.js riverBridge): nothing (plaza paving, planters, trees) stands within 13 m of the road axis from the embankment end to 6 m past the far
  // bank, on either side of the water. ponytail: river range in the legacy frame this function draws in (riverStart/End of the same pts); bank = river edge 11 m from RIVER_Z.
  const rx0 = riverStart(stops, pts), rx1 = riverEnd(stops, pts);
  const onRiverLeg = (u, a, c, r) => { if (u.x <= rx0 || u.x >= rx1 || Math.abs(a) >= 13 + r) return false; const sg = Math.sign(RIVER_Z - u.z) * Math.sign(u.tx), bank = Math.abs(RIVER_Z + Math.sign(u.z - RIVER_Z) * 11 - u.z) * Math.abs(u.tx); return sg * c > UNDERPASS.end && sg * c < bank + RIVER_RUN + 6 + r; };
  const ups = underpassFrames(curve, stops), onOverpass = (x, z, r) => ups.some((u) => { const dx = x - u.x, dz = z - u.z, a = dx * u.tx + dz * u.tz, c = -dx * u.tz + dz * u.tx; return Math.abs(a) < UNDERPASS.base + 2 + r && Math.abs(c) < UNDERPASS.end + 3 + r || onRiverLeg(u, a, c, r); });
  const treeAt = onTree && ((x, z, shape) => { if (!onEstaiada(x, z) && !onOverpass(x, z, (shape.crown || 2) / 2 + 0.3)) onTree(x, z, shape); });
  const drawTree = treeAt ? (_add, x, z, shape) => treeAt(x, z, shape) : (a, x, z, shape) => { if (!onEstaiada(x, z) && !onOverpass(x, z, (shape.crown || 2) / 2 + 0.3)) tree(a, x, z, shape); };
  const spots = furnitureSpots(stops, curve).map((o) => o.xz);
  const free = (x, z) => spots.every(([a, b]) => Math.hypot(a - x, b - z) > CLEAR); // ponytail: skip, not shift
  const lamps = [], occ = [], obst = [], r = rng(2026), hq = rng(8821), hq2 = rng(4417), noop = () => {}, mx = pts[stopIndex(stops, LANDMARKS.masp)].x, gl = pts[stopIndex(stops, LANDMARKS.glasgow)], ukId = stops[ukStart(stops)].id, LM = new Set([...Object.values(LANDMARKS), ukId]); // ukId: far side of the first UK stop keeps skipping frontage draws (blocks.js riverfront infill owns it)
  const rgs = regions(stops, pts);
  const seX = pts[stopIndex(stops, LANDMARKS.se)].x, ukX = pts[ukStart(stops)].x, eyeX = pts[stopIndex(stops, LANDMARKS.eye)].x + LONDON_EYE_X_OFFSET;
  ticks(pts, 1.4).forEach((u, i) => {
    if (i % 16 !== 8) return;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const nx = -t.z, nz = t.x;
    for (const side of [-1, 1]) {
      const x = p.x + nx * side * 9.4, z = p.z + nz * side * 9.4;
      if (!free(x, z) || Math.hypot(x - eyeX, z - (RIVER_Z + 20.4)) < 7) continue; // London Eye A-frame feet (landmark-geometry.js: local z +7.4, x ±3.6)
      lampPost(x, z, Math.atan2(nz * side, -nx * side), x >= ukX - 15 ? 'uk' : 'br'); // arm (local +x) reaches over the road
      obst.push([x, z]);
      lamps.push([x, z]);
    }
  });
  // Frontage sites: every stop plus filler sites (same 30 m rhythm) along the gaps; the long gaps only keep the London ones (country.js builds the outskirts between)
  const filler = GAPS.flatMap((g, gi) => Array.from({ length: g.size < 100 ? g.size / STOP_SPACING - 1 : g.size / STOP_SPACING }, (_, k) => k + 1).map((k) => ({ g, k, x: pts[g.after].x + k * STOP_SPACING, rg: rgs[gi - 1] })).filter(({ g, x, rg }) => g.size < 100 || (gi === 1 ? x <= rg.sub[1] + 10 : x >= rg.sub[0] - 10)).map(({ g, x, rg }) => { // out leg: London from the Eye to the sub edge; return leg: sub edge to Tribal
    const q = curve.getPointAt(ticks(pts, 0.7).reduce((a, u) => Math.abs(curve.getPointAt(u).x - x) < Math.abs(curve.getPointAt(a).x - x) ? u : a, 0));
    return { p: { x, z: q.z }, i: g.after, filler: true, sparse: !!rg && (g.after === 10 ? x >= rg.sub[1] : x < rg.sub[0]) };
  }));
  // North Star canopy rhythm: extra verge trees on the same grass strip, placed by stable hash (layout rng untouched)
  const canopy = (p, side) => {
    for (const dx of [-11.5, -3.2, 3.2, 11.5]) {
      const x = p.x + dx, z = p.z + side * 10.3, hsh = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      if (!free(x, z) || obst.some(([a, b]) => Math.hypot(a - x, b - z) < 3.4)) continue;
      drawTree(add, x, z, { h: 3 + hsh * 0.6, crown: 3 + hsh * 0.5 }); obst.push([x, z]);
    }
  };
  [...pts.map((p, i) => ({ p, i })), ...filler].forEach(({ p, i, filler, sparse }) => {
    const br = stops[i].country === 'BR' && i >= 2;
    for (const side of [-1, 1]) {
      add(p.x, 0, p.z + side * 10.5, 25, 0.035, 3.2, PATCH);
      if (side === -1 && !filler && LM.has(stops[i].id)) { if (stops[i].id === ukId) canopy(p, side); continue; }
      for (const dx of sparse ? [0] : [-9, 0, 9]) { // sparse: last London houses before the fields
        if (side === 1 && stops[i].id === 'contact' && dx === 0) continue;
        const x = p.x + dx, hz = p.z + side * (side === 1 ? 21 : 17);
        // MASP and Glasgow need clear far-side sightlines; townhouse still runs on a no-op so r() stays aligned.
        const glasgowSquare = side === -1 && Math.abs(p.x + dx - gl.x) < 25 && hz + 4.5 > gl.z - 43 && hz - 4.5 < gl.z - 17, tower = side === -1 && Math.abs(p.x + dx - towerX(stops, pts) + 3) < 33; // the Tower Bridge promenade loop
        const show = !tower && !(side === 1 && Math.abs(x - ukX) < 23) && Math.abs(p.x + dx - seX) >= 29.5 && !(side === -1 && (Math.abs(p.x + dx - mx) < 29.5 || glasgowSquare)) && !(side === 1 && Math.abs(p.x + dx - pts[pts.length - 1].x) < 35);
        const uk = stops[i].country === 'UK', hr = Math.abs(x - ukX) < 23 ? hq2 : hq; // hr: plots the old airport hid get their own rng so every other house keeps its draws
        const id = `frontage-${filler ? 'gap' : 'stop'}-${stops[i].id}-${Math.round(p.x)}-${side}-${dx}`;
        const townhousePlot = townhouse(show && !uk && !onArchitecturePlot ? add : noop, x, hz, side, br, r, i >= 2);
        if (show && !uk && onArchitecturePlot) onArchitecturePlot({ ...townhousePlot, id });
        if (show && uk) {
          const floors = side === 1 ? 2 : 3 + (hr() < 0.4);
          const removed = id === 'frontage-stop-recs-765--1-9'; // Owner-marked Wembley obstruction; keep RNG and neighbouring lots unchanged.
          if (onArchitecturePlot && !removed) onArchitecturePlot({ id, kind: 'terrace', x, z: hz, width: 9, depth: 7, height: floors * 3.1 + (side === 1 ? 0.6 : 2.7) });
          house(onArchitecturePlot || removed ? noop : add, hr, x, hz, -side, 9, 7, floors, 3.1, side === 1);
        }
        occ.push([p.x + dx - 5, p.x + dx + 5, hz - 4.5, hz + 4.5]);
      }
      for (const dx of [-8, 8]) {
        const x = p.x + dx + (r() - 0.5) * 2, z = p.z + side * 10.2;
        const h = broadleaf(r); // always draw rng so layout stays stable
        if (free(x, z)) { drawTree(add, x, z, h); obst.push([x, z]); }
      }
      canopy(p, side);
    }
  });
  // London kiosks on the pavement (own rng: nothing else shifts)
  const kq = rng(6403), u0 = (ukStart(stops) - 0.3) / (stops.length - 1), kiosks = [];
  for (let tries = 0; kiosks.length < 15 && tries < 400; tries++) {
    const u = u0 + kq() * (1 - u0), side = kq() < 0.5 ? -1 : 1, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const x = p.x - t.z * side * RD.furniture, z = p.z + t.x * side * RD.furniture;
    if (!free(x, z) || onOverpass(x, z, 1) || [...obst, ...kiosks].some(([a, b]) => Math.hypot(a - x, b - z) < 3.5)) continue;
    phoneBox(add, x, z, Math.atan2(t.z * side, -t.x * side)); // door faces the road
    kiosks.push([x, z]);
  }
  // North Star avenue rows: dense street trees on the verge strip every ~7 m, same frontage exclusions as the houses (MASP/Sé/Glasgow/Tower sightlines, Wembley); own hash, layout rng untouched
  const lastX = pts[pts.length - 1].x, towX = towerX(stops, pts), bbX = pts[stopIndex(stops, LANDMARKS.bigben)].x;
  const blocked = (x, side) => side < 0 ? (x > bbX - 15 && x < eyeX + 17) || Math.abs(x - mx) < 29.5 || Math.abs(x - seX) < 29.5 || Math.abs(x - gl.x) < 25 || Math.abs(x - towX + 3) < 33 : Math.abs(x - seX) < 29.5 || Math.abs(x - ukX) < 23 || Math.abs(x - lastX) < 35; // ponytail: x-only test, mirrors the frontage rules above
  for (const u of ticks(pts, 7)) {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    for (const side of [-1, 1]) {
      const x = p.x - t.z * side * 10.3, z = p.z + t.x * side * 10.3, hsh = Math.abs(Math.sin(x * 12.9898 + z * 78.233 + 5) * 43758.5453) % 1;
      if (blocked(p.x, side) || !free(x, z) || [...obst, ...kiosks].some(([a, b]) => Math.hypot(a - x, b - z) < 4.2)) continue;
      drawTree(add, x, z, { h: 3 + hsh * 0.6, crown: 3.1 + hsh * 0.5 }); obst.push([x, z]);
    }
  }
  const addOff = (x, y, z, w, h, d, ...rest) => { if (!onOverpass(x, z, Math.min(w, d) / 2)) add(x, y, z, w, h, d, ...rest); };
  if (add.plant) addOff.plant = (kind, x, y, z, w, h, d, tint, yaw = 0) => { if (!onOverpass(x, z, Math.hypot(w, d) / 2)) add.plant(kind, x, y, z, w, h, d, tint, yaw); };
  const plotOff = onArchitecturePlot && ((p) => { if (!onOverpass(p.x, p.z, Math.max(p.width, p.depth) / 2)) onArchitecturePlot(p); });
  rgs.forEach((rg, leg) => buildCountry(addOff, curve, drawTree, rg.ctry, leg, plotOff));
  buildGlasgowEdges(addOff, stops, pts, curve, drawTree, plotOff);
  buildBlocks(add, stops, pts, curve, occ, onBuildingPlot, onArchitecturePlot);
  buildParks(addOff, stops, pts, curve, occ, treeAt, onPublicRealm); // after the blocks: own rng, reads the free plazas, never shifts a block
  return lamps;
}
