import * as THREE from 'three';
import { litterSpots, LEAF_REACH } from './leaf-litter-spots.js';
// Fallen leaves at the foot of every tree: one instanced draw of flat quads that an alpha map cuts into single leaves. The colour map only
// carries each leaf's own shade; the season's colour comes per tree. Blended, not alpha-tested: a leaf is about 3 px from the follow camera,
// and a hard cut-out that small sparkles in motion, while the mip chain fades a blended one into a soft tint.
const TEXELS = 512, LEAVES = 220;
function leafMaps() {
  const [color, alpha] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: TEXELS, height: TEXELS }).getContext('2d'));
  let seed = 41; const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  color.fillStyle = '#d2cdc4'; color.fillRect(0, 0, TEXELS, TEXELS); // between leaves: their average, so mips do not grow dark rims
  alpha.fillStyle = '#000'; alpha.fillRect(0, 0, TEXELS, TEXELS);
  for (let i = 0; i < LEAVES; i++) {
    const a = random() * Math.PI * 2, r = Math.pow(random(), 0.75) * LEAF_REACH * TEXELS; // denser towards the trunk, none on the quad's edge
    const x = TEXELS / 2 + Math.cos(a) * r, y = TEXELS / 2 + Math.sin(a) * r, length = 9 + random() * 9, turn = random() * Math.PI, shade = 150 + Math.floor(random() * 105);
    for (const [g, fill] of [[color, `rgb(${shade},${shade - 6 - Math.floor(random() * 18)},${shade - 14 - Math.floor(random() * 30)})`], [alpha, '#fff']]) {
      g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = fill; g.beginPath(); // a pointed oval, about 5 to 10 cm on the ground
      g.moveTo(-length, 0); g.quadraticCurveTo(0, -length * 0.75, length, 0); g.quadraticCurveTo(0, length * 0.75, -length, 0); g.fill(); g.restore();
    }
  }
  return [color, alpha].map((g, i) => Object.assign(new THREE.CanvasTexture(g.canvas), { colorSpace: i ? THREE.NoColorSpace : THREE.SRGBColorSpace, anisotropy: 16 }));
}
export function createLeafLitter(trees, groundAt, regionOf) {
  const [map, alphaMap] = leafMaps(), spots = litterSpots(trees, groundAt, regionOf);
  const material = new THREE.MeshStandardMaterial({ name: 'leaf-litter', map, alphaMap, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mesh = new THREE.InstancedMesh(geometry, material, spots.length), o = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(({ x, y, z, size, yaw, tint }, i) => {
    o.position.set(x, y, z); o.rotation.y = yaw; o.scale.set(size, 1, size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.set(tint));
  });
  mesh.name = 'leaf-litter'; mesh.receiveShadow = true; mesh.computeBoundingSphere();
  mesh.userData.dispose = () => { geometry.dispose(); material.dispose(); map.dispose(); alphaMap.dispose(); mesh.dispose(); };
  return mesh;
}
