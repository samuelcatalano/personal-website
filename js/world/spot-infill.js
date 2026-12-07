import { draw } from './blocks.js';
import { rng } from './layout.js';
import { PALETTE as P } from './palette.js';

// Owner-picked empty spots from the aerial plan (2026-12-05), real world coordinates. Own RNG stream, built after the
// urban infill, so no earlier lot, draw or id moves. Footprints stay inside each spot, clear of urban roads, the bridge
// street, landmark setbacks (MASP +-27 m, university 17 m) and walk paths; lots in front of z -35 stay <= 9.6 m.
// [id, x, z, width, depth, floors, floor height, kind, region, archetype?]
export const SPOT_INFILL = [
  // A7 / A9: the MASP forecourt flanks keep their 27 m setback and wander paths; a narrow house pair fits outside each.
  ['a7-0', -166.25, -42, 6.5, 8, 3, 3.2, 'terrace', 'paulista'],
  ['a7-1', -166.25, -32, 6.5, 8, 2, 3.2, 'terrace', 'paulista'],
  ['a9-0', -103.6, -44, 7, 8, 3, 3.2, 'terrace', 'paulista'],
  ['a9-1', -103.6, -31, 7, 8, 2, 3.2, 'terrace', 'paulista'],
  ['b14', 369, -20, 8, 8, 2, 3.4, 'terrace', 'glasgow', 'glasgow-sandstone-gabled-row'],
  // C2: a low quay row on the Clyde's near bank, a 4.7 m quay kept in front of the water, the tenements' back lawn untouched.
  ['c2-0', 386, -26, 10, 6.5, 3, 3.2, 'midrise', 'glasgow', 'glasgow-blonde-bay-tenement'],
  ['c2-1', 400, -26, 10, 6.5, 2, 3.4, 'terrace', 'glasgow', 'glasgow-sandstone-gabled-row'],
  ['c2-2', 414, -26, 10, 6.5, 3, 3.2, 'midrise', 'glasgow', 'glasgow-red-stepped-tenement'],
  ['c11', 534.5, -14, 12, 10, 3, 3.2, 'midrise', 'glasgow', 'glasgow-red-stepped-tenement'],
  ['d1', 691.75, -24.5, 13, 10, 3, 3.2, 'midrise', 'london', 'london-mansion-block'],
  ['d2-0', 707, -24.5, 7, 9, 2, 3.2, 'terrace', 'london', 'london-bay-terrace'],
  ['d2-1', 715.5, -24.5, 7, 9, 3, 3.2, 'terrace', 'london', 'london-bay-terrace'],
  // C4 / C5: only the strip past the university's 17 m setback is built; the rest stays its rear lawn.
  ['c4-0', 414, -121, 10, 9, 4, 3.2, 'midrise', 'glasgow', 'glasgow-blonde-bay-tenement'],
  ['c4-1', 426, -121, 10, 9, 3, 3.2, 'midrise', 'glasgow', 'glasgow-red-stepped-tenement'],
  ['c4-2', 438, -121, 10, 9, 4, 3.2, 'midrise', 'glasgow', 'glasgow-blonde-bay-tenement'],
  ['c5-0', 452, -119.5, 10, 8.5, 3, 3.2, 'midrise', 'glasgow', 'glasgow-red-stepped-tenement'],
  ['c5-1', 464, -119.5, 10, 8.5, 4, 3.2, 'midrise', 'glasgow', 'glasgow-blonde-bay-tenement'],
  ['c5-2', 476, -119.5, 10, 8.5, 3, 3.2, 'midrise', 'glasgow', 'glasgow-red-stepped-tenement'],
  ['c7-0', 499, -102, 14, 9, 4, 3.2, 'midrise', 'glasgow', 'glasgow-red-stepped-tenement'],
  ['c7-1', 499, -115, 14, 10, 5, 3.2, 'midrise', 'glasgow', 'glasgow-blonde-bay-tenement'],
  ['c9-0', 537.5, -80, 18, 9, 4, 3.2, 'midrise', 'glasgow', 'glasgow-blonde-bay-tenement'],
  ['c9-1', 537.5, -67, 18, 9, 3, 3.2, 'midrise', 'glasgow', 'glasgow-red-stepped-tenement'],
  ['c13-0', 628.5, -116, 9, 9, 4, 3.2, 'midrise', 'countryside', 'country-garden-flat'],
  ['c13-1', 640, -116, 9, 9, 3, 3.2, 'midrise', 'london', 'london-mansion-block'],
  ['c13-2', 651.5, -116, 9, 9, 4, 3.2, 'midrise', 'london'],
  ['c13-3', 630, -105, 12, 8, 3, 3.2, 'midrise', 'countryside', 'country-garden-flat'],
  ['c13-4', 648, -105, 12, 8, 3, 3.2, 'midrise', 'london', 'london-mansion-block'],
  ['a6-0', -166, -138, 10, 10, 5, 3.2, 'midrise', 'paulista', 'paulista-brise-apartment'],
  ['a6-1', -153, -138, 10, 10, 8, 3.2, 'office', 'paulista'],
  ['a6-2', -140, -138, 10, 10, 4, 3.2, 'midrise', 'paulista'],
  ['a8-0', -126, -138.5, 10, 9, 4, 3.2, 'midrise', 'paulista'],
  ['a8-1', -113, -138.5, 10, 9, 6, 3.2, 'midrise', 'paulista', 'paulista-brise-apartment'],
  ['a8-2', -100, -138.5, 10, 9, 2, 3.4, 'shop', 'paulista', 'paulista-arcade-shop'],
  ['b3-0', 88, -137, 9, 8, 3, 3.2, 'terrace', 'london', 'london-bay-terrace'],
  ['b3-1', 99, -137, 9, 8, 4, 3.2, 'midrise', 'london', 'london-mansion-block'],
  ['b3-2', 110, -137, 9, 8, 2, 3.4, 'shop', 'london', 'london-corner-pub'],
  ['b4-0', 156, -138, 10, 8, 4, 3.2, 'midrise', 'london', 'london-mansion-block'],
  ['b4-1', 169, -138, 10, 8, 3, 3.2, 'terrace', 'london', 'london-bay-terrace'],
  ['b4-2', 182, -138, 10, 8, 4, 3.2, 'midrise', 'london'],
  ['b5-0', 196, -138, 10, 8, 3, 3.2, 'terrace', 'london', 'london-bay-terrace'],
  ['b5-1', 208, -138, 10, 8, 5, 3.2, 'midrise', 'london', 'london-mansion-block'],
  ['b5-2', 219, -138, 9, 8, 3, 3.2, 'terrace', 'london'],
  ['d8-0', 793, -118.5, 10, 9, 3, 3.2, 'midrise', 'london', 'london-mansion-block'],
  ['d8-1', 806, -118.5, 10, 9, 3, 3.2, 'terrace', 'london', 'london-bay-terrace'],
  ['d8-2', 819, -118.5, 10, 9, 4, 3.2, 'midrise', 'london'],
  ['d13-0', 861, -137, 10, 9, 3, 3.2, 'terrace', 'london', 'london-bay-terrace'],
  ['d13-1', 874, -137, 10, 9, 4, 3.2, 'midrise', 'london', 'london-mansion-block'],
  ['d13-2', 887, -137, 10, 9, 3, 3.2, 'terrace', 'london', 'london-bay-terrace'],
  // A10 / A11 (owner-marked 2026-12-07, the paved block west of the hero plaza that the opening crane looks down on): two taller
  // flats north of the side street (the owner raised them past the 9.6 m foreground cap), set between the planned access lanes
  // (x -343..-341, -331..-329, -319..-317), and three houses south of it, between the lanes at x -355..-353 and -342..-340.
  // Appended last, so the shared RNG stream leaves every earlier spot as it was.
  ['a10-0', -336, 3, 9.5, 9, 6, 3.2, 'midrise', 'paulista', 'paulista-brise-apartment'],
  ['a10-1', -324, 3, 9.5, 9, 5, 3.2, 'midrise', 'paulista'],
  ['a11-0', -335.5, 21, 8, 8, 2, 3.2, 'terrace', 'paulista'],
  ['a11-1', -323, 21, 8, 8, 2, 3.2, 'terrace', 'paulista'],
  ['a11-2', -347.5, 21, 8, 8, 2, 3.2, 'terrace', 'paulista'],
];

const KINDS = { midrise: 0, office: 1, shop: 2, terrace: 3 };
export function buildSpotInfill(add, onArchitecturePlot) {
  const r = rng(20261205);
  SPOT_INFILL.forEach(([id, x, z, width, depth, floors, fh, kind, region, archetype], i) => {
    const emit = onArchitecturePlot && (plot => onArchitecturePlot({ ...plot, region, ...(archetype ? { archetype } : {}) }));
    const wall = [P.cream, P.sandstone, P.ochre, P.terracotta, P.mint][i % 5];
    draw(add, x, z, [width, depth, floors, fh, wall, P.white, KINDS[kind], 1], r, r, false, false, emit, `spot-infill-${id}`);
  });
}
