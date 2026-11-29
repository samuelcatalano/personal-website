import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPlantGeometry, createPlantMaterial } from './plant-mesh.js';
import { swapPlazaTreeSpots } from './swap-plaza-spots.js';
// Street furniture, planting and lighting for the plaza on the SP -> London tunnel lid (swap-plaza.js owns the paving, signpost, benches and rails and
// calls this). Local frame as swap-plaza.js: x along the road (+ towards London), z across, ground at y = 0 here (the caller lifts the group by the plaza top).
// Furniture sits only on the plaza's rim (|z| >= 5.65 or |x| >= 6): the middle is the walkers' circulation loop (crowd.js) and must stay clear.
// Everything is merged into a few vertex-coloured meshes (stone, wood, iron, paint, glass) plus one planting mesh: no per-object draw calls, no new lights.
const FLOWER = { pink: [.86, .45, .55], yellow: [.92, .78, .25], violet: [.55, .40, .75], cream: [.90, .85, .75], red: [.82, .20, .20] };

class Bucket {
  constructor(material) { this.material = material; this.parts = []; }
  add(geometry, x, y, z, color, yaw = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry; geometry.index && geometry.dispose();
    if (yaw) g.rotateY(yaw);
    g.translate(x, y, z);
    const c = new THREE.Color(color), n = g.attributes.position.count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
  }
  box(x, y, z, w, h, d, color, yaw = 0) { this.add(new THREE.BoxGeometry(w, h, d), x, y, z, color, yaw); }
  cyl(x, y, z, r0, r1, h, color, seg = 12) { this.add(new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, color); }
}

export function buildSwapPlazaDetail({ half, kerb }) {
  const group = new THREE.Group(); group.name = 'swap-plaza-detail';
  const mat = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const stone = new Bucket(mat({ roughness: .95 })), wood = new Bucket(mat({ roughness: .86 })), iron = new Bucket(mat({ roughness: .5, metalness: .4 })),
    brass = new Bucket(mat({ roughness: .32, metalness: .85 })), paint = new Bucket(mat({ roughness: .55 })), mats = [stone, wood, iron, brass, paint].map((b) => b.material);
  // Lit glass (lantern panes, phone box): sky.js's glow loop lights any material carrying userData.glow at night, as for the signpost lantern.
  const glassMat = new THREE.MeshStandardMaterial({ color: '#fff1c8', roughness: .25 }); mats.push(glassMat);
  Object.assign(glassMat.userData, { glow: true, glowColor: new THREE.Color('#ffcf7a'), glowK: 2.2 });
  const glass = new Bucket(glassMat); glass.add = function (geometry, x, y, z, color, yaw = 0) { const g = geometry.index ? geometry.toNonIndexed() : geometry; if (yaw) g.rotateY(yaw); g.translate(x, y, z); this.parts.push(g); };
  const plants = [], obstacles = [], addPlant = (kind, x, y, z, w, h, d, tone) => {
    const g = createPlantGeometry(kind);
    if (kind === 'flower' && tone) { const c = g.attributes.color, t = new THREE.Color(...tone); for (let i = 0; i < c.count; i++) if (c.getX(i) > c.getY(i)) c.setXYZ(i, t.r, t.g, t.b); }
    g.scale(w, h, d); g.translate(x, y, z); plants.push(g);
  };
  const obstacle = (kind, x, z, w, d) => obstacles.push({ kind, rect: { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 } });
  const K = { stone: '#aaa392', dark: '#6e6a64', brass: '#c2973f', iron: '#2c2f33', soil: '#4a3b2c', wood: '#80522f' };

  // --- Medallion round the signpost: a stone step, two brass rings and the four compass points (north is the London side's +z)
  stone.cyl(0, .02, 0, .95, 1.0, .04, '#b8b0a0', 40);
  brass.add(new THREE.RingGeometry(.95, 1.08, 48).rotateX(-Math.PI / 2), 0, .043, 0, K.brass);
  brass.add(new THREE.RingGeometry(.58, .64, 48).rotateX(-Math.PI / 2), 0, .043, 0, K.brass);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, long = i % 2 === 0;
    brass.box(Math.cos(a) * 1.28, .03, Math.sin(a) * 1.28, long ? .34 : .16, .014, .06, K.brass, -a);
  }

  // --- Tree pits: the trees themselves come from the city's tree system (scene.js pushes swapPlazaTreeSpots into the placements); these are their grates
  const treeSpots = swapPlazaTreeSpots();
  for (const [x, z] of treeSpots) {
    stone.cyl(x, .035, z, .66, .7, .07, K.stone, 18);
    iron.cyl(x, .075, z, .55, .55, .012, K.iron, 18);
    for (let i = 0; i < 8; i++) iron.box(x, .084, z, 1.1, .01, .03, K.iron, i * Math.PI / 8);
    iron.add(new THREE.RingGeometry(.2, .26, 18).rotateX(-Math.PI / 2), x, .09, z, '#171a1d');
  }

  // --- Corner planters (the batches in swap-plaza.js hold the stone boxes): shrubs, flowers and grass inside each
  const tones = [FLOWER.pink, FLOWER.cream, FLOWER.yellow, FLOWER.violet];
  let k = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx * (half - 1.05), pz = sz * (kerb - 2.4);
    addPlant('shrub', px - sx * .1, .54, pz + .3, .72, .56, .72);
    addPlant('shrub', px + sx * .05, .54, pz - .35, .6, .5, .6);
    addPlant('flower', px + .15, .54, pz, .45, .4, .45, tones[k++ % tones.length]);
    addPlant('flower', px - .15, .54, pz - .1, .4, .36, .4, tones[k++ % tones.length]);
  }

  // --- Waste bins beside the benches
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 6.95, z = sz * 2.25;
    iron.cyl(x, .43, z, .21, .19, .8, '#1f2a26');
    iron.cyl(x, .85, z, .23, .23, .05, K.iron);
    obstacle('bin', x, z, .5, .5);
  }


  // A placed object: local offsets (lx, lz) rotate by `yaw` about (cx, cz), like geometry.rotateY.
  const at = (bucket, cx, cz, yaw = 0) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), pos = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
    return {
      box(lx, y, lz, w, h, d, color) { const [x, z] = pos(lx, lz); bucket.box(x, y, z, w, h, d, color, yaw); },
      cyl(lx, y, lz, r0, r1, h, color, seg = 12) { const [x, z] = pos(lx, lz); bucket.cyl(x, y, z, r0, r1, h, color, seg); },
      add(geometry, lx, y, lz, color) { const [x, z] = pos(lx, lz); bucket.add(geometry, x, y, z, color, yaw); },
    };
  };
  const RED = '#c0161d', RED_D = '#8f1015';

  // --- North rim, London side: a K6 telephone box, doors facing the plaza (-z), glazed on every side and lit at night
  {
    const [cx, cz] = [4.3, 6.15], B = at(paint, cx, cz), Gl = at(glass, cx, cz);
    B.box(0, .06, 0, 1.0, .12, 1.0, RED_D);
    for (const px of [-.46, .46]) for (const pz of [-.46, .46]) B.box(px, 1.2, pz, .08, 2.2, .08, RED);
    B.box(0, 2.34, 0, 1.06, .14, 1.06, RED); B.box(0, 2.45, 0, .92, .08, .92, RED_D);
    for (const [dx, dz, yaw] of [[0, -.46, 0], [0, .46, 0], [-.46, 0, Math.PI / 2], [.46, 0, Math.PI / 2]]) {
      const S = at(paint, cx + dx, cz + dz, yaw), SG = at(glass, cx + dx, cz + dz, yaw);
      for (const y of [.46, .86, 1.26, 1.66, 2.06]) S.box(0, y, 0, .84, .03, .05, RED);
      S.box(0, 1.26, 0, .03, 1.6, .05, RED);
      for (const x of [-.2, .2]) for (const y of [.66, 1.06, 1.46, 1.86]) SG.box(x, y, 0, .36, .34, .02, '#fff1c8');
    }
    Gl.box(0, 2.2, 0, .5, .03, .5, '#fff1c8'); // interior lamp, seen through the panes
    obstacle('phone-box', cx, cz, 1.0, 1.0);
  }

  // --- North rim, São Paulo side: a banca de jornal, green and yellow with a striped awning and magazines on the back wall
  {
    const [cx, cz] = [-4.4, 6.15], B = at(paint, cx, cz, Math.PI), W = at(wood, cx, cz, Math.PI), GRN = '#2f6b4a', YEL = '#e0b232', pal = ['#c0392b', '#2e6da4', '#e0b232', '#f2efe6', '#3a8a5c', '#7a4d9e'];
    B.box(0, .05, 0, 2.0, .1, 1.0, '#6e6a64');
    B.box(0, 1.2, .42, 2.0, 2.2, .1, GRN);
    for (const sx of [-.95, .95]) B.box(sx, 1.2, 0, .1, 2.2, .9, GRN);
    B.box(0, .52, -.4, 2.0, .84, .14, YEL);
    W.box(0, .98, -.38, 2.1, .06, .34, K.wood);
    B.box(0, 2.34, 0, 2.2, .12, 1.12, '#24483a');
    for (let i = 0; i < 6; i++) { const c = i % 2 ? '#f2efe6' : YEL, x = -.95 + i * .38; B.box(x, 2.22, -.55, .38, .05, .62, c); B.box(x, 2.1, -.85, .38, .22, .03, c); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) B.box(-.8 + i * .2, 1.12 + r * .34, .34, .17, .24, .02, pal[(i * 7 + r * 3) % pal.length]);
    B.box(0, 2.62, .1, 1.5, .3, .08, '#f2efe6');
    obstacle('banca', cx, cz, 2.2, 1.0);
  }

  // --- South rim, São Paulo side: a coffee cart under a terracotta umbrella, two stools
  {
    const [cx, cz] = [-4.4, -6.15], B = at(paint, cx, cz), I = at(iron, cx, cz), W = at(wood, cx, cz);
    B.box(0, .52, 0, 1.4, .78, .7, '#efe7d6'); W.box(0, .94, 0, 1.5, .05, .8, K.wood);
    B.box(0, 1.1, 0, .42, .3, .32, '#9aa1a6'); // espresso machine
    for (const sx of [-.5, .5]) I.add(new THREE.CylinderGeometry(.2, .2, .06, 14).rotateX(Math.PI / 2), sx, .2, .36, K.iron);
    I.cyl(0, 1.45, 0, .025, .025, 2.0, K.iron, 6);
    B.add(new THREE.ConeGeometry(1.15, .4, 12), 0, 2.5, 0, '#b3472f');
    for (const sx of [-.45, .45]) { I.cyl(sx, .32, 1.0, .025, .025, .6, K.iron, 6); W.cyl(sx, .65, 1.0, .17, .17, .05, K.wood, 12); }
    obstacle('coffee-cart', cx, cz, 1.7, 1.0);
  }

  // --- South rim, London side: three cycle stands and a route map on two posts
  {
    const I = at(iron, 4.0, -6.15);
    for (const lx of [-.6, 0, .6]) { for (const e of [-.22, .22]) I.box(lx + e, .45, 0, .04, .9, .04, K.iron); I.box(lx, .9, 0, .48, .04, .04, K.iron); }
    obstacle('cycle-stands', 4.0, -6.15, 1.8, .6);
    const M = at(iron, 5.9, -6.2);
    for (const lx of [-.65, .65]) M.box(lx, .95, 0, .07, 1.9, .07, K.iron);
    obstacle('route-map', 5.9, -6.2, 1.5, .4);
  }

  // --- Two 2 m benches on the rim between the tree pits, backs to the street, facing the signpost
  for (const sz of [-1, 1]) {
    const yaw = sz > 0 ? 0 : Math.PI, cz = sz * 6.2, W = at(wood, 0, cz, yaw), I = at(iron, 0, cz, yaw), L = 2.0;
    for (let i = 0; i < 5; i++) W.box(0, .47, (i - 2) * .1 - .02, L, .05, .075, K.wood);
    for (let i = 0; i < 4; i++) W.box(0, .66 + i * .11, .28 + i * .012, L, .08, .06, K.wood);
    for (const lx of [-L / 2 + .2, L / 2 - .2]) { I.box(lx, .27, 0, .06, .5, .5, K.iron); I.box(lx, .72, .27, .05, .6, .06, K.iron); I.box(lx, .74, 0, .07, .05, .54, K.iron); }
    obstacle('bench', 0, cz, L + .2, .8);
  }

  // --- Classic lamp posts on the four corners of the rim (same pattern as the hero plaza), plus an in-ground uplight line along the brass seam
  for (const [x, z] of [[-7, 6.2], [7, 6.2], [-7, -6.2], [7, -6.2]]) {
    iron.cyl(x, .09, z, .22, .26, .14, K.iron, 10); iron.cyl(x, .5, z, .09, .13, .7, K.iron, 10); iron.cyl(x, 2.0, z, .05, .07, 2.3, K.iron, 8);
    iron.cyl(x, 3.21, z, .11, .07, .12, K.iron, 10);
    glass.add(new THREE.CylinderGeometry(.24, .17, .5, 6), x, 3.5, z, '#fff1c8');
    iron.add(new THREE.ConeGeometry(.3, .26, 6), x, 3.88, z, K.iron); iron.add(new THREE.SphereGeometry(.05, 8, 6), x, 4.05, z, K.iron);
    obstacle('lamp', x, z, .6, .6);
  }
  for (let z = -6.0; z <= 6.0; z += 1.5) if (Math.abs(z) > .3) glass.add(new THREE.CylinderGeometry(.07, .07, .015, 8), 0, .052, z, '#fff1c8');

  // --- Build the merged meshes
  const meshes = [];
  for (const b of [stone, wood, iron, brass, paint, glass]) {
    if (!b.parts.length) continue;
    const geometry = mergeGeometries(b.parts, false); b.parts.forEach((p) => p.dispose());
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, b.material); mesh.castShadow = b !== brass && b !== glass; mesh.receiveShadow = true; group.add(mesh); meshes.push(mesh);
  }
  let plantMaterial = null;
  if (plants.length) {
    const geometry = mergeGeometries(plants, false); plants.forEach((p) => p.dispose());
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    plantMaterial = createPlantMaterial();
    const mesh = new THREE.Mesh(geometry, plantMaterial); mesh.name = 'swap-plaza-planting'; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); meshes.push(mesh);
  }
  // Route map board on the cycle-stand side (a picture only: no words, so no copy to translate): the river, the line from São Paulo (blue) to London
  // (terracotta) and a red "you are here" pin at the signpost.
  const cv = document.createElement('canvas'); cv.width = 280; cv.height = 190;
  const g = cv.getContext('2d');
  g.fillStyle = '#e8e1d0'; g.fillRect(0, 0, 280, 190);
  g.strokeStyle = '#9ec0d2'; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, 150); g.bezierCurveTo(90, 120, 150, 30, 290, 52); g.stroke();
  g.strokeStyle = '#d6cdb8'; g.lineWidth = 3; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * 46, 0); g.lineTo(i * 46, 190); g.stroke(); }
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 47); g.lineTo(280, i * 47); g.stroke(); }
  g.lineWidth = 6; g.setLineDash([12, 7]); g.strokeStyle = '#63778c'; g.beginPath(); g.moveTo(26, 150); g.lineTo(140, 96); g.stroke(); g.strokeStyle = '#a66c61'; g.beginPath(); g.moveTo(140, 96); g.lineTo(254, 44); g.stroke(); g.setLineDash([]);
  for (const [x, y, c] of [[26, 150, '#1f4e8c'], [254, 44, '#c8102e']]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(140, 96, 13, 0, 7); g.fill(); g.fillStyle = '#d02b2b'; g.beginPath(); g.arc(140, 96, 8, 0, 7); g.fill();
  g.strokeStyle = '#8a8374'; g.lineWidth = 6; g.strokeRect(3, 3, 274, 184);
  const mapTex = new THREE.CanvasTexture(cv); mapTex.colorSpace = THREE.SRGBColorSpace; mapTex.anisotropy = 4;
  const mapMat = new THREE.MeshStandardMaterial({ map: mapTex, roughness: .55 }), frameMat = new THREE.MeshStandardMaterial({ color: K.iron, roughness: .5, metalness: .4 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, .95, .05), [frameMat, frameMat, frameMat, frameMat, mapMat, frameMat]);
  board.position.set(5.9, 1.5, -6.2); board.castShadow = true; board.receiveShadow = true; group.add(board);
  return {
    group, obstacles, treeSpots,
    dispose() { meshes.forEach((m) => m.geometry.dispose()); board.geometry.dispose(); [...mats, mapMat, frameMat].forEach((m) => m.dispose()); mapTex.dispose(); plantMaterial?.dispose(); },
  };
}
