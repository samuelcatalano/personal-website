import * as THREE from 'three';
// Riverside Museum on desktop, from the owner's photographs (tools/landmarks/riverside): one folded line, drawn out from the river to the back. A pale frame with rounded
// corners, a deep black recess, dark glass at the end of it, and zinc on the roof and the sides. The hall behind the glass is drawn in the pane's own shader (one ray into the
// folded hall), so nothing is transparent: the earlier physical glass made the renderer draw the whole city twice. Phones keep createRiverside and riverside.lod0.glb;
// ?fx=-riverside shows them on desktop.
// Local frame: x along the river, west to east; y up; z towards the river.
const FRONT = 8.511, BACK = -8.511, PANE = FRONT - 3.6, FLOOR = .3; // the lot of the earlier model; the floor is the paved plinth of riverside.js
// The city front, the one everybody knows, turned to the river where the visitor sees it (the real river front is roughly its mirror image). From the west: x, height above the
// floor, radius of the corner. A post beside the spike parts the front into two openings; HALL_LINE is the roof of the hall behind them, in one piece.
const OUTER = [[-18.031, 0], [-18.031, 7.38, 1.6], [-13.62, 10.31, .6], [-10.33, 7.74, .5], [-3.69, 10.18, .6], [3.03, 7.69, .5], [6.07, 11.34, .6], [8.64, 8.24, .35], [10, 15.43, .38], [11.41, 8.16, .37], [14.42, 11.34, .6], [18.031, 7.35, 1.6], [18.031, 0]];
const OPENINGS = [
  [[-17.07, 0], [-17.07, 6.94, .85], [-13.71, 9.18, .5], [-10.57, 6.69, .35], [-3.63, 9.2, .5], [3.34, 6.59, .35], [6.06, 9.93, .5], [9.18, 6.29, .3], [10.02, 10.94, .275], [10.73, 7.16, 1.5], [10.73, 0]],
  [[11.54, 0], [11.54, 7, .85], [14.32, 10.04, .5], [17.14, 7.04, .85], [17.14, 0]]];
const HALL_LINE = [...OPENINGS[0].slice(0, 9), [10.87, 6.27], ...OPENINGS[1].slice(2)];
const DOOR = [-2.2, 4.8], FRAME = 0, ZINC = 1, BLACK = 2, STEP = 3; // where the entrance is; what a face is made of

// A line with its corners rounded: points with their outward normal (left of the way) and the distance run
function rounded(line, steps = 6) {
  const out = []; let run = 0;
  const put = (x, y, [u, v]) => { const last = out.at(-1); if (last) run += Math.hypot(x - last.x, y - last.y); out.push({ x, y, nx: -v, ny: u, run }); };
  const way = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  line.forEach(([x, y, r], i) => {
    const d = i ? way(line[i - 1], line[i]) : null, e = line[i + 1] ? way(line[i], line[i + 1]) : null;
    if (!r) { put(x, y, d ?? e); return; }
    const side = Math.sign(d[0] * e[1] - d[1] * e[0]), turn = Math.acos(d[0] * e[0] + d[1] * e[1]), reach = r * Math.tan(turn / 2);
    const cx = x - d[0] * reach - side * r * d[1], cy = y - d[1] * reach + side * r * d[0];
    for (let k = 0; k <= steps; k++) { const a = side * turn * k / steps, c = Math.cos(a), s = Math.sin(a), w = [d[0] * c - d[1] * s, d[0] * s + d[1] * c]; put(cx + side * r * w[1], cy - side * r * w[0], w); }
  });
  return out;
}

function shell(outer, openings) {
  const position = [], normal = [], skin = [];
  const put = (x, y, z, n, run, kind) => { position.push(x, y + FLOOR, z); normal.push(...n); skin.push(run, kind); };
  const strip = (line, z0, z1, kind, face = 1, inset = 0) => { // the line drawn out from z0 to z1; face 1 looks outwards, -1 into the building
    for (let i = 1; i < line.length; i++) for (const [q, z] of (face > 0 ? [[0, z0], [1, z1], [1, z0], [0, z0], [0, z1], [1, z1]] : [[0, z0], [1, z0], [1, z1], [0, z0], [1, z1], [0, z1]])) {
      const p = line[i - 1 + q]; put(p.x - p.nx * inset, Math.max(0, p.y - p.ny * inset), z, [p.nx * face, p.ny * face, 0], p.run, kind);
    }
  };
  const sheet = (points, z, face, kind) => { // a flat face of the building
    const flat = points.map((p) => new THREE.Vector2(p.x, p.y));
    for (const f of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const [a, b, c] = f.map((i) => flat[i]), up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      for (const p of up * face > 0 ? [a, b, c] : [a, c, b]) put(p.x, p.y, z, [0, 0, face], p.x, kind);
    }
  };
  const slab = (x0, x1, top, z0, z1, kind) => { // the low step in the recess: its top and its front
    for (const [corners, n] of [[[[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]], [0, 1, 0]], [[[x0, 0, z1], [x1, 0, z1], [x1, top, z1], [x0, top, z1]], [0, 0, 1]]]) for (const i of [0, 1, 2, 0, 2, 3]) put(...corners[i], n, corners[i][0], kind);
  };
  sheet([...outer, ...openings.toReversed().flatMap((line) => line.toReversed())], FRONT, 1, FRAME); strip(outer, FRONT - .42, FRONT, FRAME); // the frame and its edge
  for (const line of openings) strip(line, PANE, FRONT, BLACK, -1); // the recess
  strip(outer, BACK, FRONT - .4, ZINC, 1, .09); sheet(outer, BACK, -1, ZINC);
  for (const [a, b] of [[-17.07, DOOR[0]], [DOOR[1], 10.73], [11.54, 17.14]]) slab(a, b, .38, PANE, FRONT - .3, STEP);
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['aSkin', skin, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  return g;
}

function panes(openings) {
  const position = [];
  for (const flat of openings.map((line) => line.map((p) => new THREE.Vector2(p.x, p.y)))) for (const f of THREE.ShapeUtils.triangulateShape(flat, [])) {
    const [a, b, c] = f.map((i) => flat[i]), up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    for (const p of up > 0 ? [a, b, c] : [a, c, b]) position.push(p.x, p.y + FLOOR, PANE);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.computeVertexNormals(); return g;
}

const f = (v) => v.toFixed(3), LIME = 'vec3(0.82, 0.87, 0.07)';
const TOOLS = `
float rvHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rvLine(float d, float w, float px) { return min(1.0, 2.0 * w / px) * (1.0 - smoothstep(w, w + px, abs(d))); } // half width w; thins out instead of breaking up
`;
const SHELL = `#include <color_fragment>
{
  float kind = vSkin.y, run = vSkin.x, z = vAt.z, pz = max(fwidth(z), 1e-4), pr = max(fwidth(run), 1e-4), near = 1.0 - smoothstep(0.12, 0.45, max(pz, pr));
  if (kind < 0.5) { // frame: pale panels, hardly a joint
    diffuseColor.rgb = vec3(0.60, 0.605, 0.585) * (0.97 + 0.05 * rvHash(floor(vec2(vAt.x * 0.23, 3.0)))); rvRough = 0.55; rvMetal = 0.1;
  } else if (kind < 1.5) { // zinc: strips that run up the slope, 0.7 m wide, with staggered joints
    float strip = z / 0.7, id = floor(strip), along = run / 3.1 + rvHash(vec2(id, 4.0)), tile = floor(along);
    float seam = rvLine(0.35 - abs(fract(strip) - 0.5) * 0.7, 0.024, pz), joint = rvLine((0.5 - abs(fract(along) - 0.5)) * 3.1, 0.016, pr);
    diffuseColor.rgb = vec3(0.40, 0.425, 0.45) * (1.0 + near * 0.26 * (rvHash(vec2(id, tile)) - 0.5)) * (1.0 - 0.45 * seam - 0.3 * joint * near); rvRough = 0.56; rvMetal = 0.5;
    rvTilt = near * 0.045 * (vec2(rvHash(vec2(id, tile + 9.0)), rvHash(vec2(tile, id + 5.0))) - 0.5);
  } else if (kind < 2.5) { // recess: gloss black behind a pale lip
    float deep = ${f(FRONT)} - z; diffuseColor.rgb = deep < 0.07 ? vec3(0.42) : vec3(0.012, 0.012, 0.014); rvRough = deep < 0.07 ? 0.5 : 0.16; rvMetal = 0.0;
  } else { diffuseColor.rgb = vec3(0.40, 0.385, 0.35); rvRough = 0.9; rvMetal = 0.0; }
}`;
// The light of the hall on the gloss of the recess and on its floor
const SPILL = `#include <emissivemap_fragment>
{ float deep = clamp((${f(FRONT)} - vAt.z) / 3.6, 0.0, 1.0); totalEmissiveRadiance *= vSkin.y < 1.5 ? vec3(0.0) : ${LIME} * (vSkin.y < 2.5 ? 0.42 * deep * deep : 0.05 + 0.5 * deep);
  totalEmissiveRadiance += (emissive - emissive.b) * diffuseColor.rgb; } // the hour is white light; what is warmer than white is landmark-light.js, lifting the stop in focus`;
// One ray through a pane into the hall. at: on the pane, metres from the middle and above the floor; way: the ray, per metre inwards. The hall keeps the folded line of the front.
const HALL = `
const vec2 RV[13] = vec2[13](${HALL_LINE.map(([x, y]) => `vec2(${f(x)}, ${f(y - .12)})`).join(', ')});
float rvBox(vec2 p, vec2 at, vec2 half_, float r) { vec2 q = abs(p - at) - half_ + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float rvCar(vec2 p) { return min(min(rvBox(p, vec2(0.0, 0.66), vec2(1.95, 0.34), 0.22), rvBox(p, vec2(-0.12, 1.14), vec2(1.08, 0.36), 0.30)), min(length(p - vec2(1.22, 0.34)), length(p - vec2(-1.22, 0.34))) - 0.34); }
float rvSeats(vec2 p, float px) { return smoothstep(-px, px, -rvBox(p, vec2(-0.12, 1.17), vec2(0.86, 0.19), 0.12)) * smoothstep(0.0, px, abs(p.x + 0.12) - 0.05); } // the windows of a car
vec3 rvPaint(float k) { return k < 0.14 ? vec3(0.22, 0.03, 0.02) : k < 0.32 ? vec3(0.02, 0.04, 0.10) : k < 0.44 ? vec3(0.30, 0.26, 0.15) : k < 0.64 ? vec3(0.02, 0.07, 0.04) : vec3(0.02); }
float rvLamps(float x) { float d = min(min(abs(x - RV[3].x), abs(x - RV[5].x)), min(abs(x - RV[7].x), abs(x - RV[9].x))); return d; } // the strips of light follow the valleys of the roof
vec3 rvHall(vec2 at, vec2 way, float px) {
  float w = 34.0, slope = 0.0; int what = 0; // far end, floor, west wall, east wall, roof
  if (way.y < 0.0 && at.y < -way.y * w) { w = at.y / -way.y; what = 1; }
  if (way.x < 0.0 && at.x + 17.0 < -way.x * w) { w = (at.x + 17.0) / -way.x; what = 2; }
  if (way.x > 0.0 && 17.0 - at.x < way.x * w) { w = (17.0 - at.x) / way.x; what = 3; }
  for (int i = 1; i < 11; i++) {
    float m = (RV[i + 1].y - RV[i].y) / (RV[i + 1].x - RV[i].x), t = (RV[i].y + m * (at.x - RV[i].x) - at.y) / (way.y - m * way.x), x = at.x + way.x * t;
    if (t > 0.0 && t < w && x >= RV[i].x && x <= RV[i + 1].x) { w = t; what = 4; slope = m; }
  }
  vec2 h = at + way * w; float d = rvLamps(h.x), depth = exp(-w / 30.0);
  vec3 lime = ${LIME}, c = lime * 0.80;
  if (what == 1) c = lime * mix(0.40, 0.20, depth) + vec3(0.34, 0.37, 0.12) * exp(-d * d * 4.0); // a polished floor: it shows the strips above it, softly
  else if (what == 4) c = lime * (slope > 0.0 ? 0.72 : 0.92) + vec3(0.55, 0.56, 0.34) * rvLine(d, 0.10, 0.04 + px) + lime * 0.30 * exp(-d * 1.4); // the folds, and the strips in the valleys
  else {
    c *= mix(0.62, 1.12, clamp(h.y / 6.5, 0.0, 1.0));
    if (what == 2) for (int i = 0; i < 2; i++) { // the wall of cars: two rows of shelves
      float row = 2.5 + 2.35 * float(i), u = w / 4.7 + 0.37 * float(i), id = floor(u); vec2 p = vec2((fract(u) - 0.5) * 4.7, h.y - row);
      c *= 1.0 - 0.75 * (1.0 - smoothstep(-px, px, rvBox(p, vec2(0.0, -0.08), vec2(1.9, 0.09), 0.02)));
      c = mix(c, mix(rvPaint(rvHash(vec2(id, float(i) + 2.0))) * (0.35 + 0.55 * smoothstep(0.4, 1.3, p.y)) + lime * 0.09, lime * 0.42, rvSeats(p, px)), 1.0 - smoothstep(-px, px, rvCar(p)));
    }
  }
  c = mix(lime * 0.86, c, 0.35 + 0.65 * depth); // the hall is long and full of light
  for (int i = 2; i >= 0; i--) { // what stands on the floor, far to near: cars, now and then a tram
    float far = 4.0 + 6.5 * float(i); if (far > w) continue;
    vec2 q = at + way * far; float u = q.x / 5.4 + 0.41 * float(i), id = floor(u), k = rvHash(vec2(id, float(i) * 3.0 + 1.0)); if (k < 0.24) continue;
    vec2 p = vec2((fract(u) - 0.5) * 5.4, q.y); bool tram = k > 0.86;
    float shape = tram ? rvBox(p, vec2(0.0, 1.75), vec2(2.35, 1.45), 0.3) : rvCar(p * 1.08) / 1.08; vec3 paint = tram ? vec3(0.20, 0.07, 0.02) : rvPaint(rvHash(vec2(id + 3.0, float(i))));
    if (!tram) paint = mix(paint, lime * 0.8, rvSeats(p * 1.08, px)); else paint = mix(paint, lime * 0.5, step(abs(fract(p.x * 1.2) - 0.5), 0.34) * step(abs(abs(p.y - 1.75) - 0.65), 0.26));
    c = mix(c, paint * (0.30 + 0.45 * smoothstep(0.3, 2.4, p.y)) + lime * (0.05 + 0.10 * float(i)), 1.0 - smoothstep(-px, px, shape));
  }
  return c;
}`;
const GLASS = `#include <emissivemap_fragment>
{
  vec2 at = vec2(vAt.x, vAt.y - ${f(FLOOR)}), px = max(fwidth(at), vec2(1e-4)), way = vRay.xy / max(-vRay.z, 0.05);
  float up = min(min(abs(at.y - 0.38), abs(at.y - 2.72)), min(min(abs(at.y - 5.09), abs(at.y - 7.46)), abs(at.y - 9.83)));
  float bar = max(rvLine((fract(at.x / 1.212 + 0.5) - 0.5) * 1.212, 0.045, px.x), rvLine(up, 0.04, px.y));
  vec3 hall = rvHall(at, way, 1.4 * max(px.x, px.y));
  vec2 gate = vec2(at.x - ${f((DOOR[0] + DOOR[1]) / 2)}, at.y); // the entrance: a black box round bright doors
  float box = max(abs(gate.x) - ${f((DOOR[1] - DOOR[0]) / 2)}, gate.y - 2.9), leaf = max(abs(gate.x) - ${f((DOOR[1] - DOOR[0]) / 2 - .35)}, gate.y - 2.55);
  hall = mix(hall, vec3(0.0), 1.0 - smoothstep(-px.x, px.x, box)); hall = mix(hall, vec3(0.74, 0.76, 0.34), 1.0 - smoothstep(-px.x, px.x, leaf)); bar = box < 0.0 ? rvLine((fract(gate.x / 0.975) - 0.5) * 0.975, 0.03, px.x) : bar;
  totalEmissiveRadiance *= 0.86 * hall * (1.0 - bar);
}`;

const VERTEX = [['#include <common>', '#include <common>\nvarying vec3 vAt, vRay;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vRay = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;']];
function material(name, options, vertex, fragment) {
  const m = new THREE.MeshStandardMaterial(options); m.name = name;
  Object.assign(m.userData, { glow: true, glowColor: new THREE.Color(1, 1, 1), glowK: 1 }); // emissive is the hour: sky.js raises it at dusk
  m.onBeforeCompile = (s) => { for (const [a, b] of vertex) s.vertexShader = s.vertexShader.replace(a, b); for (const [a, b] of fragment) s.fragmentShader = s.fragmentShader.replace(a, b); };
  m.customProgramCacheKey = () => name;
  return m;
}

export function createRiversideHD(x, z) {
  const group = new THREE.Group(), openings = OPENINGS.map((line) => rounded(line));
  const skin = material('riverside-shell', { roughness: 1, metalness: 1 }, [...VERTEX, ['#include <common>', '#include <common>\nattribute vec2 aSkin; varying vec2 vSkin;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvSkin = aSkin;']], [
    ['#include <common>', `#include <common>\nvarying vec3 vAt; varying vec2 vSkin; float rvRough, rvMetal; vec2 rvTilt = vec2(0.0);${TOOLS}`], ['#include <color_fragment>', SHELL],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = rvRough;'], ['#include <metalnessmap_fragment>', 'float metalnessFactor = rvMetal;'],
    ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(rvTilt, 0.0)); // no two sheets of zinc lie quite alike'], ['#include <emissivemap_fragment>', SPILL]]);
  const glass = material('riverside-glass', { color: '#070a0e', roughness: .07, metalness: 0 }, VERTEX, [
    ['#include <common>', `#include <common>\nvarying vec3 vAt, vRay;${TOOLS}${HALL}`], ['#include <emissivemap_fragment>', GLASS],
    ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 pane = floor(vec2(vAt.x / 1.212 + 0.5, vAt.y / 2.37)); normal = normalize(normal + 0.035 * vec3(rvHash(pane) - 0.5, rvHash(pane + 7.0) - 0.5, 0.0)); }']]);
  const body = new THREE.Mesh(shell(rounded(OUTER), openings), skin), front = new THREE.Mesh(panes(openings), glass);
  body.name = 'riverside-shell'; body.castShadow = body.receiveShadow = true; front.name = 'riverside-glass';
  group.name = 'riverside-geometry'; group.position.set(x, 0, z); group.add(body, front);
  group.userData.finish = ({ env }) => { env?.register(skin, { k: .9 }); env?.register(glass, { k: 2.4 }); }; // scene.js: the sky in the zinc and in the glass
  group.userData.dispose = () => { for (const m of [body, front]) { m.geometry.dispose(); m.material.dispose(); } };
  return group;
}
