import * as THREE from 'three';
import { FACETS, FLOORS, RX, RZ } from './stadium-walk.js';
// Wembley's wall on desktop. The model is three buckets of flat vertex colour; the last scene stands in front of it, so what was a band of
// cyan panels gets what a stadium shows through its glass: lit concourses with stands, columns and people, doors at street level, stairs in the
// corner towers and a ticker on the front board. Everything is drawn in the pane's own shader (one ray into a box, as building-room.js does for
// the houses): no geometry, no extra draw. The build script's vertex colours tell the parts apart. ?fx=-stadium restores the plain wall.
const lit = { value: 0 }, clock = { value: 0 }, board = { value: null }; // street and window lights 0..1; ticker position in texture widths; its texture
export const folk = { on: { value: 0 }, view: { value: null }, picture: { value: null } }; // the people walking behind the glass (stadium-crowd.js): their picture, and the way into it from a point of the wall
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

// "Final stop. Thanks for riding" -> what the board shows, one phrase at a time
export const tickerPhrases = (text) => text.split('. ').map((s) => s.trim().toLocaleUpperCase());

const W = 2048, H = 128, SHOWN = 7.2 / 1.34 * H / W; // the share of the strip the board shows at once
let words = '';
function paintTicker() {
  const g = board.value.image.getContext('2d'), phrases = tickerPhrases(words), dot = '     •     ';
  g.fillStyle = '#05080f'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffb347'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '92px "Hammersmith One", "Gill Sans", sans-serif';
  if (calm?.matches) g.fillText(phrases[0], W * SHOWN / 2, H / 2 + 6, W * SHOWN * .92); // a still board shows the first phrase
  else g.fillText(phrases.join(dot) + dot, W / 2, H / 2 + 6, W);
  board.value.needsUpdate = true;
}
export function setStadiumText(text) {
  if (text === words) return;
  words = text;
  if (board.value) paintTicker();
}
function ticker() {
  if (board.value) return;
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  board.value = Object.assign(new THREE.CanvasTexture(canvas), { name: 'stadium-ticker', colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, anisotropy: 8 });
  paintTicker();
  document.fonts?.load('92px "Hammersmith One"').then(paintTicker, () => {}); // the display face may arrive after the first paint
}

const VARY = 'varying vec3 vWall, vWallN, vWallV;';
const PARS = `${VARY} uniform float uStadium;
float sh1(float n){ return fract(sin(n * 91.7 + 3.1) * 43758.5453); }
float sBox(vec2 p, vec2 lo, vec2 hi, vec2 aa){ vec2 m = smoothstep(lo - aa, lo + aa, p) * (1.0 - smoothstep(hi - aa, hi + aa, p)); return m.x * m.y; }`;
const GLASS = `${PARS}
uniform float uTicker, uFolk; uniform sampler2D tTicker, tFolk; uniform mat4 uFolkView;
vec4 people(){ // four taps over one pixel of the screen: the picture is twice as fine
  vec4 p = uFolkView * vec4(vWall, 1.0); vec2 at = p.xy / p.w, a = dFdx(at) * 0.25, b = dFdy(at) * 0.25;
  return 0.25 * (texture2D(tFolk, at + a + b) + texture2D(tFolk, at + a - b) + texture2D(tFolk, at - a + b) + texture2D(tFolk, at - a - b));
}
// What one ray meets behind a pane. seg: place along the wall in facets, w: width of a facet, s/q: the ray's drift along the wall and into it.
vec3 concourse(float seg, float w, float up, float room, float s, float dy, float q, float floorId, vec2 aa){
  float deep = 2.3, back = deep / q, lid = ((dy > 0.0 ? room : 0.0) - up) / (abs(dy) < 1e-3 ? 1e-3 : dy), t = min(back, lid);
  float x = seg + s * t / w, y = up + dy * t, z = q * t / deep;
  vec3 c;
  if (back < lid) { // the inner wall: food stands with a lit sign, or a way up to the red seats
    float id = floor(x), f = fract(x), k = sh1(id + 17.0 * floorId), v = y / room;
    c = vec3(0.60, 0.50, 0.39) * (0.5 + 0.5 * v);
    float stand = step(k, 0.64);
    c = mix(c, k < 0.34 ? vec3(1.35, 0.92, 0.50) : vec3(1.20, 1.10, 0.96), stand * sBox(vec2(f, v), vec2(0.10, 0.30), vec2(0.90, 0.68), aa));
    c = mix(c, (k < 0.20 ? vec3(0.95, 0.12, 0.10) : k < 0.44 ? vec3(0.12, 0.42, 1.0) : vec3(1.0, 0.80, 0.30)) * 1.5, stand * sBox(vec2(f, v), vec2(0.10, 0.74), vec2(0.90, 0.88), aa));
    c = mix(c, vec3(0.20, 0.15, 0.12), stand * sBox(vec2(f, v), vec2(0.10, 0.0), vec2(0.90, 0.30), aa));
    c = mix(c, vec3(0.62, 0.05, 0.05), (1.0 - stand) * sBox(vec2(f, v), vec2(0.28, 0.0), vec2(0.72, 0.80), aa));
  } else if (dy > 0.0) { // ceiling: two rows of light panels
    float row = smoothstep(0.10, 0.02, abs(abs(z - 0.5) - 0.26)) * smoothstep(0.5, 0.42, abs(fract(x * 3.0) - 0.5));
    c = mix(vec3(0.40, 0.34, 0.27), vec3(1.9, 1.62, 1.22), row);
  } else c = vec3(0.34, 0.28, 0.22) * (1.15 - 0.6 * z);
  c *= 1.12 - 0.35 * z;
  if (uFolk > 0.5) { vec4 them = people(); return c * (1.0 - them.a) + them.rgb * 2.0; } // columns included
  for (int i = 2; i >= 0; i--) { // without them, still figures in three ranks, far to near, and a column on every facet edge
    float d = 0.22 + 0.62 * float(i), tt = d / q; if (tt > t) continue;
    float px = seg + s * tt / w, py = up + dy * tt, cx = px * 5.0 + float(i) * 0.37, id = floor(cx) + 61.0 * float(i) + 13.0 * floorId, k = sh1(id);
    if (i == 1) c = mix(c, vec3(0.52, 0.47, 0.41), smoothstep(0.05, 0.035, abs(fract(px + 0.5) - 0.5)) * step(0.0, py));
    if (k > 0.2 + 0.26 * sh1(floor(px * 0.7) + 5.0 * floorId)) continue; // they gather: some stretches are busy, others almost empty
    float tall = 1.12 + 0.24 * sh1(id + 31.0), off = (fract(cx) - 0.5 - (sh1(id + 7.0) - 0.5) * 0.45) * w / 5.0, leg = step(py, tall * 0.46);
    float body = smoothstep(0.02, -0.02, abs(off) - mix(0.15 - 0.07 * smoothstep(tall * 0.72, tall * 0.86, py), 0.10, leg)) * step(py, tall - 0.17) * step(0.0, py);
    float head = smoothstep(0.02, -0.01, length(vec2(off, (py - tall + 0.10) * 0.85)) - 0.075), hue = sh1(id + 43.0);
    vec3 coat = (hue < 0.2 ? vec3(0.42, 0.06, 0.07) : hue < 0.4 ? vec3(0.08, 0.13, 0.28) : hue < 0.6 ? vec3(0.30, 0.27, 0.23) : vec3(0.05, 0.055, 0.07)) * (1.0 - 0.6 * leg);
    c = mix(c, coat, body); c = mix(c, vec3(0.34, 0.22, 0.16), head);
  }
  return c;
}`;
const wrap = (material, key, edit) => {
  material.userData.uNight = lit; // sky.js: how far the lights are on, a dusk look included
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uStadium: lit, uTicker: clock, tTicker: board, uFolk: folk.on, uFolkView: folk.view, tFolk: folk.picture });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VARY}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = transformed; vWallN = normal; vWallV = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - transformed;');
    edit(sh);
  };
  material.customProgramCacheKey = () => key;
  return material;
};

export function stadiumGlass(material) {
  ticker(); folk.view.value ??= new THREE.Matrix4();
  material.roughness = 0.12; material.metalness = 0;
  return wrap(material, 'stadium-glass-2', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GLASS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  // Which part this is, by the build script's colour: screen, lamp head, stair tower, street door, or the curtain wall.
  float isScreen = step(vColor.r, 0.03), isLamp = step(0.8, vColor.r), isTower = (1.0 - isScreen) * step(vColor.b, 0.12), isDoor = step(0.12, vColor.b) * step(vColor.b, 0.2) * step(vColor.g, 0.2);
  float isWall = (1.0 - isScreen) * (1.0 - isLamp) * (1.0 - isTower) * (1.0 - isDoor), front = step(0.35, 1.0 - abs(vWallN.y));
  float ang = atan(vWall.z / ${RZ.toFixed(2)}, vWall.x / ${RX.toFixed(2)}), wide = length(vec2(${RX.toFixed(2)} * sin(ang), ${RZ.toFixed(2)} * cos(ang))) * ${(Math.PI * 2 / FACETS).toFixed(5)};
  float seg = ang * ${(FACETS / Math.PI / 2).toFixed(5)}, high = step(4.4, vWall.y), y0 = isDoor > 0.5 ? 0.05 : mix(${FLOORS[1].y.toFixed(2)}, ${FLOORS[2].y.toFixed(2)}, high), y1 = isDoor > 0.5 ? 2.5 : mix(4.20, 6.95, high);
  vec2 fw = max(fwidth(vec2(vWall.y, length(vWall.xz))), vec2(1e-4)); float px = max(fw.x, length(vec2(dFdx(vWall.x), dFdy(vWall.x))) * 0.7);
  // Steel frame: a fin at each pane edge (two panes a facet) and transoms; it takes the scene's light like any other steel.
  float cell = abs(fract(seg * 2.0) - 0.5), fin = smoothstep(0.036 + px, 0.036 - px, (0.5 - cell) * wide * 0.5);
  float rail = high > 0.5 ? min(abs(vWall.y - 5.36), abs(vWall.y - 6.16)) : abs(vWall.y - 3.42); rail = min(rail, min(abs(vWall.y - y0), abs(vWall.y - y1)) - 0.03);
  float leaf = abs(fract(seg * 6.0) - 0.5), frame = isWall * max(fin, smoothstep(0.022 + px, 0.022 - px, rail));
  frame = max(frame, isDoor * max(smoothstep(0.03 + px, 0.03 - px, (0.5 - leaf) * wide / 6.0), smoothstep(0.035 + px, 0.035 - px, abs(vWall.y - 1.85))));
  frame = max(frame, 1.0 - front);
  diffuseColor.rgb = mix(vec3(0.012, 0.02, 0.026), vec3(0.42, 0.44, 0.46), frame * (1.0 - isScreen) * (1.0 - isLamp));`)
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vec3(0.0);')
      .replace('#include <opaque_fragment>', `{
  vec3 along = normalize(vec3(-${RX.toFixed(2)} * sin(ang), 0.0, ${RZ.toFixed(2)} * cos(ang))), ray = -normalize(vWallV);
  float q = max(dot(ray, -vWallN), 0.14), s = dot(ray, along), facing = clamp(dot(normalize(vWallV), vWallN), 0.0, 1.0);
  vec2 aa = clamp(vec2(px / wide, px / (y1 - y0)), 0.002, 0.2);
  float day = 1.0 - uStadium;
  vec3 inside = concourse(seg, wide, vWall.y - y0, y1 - y0, s, ray.y, q, isDoor > 0.5 ? 0.0 : 1.0 + high, aa);
  if (isTower > 0.5) { // corner towers: flights of stairs climb behind the glass, two to a storey
    float mid = (floor(ang / 1.570796) + 0.5) * 1.570796, u = dot(vWall.xz - vec2(20.75 * cos(mid), 13.38 * sin(mid)), normalize(vec2(-${RX.toFixed(2)} * sin(mid), ${RZ.toFixed(2)} * cos(mid)))) / 2.2;
    float n = vWall.y / 1.22, f = fract(n), lean = (mod(floor(n), 2.0) * 2.0 - 1.0) * u * 1.25 + 0.5, line = px / 1.22 + 0.012;
    float flight = smoothstep(0.035 + line, 0.035 - line, abs(f - lean)), handrail = smoothstep(0.008 + line, 0.008 - line, abs(f - lean - 0.3)) * 0.7;
    float post = smoothstep(0.012 + px, 0.012 - px, abs(abs(u) - 0.2));
    inside = mix(vec3(0.62, 0.72, 0.86) * (0.7 + 0.45 * smoothstep(0.35, 1.0, f)), vec3(0.05, 0.06, 0.08), max(max(flight, handrail), post) * 0.9);
  }
  float fres = 0.05 + 0.95 * pow(1.0 - facing, 5.0);
  // By day the glass is mostly sky with a hint of the hall behind it; at night the hall is the light.
  vec3 pane = inside * (uStadium * (isDoor > 0.5 ? 1.15 : 0.82) + day * 0.16) * (1.0 - fres) + (reflectedLight.indirectSpecular * mix(5.0, 2.2, uStadium) + reflectedLight.directSpecular) * vec3(0.62, 0.84, 1.0) + vec3(0.010, 0.022, 0.030) * day;
  // Cool uplights at the foot of every fin: the stadium keeps its blue among the warm houses.
  vec3 steel = outgoingLight + uStadium * vec3(0.10, 0.34, 0.62) * exp(-(vWall.y - y0) * 1.15) * front * (1.0 - isDoor);
  vec3 wall = mix(pane, steel, frame);
  if (isScreen > 0.5) {
    if (abs(vWall.x) < 3.72 && vWall.z > 0.0) {
      vec3 led = texture2D(tTicker, vec2((vWall.x / 7.2 + 0.5) * ${SHOWN.toFixed(5)} + uTicker, (vWall.y - 5.21) / 1.34)).rgb;
      wall = led * mix(0.9, 1.7, uStadium);
    } else { // side boards: a deep blue field that lifts towards the arch mark
      float glow = exp(-pow(abs(vWall.x) - 5.6, 2.0) * 0.55 - pow(vWall.y - 5.3, 2.0) * 0.8);
      wall = mix(vec3(0.006, 0.035, 0.13), vec3(0.02, 0.30, 0.62), glow) * mix(0.8, 1.35, uStadium);
    }
    wall *= front;
  }
  outgoingLight = mix(wall, vec3(2.2, 1.7, 1.05) * uStadium + outgoingLight * day, isLamp);
}
#include <opaque_fragment>`);
  });
}

// The plinth under the glass stood black at night: the doors and a run of downlights now wash it, and the paving in front catches the rest.
export function stadiumMass(material) {
  return wrap(material, 'stadium-mass-1', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float bayU = atan(vWall.x, vWall.z) * length(vWall.xz) / 3.0, bayH = fract(sin(floor(bayU) * 127.1) * 43758.5453);
  float bayJ = smoothstep(0.0, 0.04, fract(bayU)) * smoothstep(1.0, 0.96, fract(bayU));
  diffuseColor.rgb *= (0.92 + 0.16 * bayH) * (0.88 + 0.12 * bayJ); // cladding panels, about 3 m wide, with a joint`)
      .replace('#include <opaque_fragment>', `{
  float ring = length(vWall.xz / vec2(${RX.toFixed(2)}, ${RZ.toFixed(2)})), out0 = max(ring - 0.985, 0.0) * 15.0, up = step(0.6, vWallN.y);
  float ang = atan(vWall.z / ${RZ.toFixed(2)}, vWall.x / ${RX.toFixed(2)}), spot = 0.55 + 0.45 * cos(ang * ${(FACETS * 2).toFixed(1)});
  float plinth = (1.0 - up) * step(0.97, ring) * step(vWall.y, 2.6) * exp(-(2.6 - vWall.y) * 0.95) * spot;
  float paving = up * step(vWall.y, 0.5) * step(0.97, ring) * exp(-out0 * 1.1);
  outgoingLight += uStadium * diffuseColor.rgb * (vec3(4.4, 3.2, 1.9) * plinth + vec3(1.5, 1.12, 0.72) * paving);
}
#include <opaque_fragment>`);
  });
}

// Trim: the lattice arch glows (r == g, b > g in the build script) and so does the arch mark on the two side boards.
export function stadiumTrim(material) {
  return wrap(material, 'stadium-trim-1', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('vec3 totalEmissiveRadiance = emissive;', `float archMask = step(abs(vColor.r - vColor.g), 1e-4) * step(vColor.g + 1e-3, vColor.b), mark = step(12.0, vWall.z) * step(4.6, vWall.y) * step(vColor.b + 0.03, vColor.g);
  vec3 totalEmissiveRadiance = emissive * archMask + vec3(0.9, 0.96, 1.05) * mark * (0.35 + 0.9 * uStadium);`);
  });
}

// Called by the wall's own mesh when it is drawn, so an unseen stadium costs nothing.
export const runTicker = () => { if (!calm?.matches) clock.value = performance.now() / 26000 % 1; };
