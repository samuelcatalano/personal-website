import { trackReflectionLayer } from './reflection-layer.js';
import * as THREE from 'three';
import { coverShader, coverUniforms } from './weather-cover.js';
import { celestialVisibility } from './weather-math.js';
import { weatherGust } from './weather.js';
import { SUN_DIR, untone } from './sky.js';
import { reflectionMode, detailTexture } from './water-math.js';
import { PALETTE as P } from './palette.js';
import { REALISM } from './textures.js';
const DAY_SKY = new THREE.Color(0x8fc0e4), NIGHT_SKY = new THREE.Color(0x18203a);
// Owner tweakables: how strongly the water mirrors (stylised floor added to Fresnel), sun/moon glint strength, foam band widths (m).
export const REFLECT_FLOOR = 0.34, GLINT = 1.0, FOAM_WIDTH = 0.6, BOAT_FOAM_WIDTH = 0.35;
const RANGE = 420, REFLECT_LAYER = 5, MAX_PIERS = 12, MAX_BOATS = 7, MAX_TAPS = 4, TAP_LIFE = 2.4;
const vertexShader = /* glsl */`
#include <fog_pars_vertex>
uniform mat4 uTexMat;
varying vec3 vPos;
varying vec4 vRefl;
void main() {
vec4 wp = modelMatrix * vec4(position, 1.0);
vPos = wp.xyz;
vRefl = uTexMat * wp;
vec4 mvPosition = viewMatrix * wp;
gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const fragmentShader = /* glsl */`
${coverShader}
uniform float uTime, uNight, uRiverCenter, uHalfWidth, uRainMotion, uKey, uReflect, uPierN, uBoatN, uFloor, uFoamW, uBoatFoamW;
uniform vec3 uSun;
uniform vec3 uDeep, uShallow, uBed, uGlint, uNightTint, uSky, uZen;
uniform vec4 uPiers[${MAX_PIERS}];
uniform vec4 uBoats[${MAX_BOATS}];
uniform vec4 uTaps[${MAX_TAPS}];
uniform sampler2D tDetail, tRefl;
uniform vec2 uReflTexel, uRainWind;
varying vec3 vPos;
varying vec4 vRefl;
#include <fog_pars_fragment>
// Long swell: a few travelling sines (domain-warped), short waves fade with distance: no moire.
vec2 waveSlope(vec2 p, float t, float dist) {
  vec2 s = vec2(0.0);
  p += 1.4 * vec2(sin(p.y * 0.37 + t * 0.13 + sin(p.x * 0.11)), sin(p.x * 0.29 - t * 0.11 + sin(p.y * 0.17)));
  for (int i = 0; i < 6; i++) {
    float fi = float(i), a = fi * 2.399 + 0.6, k = 0.32 * pow(1.4, fi), w = sqrt(9.8 * k) * 0.5;
    vec2 d = vec2(cos(a), sin(a));
    float amp = 0.06 / (1.0 + fi * 0.6) / (1.0 + dist * k * 0.02);
    s += d * amp * k * cos(dot(d, p) * k - t * w + fi * 1.7 + sin(dot(p, d.yx) * 0.21 + fi));
  }
  return s;
}
// Detail: three layers of the tileable slope map scrolling downstream (+x) at different scales/angles; mipmaps calm the far field.
vec2 detailSlope(vec2 p, float t) {
  vec2 a = texture2D(tDetail, p * 0.06 + vec2(t * 0.018, t * 0.004)).rg;
  vec2 b = texture2D(tDetail, mat2(0.8, -0.6, 0.6, 0.8) * p * 0.15 + vec2(t * 0.041, -t * 0.017)).rg;
  vec2 c = texture2D(tDetail, mat2(0.5, 0.87, -0.87, 0.5) * p * 0.34 + vec2(t * 0.063, t * 0.029)).rg;
  return (a - 0.5) * 0.075 + (b - 0.5) * 0.045 + (c - 0.5) * 0.025; // gentle: a river, not a sea
}
float boxDist(vec2 p, vec4 b) { vec2 q = abs(p - b.xy) - b.zw; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float capsuleDist(vec2 p, vec4 b) { vec2 q = abs(p - b.xy); return length(vec2(max(q.x - b.z + b.w, 0.0), q.y)) - b.w; }
void main() {
float across = (vPos.z - uRiverCenter) / uHalfWidth, shore = clamp(1.0 - abs(across), 0.0, 1.0);
vec3 v = normalize(cameraPosition - vPos);
float dist = length(cameraPosition - vPos), fade = 1.0 / (1.0 + dist * 0.012);
vec2 g = waveSlope(vPos.xz, uTime, dist) + detailSlope(vPos.xz, uTime) * (0.45 + 0.55 * fade);
float tapFoam = 0.0;
for (int i = 0; i < ${MAX_TAPS}; i++) {
  if (uTaps[i].w < 0.5) continue;
  float age = max(0.0, uTime - uTaps[i].z);
  vec2 local = vPos.xz - uTaps[i].xy;
  float radius = length(local), front = radius - age * 3.0;
  float envelope = exp(-front * front * 3.0) * (1.0 - smoothstep(0.0, ${TAP_LIFE.toFixed(1)}, age));
  float ring = cos(front * 9.0) * envelope;
  g += local / max(radius, 0.02) * ring * 0.18;
  tapFoam += max(0.0, ring) * 0.06;
}
if(uRainMotion>0.001 && weatherRoof(vPos.xz) < vPos.y + .6){ // exposed rain rings; bridge decks shelter the river below
  vec2 cell=floor(vPos.xz*.65);
  float seed=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
  float event=floor(uTime*.9+seed),age=fract(uTime*.9+seed);
  vec2 center=.3+.4*fract(sin(cell+vec2(event,event+7.0))*43758.5453);
  vec2 local=fract(vPos.xz*.65)-center-uRainWind*age*.025;
  float radius=length(local);
  float delta=(radius-age*.24)*65.0;
  float cellEdge=min(min(fract(vPos.x*.65),1.0-fract(vPos.x*.65)),min(fract(vPos.z*.65),1.0-fract(vPos.z*.65)));
  float ring=exp(-delta*delta)*(1.0-age)*(1.0-smoothstep(.20,.27,radius))*smoothstep(0.0,.05,cellEdge);
  g+=local/max(radius,.02)*sin(radius*54.0-age*32.0)*ring*uRainMotion*.09*fade;
}
vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
// Edges: banks and piers/boats (box/capsule distance fields), in metres.
float pier = 1e3;
for (int i = 0; i < ${MAX_PIERS}; i++) { if (float(i) >= uPierN) break; pier = min(pier, boxDist(vPos.xz, uPiers[i])); }
float boat = 1e3;
for (int i = 0; i < ${MAX_BOATS}; i++) { if (float(i) >= uBoatN) break; boat = min(boat, capsuleDist(vPos.xz, uBoats[i])); }
float bank = shore * uHalfWidth, pierEdge = min(bank, max(pier, 0.0)), obstacle = min(pier, boat), edge = min(bank, max(obstacle, 0.0));
// Fake depth: a channel ~3.5 m deep, lighter and translucent at the banks; light travels further at grazing views.
float depthM = 0.35 + 3.2 * (1.0 - across * across);
depthM *= smoothstep(0.0, 3.0, obstacle) * 0.7 + 0.3;
float path = depthM / max(v.y, 0.2);
vec3 absorb = exp(-path * vec3(0.62, 0.26, 0.32));
float bedNoise = texture2D(tDetail, (vPos.xz + n.xz * depthM * 1.6) * 0.045).b; // bed seen through the surface, bent by the normal
vec3 bed = uBed * (0.7 + 0.6 * bedNoise);
vec3 body = bed * absorb + mix(uShallow, uDeep, 0.35 + 0.65 * smoothstep(0.0, 0.6, shore)) * (1.0 - absorb);
body *= 0.9 + 0.2 * texture2D(tDetail, vPos.xz * 0.011).b; // slow tonal drift: depth patches and silt, not a flat fill
body = mix(body, uNightTint, uNight * 0.85);
// Reflection: sky gradient with the banks reflected dark (fallback), then the planar reflection over it where it has content.
vec3 r = reflect(-v, n);
vec3 sky = mix(uSky * 1.08, uZen, smoothstep(0.02, 0.6, r.y));
float bankRefl = smoothstep(0.55, 1.0, abs(across + g.y * 0.6)) * (1.0 - uNight * 0.4);
sky = mix(sky, sky * 0.42, bankRefl);
// Sky in the water: warm sun-side glow and soft cloud streaks stretched along the swell, so the surface is not one grey-green fill.
float sunSide = pow(max(dot(normalize(r.xz + 1e-4), normalize(uSun.xz + 1e-4)), 0.0), 3.0) * (1.0 - uNight) * smoothstep(0.0, 0.25, r.y + 0.1);
sky = mix(sky, sky * vec3(1.14, 1.0, 0.82) + vec3(0.05, 0.03, 0.0), sunSide * 0.55);
float cloudStreak = texture2D(tDetail, r.xz / (r.y + 0.18) * vec2(0.22, 0.5) + g * 3.0).b;
sky = mix(sky, vec3(0.93, 0.95, 0.97), smoothstep(0.52, 0.8, cloudStreak) * ${REALISM ? '0.14' : '0.26'} * (1.0 - uNight) * smoothstep(0.0, 0.25, r.y + 0.12));
sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.45, 0.25))), 0.14); // a touch greyer than the sky itself, but no longer flat
${REALISM ? 'sky = mix(sky * 0.68, body, 0.35);' : ''} // the fallback shows wherever the planar mirror has no content: kept near the mirrored-sky tone so it never reads as white sheets beside it
vec3 refl = sky;
if (uReflect > 0.0) {
  vec2 uv = vRefl.xy / vRefl.w + g * (0.08 + 0.18 * fade) * vec2(0.6, 1.0); // wobble with the waves
  vec2 o = uReflTexel * (1.0 + dist * 0.012); // blur grows with distance
  vec4 p = texture2D(tRefl, uv) * 0.4 + (texture2D(tRefl, uv + vec2(o.x, o.y)) + texture2D(tRefl, uv - vec2(o.x, o.y))
    + texture2D(tRefl, uv + vec2(-o.x, o.y * 2.0)) + texture2D(tRefl, uv + vec2(o.x, -o.y * 2.0))) * 0.15;
  p.rgb = mix(p.rgb, vec3(dot(p.rgb, vec3(0.3, 0.45, 0.25))), 0.08) * 0.95; // buildings keep their colour and brightness in the mirror
  refl = mix(sky, p.rgb / max(p.a, 0.001), ${REALISM ? 'smoothstep(0.0, 0.85, p.a)' : 'clamp(p.a, 0.0, 1.0)'} * uReflect); // soft hand-over at the mirror's content edge
}
float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
float bodyShow = 1.0 - 0.12 * (1.0 - smoothstep(0.5, 1.0, abs(across))); // mid-river only: let the water's own body colour read ~12% more through the reflection (banks unchanged)
vec3 c = mix(body, refl, clamp(fres * 1.1 + uFloor, 0.0, 0.9) * bodyShow);
// Sun (day/sunset) or moon (night) glint toward the visible disc: broad sheen + tight sparkles on the steeper facets.
float sd = max(dot(r, uSun), 0.0);
c += uGlint * (pow(sd, 60.0) * 0.35 + pow(sd, 700.0) * 3.0 * fade) * uKey;
// Night: warm streaks of the city's lights stretched across the water from both banks (softer where the real reflection shows).
float wx = vPos.x + g.x * 9.0 + g.y * 4.0;
float cols = max(0.0, sin(wx * 1.31) * sin(wx * 0.377 + 1.3) * sin(wx * 0.161 + 4.1));
float streak = pow(cols, 5.0) * smoothstep(0.1, 0.95, abs(across)) * (0.7 + 0.3 * sin(vPos.z * 0.8 + g.x * 8.0 + uTime * 0.5));
c += vec3(1.0, 0.74, 0.42) * streak * uNight * (0.35 + 0.65 * fade) * (1.1 - 0.5 * uReflect);
// Wet contact line and foam where the water meets the banks, piers and boats; animated by the scrolling detail height.
c *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.45, edge));
float fn = texture2D(tDetail, vPos.xz * 0.21 + vec2(uTime * 0.05, 0.0)).b, fn2 = texture2D(tDetail, vPos.xz * 0.53 - vec2(uTime * 0.09, -uTime * 0.03)).b;
float band = 1.0 - smoothstep(0.0, uFoamW * (0.6 + 0.8 * fn), pierEdge);
float foam = smoothstep(0.35, 0.7, band * (0.55 + 0.9 * fn2));
float aa = smoothstep(0.15, 0.9, fwidth(edge)); // a sub-pixel band at distance turns into its average, never a crawling line
foam = mix(foam, band * 0.3, aa);
float boatBand = 1.0 - smoothstep(-0.08, uBoatFoamW * (0.6 + 0.8 * fn), boat);
float boatFoam = smoothstep(0.35, 0.7, boatBand * (0.55 + 0.9 * fn2));
boatFoam = mix(boatFoam, boatBand * 0.3, smoothstep(0.15, 0.9, fwidth(boat)));
${REALISM ? `vec3 foamTint = mix(vec3(0.86, 0.9, 0.9), body * 1.6, 0.35) * (1.0 - uNight * 0.75); // foam carries the water colour, not paper white
foam *= 0.6 + 0.4 * fn; boatFoam *= 0.7 + 0.3 * fn; // broken up by the slow detail noise
c = mix(c, foamTint, max(foam * 0.22, boatFoam * 0.45)); // bank foam 0.3 -> 0.22, wake 0.55 -> 0.45` : 'c = mix(c, vec3(0.86, 0.9, 0.9) * (1.0 - uNight * 0.75), max(foam * 0.3, boatFoam * 0.55));'}
c += vec3(0.7, 0.8, 0.85) * tapFoam * (1.0 - uNight * 0.65);
gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`;
let detailMap = null, detailUsers = 0;
function getDetail() {
  if (!detailMap) {
    const size = 128;
    detailMap = new THREE.DataTexture(detailTexture(size), size, size, THREE.RGBAFormat);
    Object.assign(detailMap, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  }
  detailUsers++;
  return detailMap;
}
// The mirrored lots are plain boxes: as the lights come on (uNight follows them, dusk included) their walls gain a window grid, about a third of it lit.
function bankMaterial(night) {
  const material = new THREE.MeshLambertMaterial();
  if (!REALISM) return material;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBankNight = night;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBankP, vBankN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBankP = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vBankN = normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBankNight; varying vec3 vBankP, vBankN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 bay = vec2(abs(vBankN.x) > 0.5 ? vBankP.z : vBankP.x, vBankP.y) / vec2(2.6, 3.2), pane = fract(bay);
        float window = step(abs(vBankN.y), 0.5) * step(0.22, pane.x) * step(pane.x, 0.78) * step(0.28, pane.y) * step(pane.y, 0.8);
        float lamp = step(0.66, fract(sin(dot(floor(bay) + floor(vBankN.xz * 3.0), vec2(127.1, 311.7))) * 43758.5453));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.16, 0.22), window * 0.75 * uBankNight);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * window * lamp * uBankNight * 1.5;');
  };
  return material;
}
const SUNSET = new THREE.Color(0xff9a50), SUN_GLINT = new THREE.Color(0xfff0c8), MOON_GLINT = new THREE.Color(0xc8d8ff);
export function createWater({ x0, x1, z, width, reducedMotion = false, piers = [], boats = [], reflectRoots = [], bankPlots = [], cover }) {
  const Y = 0.09; // 1 cm under the top of the quays (city.js), which lap 10 cm over it: level with them the two flickered all along the river
  const geo = new THREE.PlaneGeometry(x1 - x0, width).rotateX(-Math.PI / 2);
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true });
  rt.texture.generateMipmaps = false;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uRiverCenter:{value:z},uHalfWidth:{value:width/2}, uSun: { value: SUN_DIR.clone() }, uNight: { value: 0 },
      uRainMotion: { value: 0 }, uRainWind: { value: new THREE.Vector2() }, uKey: { value: 1 }, uReflect: { value: 0 }, uFloor: { value: REFLECT_FLOOR }, uFoamW: { value: FOAM_WIDTH }, uBoatFoamW: { value: BOAT_FOAM_WIDTH },
      uPierN: { value: 0 }, uPiers: { value: Array.from({ length: MAX_PIERS }, () => new THREE.Vector4()) },
      uBoatN: { value: 0 }, uBoats: { value: Array.from({ length: MAX_BOATS }, () => new THREE.Vector4()) },
      uTaps: { value: Array.from({ length: MAX_TAPS }, () => new THREE.Vector4()) },
      tDetail: { value: null }, tRefl: { value: null }, uTexMat: { value: new THREE.Matrix4() }, uReflTexel: { value: new THREE.Vector2(1, 1) },
      uDeep: { value: new THREE.Color(0x1d4448) }, uShallow: { value: new THREE.Color(0x4d706c) }, uBed: { value: new THREE.Color(0x6e6a4c) },
      uGlint: { value: new THREE.Color(0xfff0c8) }, uNightTint: { value: new THREE.Color(0x0a1330) }, uSky: { value: new THREE.Color(0xacc9d8) },
      uZen: { value: new THREE.Color(0x4a8fd2) },
    }]),
    vertexShader, fragmentShader, fog: true,
  });
  const u = mat.uniforms;
  Object.assign(u, coverUniforms(cover));
  u.tDetail.value = getDetail(); u.tRefl.value = rt.texture; // after merge: UniformsUtils.merge clones textures
  const setPiers = (piers) => {
    piers.slice(0, MAX_PIERS).forEach((p, i) => u.uPiers.value[i].set(p.x, p.z, p.hx, p.hz));
    u.uPierN.value = Math.min(piers.length, MAX_PIERS);
  };
  setPiers(piers);
  const setBoats = (boats) => {
    boats.slice(0, MAX_BOATS).forEach((b, i) => u.uBoats.value[i].set(b.x, b.z, b.hx, b.hz));
    u.uBoatN.value = Math.min(boats.length, MAX_BOATS);
  };
  setBoats(boats);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x0 + x1) / 2, Y, z);
  // Planar reflection (Reflector-style mirrored camera with an oblique near plane at the waterline, so no shader variants).
  const flag = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('reflect');
  const banks = bankPlots.filter(p => p.x >= x0 && p.x <= x1 && Math.abs(p.z - z) <= width / 2 + 65);
  let bankReflection;
  if (flag !== '0' && banks.length) {
    // ponytail: reflect lot envelopes in one draw; use full geometry only for the diagnostic.
    const bankGeometry = new THREE.BoxGeometry(1, 1, 1);
    bankReflection = new THREE.InstancedMesh(bankGeometry, bankMaterial(u.uNight), banks.length);
    bankReflection.name = 'river-bank-reflection';
    bankReflection.layers.set(REFLECT_LAYER);
    const matrix = new THREE.Matrix4(), color = new THREE.Color();
    banks.forEach((p, i) => {
      matrix.makeScale(p.width, p.height, p.depth).setPosition(p.x, p.height / 2, p.z);
      bankReflection.setMatrixAt(i, matrix);
      bankReflection.setColorAt(i, color.set(p.wall ?? (p.kind === 'office' ? P.steel : P.londonStock)));
    });
  }
  const mirror = new THREE.PerspectiveCamera(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), box = new THREE.Box3();
  const view = new THREE.Vector3(), target = new THREE.Vector3(), look = new THREE.Vector3(), rot = new THREE.Matrix4(), N = new THREE.Vector3(0, 1, 0);
  const clipPlane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), size = new THREE.Vector2(), clear = new THREE.Color();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let lastMode = 'off', nextTap = 0, lightsTagged = false;
  const stopTracking = trackReflectionLayer(reflectRoots, REFLECT_LAYER);
  // A long river can miss the view diagonally even when its box passes all
  // six plane tests. Clip the flat quad itself. Each plane adds at most one vertex.
  const polygon = () => Array.from({ length: 4 + 6 }, () => new THREE.Vector3());
  let input = polygon(), output = polygon();
  const inView = (camera) => {
    if (camera.position.y <= Y + 0.5) return false;
    box.min.set(Math.max(x0, camera.position.x - RANGE), Y - 0.5, z - width / 2);
    box.max.set(Math.min(x1, camera.position.x + RANGE), Y + 0.5, z + width / 2);
    if (box.min.x >= box.max.x) return false;
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!frustum.intersectsBox(box)) return false;
    input[0].set(x0, Y, box.min.z); input[1].set(x1, Y, box.min.z);
    input[2].set(x1, Y, box.max.z); input[3].set(x0, Y, box.max.z);
    let count = 4;
    for (const plane of frustum.planes) {
      let n = 0, a = input[count - 1], da = plane.distanceToPoint(a);
      for (let i = 0; i < count; i++) {
        const b = input[i], db = plane.distanceToPoint(b);
        if (da * db < 0) output[n++].lerpVectors(a, b, da / (da - db));
        if (db >= 0) output[n++].copy(b);
        a = b; da = db;
      }
      if (!n) return false;
      const tmp = input; input = output; output = tmp;
      count = n;
    }
    return true;
  };
  return {
    mesh, bankReflection, setBoats, setPiers,
    ripple(x, zTap) {
      if (reducedMotion || !Number.isFinite(x) || !Number.isFinite(zTap) || x < x0 || x > x1 || Math.abs(zTap - z) > width / 2) return false;
      u.uTaps.value[nextTap].set(x, zTap, u.uTime.value, 1);
      nextTap = (nextTap + 1) % MAX_TAPS;
      return true;
    },
    get reflectMode() { return lastMode; }, // read by QA probes
    update(time, night, mood, tier = 'high', skyColors, sunDir) {
      u.uTime.value = reducedMotion ? 0 : time;
      for (const tap of u.uTaps.value) if (time - tap.z >= TAP_LIFE) tap.w = 0;
      u.uNight.value = night;
      u.uSky.value.lerpColors(DAY_SKY, NIGHT_SKY, night);
      if(mood){
        u.uSky.value.setRGB(...mood.hor,THREE.SRGBColorSpace).lerp(NIGHT_SKY,night);
      }
      // Match the astro's visibility, including light through broken drizzle clouds.
      const sunset = Math.sin(Math.PI * night) ** 3, clearSky = celestialVisibility(mood?.cover ?? 0, mood?.rain ?? 0);
      u.uGlint.value.copy(SUN_GLINT).lerp(SUNSET, sunset).lerp(MOON_GLINT, THREE.MathUtils.smoothstep(night, 0.55, 0.9));
      u.uKey.value = GLINT * clearSky * (night > 0.7 ? 0.16 : 1);
      if (sunDir) u.uSun.value.copy(sunDir);
      u.uRainMotion.value=reducedMotion||tier!=='high'?0:mood?.rain??0;
      const gust=weatherGust(reducedMotion?0:time,mood?.wind??1);
      u.uRainWind.value.set(gust.x,gust.z);
      untone(u.uSky.value);
      u.uZen.value.copy(u.uSky.value).multiplyScalar(.65);
      if(skyColors){u.uSky.value.copy(skyColors.hor);u.uZen.value.copy(skyColors.zen);}
    },
    // Call once per frame before the composer: renders the mirrored scene into a half-res target when the river is on screen.
    reflect(renderer, scene, camera, tier, skyObjects = []) {
      const mode = reflectionMode(tier, flag);
      camera.updateMatrixWorld();
      if (mode === 'off' || !inView(camera)) { u.uReflect.value = 0; lastMode = 'off'; return; }
      lastMode = mode;
      renderer.getDrawingBufferSize(size);
      const scale = tier === 'high' ? 0.5 : 0.25;
      const w = Math.max(1, Math.round(size.x * scale)), h = Math.max(1, Math.round(size.y * scale));
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      u.uReflTexel.value.set(1 / w, 1 / h);
      if (mode === 'landmarks' && !lightsTagged) {
        for (const light of scene.children) if (light.isLight) light.layers.enable(REFLECT_LAYER);
        lightsTagged = true;
      }
      // Mirror the camera about y = Y (three.js Reflector maths).
      view.set(camera.position.x, Y, camera.position.z).sub(camera.position).reflect(N).negate().add(look.set(camera.position.x, Y, camera.position.z));
      rot.extractRotation(camera.matrixWorld);
      look.set(0, 0, -1).applyMatrix4(rot).add(camera.position);
      target.set(camera.position.x, Y, camera.position.z).sub(look).reflect(N).negate().add(box.min.set(camera.position.x, Y, camera.position.z));
      mirror.position.copy(view);
      mirror.up.set(0, 1, 0).applyMatrix4(rot).reflect(N);
      mirror.lookAt(target);
      mirror.far = camera.far;
      mirror.updateMatrixWorld();
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.projectionMatrix.elements[8] *= -1; // the mirrored view is flipped left-right: flip the panel's horizontal view offset with it
      u.uTexMat.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
      // Oblique near plane = the water plane: nothing below the surface reaches the reflection.
      clipPlane.setFromNormalAndCoplanarPoint(N, box.min.set(0, Y, 0)).applyMatrix4(mirror.matrixWorldInverse);
      clip.set(clipPlane.normal.x, clipPlane.normal.y, clipPlane.normal.z, clipPlane.constant);
      const e = mirror.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      if (mode === 'full') mirror.layers.mask = camera.layers.mask; else mirror.layers.set(REFLECT_LAYER);
      // Render: no water, no sky objects/background (the shader draws its own sky where alpha = 0), no shadow-map refresh.
      const bg = scene.background, auto = renderer.shadowMap.autoUpdate, prev = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear);
      const shown = skyObjects.map((o) => o.visible);
      skyObjects.forEach((o) => { o.visible = false; });
      mesh.visible = false; scene.background = null; renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mirror);
      renderer.setRenderTarget(prev); renderer.setClearColor(clear, alpha);
      renderer.shadowMap.autoUpdate = auto; scene.background = bg; mesh.visible = true;
      skyObjects.forEach((o, i) => { o.visible = shown[i]; });
      u.uReflect.value = 1;
    },
    dispose() {
      stopTracking();
      geo.dispose(); mat.dispose(); rt.dispose();
      if (bankReflection) {
        bankReflection.dispose();
        bankReflection.geometry.dispose();
        bankReflection.material.dispose();
      }
      if (--detailUsers === 0) { detailMap.dispose(); detailMap = null; }
    },
  };
}
