import * as THREE from 'three';
// Hero plaza enrichment (hero-realm.js owns the layout and calls this before its buckets are merged): a paving composition, framing planting and a
// lived-in edge (cafe terraces, flower stall). Everything goes through hero-realm's own batching helpers, so it joins the ground / furniture / planting
// buckets (no new materials, textures, lights or draw calls). Local frame as hero-realm.js: plaza centre at the origin, x -10..10, z -24..24.
// Kept clear on purpose: the two walking corridors (|x| < 1.3), every existing obstacle rect, tree positions and the tunnel corner (x > 0, z < -10).
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const FLOWER = { pink: [.86, .45, .55], yellow: [.92, .78, .25], violet: [.55, .40, .75], cream: [.90, .85, .75], red: [.82, .20, .20] };

function paving({ add, S }) {
  const R = rng(11), ring = (r0, r1, n, tints, y = .092) => {
    for (let i = 0; i < n; i++) add(new THREE.RingGeometry(r0, r1, 4, 1, i * 2 * Math.PI / n + .002, 2 * Math.PI / n - .004).rotateX(-Math.PI / 2), 0, y, 0, S.stone, tints[i % tints.length], 0);
  };
  // Panels: a 1.6 m grid of slabs with their own tone, over a dark joint layer. Skipped where something else already owns the ground (walking axes, fountain
  // rings, lawns), so what remains is the plaza's open edge zones.
  add(new THREE.PlaneGeometry(19.6, 47.6).rotateX(-Math.PI / 2), 0, .0615, 0, S.stone, [.64, .62, .58], 0);
  const inLawn = (x, z) => Math.abs(x) > 2.7 && Math.abs(x) < 8.45 && Math.abs(z) > 6 && Math.abs(z) < 20;
  for (let ix = 0; ix < 12; ix++) for (let iz = 0; iz < 29; iz++) {
    const x = -9.6 + ix * 1.6 + .8, z = -23.2 + iz * 1.6 + .8, f = .86 + .20 * R(), warm = (R() - .5) * .07;
    if (Math.abs(x) < 1.95 || Math.abs(z) < 1.7 || Math.hypot(x, z) < 7.3 || inLawn(x, z)) continue;
    add(new THREE.PlaneGeometry(1.54, 1.54).rotateX(-Math.PI / 2), x, .0655, z, S.stone, [f + warm, f, f - warm], 0);
  }
  // The meeting circle widens: two more banded rings, each closed by a dark granite line.
  ring(4.2, 5.6, 32, [[1, .98, .92], [.80, .78, .72]]);
  add(new THREE.RingGeometry(5.6, 5.8, 96).rotateX(-Math.PI / 2), 0, .0935, 0, S.stone, [.50, .48, .44], 0);
  ring(5.8, 7.0, 48, [[.98, .96, .90], [.84, .82, .76]]);
  add(new THREE.RingGeometry(7.0, 7.2, 96).rotateX(-Math.PI / 2), 0, .0935, 0, S.stone, [.50, .48, .44], 0);
  // A brass stud line down the promenade, and two iron covers in the rings.
  for (const sign of [-1, 1]) for (let z = 6.4; z < 22.8; z += 1.5) add(new THREE.CylinderGeometry(.05, .05, .012, 8), 0, .0775, sign * z, S.trim, [.78, .60, .25], 0);
  for (const [x, z] of [[-5.9, -1.9], [5.2, 2.3]]) {
    add(new THREE.CylinderGeometry(.36, .36, .018, 18), x, .1, z, S.roof, [.30, .32, .33], 0);
    add(new THREE.RingGeometry(.36, .42, 18).rotateX(-Math.PI / 2), x, .1, z, S.stone, [.70, .68, .63], 0);
  }
}

function planting({ box, plant, obstacle, S, tints }) {
  // Low stone planters with clipped hedge frame the east and west edges, stopping at the cross walkway and the benches.
  for (const sx of [-1, 1]) for (const [a, b] of [[1.9, 8.0], [-8.0, -1.9]]) {
    if (sx > 0 && a < 0) continue; // the tunnel ramp crosses this corner
    const x = sx * 9.25, len = b - a, zc = (a + b) / 2;
    box(x, .22, zc, .62, .40, len, S.stone, tints.stone);
    for (let z = a + .4; z < b; z += .8) plant('hedge', x, .42, z, .62, .62, .9);
    obstacle('hedge-planter', x, zc, .66, len + .1);
  }
  // Slim planters beside the promenade, between the lawn kerb and the walking corridor, with flowers.
  const tones = [FLOWER.pink, FLOWER.cream, FLOWER.yellow, FLOWER.violet];
  let k = 0;
  for (const sx of [-1, 1]) for (const z of [-20.8, -17.2, -10.4, -7.4, 7.4, 10.4, 17.2, 20.8]) {
    if (sx > 0 && z < -10) continue; // tunnel corner
    const x = sx * 2.35;
    box(x, .27, z, .6, .46, .6, S.stone, tints.stone);
    box(x, .51, z, .5, .03, .5, S.roof, [.42, .35, .25]);
    plant('shrub', x, .53, z, .5, .46, .5);
    plant('flower', x + .12, .53, z - .12, .4, .38, .4, tones[k++ % tones.length]);
    obstacle('spine-planter', x, z, .6, .6);
  }
}

function life({ add, box, plant, obstacle, seat, S, tints }) {
  const wood = tints.wood, iron = tints.iron, cloth = [[.84, .28, .22], [.93, .80, .50], [.30, .52, .62]];
  const table = (x, z, umbrella) => {
    add(new THREE.CylinderGeometry(.4, .4, .04, 14), x, .74, z, S.trim, [.96, .94, .90]);
    add(new THREE.CylinderGeometry(.035, .035, .7, 6), x, .39, z, S.roof, iron);
    add(new THREE.CylinderGeometry(.22, .24, .03, 12), x, .085, z, S.roof, iron);
    for (const face of [-1, 1]) { // a chair each side of the table, back away from it
      const cz = z + face * .64;
      seat({ x, z: cz, yaw: face > 0 ? Math.PI : 0, height: .47, length: .4, table: `${x},${z}` });
      box(x, .45, cz, .38, .04, .38, S.trim, wood);
      box(x, .68, cz + face * .17, .38, .34, .03, S.trim, wood);
      for (const dx of [-.15, .15]) for (const dz of [-.15, .15]) box(x + dx, .23, cz + dz, .03, .44, .03, S.roof, iron);
    }
    if (umbrella) {
      add(new THREE.CylinderGeometry(.025, .025, 2.3, 6), x, 1.2, z, S.roof, iron);
      add(new THREE.ConeGeometry(1.25, .42, 10), x, 2.52, z, S.plaster, umbrella);
    }
    obstacle('cafe-table', x, z, 1.8, 1.9);
    plant('flower', x, .76, z, .2, .2, .2, FLOWER.cream);
  };
  // Cafe terraces on the plaza's open north end, either side of the promenade.
  let n = 0;
  for (const sx of [-1, 1]) for (const [i, ax] of [3.7, 5.95, 8.2].entries()) table(sx * ax, 21.75, i === 1 ? null : cloth[n++ % cloth.length]);
  // Flower stall on the south-west end: counter, four posts, a striped awning and buckets of flowers out front.
  const sx = -5.8, sz = -21.9;
  box(sx, .5, sz, 2.6, .9, .8, S.trim, wood);
  box(sx, .96, sz, 2.8, .05, 1.0, S.trim, [.90, .88, .82]);
  for (const dx of [-1.35, 1.35]) for (const dz of [-.45, .55]) box(sx + dx, 1.3, sz + dz, .06, 2.4, .06, S.trim, wood);
  const strips = 6, w = 3.0 / strips;
  for (let i = 0; i < strips; i++) {
    const c = i % 2 ? [.96, .94, .90] : [.30, .55, .38], px = sx - 1.5 + (i + .5) * w;
    box(px, 2.52, sz + .05, w, .05, 1.5, S.plaster, c);
    box(px, 2.38, sz + .81, w, .2, .04, S.plaster, c);
  }
  const buckets = [FLOWER.pink, FLOWER.yellow, FLOWER.red, FLOWER.violet];
  buckets.forEach((tone, i) => {
    const bx = sx - 1.05 + i * .7;
    add(new THREE.CylinderGeometry(.21, .17, .34, 10), bx, .24, sz + 1.1, S.roof, [.62, .65, .66]);
    plant('flower', bx, .36, sz + 1.1, .55, .5, .55, tone);
    plant('flower', bx, 1.0, sz, .5, .4, .45, buckets[(i + 2) % 4]);
  });
  obstacle('flower-stall', sx, sz + .4, 3.1, 2.7);
}

// Lamp posts, bins, topiary and the night lights. Lights are additive pools (lamps.js), never dynamic lights; lit glass joins the water-and-lamps bucket.
function furniture({ add, obstacle, S, tints }) {
  const iron = tints.iron, pools = [], glass = (g, x, y, z, c = [1, .86, .58]) => add(g, x, y, z, S.litGlass, c, 2);
  const lampPost = (x, z) => {
    add(new THREE.CylinderGeometry(.22, .26, .14, 10), x, .12, z, S.roof, iron);
    add(new THREE.CylinderGeometry(.09, .13, .7, 10), x, .55, z, S.roof, iron);
    add(new THREE.CylinderGeometry(.05, .07, 2.3, 8), x, 2.05, z, S.roof, iron);
    add(new THREE.CylinderGeometry(.11, .07, .12, 10), x, 3.26, z, S.roof, iron);
    glass(new THREE.CylinderGeometry(.24, .17, .5, 6), x, 3.55, z, [1, .9, .7]);
    add(new THREE.ConeGeometry(.3, .26, 6), x, 3.93, z, S.roof, iron);
    add(new THREE.SphereGeometry(.05, 8, 6), x, 4.1, z, S.roof, iron);
    obstacle('lamp', x, z, .6, .6);
    pools.push([x, z, .6, .08]);
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (sx < 0 || sz > 0) lampPost(sx * 6.6, sz * 2.2); // not the south-east one: the tunnel parapet is there
  // Waste bins beside the seats: none south-east either, where one stood in the air inside the tunnel mouth.
  for (const [x, z] of [[-6.9, 5.5], [6.9, 5.5], [-6.9, -5.9]]) {
    add(new THREE.CylinderGeometry(.21, .19, .8, 12), x, .45, z, S.roof, [.18, .24, .22]);
    add(new THREE.CylinderGeometry(.23, .23, .05, 12), x, .87, z, S.roof, iron);
    obstacle('bin', x, z, .5, .5);
  }
  // Clipped topiary in stone pots at the terrace ends and the promenade head.
  for (const [x, z] of [[-9.45, 21.75], [9.45, 21.75], [-2.35, 22.6], [2.35, 22.6]]) {
    add(new THREE.CylinderGeometry(.3, .24, .42, 10), x, .27, z, S.stone, tints.stone);
    add(new THREE.CylinderGeometry(.03, .03, .35, 6), x, .65, z, S.roof, [.3, .24, .16]);
    add(new THREE.SphereGeometry(.34, 10, 8), x, 1.0, z, S.plaster, [.27, .43, .21]);
    obstacle('topiary', x, z, .6, .6);
  }
  // Night: in-ground uplights around the fountain basin, soft pools around it, and warm light at the terraces and stall.
  for (let i = 0; i < 12; i++) glass(new THREE.CylinderGeometry(.09, .09, .02, 8), Math.cos(i * Math.PI / 6) * 3.5, .102, Math.sin(i * Math.PI / 6) * 3.5, [1, .86, .6]);
  for (const [x, z] of [[0, 4.6], [0, -4.6], [4.6, 0], [-4.6, 0]]) pools.push([x, z, .5, .09]);
  for (const sx of [-1, 1]) for (const ax of [3.7, 5.95, 8.2]) {
    const x = sx * ax, z = 21.75;
    glass(new THREE.CylinderGeometry(.045, .045, .1, 8), x, .81, z);
    pools.push([x, z, .34, .075]);
    if (ax === 5.95) continue; // the middle table has no umbrella
    for (let i = 0; i < 10; i++) glass(new THREE.SphereGeometry(.04, 6, 4), x + Math.cos(i * Math.PI / 5) * 1.2, 2.3, z + Math.sin(i * Math.PI / 5) * 1.2);
  }
  for (let i = 0; i < 5; i++) glass(new THREE.SphereGeometry(.045, 6, 4), -5.8 - 1.2 + i * .6, 2.45, -21.4);
  pools.push([-5.8, -20.8, .42, .075]);
  return pools;
}

export function enrichHeroPlaza(ctx) {
  paving(ctx); planting(ctx); life(ctx);
  return { pools: furniture(ctx) };
}
