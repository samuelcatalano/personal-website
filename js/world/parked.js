import * as THREE from 'three';
import { loadFleetCatalog, regionalFleetModel, upgradeFleet } from './vehicle-assets.js';
import { ROAD, ukStart, rng } from './layout.js';
import { parkingBays } from './bays.js';
// Static kerbside cars in the painted bays on BOTH sides of the road (bays.js decides where bays exist), ROAD.bayMid m from the centre line: wheels fully
// on asphalt, inside the edge line and the kerb, nose along the traffic direction of that side. Same fleet GLBs as the moving traffic, unlit lamps, shared
// geometry and per-paint materials. A seeded rng thins the bays; it is drawn for every bay and side, eligible or not, so editing a keep-out zone never reshuffles the other cars.
const FILL = 0.8, SEED = 4242; // share of bays taken
const PAINT = ['#f1f1ee', '#c4c8cc', '#6c7177', '#1b1d21', '#25324a', '#7a1620', '#2f6fcf', '#b3161f', '#e8c425', '#2e6b46', '#c4c8cc', '#f1f1ee']; // everyday mix, unlike the saturated moving cars

// GLB clones share opaque parts. Keep local batches so one visible car cannot
// pull the whole route into the main or shadow pass. Glass still sorts per car.
function batchParked(group) {
  const batches = new Map();
  for (const car of group.children) {
    const cell = Math.round(car.position.x / 32) + ':' + Math.round(car.position.z / 32);
    car.traverseVisible(part => {
      if (!part.isMesh || part.children.length || part.isSkinnedMesh || part.isInstancedMesh || part.morphTargetInfluences) return;
      const mat = part.material;
      if (Array.isArray(mat) || mat.transparent || mat.transmission || part.matrixWorld.determinant() <= 0) return;
      const key = [cell, part.geometry.id, mat.id, part.castShadow, part.receiveShadow, part.renderOrder, part.layers.mask].join(':');
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(part);
    });
  }
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const first = parts[0], mesh = new THREE.InstancedMesh(first.geometry, first.material, parts.length);
    mesh.name = 'parked-' + first.name;
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow;
    mesh.renderOrder = first.renderOrder; mesh.layers.mask = first.layers.mask;
    mesh.matrixAutoUpdate = false;
    parts.forEach((part, i) => {
      mesh.setMatrixAt(i, part.matrixWorld); // parked-cars is an identity root
      part.removeFromParent();
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
}

export function createParked(scene, { curve, pts, stops, pilotCrossings }) {
  const group = new THREE.Group(); group.name = 'parked-cars'; group.matrixAutoUpdate = false; scene.add(group);
  let disposed = false;
  const { bays, sample } = parkingBays(curve, pts, stops, pilotCrossings), ukX = pts[ukStart(stops)].x - 15, rand = rng(SEED), spots = [];
  for (const b of bays) {
    const { p, t } = sample(b.s);
    for (const side of [-1, 1]) { // -1: oncoming side (normal -t.z, t.x), +1: the player's side
      const roll = rand(), paint = PAINT[Math.floor(rand() * PAINT.length)];
      if (!b.ok || roll > FILL) continue;
      const o = -side * ROAD.bayMid;
      spots.push({ x: p.x - t.z * o, z: p.z + t.x * o, yaw: Math.atan2(-t.z, t.x) + (side < 0 ? Math.PI : 0), paint, uk: p.x >= ukX, side });
    }
  }
  const ready = loadFleetCatalog().then((catalog) => Promise.all(spots.map(async (c, i) => {
    const model = regionalFleetModel(catalog, c.uk ? 'uk' : 'br', spots.slice(0, i).filter((o) => o.uk === c.uk).length + (c.uk ? 1 : 0));
    if (!model || disposed) return;
    const car = new THREE.Group(); car.name = 'parked'; car.position.set(c.x, 0.07, c.z); car.rotation.y = c.yaw;
    await upgradeFleet(car, model, { body: c.paint, parked: true, isDisposed: () => disposed });
    if (!disposed && car.userData.fleetModel) {
      group.add(car);
      car.updateMatrixWorld(true);
      car.traverse(o => { o.matrixAutoUpdate = false; });
    }
  }))).then(() => { if (!disposed) batchParked(group); });
  return { ready, spots, update() {}, dispose() {
    disposed = true;
    for (const child of group.children) if (child.isInstancedMesh) child.dispose();
    scene.remove(group);
  } };
}
