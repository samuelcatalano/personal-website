// Close finish of three landmarks that were still flat (desktop, 2027-01-01), after photographs on Wikimedia Commons (ASSET_SOURCES.md):
// MASP's board-marked frame, the University's traceried windows, the spires of the Parliament. Copan was tried with concrete blades and refused.
// Shader and small geometry only: models, sizes, positions and night colours stay as they were.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LOCAL = ['#include <common>', '#include <common>\nvarying vec3 vFin; varying vec3 vFinN;'];
const local = (sh) => { sh.vertexShader = sh.vertexShader.replace(...LOCAL).replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFin = transformed; vFinN = normal;'); };
const after = (sh, chunk, code) => { sh.fragmentShader = sh.fragmentShader.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`); };

// MASP: joints and board marks in the red concrete, and rain streaks. The glass stays as it was: a sky drawn on it was refused (2027-01-01).
export const MASP_FINISH = `
  float maspBoard = abs(fract(vMaspP.y / 0.62) - 0.5) * 2.0, maspLift = abs(fract(vMaspP.y / 2.48 + 0.12) - 0.5) * 2.0, maspAA = fwidth(vMaspP.y);
  float maspJoint = 0.10 * smoothstep(1.0 - 0.10 - maspAA * 3.2, 1.0, maspBoard) + 0.20 * smoothstep(1.0 - 0.03 - maspAA * 0.9, 1.0, maspLift);
  float maspGrain = maspN(vec2((vMaspP.x + vMaspP.z) * 1.1, vMaspP.y * 7.0)) - 0.5;
  float maspRain = maspN(vec2((vMaspP.x + vMaspP.z) * 2.6, vMaspP.y * 0.22)) * maspN(vec2((vMaspP.x - vMaspP.z) * 0.7, 9.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), 0.16) * (1.0 - maspJoint + 0.16 * maspGrain - 0.30 * maspRain), maspRed);`;

// University: each window becomes its own pane group (connected triangles), with stone tracery, leaded glass, and a light of its own after dusk.
export function universityWindows(mesh) {
  const g = mesh.geometry, p = g.attributes.position, index = g.index?.array ?? Uint32Array.from({ length: p.count }, (_, i) => i), parent = Array.from({ length: p.count }, (_, i) => i), at = new Map();
  const root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; }, join = (a, b) => { parent[root(a)] = root(b); };
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); if (at.has(k)) join(i, at.get(k)); else at.set(k, i); }
  for (let i = 0; i < index.length; i += 3) { join(index[i], index[i + 1]); join(index[i], index[i + 2]); }
  const boxes = new Map(), pane = new Float32Array(p.count * 4), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const r = root(i); if (!boxes.has(r)) boxes.set(r, new THREE.Box3()); boxes.get(r).expandByPoint(v.fromBufferAttribute(p, i)); }
  for (let i = 0; i < p.count; i++) {
    const b = boxes.get(root(i)), w = b.max.x - b.min.x, d = b.max.z - b.min.z, side = d > w;
    pane.set([(side ? (p.getZ(i) - b.min.z) / d : (p.getX(i) - b.min.x) / (w || 1)) - 0.5, p.getY(i) - b.min.y, (b.max.y - b.min.y) * (side ? -1 : 1), Math.max(w, d)], i * 4);
  }
  g.setAttribute('aPaneLocal', new THREE.BufferAttribute(pane, 4));
  const seed = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const b = boxes.get(root(i)); seed[i] = Math.abs(Math.sin(b.min.x * 12.9898 + b.min.y * 78.233 + b.min.z * 37.7) * 43758.5453) % 1; }
  g.setAttribute('aPaneSeed', new THREE.BufferAttribute(seed, 1));
  const m = mesh.material;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPaneLocal; attribute float aPaneSeed; varying vec4 vPaneL; varying float vPaneSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPaneL = aPaneLocal; vPaneSeed = aPaneSeed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPaneL; varying float vPaneSeed; float uniStone = 0.0;');
    after(sh, 'color_fragment', `{
    float w = vPaneL.w, h = abs(vPaneL.z), x = vPaneL.x * w, y = vPaneL.y, ax = fwidth(x), ay = fwidth(y);
    float lights = w > 1.5 ? 3.0 : 2.0, cx = abs(fract(vPaneL.x * lights + (lights > 2.5 ? 0.0 : 0.5)) - 0.5) * w / lights; // distance to the nearest mullion
    uniStone = 1.0 - smoothstep(0.045, 0.045 + ax, cx);
    uniStone = max(uniStone, 1.0 - smoothstep(0.05, 0.05 + ay, abs(y - h * 0.50)));
    float head = y - h * 0.72, ring = abs(length(vec2(x, head - h * 0.07)) - min(w * 0.20, 0.34)); // a foil in the pointed head
    uniStone = max(uniStone, step(0.0, head) * (1.0 - smoothstep(0.035, 0.035 + ax, ring)));
    float lead = max(1.0 - smoothstep(0.012, 0.012 + ax, abs(fract(x / 0.19) - 0.5) * 0.19), 1.0 - smoothstep(0.012, 0.012 + ay, abs(fract(y / 0.26) - 0.5) * 0.26)) * 0.35;
    vec3 glass = mix(vec3(0.040, 0.050, 0.062), vec3(0.20, 0.25, 0.32), smoothstep(0.1, 1.0, y / max(h, 0.1)) * (0.45 + 0.5 * vPaneSeed)) * (1.0 - lead);
    diffuseColor.rgb = mix(glass, vec3(0.50, 0.42, 0.31), uniStone);
  }`);
    after(sh, 'roughnessmap_fragment', 'roughnessFactor = mix(0.22, 0.9, uniStone);');
    after(sh, 'emissivemap_fragment', `float uniLit = vPaneSeed < 0.34 ? 0.05 : vPaneSeed < 0.62 ? 0.45 : 1.0; // a third of the rooms are dark, some have one lamp on
  totalEmissiveRadiance *= (1.0 - uniStone) * uniLit * mix(vec3(1.0, 0.66, 0.34), vec3(1.0, 0.86, 0.66), fract(vPaneSeed * 7.3)) * (0.75 + 0.35 * smoothstep(0.0, 1.0, vPaneL.y / max(abs(vPaneL.z), 0.1)));`);
  };
  m.customProgramCacheKey = () => 'university-tracery-1';
}

// Parliament: blind tracery between the windows, and the skyline that was missing beside the new Big Ben: a pinnacle on every buttress, the Central
// Tower's spire and its ventilation turrets, a flagstaff on the Victoria Tower. Local frame of createBigBen: river front at +z, tower at x 35.
export const WESTMINSTER_STONE = `{
  float front = step(0.6, vFinN.z) * step(6.4, vFin.x) * step(vFin.x, 32.2) * step(vFin.y, 8.9) * step(0.35, vFin.y);
  float aa = fwidth(vFin.x), rib = 1.0 - smoothstep(0.035, 0.035 + aa, abs(fract(vFin.x / 0.335) - 0.5) * 0.335), ay = fwidth(vFin.y);
  float course = 1.0 - smoothstep(0.045, 0.045 + ay, min(min(abs(vFin.y - 1.3), abs(vFin.y - 3.85)), min(abs(vFin.y - 6.45), abs(vFin.y - 4.25))));
  float foil = (1.0 - smoothstep(0.02, 0.02 + aa, abs(length(vec2(fract(vFin.x / 0.67) - 0.5, (vFin.y - 4.05) / 0.67)) - 0.22) * 0.67)) * step(abs(vFin.y - 4.05), 0.19);
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)), stone = smoothstep(0.10, 0.22, lum);
  diffuseColor.rgb *= 1.0 + front * stone * (0.17 * rib - 0.10 * (1.0 - rib) * smoothstep(0.35, 0.12, aa) + 0.16 * course - 0.22 * foil);
}`;
export function westminsterSkyline() {
  const parts = [], STONE = new THREE.Color('#86734f'), LEAD = new THREE.Color('#5d6468'), DARK = new THREE.Color('#17140f');
  const put = (g, x, y, z, c = STONE) => {
    const out = g.index ? g.toNonIndexed() : g, n = out.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    out.deleteAttribute('uv'); out.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(out.translate(x, y, z));
  };
  const oct = (r0, r1, h, x, y, z, n = 8, c) => put(new THREE.CylinderGeometry(r0, r1, h, n).rotateY(Math.PI / n), x, y + h / 2, z, c);
  const pinnacle = (x, y, z, h, r) => { oct(r, r, h * 0.34, x, y, z, 4); oct(r * 1.35, r * 1.35, h * 0.05, x, y + h * 0.34, z, 4); oct(0.01, r * 0.95, h * 0.56, x, y + h * 0.39, z, 4); oct(r * 0.34, r * 0.34, h * 0.05, x, y + h * 0.9, z, 4); };
  for (const x of [8.5, 11.1, 13.9, 16.6, 19.4, 22.1, 24.9, 27.9, 30.5]) { pinnacle(x, 7.9, 4.0, 3.0, 0.22); pinnacle(x, 7.9, -3.4, 3.0, 0.22); }
  const turret = (x, z, y, r, h, spire) => { // drum with a pointed opening on each side, a ring of pinnacles, a slim spire with two bands and crockets
    const drum = h * 0.40; oct(r * 0.92, r, drum, x, y, z); oct(r * 1.12, r * 1.06, h * 0.025, x, y + drum, z); oct(r * 1.05, r * 1.05, h * 0.018, x, y + drum * 0.44, z);
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2, f = r * 0.915, face = (g, yy, rr, c) => put(g.rotateY(Math.PI / 2 - a), x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr, c);
      for (const [k, hh] of [[0.24, 0.30], [0.71, 0.38]]) { face(new THREE.BoxGeometry(r * 0.34, drum * hh, 0.06), y + drum * k, f + 0.02, DARK); face(new THREE.BoxGeometry(r * 0.04, drum * hh, 0.1), y + drum * k, f + 0.03); }
      pinnacle(x + Math.cos(i / 8 * Math.PI * 2) * r * 1.03, y + drum * 0.96, z + Math.sin(i / 8 * Math.PI * 2) * r * 1.03, h * 0.17, r * 0.12);
    }
    const base = y + drum + h * 0.02, sh = h - drum - h * 0.02, R = r * 0.66; oct(0.03, R, sh, x, base, z, 8, spire);
    for (const t of [0.3, 0.62]) oct(R * (1 - t) * 1.2, R * (1 - t) * 1.2, h * 0.012, x, base + sh * t, z);
    for (let t = 0.1; t < 0.95; t += 0.085) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, q = R * (1 - t) * 1.06; put(new THREE.OctahedronGeometry(0.03 + 0.06 * (1 - t) * r), x + Math.cos(a) * q, base + sh * t, z + Math.sin(a) * q); }
  };
  turret(17.9, -0.6, 8.6, 1.5, 15.2, STONE); // the Central Tower over the lobby
  turret(12.4, -0.8, 8.8, 0.62, 7.2, LEAD); turret(23.6, -0.8, 8.8, 0.62, 7.2, LEAD);
  for (const [dx, dz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) pinnacle(4.25 + dx, 21.2, 0.3 + dz, 2.6, 0.26);
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); stone.name = 'westminster-skyline';
  stone.userData = { glow: true, glowColor: new THREE.Color('#8a6a3c'), glowK: 0.13 }; // the same warm flood as the stone below it
  const mesh = new THREE.Mesh(mergeGeometries(parts), stone); mesh.name = 'westminster-skyline'; mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
export const finishLocal = local;
