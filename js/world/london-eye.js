import * as THREE from 'three';
import { rodStrips, rodMesh } from './rods.js';
// London Eye on desktop, measured on photographs (tools/landmarks/london-eye): 3.9 real metres to one here. The rim is a triangular truss: a white tube inside, two rails outside, a V of
// bars at each of the 64 places where a cable holds it. The capsules lie along the axle, outside the rails, and stay level while the wheel turns. The size, the place and the speed are
// those of the earlier wheel, which phones and ?fx=-eye keep (createLondonEye, london-eye.lod0.glb).
// Wheel: centre at the origin, axle along z, +z towards the gardens and the visitor. Frame and stays: the same axes, y from the ground.
const HUB = 18, CAPSULE = 16.49, RAIL = 15.4, CHORD = 14.05, HALF = 1.11; // radii of the middle of the capsules, the rails and the inner tube; half the way from rail to rail
const PODS = 32, STEP = Math.PI / PODS, LONG = 1.03, ROUND = .5, RING = .34; // a node every STEP; half length and radius of a capsule, where its two rings sit
const WHITE = [.8, .815, .83], PAINT = [.74, .75, .755], TRACK = [.1, .115, .13], BLACK = [.022, .024, .027], CABLE = [.12, .13, .14], STEEL = [.42, .44, .46], STONE = [.36, .35, .33], ORANGE = [.62, .15, .025], DECK = [.3, .31, .315], LAMP = [1, .97, .9];
const { PI, sin, cos, hypot } = Math, polar = (r, a, z) => [r * cos(a), r * sin(a), z], mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);

// Solid steel. lit: how much of its own colour a face gives back under the lamps of the night
function solids() {
  const position = [], normal = [], color = [], light = [], index = [], x = new THREE.Vector3(), y = new THREE.Vector3(), d = new THREE.Vector3();
  const put = (p, n, tint, lit) => { position.push(...p); normal.push(...n); color.push(...tint); light.push(lit); return light.length - 1; };
  const quad = (a, b, c, e) => index.push(a, b, c, a, c, e);
  return {
    // round bar through [x, y, z, radius] points, closed at both ends; lit may change along it
    bar(path, tint, lit = 0, sides = 12) {
      const glow = (t) => typeof lit === 'function' ? lit(t) : lit, n = path.length - 1;
      d.set(...path[n].slice(0, 3)).sub(x.set(...path[0].slice(0, 3))).normalize();
      x.set(0, 1, 0); if (Math.abs(d.y) > .9) x.set(1, 0, 0); x.cross(d).normalize(); y.crossVectors(d, x);
      const at = (k) => { const a = k / sides * 2 * PI; return [x.x * cos(a) + y.x * sin(a), x.y * cos(a) + y.y * sin(a), x.z * cos(a) + y.z * sin(a)]; };
      const rows = path.map(([px, py, pz, r], i) => Array.from({ length: sides + 1 }, (_, k) => { const m = at(k); return put([px + m[0] * r, py + m[1] * r, pz + m[2] * r], m, tint, glow(i / n)); }));
      for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
      for (const [i, s] of [[0, -1], [n, 1]]) { const [px, py, pz, r] = path[i], cap = [d.x * s, d.y * s, d.z * s], mid = put([px, py, pz], cap, tint, glow(i / n)), rim = Array.from({ length: sides + 1 }, (_, k) => { const m = at(k); return put([px + m[0] * r, py + m[1] * r, pz + m[2] * r], cap, tint, glow(i / n)); }); for (let k = 0; k < sides; k++) index.push(mid, ...(s > 0 ? [rim[k], rim[k + 1]] : [rim[k + 1], rim[k]])); }
    },
    // block from its centre and three half edges
    block(c, u, v, w, tint, lit = 0) {
      for (const [a, b, n] of [[u, v, w], [v, w, u], [w, u, v]]) for (const s of [1, -1]) {
        const l = hypot(...n), m = n.map((q) => q * s / l), corner = (i, j) => put(c.map((q, k) => q + n[k] * s + a[k] * i + b[k] * j), m, tint, lit), q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
        quad(...(s > 0 ? q : q.reverse()));
      }
    },
    // ring round the axle from a closed profile of [radius, z, tint, lit], one flat side per pair, or one round side
    ring(profile, round, turns = 192) {
      const n = profile.length;
      for (let j = 0; j < n; j++) {
        const [r0, z0, tint, lit] = profile[j], [r1, z1] = profile[(j + 1) % n], cr = profile.reduce((s, p) => s + p[0], 0) / n, cz = profile.reduce((s, p) => s + p[1], 0) / n;
        const flat = [z1 - z0, r0 - r1], l = hypot(...flat), out = (r, z) => { const m = round ? [r - cr, z - cz] : flat, k = round ? hypot(...m) : l; return [m[0] / k, m[1] / k]; };
        const row = [[r0, z0], [r1, z1]].map(([r, z]) => { const [nr, nz] = out(r, z); return Array.from({ length: turns + 1 }, (_, i) => { const a = i / turns * 2 * PI; return put(polar(r, a, z), [nr * cos(a), nr * sin(a), nz], tint, lit); }); });
        for (let i = 0; i < turns; i++) quad(row[0][i], row[0][i + 1], row[1][i + 1], row[1][i]);
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['color', color, 3], ['aLit', light, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
      g.setIndex(index); return g;
    },
  };
}
const circle = (r, z, t, n, tint, lit) => Array.from({ length: n }, (_, k) => { const a = -k / n * 2 * PI; return [r + t * cos(a), z + t * sin(a), tint, lit]; });

// What turns: rim, hub and cables
function rim({ bar, block, ring }) {
  ring(circle(CHORD, 0, .06, 8, WHITE, .62), true); // the strips of cables() give it its full width
  const [i, o, b, f] = [RAIL - .13, RAIL + .13, HALF - .06, HALF + .05]; // rail: a box beam whose outer face is the track of the drive tyres
  ring([[o, b, TRACK, .1], [o, f, TRACK, .1], [i, f, WHITE, .1], [i, b, WHITE, .1]], false); // dark on top too: a white edge there is half a pixel wide and shimmers
  ring([[i, -b, WHITE, .1], [i, -f, TRACK, .1], [o, -f, TRACK, .1], [o, -b, WHITE, .1]], false);
  for (let k = 0; k < 2 * PODS; k++) { // the lug of each cable
    const a = k * STEP, c = cos(a), s = sin(a);
    block(polar(CHORD - .06, a, 0), [c * .13, s * .13, 0], [-s * .085, c * .085, 0], [0, 0, .115], WHITE, .3);
  }
  bar([[0, 0, -1.16, .47], [0, 0, 1.16, .47]], WHITE, .2, 32);
  for (const s of [1, -1]) {
    bar([[0, 0, s * 1.1, .6], [0, 0, s * 1.2, .6]].sort((p, q) => p[2] - q[2]), PAINT, .2, 32);
    bar([[0, 0, s * 1.2, .4], [0, 0, s * 1.27, .4]].sort((p, q) => p[2] - q[2]), STEEL, .1, 24);
    for (let k = 0; k < 32; k++) { const a = (2 * k + (s > 0 ? 0 : 1)) * STEP; bar([[...polar(.55, a, s * 1.16), .05], [...polar(.8, a, s * 1.15), .03]], CABLE, .08, 5); } // sockets
  }
}
function cables({ rod }) {
  const near = (z, k) => polar(RAIL - .12, (k + .5) * STEP, z), arc = (r, a, half, thick, tint) => rod(polar(r, a - half, 0), polar(r, a + half, 0), thick, tint);
  for (let k = 0; k < 192; k++) arc(CHORD, k / 192 * 2 * PI, PI / 192, .078, WHITE);
  for (let k = 0; k < 2 * PODS; k++) {
    const node = polar(CHORD, k * STEP, 0);
    arc(CHORD + .11, (k + .5) * STEP, .013, .046, LAMP); // a lamp between two cables
    for (const s of [1, -1]) for (const j of [k - 1, k]) rod(node, near(s * (HALF - .02), j), .046, WHITE); // two bars to each rail, half a step either way
    rod(near(-HALF, k), near(HALF, k), .046, WHITE); rod(near(-HALF, k), near(HALF, k + 1), .028, STEEL); rod(near(HALF, k), near(-HALF, k + 1), .028, STEEL); // tie and cross bracing between the rails
    rod(polar(CHORD - .17, k * STEP, 0), polar(.78, k * STEP, k % 2 ? -1.15 : 1.15), .015, CABLE); // a spoke at every node, to one flange and the other in turn
  }
  for (let k = 0; k < 8; k++) for (const s of [1, -1]) { const a = k * PI / 4 + STEP; rod(polar(RAIL - .16, a + s * STEP * .5, s * (HALF - .05)), polar(.62, a + s * 1.35, s * 1.22), .015, CABLE); } // sixteen cables pull along the turn, crossing in pairs
  for (let k = 0; k < PODS; k++) { // the cradle: from two places on each rail to the two rings of the capsule
    const a = 2 * k * STEP, middle = polar(CAPSULE, a, 0), c = cos(a), s = sin(a), hold = (side, z) => [middle[0] - .4 * c - side * .36 * s, middle[1] - .4 * s + side * .36 * c, z];
    for (const side of [1, -1]) { for (const z of [1, -1]) rod(polar(RAIL + .1, a + side * STEP * .5, z * HALF), hold(side, z * RING), .042, WHITE); rod(hold(side, -RING), hold(side, RING), .032, WHITE); }
  }
}

// What stands: the spindle on its two legs. The legs are thickest half way, like cigars, and lean out over the water
const HEAD = [.3, 17.22, 1.72], FOOT = [3.6, .42, 7.4], TIP = [0, 17.86, 4.5];
function stand({ bar, block }) {
  for (const s of [1, -1]) {
    const from = [HEAD[0] * s, HEAD[1], HEAD[2]], to = [FOOT[0] * s, FOOT[1], FOOT[2]];
    bar(Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [...mix(from, to, t), .19 + .25 * Math.max(0, 1 - (2 * t - 1) ** 2) ** .75]; }), WHITE, (t) => .11 + .24 * t * t, 24);
    block([3.6 * s, .24, 7.4], [.42, 0, 0], [0, .24, 0], [0, 0, .42], PAINT, .3); block([3.6 * s, .5, 7.4], [.27, 0, 0], [0, .1, 0], [0, 0, .27], PAINT, .3); // the shoe
    block([3.55 * s, .03, 7.4], [1.65, 0, 0], [0, .035, 0], [0, 0, 1.5], STONE, .05); // paving round it, flush: people walk over it
  }
  bar([[0, HUB, 1.22, .44], [0, HUB, 1.9, .44], [0, 17.96, 3.1, .36], [0, 17.9, 4.55, .21], [0, 17.9, 4.72, .1]], WHITE, .16, 24); // the arm that the stays pull on
  bar([[0, HUB, -1.42, .3], [0, HUB, -1.2, .3]], STEEL, .1, 20); bar([[0, HUB, -1.82, .19], [0, HUB, -1.42, .19]], BLACK, 0, 12);
  block([0, 17.3, 1.68], [.62, 0, 0], [0, .16, 0], [0, 0, .36], BLACK, 0); block([0, 17.32, 3.1], [.2, 0, 0], [0, .13, 0], [0, 0, 1.45], BLACK, 0); // the dark gangway under it
  for (const z of [2.3, 3.1, 3.9, 4.4]) block([0, 17.58, z], [.05, 0, 0], [0, .16, 0], [0, 0, .05], BLACK, 0);
}
// The stays: six into the lawn behind the wheel, through steel sleeves, and a pair to the foot of each leg. ANCHOR: x and z of the block they end in
const ANCHOR = [-.1, 11.7];
function stays({ bar, block }, { rod }) {
  block([ANCHOR[0], .16, ANCHOR[1]], [1.2, 0, 0], [0, .16, 0], [0, 0, .5], STONE, .06);
  for (let k = 0; k < 6; k++) {
    const foot = [ANCHOR[0] + (k - 2.5) * .36, .3, ANCHOR[1]], top = [TIP[0] + (k - 2.5) * .05, TIP[1], TIP[2]], sleeve = mix(foot, top, .1);
    bar([[...foot, .07], [...sleeve, .055]], STEEL, .1, 10); rod(sleeve, top, .018, CABLE);
  }
  for (const s of [1, -1]) for (const d of [0, .2]) rod([(FOOT[0] - .62 - d) * s, .1, FOOT[2] + .15], [TIP[0] + s * .12, TIP[1] - .06, TIP[2] - .15 - d], .015, CABLE); // beside the leg, not across it
}
// Where people get on: a deck under the lowest capsules, and on each side of it the orange motors whose tyres turn the wheel by its rails
function boarding({ bar, block }, { rod }) {
  block([0, .4, 0], [4.4, 0, 0], [0, .07, 0], [0, 0, 1.5], DECK, .06); block([0, .16, 1.75], [.9, 0, 0], [0, .13, 0], [0, 0, .3], STONE, .06);
  for (const s of [1, -1]) {
    block([5.25 * s, .22, 0], [.87, -.2 * s, 0], [.012 * s, .05, 0], [0, 0, 1.1], DECK, .06); // ramp
    for (const z of [1.46, -1.46]) for (const y of [.74, 1]) rod([(z > 0 ? .95 : 0) * s, y, z], [4.38 * s, y, z], .016, PAINT);
    for (const z of [1.46, -1.46]) for (let k = 0; k < 6; k++) { const x = (.95 + k * .686) * s; rod([x, .45, z], [x, 1, z], .016, PAINT); }
    const a = -PI / 2 + s * .4, r = [cos(a), sin(a), 0], t = [-sin(a), cos(a), 0], at = (u, d, z) => [RAIL * r[0] + t[0] * u + r[0] * d, HUB + RAIL * r[1] + t[1] * u + r[1] * d, z], half = (v, k) => v.map((q) => q * k); // out along the rim, in along its radius
    for (const f of [1, -1]) {
      const z = f * (HALF + .55);
      block(at(0, .4, z), half(t, 1.75), half(r, .07), [0, 0, .38], WHITE, .2); block(at(0, .58, z), half(t, 1.1), half(r, .12), [0, 0, .26], WHITE, .14);
      for (const u of [-1.1, .05, 1.15]) block(at(u, .14, z + f * .06), half(t, .4), half(r, .17), [0, 0, .2], ORANGE, .16);
      for (const u of [-1.6, -.52, .62, 1.65]) bar([[...at(u, -.08, f * (HALF + .2)), .14], [...at(u, .1, f * (HALF + .2)), .14]], BLACK, 0, 12); // tyres on the track
      for (const d of [.02, -.16]) rod(at(-1.72, d, z + f * .36), at(1.72, d, z + f * .36), .014, WHITE);
      for (let k = 0; k < 6; k++) rod(at(-1.72 + k * .688, .34, z + f * .36), at(-1.72 + k * .688, -.16, z + f * .36), .014, WHITE);
      for (const u of [-.9, .9]) { const top = at(u, .5, z); bar([[top[0], f > 0 ? 0 : -1.2, z, .11], [...top, .11]], PAINT, .12, 10); }
    }
  }
}

// A capsule, its long side along the axle: an egg, two rings, and the step of the door towards the gardens. aPart: 0 the egg, 1 the rings, 2 the step
function capsule() {
  const position = [], normal = [], part = [], index = [], N = 28, M = 16, put = (p, n, k) => { position.push(...p); normal.push(...n); part.push(k); return part.length - 1; };
  const radius = (z) => ROUND * Math.max(0, 1 - Math.abs(z / LONG) ** 2.4) ** (1 / 2.4), rows = [];
  for (let i = 0; i <= M; i++) {
    const z = -LONG * cos(PI * i / M), r = radius(z), e = 1e-3, slope = i === 0 || i === M ? 0 : (radius(z + e) - radius(z - e)) / (2 * e), l = hypot(1, slope), end = i === 0 ? -1 : i === M ? 1 : 0;
    rows.push(Array.from({ length: N + 1 }, (_, k) => { const a = k / N * 2 * PI; return put([r * cos(a), r * sin(a), z], end ? [0, 0, end] : [cos(a) / l, sin(a) / l, -slope / l], 0); }));
  }
  const skin = (rows, n) => { for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < n; k++) { const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]]; index.push(a, b, c, a, c, d); } };
  skin(rows, N);
  for (const z of [-RING, RING]) skin(Array.from({ length: 7 }, (_, j) => { const w = j / 6 * 2 * PI; return Array.from({ length: N + 1 }, (_, k) => { const a = k / N * 2 * PI, r = ROUND + .018 + .022 * cos(w); return put([r * cos(a), r * sin(a), z + .028 * sin(w)], [cos(a) * cos(w), sin(a) * cos(w), sin(w)], 1); }); }), N);
  const plate = [[-.24, .8], [.24, .8], [.17, 1.14], [-.17, 1.14]]; // a thin slab at floor level
  for (const [y, s] of [[-.245, 1], [-.285, -1]]) { const q = plate.map(([x, z]) => put([x, y, z], [0, s, 0], 2)); index.push(...(s > 0 ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]])); }
  for (let k = 0; k < 4; k++) { const [a, b] = [plate[k], plate[(k + 1) % 4]], l = hypot(b[1] - a[1], b[0] - a[0]), n = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l], q = [[a, -.285], [a, -.245], [b, -.245], [b, -.285]].map(([[x, z], y]) => put([x, y, z], n, 2)); index.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['aPart', part, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.setIndex(index); return g;
}

function material(name, options, patch) {
  const m = new THREE.MeshStandardMaterial(options); m.name = name;
  Object.assign(m.userData, { glow: true, glowColor: new THREE.Color(1, 1, 1), glowK: 1 }); // emissive is the hour: sky.js raises it at dusk, the shaders below say who gets it
  m.onBeforeCompile = (shader) => { for (const [stage, from, to] of patch) shader[stage] = shader[stage].replace(from, to); };
  m.customProgramCacheKey = () => name;
  return m;
}
const LAMPS = 'vec3(0.94, 0.98, 1.06)'; // white, a little cold, like the lamps the wheel had here before
const BACKLIT = '(0.25 + 0.75 * max(0.0, dot(face, sun)))'; // the evening sun stands behind the wheel here: a cable shows the visitor its shaded side
const POD = `#include <color_fragment>
vec3 podPx = max(fwidth(vPod), vec3(1e-4)); float podWall = 1.0 - step(0.5, vPart), podLen = abs(vPod.z);
float podGlass = podWall * smoothstep(-0.24 - podPx.y, -0.24 + podPx.y, vPod.y) * (1.0 - (1.0 - smoothstep(${RING.toFixed(2)} - podPx.z, ${RING.toFixed(2)}, podLen)) * smoothstep(0.35, 0.35 + podPx.y, vPod.y)); // a roof panel closes the middle
float podRib = max(max(podLine(vPod.y + 0.23, 0.026, podPx.y), podLine(vPod.y - 0.01, 0.011, podPx.y)), podLine(vPod.y - 0.34, 0.010, podPx.y));
podRib = max(podRib, max(podLine(podLen - 0.71, 0.013, podPx.z), step(0.71, podLen) * podLine(abs(vPod.x) - 0.17, 0.011, podPx.x)));
float podVent = podWall * podLine(vPod.y + 0.31, 0.022, podPx.y) * step(0.45, podLen) * step(podLen, 0.8);
vec3 podBody = vPart > 1.5 ? vec3(0.24, 0.25, 0.26) : vPart > 0.5 ? mix(vec3(0.36, 0.38, 0.39), vec3(0.78, 0.79, 0.8), clamp(0.05 / max(podPx.x, max(podPx.y, podPx.z)), 0.0, 1.0)) : vPod.y > 0.0 ? vec3(0.52, 0.54, 0.56) : vec3(0.2, 0.21, 0.225) * (1.0 - 0.7 * podVent);
diffuseColor.rgb = mix(podBody, mix(mix(vec3(0.04, 0.06, 0.062), vec3(0.19, 0.29, 0.3), smoothstep(-0.2, 0.45, vPod.y)), vec3(0.012), podRib), podGlass);`;

export function createLondonEyeHD(x, z, { rain = 0 } = {}) {
  const wheel = new THREE.Group(), frame = new THREE.Group(), lines = new THREE.Group(), turning = solids(), wires = rodStrips(), standing = solids(), anchor = solids(), ropes = rodStrips();
  rim(turning); cables(wires); stand(standing); stays(anchor, ropes); boarding(anchor, ropes);
  const steel = material('eye-steel', { vertexColors: true, roughness: .5, metalness: .05 }, [
    ['vertexShader', '#include <common>', '#include <common>\nattribute float aLit; varying float vLit;'], ['vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;'],
    ['fragmentShader', '#include <common>', '#include <common>\nvarying float vLit;'], ['fragmentShader', '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nvec3 chosen = max(emissive - emissive.b, 0.0); // amber: the panel points at the wheel (landmark-light.js). The lamps of the night are white\ntotalEmissiveRadiance = (emissive - chosen) * diffuseColor.rgb * ${LAMPS} * vLit + chosen * 0.8;`]]);
  const glass = material('eye-pods', { roughness: 1, metalness: 0 }, [
    ['vertexShader', '#include <common>', '#include <common>\nattribute float aPart; varying float vPart; varying vec3 vPod;'], ['vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvPart = aPart; vPod = position;'],
    ['fragmentShader', '#include <common>', '#include <common>\nvarying float vPart; varying vec3 vPod;\nfloat podLine(float d, float w, float px) { return min(1.0, 2.0 * w / px) * (1.0 - smoothstep(w, w + px, abs(d))); } // thins out instead of breaking up'],
    ['fragmentShader', '#include <color_fragment>', POD], ['fragmentShader', '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.46, 0.1, podGlass * (1.0 - podRib));'],
    ['fragmentShader', '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(diffuseColor.rgb * 0.12, vec3(1.0, 0.82, 0.56) * (0.05 + 0.13 * (1.0 - smoothstep(-0.2, 0.3, vPod.y))) * (1.0 - podRib), podGlass);']]); // a faint cabin light, on the floor more than on the roof
  const wet = (m) => m.color.lerp(new THREE.Color('#8b98a4'), Math.min(1, 2 * rain)); // in rain the white steel drowns in the overcast sky
  const body = new THREE.Mesh(turning.geometry(), steel), web = rodMesh('eye-cables', wires, `totalEmissiveRadiance *= vColor.r > 0.95 ? vec3(1.5, 1.46, 1.36) : diffuseColor.rgb * ${LAMPS} * (length(vAt.xy) < ${(CHORD - .1).toFixed(2)} ? 0.05 : mix(0.5, 0.13, smoothstep(${CHORD.toFixed(2)}, ${RAIL.toFixed(2)}, length(vAt.xy))));`, BACKLIT); // the lamps stand on the inner tube and light the truss outwards
  const pods = new THREE.InstancedMesh(capsule(), glass, PODS), legs = new THREE.Mesh(standing.geometry(), steel), block = new THREE.Mesh(anchor.geometry(), steel), pull = rodMesh('eye-ropes', ropes, 'totalEmissiveRadiance *= diffuseColor.rgb * 0.12;', BACKLIT);
  wet(steel); wet(web.material);
  for (const [m, name] of [[body, 'eye-rim'], [pods, 'eye-pods'], [legs, 'eye-legs'], [block, 'eye-anchor']]) { m.name = name; m.castShadow = m.receiveShadow = true; }
  const m = new THREE.Matrix4(), level = () => { for (let k = 0; k < PODS; k++) pods.setMatrixAt(k, m.makeRotationZ(-wheel.rotation.z).setPosition(...polar(CAPSULE, 2 * k * STEP, 0))); pods.instanceMatrix.needsUpdate = true; };
  level();
  wheel.name = 'eye-wheel'; wheel.position.set(x, HUB, z); wheel.add(body, web, pods);
  frame.name = 'eyeframe-geometry'; frame.position.set(x, 0, z); frame.add(legs);
  lines.name = 'eye-stays'; lines.position.copy(frame.position); lines.add(block, pull); // apart from the frame: the crowd gathers in front of what is called "-geometry"
  wheel.userData.level = level; // after every turn of the wheel (scene.js)
  lines.userData.solids = [[-4.2, -2.9, 6.2, 8], [2.9, 4.2, 6.2, 8], [ANCHOR[0] - 1.3, ANCHOR[0] + 1.3, ANCHOR[1] - .6, ANCHOR[1] + .6], [-7.2, 7.2, -2.1, 2.1]].map(([x0, x1, z0, z1]) => ({ x0: x + x0, x1: x + x1, z0: z + z0, z1: z + z1 })); // where nobody walks: the legs up to a head's height, the block of the stays, the deck
  frame.userData.finish = ({ env }) => { env?.register(steel, { k: .4 }); env?.register(glass, { k: 1.8 }); };
  const free = (...meshes) => () => { for (const o of meshes) { o.geometry.dispose(); o.material.dispose(); } };
  wheel.userData.dispose = free(body, web, pods); frame.userData.dispose = free(legs, block, pull);
  return { wheel, frame, stays: lines };
}
