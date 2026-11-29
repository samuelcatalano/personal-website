import { ROAD, rng, stopIndex, towerX, copan, glasgowSites, RIVER_Z, LANDMARKS as L, SWAP_GAP, SWAP_TUNNEL, STOP_SPACING, ukStart } from './layout.js';
// Pure data (no three): people looks and where they walk. Simulation in people.js, drawing in npc3d.js.
export const SKIN = ['#f6d9c4', '#efc3a0', '#d9a579', '#b9824f', '#8a5a35', '#5e3a22', '#3d2517'];
const HAIR = ['#1b1714', '#3a2415', '#6b4328', '#d9b86a'], GREY = '#b5b5b0';
const TOPS = ['#a75b49', '#597994', '#71876a', '#b59653', '#f2f2ee', '#222831', '#80667e', '#e87d3e', '#d96a8c', '#5a6b3a', '#4a90a4'];
const BOTTOMS = ['#2b3a55', '#1f2328', '#4a5a78', '#7a6a55', '#3d3d3d', '#6b4f3a', '#a89c86', '#5b3a5e'];
const SHOES = ['#1a1a1a', '#f2f2ee', '#5a3a22', '#c0392b', '#2e6fb7'];
const pick = (r, a) => a[r() * a.length | 0], between = (r, a, b) => a + r() * (b - a);
export function makeLook(r) {
  const adult = r() < 0.7, female = r() < 0.5;
  const kind = adult ? (female ? 'woman' : 'man') : (female ? 'girl' : 'boy');
  const height = adult ? (female ? between(r, 1.6, 1.8) : between(r, 1.68, 1.9)) : between(r, 1.1, 1.35);
  const x = r(); // hair style roll
  const hairStyle = kind === 'man' ? (x < 0.15 ? 'bald' : 'short')
    : kind === 'woman' ? (x < 0.6 ? 'long' : x < 0.8 ? 'bun' : 'ponytail')
    : kind === 'boy' ? 'short' : (x < 0.6 ? 'long' : 'ponytail');
  const hair = adult && r() < 0.12 ? GREY : pick(r, HAIR); // always draws the same rolls
  const speed = adult ? between(r, 0.72, 0.82) : between(r, 0.56, 0.64); // scales the 3D walkers' clip speed
  return {
    kind, height, skin: pick(r, SKIN), hair, hairStyle, top: pick(r, TOPS), bottom: pick(r, BOTTOMS), shoes: pick(r, SHOES),
    shoulder: height * (female ? 0.24 : adult ? 0.26 : 0.24), speed,
  };
}
// Lane offsets sit on the pavement (ROAD.padIn..padOut), inside the sign posts at ROAD.furniture; inner and outer lanes walk opposite ways.
const IN = ROAD.padIn + 0.35, OUT = ROAD.padIn + 1.35, LANES = [[IN, 1], [OUT, -1], [-IN, -1], [-OUT, 1]];
const LONDON_HOTSPOTS = new Set(['thames', 'thames-front']);
const THAMES_TRACKS = Object.freeze({
  '1:adult': Object.freeze({ inset: 0.65, speed: 0.78 }),
  '1:child': Object.freeze({ inset: 1.17, speed: 0.6 }),
  '-1:adult': Object.freeze({ inset: 1.69, speed: 0.76 }),
  '-1:child': Object.freeze({ inset: 2.21, speed: 0.62 }),
});
const THAMES_FRONT_TRACK_INSET = Object.freeze({ 1: 0.05, '-1': 0.57 });
const THAMES_FRONT_SPEED = 0.62;
const DENSE_WANDER = new Set(['glasgow-cross', 'glasgow-west', 'glasgow-front', 'masp-west', 'masp-east', 'masp-front']);
// Plaza cells: rect loops tiled over the open paving that the plaza loops and strips leave empty. MASP: x offset from the MASP stop, absolute z. George Square: x offset from the square's centre line, z offset from squareZ. Beds, trunks and the statue plinth stay clear (tests/crowd.test.mjs).
const MASP_CELLS = [[-15, -7, -20, -15], [-5, 3, -20, -15], [5, 13, -20, -15], [-24.5, -19.5, -50, -42], [-24.5, -19.5, -40, -32], [-24.5, -19.5, -30, -22]]; // existing paved front and west corridors, outside the central lawn
const SQUARE_MAX = 13; // owner-set crowd size for George Square
const SQUARE_CELLS = [[-19, -12, -3, 2], [14, 19, -1, 3]]; // two outer cells (about 14 walkers), clear of the Wellington plinth: the middle ones next to the Wellington plinth crowded into collisions
const crowdWeight = (path) => path.name?.startsWith('estaiada-') ? 6 : LONDON_HOTSPOTS.has(path.name) ? 4 : path.name?.startsWith('hero-garden-') || DENSE_WANDER.has(path.name) ? 3 : 1;
const crowdKind = (look) => /boy|girl/.test(look.kind) ? 'child' : 'adult';
const thamesTrack = (look, dir) => THAMES_TRACKS[`${dir}:${crowdKind(look)}`];
// Plaza rectangles (world x/z), checked free of boxes with a three stub; z is relative to the river line the landmarks hang on.
export function walkPaths(stops, pts) {
  const X = (k) => pts[stopIndex(stops, L[k])].x, cp = copan(stops, pts), wx = pts[pts.length - 1].x;
  const { museum, uni } = glasgowSites(stops, pts);
  const g = pts[stopIndex(stops, L.glasgow)], squareZ = g.z - 28;
  const rect = (x0, x1, z0, z1) => ({ x0, x1, z0: RIVER_Z + z0, z1: RIVER_Z + z1 });
  return [
    ...LANES.map(([offset, dir]) => ({ type: 'lane', offset, dir })),
    { type: 'loop', name: 'masp', rect: rect(X('masp') - 18, X('masp') + 18, -9, 23) }, // in front of MASP (z -54..-22)
    { type: 'loop', name: 'paulista', rect: rect(cp.x - 18, cp.x + 20, 11, 18) }, // between the houses and the Copan
    { type: 'loop', name: 'thames', rect: rect(X('bigben') - 10, X('eye') + 25, 19, 31) }, // ponytail: starts at xdesign; the riverfront infill and Millimetric houses block 'move'; ends before the countryside
    { type: 'loop', name: 'tower', rect: rect(towerX(stops, pts) - 30, towerX(stops, pts) + 24, 19, 31) }, // Tower Bridge promenade, starts after the thames loop
    { type: 'loop', name: 'wembley', rect: rect(wx + 14, wx + 40, 19, 28) }, // beside the closing figure
    { type: 'loop', name: 'glasgow-uni', rect: rect(museum.x + museum.w / 2 + 2, uni.x + 30, -27, -13) }, // far-bank promenade in front of the university, from the museum's east edge; water is north of z -11, hill front at z -28
    { type: 'loop', name: 'se', rect: rect(X('se') - 20, X('se') + 20, -4, 14) }, // below the cathedral steps, above the existing garden
    ...[
      ['se-inner', X('se') - 18, X('se') + 18, -49, -31, 0.08], ['se-front', X('se') - 12, X('se') + 56, -14, -11],
      ['se-west', X('se') - 20, X('se') - 14, -46, -10], ['se-east', X('se') + 20.5, X('se') + 23, -46, -29],
      ['masp-west', X('masp') - 24.5, X('masp') - 19.5, -53, -19], ['masp-east', X('masp') + 20, X('masp') + 24.5, -53, -19],
      ['masp-front', X('masp') - 24, X('masp') + 24.5, -20, -15],
      ['thames-front', X('bigben') - 10, X('eye') + 12, -13, -10.5], ['tower-front', towerX(stops, pts) - 29, towerX(stops, pts) + 19, -13, -10.5],
      ['glasgow-cross', g.x - 17, g.x + 17, squareZ - 1.25, squareZ + 1.25, 0.21],
      ['glasgow-west', g.x - 26, g.x - 22, g.z - 38, g.z - 12.5],
      ['glasgow-front', g.x - 22, g.x + 22, g.z - 15, g.z - 12.5],
      ['wembley-entry', wx - 19, wx + 20, -54, -47.5], ['wembley-east', wx + 20.5, wx + 26, -69, -28], ['wembley-front', wx - 15, wx + 23, -32, -24],
      // East of the Estaiada ramp; the two banks stay behind the riverside planters and before the frontage.
      ['estaiada-near', X('estaiada') + 10, pts[ukStart(stops)].x - 16, -28.8, -25.8],
      ['estaiada-far', X('estaiada') + 10, pts[ukStart(stops)].x + 16, -64, -61.5],
      // Existing central paving in the start garden; stop before the fountain, away from all four lawn beds.
      ['hero-garden-north', -284.3, -281.7, -23, -4, .084],
      ['hero-garden-south', -284.3, -281.7, 4, 23, .084],
    ].map(([name, x0, x1, z0, z1, y = 0.02]) => ({ type: 'wander', name, rect: { x0, x1, z0, z1 }, y })),
    ...MASP_CELLS.map(([a, b, z0, z1], k) => ({ type: 'wander', name: `masp-plaza-${k + 1}`, rect: { x0: X('masp') + a, x1: X('masp') + b, z0, z1 }, y: 0.02 })),
    ...SQUARE_CELLS.map(([a, b, z0, z1], k) => ({ type: 'wander', name: `glasgow-square-${k + 1}`, rect: { x0: g.x + a, x1: g.x + b, z0: squareZ + z0, z1: squareZ + z1 }, y: 0.16 })), // gravel top is 0.15 m
  ];
}
export function crowdPlan(stops, pts, seed, count = 1000, centres = {}) { // centres.swap: the tunnel frame's {x, z} when the caller has the route curve (people.js); else the chord midpoint
  const r = rng(seed), paths = walkPaths(stops, pts), lanes = paths.filter((p) => p.type === 'lane'), loops = paths.filter((p) => p.type === 'loop');
  const baseCount = Math.min(count, 600);
  const keys = [], plan = Array.from({ length: baseCount }, (_, i) => {
    const look = makeLook(r), onLane = i % 10 < 7;
    let path, key;
    if (onLane) { const l = pick(r, lanes); path = { ...l, offset: l.offset + between(r, -0.08, 0.08) }; key = `lane${l.offset}`; } // separate counterflow lanes while retaining small personal offsets
    else {
      const l = pick(r, loops), dir = r() < 0.5 ? 1 : -1, inset = between(r, 0.6, 1.6);
      const track = l.name === 'thames' ? thamesTrack(look, dir) : null;
      if (track) look.speed = track.speed;
      path = { ...l, dir, inset: track?.inset ?? inset };
      key = `${l.name}`;
    } // loops get a per-person direction and inset; Thames uses one safe track per direction and type
    keys.push(key === 'thames' ? `${key}${path.dir}:${crowdKind(look)}` : key + path.dir);
    return { look, path, s0: r() };
  });
  const groups = new Map(); // stratify s0 inside each lane / loop so people are evenly spread along it, not clumped
  keys.forEach((k, i) => groups.set(k, [...(groups.get(k) || []), i]));
  for (const ids of groups.values()) ids.forEach((i, j) => { plan[i].s0 = (j + 0.15 + 0.7 * plan[i].s0) / ids.length; });
  // Keep the owner's 13-person George Square allocation ahead of round-robin leftovers when adding the start garden.
  const extraPaths = paths.filter((p) => p.type === 'wander' || LONDON_HOTSPOTS.has(p.name)).sort((a, b) => Number(b.name.startsWith('glasgow-square')) - Number(a.name.startsWith('glasgow-square'))).flatMap((p) => Array(crowdWeight(p)).fill(p)), extraGroups = new Map(), denseGroups = new Map(); // priority changes where overflow walkers go, not the total
  let squareCount = 0;
  for (let i = baseCount; i < count; i++) {
    let at = (i - baseCount) % extraPaths.length;
    while (extraPaths[at].name.startsWith('glasgow-square') && squareCount >= SQUARE_MAX) at = (at + 1) % extraPaths.length; // George Square is capped: the surplus walks the next corridor
    const l = extraPaths[at], roll = r(), dir = l.type === 'wander' && l.name !== 'thames' ? ((i - baseCount) / extraPaths.length | 0) % 2 ? 1 : -1 : roll < 0.5 ? 1 : -1; // wander cells alternate direction per pass, so every cell carries counterflow whatever the cell count
    const minSide = Math.min(l.rect.x1 - l.rect.x0, l.rect.z1 - l.rect.z0);
    const maxInset = Math.max(0.35, Math.min(6, (minSide - 1) / 2));
    const sampledInset = l.name === 'thames' ? between(r, 0.6, 1.6) : between(r, l.name.startsWith('estaiada-') ? 0.65 : 0.35, maxInset);
    const look = makeLook(r), track = l.name === 'thames' ? thamesTrack(look, dir) : null;
    if (track) look.speed = track.speed;
    else if (l.name === 'thames-front' || l.name.startsWith('hero-garden-')) look.speed = THAMES_FRONT_SPEED;
    const inset = l.name.startsWith('hero-garden-') ? (dir === 1 ? .45 : .95) : l.name === 'thames-front' ? THAMES_FRONT_TRACK_INSET[dir] : track?.inset ?? sampledInset;
    const path = { ...l, dir, inset };
    if (l.name.startsWith('glasgow-square')) squareCount++;
    plan.push({ look, path, s0: r() });
    const groups = DENSE_WANDER.has(l.name) ? denseGroups : extraGroups, key = `${l.name}${dir}`, index = plan.length - 1;
    groups.set(key, [...(groups.get(key) || []), index]);
  }
  for (const ids of extraGroups.values()) ids.forEach((i, j) => { plan[i].s0 = (j + 0.15 + 0.7 * plan[i].s0) / ids.length; });
  for (const ids of denseGroups.values()) {
    const clusters = Math.ceil(ids.length / 3);
    ids.forEach((i, j) => {
      const cluster = Math.floor(j / 3), size = Math.min(3, ids.length - cluster * 3);
      const within = (j % 3 + 0.15 + 0.7 * plan[i].s0) / size;
      plan[i].s0 = (cluster + 0.5 + (within - 0.5) * 0.4) / clusters;
    });
  }
  const thamesGroups = new Map();
  plan.forEach((p, i) => {
    if (p.path.name !== 'thames') return;
    const key = `${p.path.name}${p.path.dir}:${crowdKind(p.look)}`;
    thamesGroups.set(key, [...(thamesGroups.get(key) || []), i]);
  });
  // The plaza over the SP -> London tunnel (swap-plaza.js): the last few overflow walkers (lowest priority, round-robin leftovers) wander it instead,
  // on their own stream, so the plan keeps `count` people and everyone before them is unchanged. Only on the real route (the legacy route used to
  // seed the city has no gap, so no plaza either) and only when there is overflow.
  const u = ukStart(stops), a = pts[u - 1], b = pts[u];
  if (SWAP_GAP && b.x - a.x > STOP_SPACING + SWAP_GAP / 2 && plan.length - baseCount >= 12) {
    const chordX = (a.x + b.x) / 2 + SWAP_TUNNEL.ahead, chordZ = a.z + (b.z - a.z) * (chordX - a.x) / (b.x - a.x), cx = centres.swap?.x ?? chordX, cz = centres.swap?.z ?? chordZ, q = rng(seed + 4049), walkers = 8, n = 12; // the chord is ~1.1 m off the curve in z on the live route: callers with the curve pass the true centre
    const rect = { x0: cx - SWAP_TUNNEL.half + 2.7, x1: cx + SWAP_TUNNEL.half - 2.7, z0: cz - 4.5, z1: cz + 4.5 }; // narrower than the plaza (was 5.5): the rim holds trees, kiosks and benches; with sidesteps (0.55 m) walkers stay about 0.6 m off them
    for (let k = 0; k < n; k++) {
      const look=makeLook(q),inset=between(q,.4,2.6),dir=k%2?1:-1;
      const path=k<walkers ? {type:'wander',name:'swap-plaza',rect,y:.13,dir,inset}
        : {type:'idle',name:'swap-plaza',x:cx+(k<10?-1:1)*(SWAP_TUNNEL.half-2.15),z:cz+(k%2?.55:-.55),fx:0,fz:k%2?-1:1,y:.07};
      plan[plan.length-n+k]={look,path,s0:(k+.5)/(k<walkers?walkers:n)};
    }
  }
  for (const ids of thamesGroups.values()) {
    const clusters = Math.ceil(ids.length / 3);
    ids.forEach((i, j) => {
      const cluster = Math.floor(j / 3), size = Math.min(3, ids.length - cluster * 3);
      const within = (j % 3 + 0.15 + 0.7 * plan[i].s0) / size;
      plan[i].s0 = (cluster + 0.5 + (within - 0.5) * 0.4) / clusters;
    });
  }
  return plan;
}
