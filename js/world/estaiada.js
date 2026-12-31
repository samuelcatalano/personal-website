import * as THREE from 'three';
// Ponte Estaiada on desktop: the real tower at a third of its size, solved from the owner's photographs (tools/landmarks/estaiada). Two legs lean together, touch at the
// waist and open again, with a fan of stays on each side of each leg. It is all flat faces, so it is built here: no file to download. The pour joints, the streaks of the
// concrete and the floodlight of the night are drawn in the shader. Phones keep createEstaiada in landmark-geometry.js; ?fx=-estaiada shows it on desktop.
// Local frame: x across the tower, y up, z along the road, origin on the river's axis.
const P = 13.5, H = 46; // the tower stands on the near bank
const along = (...knots) => (y) => { let i = 1; while (i < knots.length - 1 && y > knots[i][0]) i++; const [a, u] = knots[i - 1], [b, w] = knots[i]; return u + (w - u) * (y - a) / (b - a); };
const OUT = along([0, 12.75], [29.07, 2.31], [H, 6.03]), IN = along([0, 9.26], [27.2, .59], [30.16, .63], [44.47, 4.03]), HALF = along([0, 2.11], [29.07, 1.25], [H, .61]); // outer edge, inner edge, half depth
const GATE = 3.17, GROOVE = 6.47, NOTCH = .167, DEEP = .16; // top of the gateway in the foot, start of the groove, its half width and depth
const ANCHOR = along(...[43.5, 43.15, 42.8, 42.4, 41.95, 41.5, 41.1, 40.65, 40.2, 39.7, 39.2, 38.55, 37.9, 37.1, 36.1, 35.05, 33.35, 31].map((y, k) => [k / 17, y])); // height of a stay on the leg, first to last of the fan
const OUTER = 0, SIDE = 1, INNER = 2, DARK = 3, DECK = 4, UNDER = 5; // what a face is: which light reaches it at night, which marks it wears
const PLAIN = [1, 1, 1], PALE = [1.14, 1.15, 1.16], STEEL = [.52, .6, .72], RAIL = [.4, .4, .39];

// Flat faces with a kind and a coordinate across the face (metres), which the shader reads
function faces() {
  const position = [], normal = [], color = [], wall = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const tri = (p, q, r, kind, tint) => {
    a.set(...p); b.set(...q).sub(a); c.set(...r).sub(a); b.cross(c).normalize();
    for (const v of [p, q, r]) { position.push(v[0], v[1], v[2]); normal.push(b.x, b.y, b.z); color.push(...tint); wall.push(kind === SIDE || kind === DECK || kind === UNDER ? v[3] ?? v[0] : v[2] - P, kind); }
  };
  const quad = (p, q, r, s, kind, tint = PLAIN) => { tri(p, q, r, kind, tint); tri(p, r, s, kind, tint); }; // anticlockwise seen from outside
  // A leg: rings of corners from bottom to top, anticlockwise from above for the right leg, mirrored for the left. kinds: one per side of the ring.
  const loft = (rings, kinds) => {
    for (const s of [1, -1]) for (let j = 1; j < rings.length; j++) for (let i = 0; i < kinds.length; i++) {
      const k = (i + 1) % rings[j].length, at = ([x, y, z]) => [x * s, y, z], [A, B, C, D] = [rings[j - 1][i], rings[j - 1][k], rings[j][k], rings[j][i]].map(at);
      const tint = kinds[i] === DARK ? RAIL : PLAIN; if (s > 0) quad(A, D, C, B, kinds[i], tint); else quad(A, B, C, D, kinds[i], tint);
    }
  };
  // Between the legs: a wall along x with a curved soffit
  const beam = (xs, top, soffit, half, tint) => {
    for (let i = 1; i < xs.length; i++) {
      const [l, r] = [xs[i - 1], xs[i]], [m, n] = [soffit(l), soffit(r)], [d, e, f] = [m, n, top].map(half);
      quad([l, m, P + d], [r, n, P + e], [r, top, P + f], [l, top, P + f], SIDE, tint); quad([r, n, P - e], [l, m, P - d], [l, top, P - f], [r, top, P - f], SIDE, tint);
      quad([l, m, P - d], [r, n, P - e], [r, n, P + e], [l, m, P + d], INNER); quad([l, top, P + f], [r, top, P + f], [r, top, P - f], [l, top, P - f], SIDE, tint);
    }
  };
  const mesh = () => {
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['color', color, 3], ['aWall', wall, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    return g;
  };
  return { tri, quad, loft, beam, mesh };
}

function tower({ tri, quad, loft, beam }) {
  const ring = (y, corners) => corners(OUT(y), IN(y), HALF(y)).map(([x, z]) => [x, y, P + z]);
  for (const s of [-1, 1]) { // the foot: two prongs with a gateway between them
    const prong = (y) => { const i = 1.633 - .633 * y / GATE, z = (o, n, h) => [[o, i * s], [o, h * s], [n, h * s], [n, i * s]]; return ring(y, s > 0 ? z : (...q) => z(...q).reverse()); };
    loft([prong(0), prong(GATE)], s > 0 ? [OUTER, SIDE, INNER, INNER] : [INNER, SIDE, OUTER, INNER]);
    quad([IN(GATE) * s, GATE, P - s], [OUT(GATE) * s, GATE, P - s], [OUT(GATE) * s, GATE, P + s], [IN(GATE) * s, GATE, P + s], INNER);
  }
  const block = (y) => ring(y, (o, n, h) => [[o, -h], [o, h], [n, h], [n, -h]]);
  loft([block(GATE), block(GROOVE)], [OUTER, SIDE, INNER, SIDE]);
  const grooved = (o, n, h) => [[o, -h], [o, -NOTCH], [o - DEEP, -NOTCH], [o - DEEP, NOTCH], [o, NOTCH], [o, h], [n, h], [n, NOTCH], [n + DEEP, NOTCH], [n + DEEP, -NOTCH], [n, -NOTCH], [n, -h]];
  for (const s of [1, -1]) for (const [m, n] of [[OUT(GROOVE) - DEEP, OUT(GROOVE)], [IN(GROOVE), IN(GROOVE) + DEEP]]) { const q = [[m, 1], [n, 1], [n, -1], [m, -1]].map(([x, k]) => [x * s, GROOVE, P + k * NOTCH]); quad(...(s > 0 ? q : q.reverse()), DARK, RAIL); } // floor of the groove
  const crown = grooved(OUT(H), IN(44.47), .63).map(([x, z]) => [x, 44.47 + (x - IN(44.47)) * (H - 44.47) / (OUT(H) - IN(44.47)) - .2 * (1 - Math.abs(z) / .63), P + z]); // cut on a slope, with a swallowtail
  loft([...[GROOVE, 27.2, 29.07, 30.16].map((y) => ring(y, grooved)), crown], [OUTER, DARK, DARK, DARK, OUTER, SIDE, INNER, DARK, DARK, DARK, INNER, SIDE]);
  for (const s of [1, -1]) for (const f of THREE.ShapeUtils.triangulateShape(crown.map(([x, , z]) => new THREE.Vector2(x, z)), [])) { const q = f.map((i) => [crown[i][0] * s, crown[i][1], crown[i][2]]); tri(...(s > 0 ? q.reverse() : q), SIDE, PLAIN); }
  const span = (n, r, bend = 1) => Array.from({ length: n + 1 }, (_, i) => r * (bend ? -Math.cos(i / n * Math.PI) : i / n * 2 - 1));
  beam([-9.2, ...span(16, 5.9), 9.2], 2.6, (x) => Math.abs(x) > 5.9 ? 0 : 1.25 * Math.sqrt(1 - (x / 5.9) ** 2), () => .95, PLAIN); // carries the deck, on a flat arch
  beam([-.75, .75], 30.16, () => 27.2, (y) => HALF(y) - .02, PALE); // the waist, where the legs touch
  beam(span(8, 2.42, 0), 37.57, (x) => 36.45 - .5 * (x / 2.42) ** 2, (y) => HALF(y) - .04, PALE);
  for (const s of [1, -1]) { // the steel door above the gateway, and the ring round the groove at the bend
    const door = [[3.9, .48], [3.9, -.48], [6.05, 0]].map(([y, z]) => [(OUT(y) + .02) * s, y, P + z]); tri(...(s > 0 ? door : door.reverse()), DARK, STEEL);
    const ringY = 29.85, R = .41, r = .05, at = (i, j) => { const u = i / 20 * Math.PI * 2, w = j / 6 * Math.PI * 2, y = ringY + (R + r * Math.cos(w)) * Math.sin(u); return [(OUT(ringY) + (y - ringY) * .22 + .03 + r * Math.sin(w)) * s, y, P + (R + r * Math.cos(w)) * Math.cos(u) * s]; };
    for (let i = 0; i < 20; i++) for (let j = 0; j < 6; j++) quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), DARK, STEEL);
  }
}

// The deck swept along the carriageway's stations; the asphalt and its paint come from estaiadaDeck. A profile runs anticlockwise: metres to the right of travel, up from the road.
function deck({ quad, tri }, st, step) {
  const sweep = (profile, kinds, rise) => {
    const at = (i, j) => { const q = st[i], [d, y] = profile[j % profile.length]; return [q.x - q.tz * d, Math.max(0, q.y + y * (rise ? Math.min(1, .3 + Math.min(i, st.length - 1 - i) * step * .35) : 1)), q.z + q.tx * d, i * step]; }, n = st.length - 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < profile.length; j++) quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), kinds[j]);
    for (let j = 1; j < profile.length - 1; j++) { tri(at(0, 0), at(0, j), at(0, j + 1), DECK, PLAIN); tri(at(n, 0), at(n, j + 1), at(n, j), DECK, PLAIN); }
  };
  sweep([[-2.9, -1.2], [2.9, -1.2], [4, -.45], [4, 0], [-4, 0], [-4, -.45]], [UNDER, UNDER, DECK, UNDER, DECK, UNDER]);
  const wall = [[3.6, 0], [4, 0], [4, .62], [3.84, .62], [3.74, .22]], kinds = wall.map(() => DECK); // the parapet comes down at both ends
  sweep(wall, kinds, true); sweep(wall.map(([d, y]) => [-d, y]).reverse(), kinds, true);
}

// Stays and handrail. A rod is one strip, turned to the camera in the vertex shader: position = a point of its axis, normal = the axis, aRod = (side, radius).
function stays(st, step) {
  const position = [], normal = [], color = [], rods = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  const rod = (p, q, r, tint) => {
    const n = b.set(...q).sub(a.set(...p)).normalize();
    for (const [end, side] of [[p, -1], [p, 1], [q, 1], [p, -1], [q, 1], [q, -1]]) { position.push(...end); normal.push(n.x, n.y, n.z); color.push(...tint); rods.push(side, r); }
  };
  const at = (s, side, d, y) => { // a place beside the road, s metres from the far end
    const f = Math.min(st.length - 1.001, Math.max(0, s / step)), i = Math.floor(f), p = st[i], q = st[i + 1], k = f - i, m = (n) => p[n] + (q[n] - p[n]) * k, h = Math.hypot(m('tx'), m('tz'));
    return [m('x') + m('tz') / h * side * d, m('y') + y, m('z') - m('tx') / h * side * d];
  };
  const home = P - st[0].z, YELLOW = [.68, .58, .16], TUBE = [.44, .45, .44], HOLE = [.008, .008, .008], mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
  for (const side of [1, -1]) for (const [way, count] of [[-1, 18], [1, 12]]) for (let k = 0; k < count; k++) { // over the river as many as the real fan; the ramp to the avenue is a quarter as long
    const t = k / (count - 1), y = ANCHOR(t), x = OUT(y) - (OUT(y) - IN(y)) * (.2 + .3 * t), top = [x * side, y, P + way * HALF(y)], foot = at(home + (way < 0 ? -41 + 35.5 * t : 11.2 - 6.8 * t), side, 4.12, -.2);
    const length = Math.hypot(...top.map((v, i) => v - foot[i])), sleeve = mix(foot, top, 1.05 / length), hole = mix(top, foot, .9 / length);
    rod(foot, sleeve, .058, TUBE); rod(sleeve, hole, .04, YELLOW); rod(hole, top, .055, HOLE);
  }
  for (const side of [1, -1]) for (let i = 3; i < st.length - 3; i++) { // the handrail on the parapet
    rod(at(i * step, side, 3.92, .9), at((i + 1) * step, side, 3.92, .9), .03, TUBE); if (i % 2) rod(at(i * step, side, 3.92, .6), at(i * step, side, 3.92, .9), .025, TUBE);
  }
  const g = new THREE.BufferGeometry(); for (const [name, data] of [['position', position], ['normal', normal], ['color', color]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  g.setAttribute('aRod', new THREE.Float32BufferAttribute(rods, 2));
  return g;
}

const MARKS = `
varying vec3 vWall; // metres across the face, metres above the ground, kind of face
float eHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float eNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(eHash(i), eHash(i + vec2(1, 0)), f.x), mix(eHash(i + vec2(0, 1)), eHash(i + vec2(1, 1)), f.x), f.y); }
float eLine(float d, float w, float px) { return min(1.0, 2.0 * w / px) * (1.0 - smoothstep(w, w + px, abs(d))); } // a line of half width w that thins out instead of breaking up
`;
const CONCRETE = `#include <color_fragment>
{
  float u = vWall.x, y = vWall.y, px = max(fwidth(y), 1e-4), pu = max(fwidth(u), 1e-4), close = 1.0 - smoothstep(0.05, 0.16, max(px, pu));
  float cloud = eNoise(vec2(u * 0.9 + vWall.z * 7.0, y * 0.7)), run = eNoise(vec2(u * 6.0 + vWall.z * 31.0, y * 0.21)) * 0.6 + eNoise(vec2(u * 15.0, y * 0.5 + 40.0)) * 0.4;
  float shade = 0.94 + 0.11 * cloud - 0.17 * smoothstep(0.52, 0.88, run) * mix(0.3, 1.0, close) - 0.06 * close * eNoise(vec2(u, y) * 11.0);
  if (vWall.z < 2.5) {
    float pour = (y - 0.37) / 1.0933, id = floor(pour), off = (pour - floor(pour + 0.5)) * 1.0933; // one lift of the formwork: 3.28 m
    shade *= 0.955 + 0.075 * eHash(vec2(id, vWall.z)) - 0.05 * smoothstep(0.72, 1.0, fract(pour));
    shade *= 1.0 - 0.36 * eLine(off, 0.011, px);
    shade *= mix(0.84, 1.0, smoothstep(0.0, 4.2, y)); // the splashed foot
    if (vWall.z < 0.5) { vec2 q = vec2(u + 0.52, mod(y + 1.1, 3.64) - 1.82); shade *= 1.0 - 0.45 * close * step(max(abs(q.x), abs(q.y)), 0.085); } // inspection hatches beside the groove
  } else if (vWall.z < 3.5) shade = 0.9 + 0.1 * cloud;
  else shade *= 1.0 - 0.35 * eLine((u / 4.4 - floor(u / 4.4 + 0.5)) * 4.4, 0.012, pu); // the deck: one joint every four stations
  diffuseColor.rgb *= shade * mix(vec3(1.0, 0.965, 0.91), vec3(1.0), smoothstep(0.86, 1.02, shade));
}`;
// As in the photograph at night: cool projectors on the outer faces, a dimmer spill on the sides, amber lamps between the legs that stand on the deck, on the waist and on the upper beam
const FLOOD = `#include <emissivemap_fragment>
{
  float y = vWall.y, amber = y < 2.9 ? 0.35 : y < 28.0 ? 0.5 + 0.62 * exp((3.4 - y) / 6.0) : y < 37.0 ? 0.6 + 0.65 * exp((30.2 - y) / 1.6) : 0.75 + 0.35 * exp((37.6 - y) / 2.5);
  vec3 cool = vec3(0.72, 1.0, 1.16), flood = vWall.z < 0.5 ? cool * (mix(0.92, 0.7, smoothstep(0.0, 40.0, y)) + 0.3 * exp(-abs(y - 3.5) / 3.0)) : vWall.z < 1.5 ? cool * (0.14 + 0.26 * exp(-y / 11.0)) : vWall.z < 2.5 ? vec3(1.0, 0.5, 0.13) * amber
    : vWall.z < 3.5 ? vec3(0.13, 0.14, 0.13) : vWall.z < 4.5 ? vec3(1.0, 0.84, 0.62) * 0.17 : vec3(0.02);
  totalEmissiveRadiance *= diffuseColor.rgb * flood; // emissive is the hour: sky.js raises it at dusk
}`;
const YELLOW_LIGHT = `#include <emissivemap_fragment>
totalEmissiveRadiance *= mix(vec3(0.05, 0.055, 0.05), vec3(0.25, 0.41, 0.045) * mix(0.5, 1.0, smoothstep(1.0, 13.0, vRise)), smoothstep(0.1, 0.3, vColor.r - vColor.b)); // the stays are lit, their steel sleeves and the handrail are not`;

// A stay is two pixels wide or less: as a cylinder it broke up into dashes. The strip is a pixel wider on each side, and every pixel takes the exact share the rod covers.
// ponytail: blended, so not in the depth buffer; a street-level shot would blur them with the background. The visitor's camera stays high; add a depth pass if it ever comes down.
const ROD = `#include <begin_vertex>
float px = uPixel * max(0.1, -(modelViewMatrix * vec4(position, 1.0)).z); // metres in a pixel at this distance
vRod = vec3(aRod.x * (aRod.y + px), aRod.y, px); vRise = position.y;
transformed += normalize(cross(normal, cameraPosition - modelMatrix[3].xyz - position)) * vRod.x; // the group is moved, never turned`;
const ROD_EDGE = `#include <color_fragment>
float rodAt = vRod.x / vRod.z, rodHalf = vRod.y / vRod.z;
diffuseColor.a = clamp(min(rodHalf, rodAt + 0.5) - max(-rodHalf, rodAt - 0.5), 0.0, 1.0);`;
const ROD_ROUND = `#include <normal_fragment_maps>
{
  vec3 axis = normalize(vNormal), face = normalize(vViewPosition), sun = vec3(0.0); face = normalize(face - axis * dot(face, axis));
  #if NUM_DIR_LIGHTS > 0
    sun = directionalLights[0].direction; sun = normalize(sun - axis * dot(sun, axis) + 1e-5);
  #endif
  float s = clamp(vRod.x / vRod.y, -0.95, 0.95); // thin: one light for the whole width, that of the line where a round cable catches the sun. Thick, from near: round
  normal = normalize(mix(normalize(face * 0.8 + sun), face * sqrt(1.0 - s * s) + cross(axis, face) * s, smoothstep(2.5, 5.0, 2.0 * rodHalf)));
}`;

function material(name, options, patch, uniforms) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...options }); m.name = name;
  Object.assign(m.userData, { glow: true, glowColor: new THREE.Color(1, 1, 1), glowK: 1 });
  m.onBeforeCompile = (shader) => { Object.assign(shader.uniforms, uniforms); for (const [stage, from, to] of patch) shader[stage] = shader[stage].replace(from, to); };
  m.customProgramCacheKey = () => name;
  return m;
}

export function createEstaiadaHD(x, z, route) {
  const group = new THREE.Group(), st = route.stations.map((q) => ({ ...q, x: q.x - x, z: q.z - z })), step = route.len / (st.length - 1), built = faces();
  tower(built); deck(built, st, step);
  const concrete = material('estaiada-concrete', { color: '#d2cabb', roughness: .92 }, [
    ['vertexShader', '#include <common>', '#include <common>\nattribute vec2 aWall; varying vec3 vWall;'],
    ['vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvWall = vec3(aWall.x, position.y, aWall.y);'],
    ['fragmentShader', '#include <common>', '#include <common>' + MARKS], ['fragmentShader', '#include <color_fragment>', CONCRETE], ['fragmentShader', '#include <emissivemap_fragment>', FLOOD]]);
  const pixel = { value: .001 }, view = new THREE.Vector4(), cable = material('estaiada-stays', { roughness: .8, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }, [
    ['vertexShader', '#include <common>', '#include <common>\nattribute vec2 aRod; uniform float uPixel; varying float vRise; varying vec3 vRod;'],
    ['vertexShader', '#include <begin_vertex>', ROD], ['fragmentShader', '#include <common>', '#include <common>\nvarying float vRise; varying vec3 vRod;'],
    ['fragmentShader', '#include <color_fragment>', ROD_EDGE], ['fragmentShader', '#include <normal_fragment_maps>', ROD_ROUND], ['fragmentShader', '#include <emissivemap_fragment>', YELLOW_LIGHT]], { uPixel: pixel });
  const body = new THREE.Mesh(built.mesh(), concrete), lines = new THREE.Mesh(stays(st, step), cable);
  body.name = 'estaiada-tower'; body.castShadow = body.receiveShadow = true; lines.name = 'estaiada-stays'; lines.receiveShadow = true; lines.renderOrder = 1; // after the glass and the soft shadows of the cars on the ramp, which stand behind the near stays
  lines.onBeforeRender = (renderer, scene, camera) => { pixel.value = 2 / (camera.projectionMatrix.elements[5] * renderer.getCurrentViewport(view).w); lines.material.uniformsNeedUpdate = true; }; // the size of a pixel one metre away, on the screen or in the river's mirror
  group.name = 'estaiada-geometry'; group.position.set(x, 0, z); group.add(body, lines);
  group.userData.dispose = () => { for (const m of [body, lines]) { m.geometry.dispose(); m.material.dispose(); } };
  return group;
}
