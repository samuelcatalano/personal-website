// What people carry: phones, cups, bags and umbrellas. One instanced mesh per kind, placed every frame from the hands crowd-rig.js solved.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (geometry, hex) => {
  const c = new THREE.Color(hex), n = geometry.attributes.position.count, data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) data.set([c.r, c.g, c.b], 3 * i);
  geometry.setAttribute('color', new THREE.BufferAttribute(data, 3));
  geometry.deleteAttribute('uv');
  return geometry.index ? geometry.toNonIndexed() : geometry;
};
const box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
const tube = (r0, r1, h, y, hex, sides = 12, x = 0, z = 0) => paint(new THREE.CylinderGeometry(r1, r0, h, sides).translate(x, y, z), hex);

// Local frames: y up. A phone's screen faces +z; a bag hangs from the origin; an umbrella's origin is the fist on its shaft.
function canopy() { // eight ribs, the cloth drawn in between them, lined below
  const ribs = 8, across = 3, rings = 5, position = [], R = .56;
  const at = (a, t) => { const between = Math.sin(a * ribs / 2) ** 2, r = R * t * (1 - .075 * between * t); return [Math.sin(a) * r, 1.0 - .25 * t ** 1.8 - .012 * between * t, Math.cos(a) * r]; };
  for (let i = 0; i < ribs * across; i++) for (let k = 0; k < rings; k++) {
    const a = i / (ribs * across) * Math.PI * 2, b = (i + 1) / (ribs * across) * Math.PI * 2, t = k / rings, u = (k + 1) / rings;
    position.push(...at(a, t), ...at(a, u), ...at(b, u)); if (k) position.push(...at(a, t), ...at(b, u), ...at(b, t));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.computeVertexNormals();
  return paint(g, '#ffffff');
}
const GEOMETRY = {
  phone: () => mergeGeometries([box(.074, .15, .009, 0, 0, 0, '#15171a'), box(.066, .138, .001, 0, 0, .0052, '#a9bccd')]),
  cup: () => mergeGeometries([tube(.03, .04, .105, 0, '#efe9df'), tube(.0415, .0385, .016, .058, '#2b2624'), tube(.0365, .0395, .045, -.004, '#9a6b42')]),
  bag: () => { // a tote: wider at the mouth, four straps that meet in the fist
    const body = box(.33, .34, .12, 0, -.44, 0, '#ffffff'), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -.5) { p.setX(i, p.getX(i) * .84); p.setZ(i, p.getZ(i) * .8); }
    const strap = (x, z) => { const g = new THREE.BoxGeometry(.008, Math.hypot(x, .27), .014).rotateZ(Math.atan2(-x, .27) * -1).translate(x / 2, -.135, z); return paint(g, '#8a8278'); };
    return mergeGeometries([body, strap(-.09, .045), strap(.09, .045), strap(-.09, -.045), strap(.09, -.045)]);
  },
  umbrella: () => mergeGeometries([canopy(), tube(.007, .007, 1.12, .47, '#33363b', 6), tube(.016, .016, .1, 0, '#2a211b', 8)]),
};
export const UMBRELLAS = ['#24272d', '#24272d', '#24272d', '#2c3d63', '#8e2a30', '#2f6350', '#c9a545', '#7fa0c6', '#c14b40', '#ece6d8'];
export const BAGS = ['#efe9dc', '#b98f5f', '#2d3036', '#a83a3f', '#4f6f8f', '#d9c9a8'];

export function createCrowdProps(capacity, dress = () => {}) {
  const group = new THREE.Group(), kinds = {}, cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }), glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  group.name = 'crowd-props';
  dress(cloth);
  for (const [name, make] of Object.entries(GEOMETRY)) {
    const mesh = new THREE.InstancedMesh(make(), name === 'phone' ? glow : cloth, capacity); // a phone screen lights itself, by day and by night
    Object.assign(mesh, { name: `crowd-${name}`, frustumCulled: false, castShadow: name !== 'phone', receiveShadow: name !== 'phone', matrixAutoUpdate: false, visible: false, count: 0 });
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (name !== 'phone') mesh.setColorAt(0, new THREE.Color('#ffffff'));
    group.add(mesh); kinds[name] = mesh;
  }
  const tones = {}, tone = (hex) => tones[hex] ??= new THREE.Color(hex);
  return {
    group,
    begin() { for (const k in kinds) kinds[k].count = 0; },
    // (x, y, z): origin; (ux, uy, uz): the object's own up; (fx, fy, fz): roughly its front; size: scale (spread, along the up axis)
    add(kind, x, y, z, ux, uy, uz, fx, fy, fz, spread = 1, hex = '#ffffff') {
      const mesh = kinds[kind], n = mesh.count;
      if (n >= capacity) return;
      const ul = 1 / Math.hypot(ux, uy, uz); ux *= ul; uy *= ul; uz *= ul;
      let rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx; // right = up x front
      const rl = 1 / (Math.hypot(rx, ry, rz) || 1); rx *= rl; ry *= rl; rz *= rl;
      const a = mesh.instanceMatrix.array, o = 16 * n;
      a[o] = rx * spread; a[o + 1] = ry * spread; a[o + 2] = rz * spread; a[o + 3] = 0; a[o + 4] = ux; a[o + 5] = uy; a[o + 6] = uz; a[o + 7] = 0;
      a[o + 8] = (ry * uz - rz * uy) * spread; a[o + 9] = (rz * ux - rx * uz) * spread; a[o + 10] = (rx * uy - ry * ux) * spread; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
      if (mesh.instanceColor) mesh.setColorAt(n, tone(hex));
      mesh.count = n + 1;
    },
    end() { for (const k in kinds) { const m = kinds[k]; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } },
    counts: () => Object.fromEntries(Object.entries(kinds).map(([k, m]) => [k, m.count])),
    dispose() { for (const k in kinds) { kinds[k].geometry.dispose(); kinds[k].dispose(); } cloth.dispose(); glow.dispose(); },
  };
}
