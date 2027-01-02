// The career clock: builds the dial, the rim, the green edge and the sky round the live city, and poses all of it for one second of the film,
// or for one of the pictures the live clock of the entrance is made of (photograph).
// Runs inside the copy of the site that render.py patches. Everything is modelled flat (x along the career, y up, z toward the camera);
// the patched vertex chunk bends it, reading the curve and the turn from two spare cells of the projection matrix.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { stops } from '../../../js/content.js';
import { routePoints } from '../../../js/world/layout.js';
import { untone } from '../../../js/world/sky.js';
import { stopMarks } from '../../../js/scroll.js';
import { PICTURE } from '../../../js/entrance/clock.js';
import { DIAL, FRONT, HOURS, LEN, MINI, R, STRAIGHT, X0, ease, poseAt, smooth } from './timeline.js';

const F = globalThis.__film, scene = globalThis.__qaScene, renderer = globalThis.__qaRenderer;
const CUT = 66.5, BACK = -150; // the city is cut here at the front, where the line misses almost every house, and at the back
const X = routePoints(stops.length).map((p) => p.x), at = (id) => stops.findIndex((s) => s.id === id), LEFT = MINI[0] - LEN / 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z), noise = (i, k = 0) => { const n = Math.sin(i * 127.1 + k * 311.7 + 74.7) * 43758.5453; return n - Math.floor(n); };
const wrap = (x) => ((x - X0) % LEN + LEN) % LEN + X0, sky = F.sky.objects;

scene.updateMatrixWorld(true);
scene.traverse((o) => { o.frustumCulled = false; });
for (const o of [...scene.children]) if (/^(caio|regional-bus)$/.test(o.name)) o.removeFromParent(); // the Mini opens the journey alone
const named = (name) => scene.getObjectByName(name), skyline = named('distant-skyline'), hoods = named('distant-neighborhoods'), trees = named('trees'), river = scene.children.find((o) => o.material?.uniforms?.uRiverCenter);

// The skyline of London stands far behind the cut. For the clock the five step forward, in the same order and still at one scale, smaller so the tip of
// the Shard stays inside the picture, and turned to face a lens that looks straight at them. The moon keeps its gap between the first two (MOON).
const SKYLINE = { gherkin: 606, leadenhall: 655, fenchurch: 698, shard: 742, bt: 775.5 }; // the BT Tower in a gap between two blocks, so its galleries show
for (const [name, x] of Object.entries(SKYLINE)) {
  const o = named('london-' + name); if (!o) throw new Error(`the ${name} tower has not arrived: the clock would be drawn without it`);
  o.position.set(x, 0, -130); o.rotation.y -= .45; o.scale.setScalar(.19); o.updateMatrixWorld(true);
}

// ---- cut the city, not the clock
renderer.localClippingEnabled = true;
const front = new THREE.Plane(V(0, 0, -1), CUT), back = new THREE.Plane(V(0, 0, 1), -BACK);
scene.traverse((o) => { for (const m of [o.material ?? []].flat()) if (!m.isShaderMaterial || m.clipping) { m.clippingPlanes = [front, back]; m.clipShadows = true; m.needsUpdate = true; } });
// shaders of their own that skip the shared vertex chunk cannot bend: out of sight until the ground is flat
const stiff = []; scene.traverse((o) => { if (o.material?.isShaderMaterial && !o.material.vertexShader.includes('project_vertex')) stiff.push(o); });

const film = new THREE.Group(); film.name = 'film'; scene.add(film);
const add = (o, casts = true) => { o.frustumCulled = false; o.castShadow = casts; o.receiveShadow = true; film.add(o); return o; };

// ---- one day along the career: [x, zenith, middle, horizon, lit cloud, cloud shade, night 0..1, cloud cover]
const DAY = [
  [-352, '#16224a', '#54507f', '#d98c7c', '#c98a90', '#3f3d66', .55, .5], [-322, '#4a6ba8', '#d9a5a0', '#ffc890', '#ffc9a8', '#9d7488', .06, .5], [-262, '#5f95d0', '#e9c6bd', '#fbe3c4', '#ffdcc6', '#c39aa0', 0, .48],
  [-170, '#3c86cf', '#8fc0ea', '#dfe9ee', '#f3eee6', '#9fb8d3', 0, .4], [-40, '#2a78c6', '#74afe4', '#d6e6f1', '#f3eee6', '#97b1cf', 0, .4], [80, '#3a78bf', '#a9c0d2', '#f3dfba', '#ffe3b8', '#a99aa2', 0, .46],
  [200, '#3d63a6', '#d6a084', '#ffb35e', '#ffc383', '#8f6a80', 0, .52], [268, '#3a4a88', '#c8757a', '#ff8e4a', '#ff9d6c', '#6f4d74', .04, .54], [360, '#2c3569', '#76568a', '#cf7480', '#b7718c', '#423a66', .3, .54],
  [470, '#1b2650', '#43477c', '#8b6c98', '#6f648f', '#2c2d55', .55, .52], [580, '#0b1433', '#1a2652', '#3c4a80', '#36436e', '#151d3d', .9, .44], [700, '#060b20', '#0e1838', '#243468', '#29365e', '#0d142d', 1, .4], [770, '#0a1230', '#232c5a', '#5d5684', '#4a4872', '#171d3f', .9, .46]];
const SUNRISE = [-329, 21], SUNSET = [262, 18], MOON = [636, 47], PW = 2048, ROWS = 6;
const palette = (() => {
  const keys = DAY.map((k) => ({ x: k[0], rows: [...k.slice(1, 6).map((hex) => untone(new THREE.Color(hex)).toArray()), [k[6], k[7], 0]] })), data = new Float32Array(PW * ROWS * 4);
  for (let i = 0; i < PW; i++) {
    let x = X0 + (i + .5) / PW * LEN; if (x >= keys[0].x + LEN) x -= LEN;
    const n = keys.findLastIndex((k) => x >= k.x), a = keys[n], b = keys[(n + 1) % keys.length], k = smooth(a.x, n + 1 < keys.length ? b.x : b.x + LEN, x);
    for (let row = 0; row < ROWS; row++) for (let j = 0; j < 3; j++) data[(row * PW + i) * 4 + j] = a.rows[row][j] + (b.rows[row][j] - a.rows[row][j]) * k;
  }
  return Object.assign(new THREE.DataTexture(data, PW, ROWS, THREE.RGBAFormat, THREE.FloatType), { wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
})();
const hue = (row, x) => { const i = (row * PW + Math.floor((wrap(x) - X0) / LEN * PW)) * 4; return V(...palette.image.data.slice(i, i + 3)); };

// ---- the sky: a 360 degree HDR panorama painted once from the site's own cloud noise. u runs along the career, v is the height above the rim
const ALT = 260, flatUv = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pano = new THREE.WebGLRenderTarget(8192, 2048, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
const painter = new FullScreenQuad(new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, toneMapped: false, vertexShader: flatUv,
  uniforms: { uNoise: { value: sky.map((o) => o.material?.uniforms?.uNoise?.value).find(Boolean) }, uPal: { value: palette }, uRise: { value: new THREE.Vector2(...SUNRISE) }, uSet: { value: new THREE.Vector2(...SUNSET) }, uMoon: { value: new THREE.Vector2(...MOON) } },
  fragmentShader: `precision highp sampler3D; uniform sampler3D uNoise; uniform sampler2D uPal; uniform vec2 uRise, uSet, uMoon; varying vec2 vUv;
  const float LEN = ${LEN.toFixed(4)}, ALT = ${ALT.toFixed(1)}, X0 = ${X0.toFixed(1)}, R = ${R.toFixed(1)}, TAU = 6.2831853, BASE = 1500.0, TOP = 3500.0;
  vec3 pal(float u, float row){ return texture2D(uPal, vec2(u, (row + .5) / ${ROWS}.0)).rgb; }
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 rel(vec2 p, vec2 o){ float dx = mod(p.x - o.x + LEN * .5, LEN) - LEN * .5; return vec2(dx * (R + p.y) / R, p.y - o.y); } // true distance round the rim
  float coverAt(vec3 p, float cov){ return clamp(cov + (texture(uNoise, vec3(p.xz / 9000.0, .37)).r - .5) * .75, 0.0, 1.0); }
  float shapeAt(vec3 p, float cov, out float h){ h = (p.y - BASE) / (TOP - BASE); if (h < 0.0 || h > 1.0) return 0.0; float base = texture(uNoise, p / 2600.0).r, prof = smoothstep(0.0, .06, h) * (1.0 - smoothstep(.35, 1.0, h)); return clamp((base * prof - (1.0 - cov)) / max(cov, .05), 0.0, 1.0); }
  float hg(float c, float g){ float g2 = g * g; return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * c, 1.5) * .0796; }
  vec3 dir(float az, float el){ return vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az)); }
  void main(){
    float u = vUv.x, alt = vUv.y * ALT, x = X0 + u * LEN, a = alt / 62.0; vec3 zen = pal(u, 0.0), mid = pal(u, 1.0), hor = pal(u, 2.0), lit = pal(u, 3.0), shade = pal(u, 4.0); vec2 nc = pal(u, 5.0).xy; float night = nc.x;
    vec3 c = mix(hor, mid, smoothstep(0.0, .62, a)); c = mix(c, zen, smoothstep(.3, 1.7, a));
    vec2 p = vec2(x, alt), dR = rel(p, uRise), dS = rel(p, uSet), dM = rel(p, uMoon); float lr = length(dR), ls = length(dS), lm = length(dM);
    // stars, a faint milky way and the moon
    float dark = smoothstep(.45, 1.0, night) * smoothstep(4.0, 34.0, alt) * smoothstep(7.0, 26.0, lm);
    for (int k = 0; k < 2; k++) { float cs = k == 0 ? 3.0 : 7.0; vec2 cell = floor(p / cs), f = fract(p / cs) - .5; float h = hash(cell + float(k) * 17.0), m = pow(hash(cell + 3.7), k == 0 ? 6.0 : 3.0); vec2 o = vec2(hash(cell + 1.3), hash(cell + 2.1)) - .5; float d = length((f - o * .7) * cs), rad = k == 0 ? .15 : .2 + .12 * m;
      c += step(k == 0 ? .62 : .8, h) * (k == 0 ? .25 + 1.6 * m : .9 + 4.5 * m) * exp(-d * d / (rad * rad)) * mix(vec3(.75, .85, 1.0), vec3(1.0, .86, .7), step(.7, hash(cell + 9.1))) * dark * ${(F.stars ?? 1).toFixed(1)}; }
    float band = exp(-pow((alt - 78.0 - (x - 690.0) * .42) / 26.0, 2.0)); c += vec3(.028, .032, .055) * band * dark * texture(uNoise, vec3(p / 95.0, .2)).r * 1.7;
    float disc = smoothstep(6.6, 6.2, lm), maria = texture(uNoise, vec3(dM / 26.0 + .3, .6)).r; c = mix(c, vec3(1.5, 1.6, 1.75) * (.62 + .55 * maria), disc * step(.3, night)); c += vec3(.32, .4, .62) * (exp(-lm / 9.0) * .5 + exp(-lm / 30.0) * .14) * smoothstep(.3, .9, night) * (1.0 - disc);
    // the two low suns: sunrise over Sao Paulo, sunset after London, and the faint ring that ice crystals split out of the sunrise
    vec3 gold = vec3(1.0, .66, .34), red = vec3(1.0, .42, .16);
    c += gold * (exp(-lr / 15.0) * 2.0 + exp(-lr / 52.0) * .55) + gold * exp(-abs(dR.x) / 85.0 - alt / 20.0) * .42; c += red * (exp(-ls / 15.0) * 1.7 + exp(-ls / 55.0) * .5) + red * exp(-abs(dS.x) / 95.0 - alt / 20.0) * .4;
    float q0 = (lr - 31.0) / 4.2; c += vec3(exp(-pow(q0 + .75, 2.0) * 2.6), exp(-pow(q0, 2.0) * 2.6), exp(-pow(q0 - .75, 2.0) * 2.6)) * vec3(1.0, .82, .9) * .34 * smoothstep(-26.0, 12.0, dR.y);
    c = mix(c, vec3(1.0, .76, .44) * 26.0, smoothstep(6.4, 5.8, lr)); c = mix(c, vec3(1.0, .6, .3) * 30.0, smoothstep(6.9, 6.3, ls));
    // clouds, lit from whichever light rules this hour
    float t = clamp(alt / 125.0, 0.0, 1.3), az = u * TAU; vec3 rd = dir(az, .062 + .5 * pow(t, 1.7)); float azR = (uRise.x - X0) / LEN * TAU, azS = (uSet.x - X0) / LEN * TAU, azM = (uMoon.x - X0) / LEN * TAU;
    float wR = exp(-abs(dR.x) / 120.0), wS = exp(-abs(dS.x) / 150.0), wM = smoothstep(.4, .9, night), noon = clamp(1.0 - wR * 1.6 - wS * 1.6 - wM, 0.0, 1.0);
    vec3 ld = normalize(dir(azR, .16) * wR + dir(azS, .14) * wS + dir(azM, .5) * wM + dir(az + 1.1, 1.0) * noon + 1e-4), col = vec3(0.0), rim = mix(mix(lit, gold * 2.6, wR * .55), red * 2.4, wS * .5);
    float t0 = BASE / rd.y, t1 = min(TOP / rd.y, t0 + 11000.0), dt = (t1 - t0) / 56.0, ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), Tr = 1.0, mu = dot(rd, ld), phase = mix(hg(mu, .5), hg(mu, -.2), .55) * 12.57;
    for (int i = 0; i < 56; i++) { vec3 q = rd * (t0 + (float(i) + ign) * dt); float cov = coverAt(q, nc.y), h, d = shapeAt(q, cov, h); if (d <= 0.0) continue; float det = texture(uNoise, q / 800.0).g, er = (1.0 - det) * mix(.5, .3, h) * (1.0 - d); d = clamp((d - er) / (1.0 - er + 1e-3) * 1.8, 0.0, 1.0); if (d <= .002) continue;
      float od = 0.0, hl; for (int k = 1; k <= 6; k++) { float sk = float(k * k) * 42.0; od += shapeAt(q + ld * sk, cov, hl) * float(2 * k - 1) * 42.0; }
      float sunT = exp(-od * .0095), powder = 1.0 - exp(-d * 6.0); vec3 L = mix(shade * .8, mix(shade, lit, .55), pow(h, .6)) + mix(lit, rim, .5) * sunT * phase * mix(.55, 1.0, powder) * .5; L = min(L, mix(lit, rim, .4) * 1.05 + rim * (wR + wS) * .5);
      float al = 1.0 - exp(-d * .0065 * dt); col += Tr * L * al; Tr *= 1.0 - al; if (Tr < .02) break; }
    float al = (1.0 - Tr) * smoothstep(9.0, 44.0, alt); col = mix(col * al / max(1.0 - Tr, 1e-4), c * al, (1.0 - exp(-t0 / 30000.0)) * .7);
    gl_FragColor = vec4(c * (1.0 - al) + col, 1.0); }`,
}));
{ // in strips: one draw this heavy could trip the GPU's watchdog
  const target = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; pano.scissorTest = true;
  for (let i = 0; i < 16; i++) { pano.texture.generateMipmaps = i === 15; pano.scissor.set(i * 512, 0, 512, 2048); renderer.setRenderTarget(pano); painter.render(renderer); renderer.getContext().finish(); }
  renderer.setRenderTarget(target); renderer.autoClear = auto;
}
const skyU = { uPano: { value: pano.texture }, uRoll: { value: new THREE.Vector2() }, uEye: { value: V(0, 0, 0) }, uInv: { value: new THREE.Matrix4() }, uFade: { value: 0 }, uHaze: { value: F.sky.uniforms.uHor.value }, uPlain: { value: new THREE.Vector4() } }; // uPlain: for the pictures. w 1: one flat colour, 2: the panorama itself, unrolled
const dome = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, toneMapped: false, fog: false, uniforms: skyU, vertexShader: 'varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
  fragmentShader: `uniform sampler2D uPano; uniform vec4 uPlain; uniform vec3 uHaze, uEye; uniform float uFade; uniform vec2 uRoll; uniform mat4 uInv; varying vec2 vN;
  void main(){ if (uPlain.w > .5) { gl_FragColor = vec4(uPlain.w > 1.5 ? textureLod(uPano, vN * .5 + .5, 0.0).rgb : uPlain.rgb, 1.0); return; }
    vec4 f = uInv * vec4(vN, .5, 1.0); vec3 d = f.xyz / f.w - uEye, p = uEye + d * (d.z < -1e-4 ? (-60.0 - uEye.z) / d.z : 1e4); float x = p.x, alt = p.y, b = uRoll.x;
    if (abs(b) > 1e-6) { float r = 1.0 / b; vec2 q = vec2(p.x - ${MINI[0]}, p.y + r); alt = length(q) - r; x = (atan(q.x, q.y) - uRoll.y) / b + ${MINI[0]}; }
    vec2 g = vec2(0.0, length(vec2(dFdx(alt), dFdy(alt))) / ${ALT.toFixed(1)} * .7);
    gl_FragColor = vec4(mix(textureGrad(uPano, vec2((x - ${X0.toFixed(1)}) / ${LEN.toFixed(4)}, clamp(alt / ${ALT.toFixed(1)}, .0015, .998)), g, g).rgb, uHaze, uFade), 1.0); }`,
}));
dome.renderOrder = -20; add(dome, false);

// ---- light for the enamel and the gold: the same sky as an HDR environment, plus soft windows at the front
const lum = (v) => v.x * .25 + v.y * .6 + v.z * .15, envU = { zen: { value: V(0, 0, 0) }, mid: { value: V(0, 0, 0) }, hor: { value: V(0, 0, 0) }, uN: { value: 0 }, uK: { value: 1 } }, envScene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer);
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: envU, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 zen, mid, hor; uniform float uN, uK; varying vec3 vD;
  float box(vec3 d, vec3 c, vec2 size, float soft){ vec3 f = normalize(c), rt = normalize(cross(vec3(0, 1, 0), f)), up = cross(f, rt); float k = dot(d, f); if (k <= 0.0) return 0.0; vec2 q = abs(vec2(dot(d, rt), dot(d, up)) / k) - size; return smoothstep(soft, 0.0, max(q.x, q.y)); }
  void main(){ vec3 d = normalize(vD); float h = d.y, day = 1.0 - uN; vec3 c = mix(hor, mid, smoothstep(0.0, .35, h)); c = mix(c, zen, smoothstep(.2, .95, h)); c = mix(c, hor * vec3(.34, .3, .27), smoothstep(.02, -.25, h));
    c += vec3(1.0, .93, .82) * box(d, vec3(-.75, .62, .7), vec2(.1, .16), .75) * mix(1.4, 2.6, day) + vec3(.8, .9, 1.0) * box(d, vec3(.9, .25, .55), vec2(.08, .7), .3) * mix(.8, 1.7, day) + vec3(1.0, .8, .55) * box(d, vec3(.1, .95, -.3), vec2(1.2, .16), .3) * mix(1.2, 2.4, day);
    gl_FragColor = vec4(c * uK, 1.0); }`,
})));

// ---- materials of the clock. Their normals bend too, so light and reflections stay still while it turns; one exposure per hour keeps the dial the same ivory
const exposure = { value: V(1, 1, 1) }, mine = [];
const own = (options, emissive = '') => {
  const m = new THREE.MeshPhysicalMaterial({ fog: false, ...options }); mine.push(m); m.userData.lit = { value: 0 };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uExposure: exposure, uLit: m.userData.lit });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFlat;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 wn = mat3(modelMatrix) * objectNormal; vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wn = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal; wq = instanceMatrix * wq;
      #endif
        vFlat = (modelMatrix * wq).xyz; float an = abs(rollB) > 1.0e-6 ? (vFlat.x - rollX) * rollB + rollT : 0.0;
        vNormal = normalize(mat3(viewMatrix) * vec3(cos(an) * wn.x + sin(an) * wn.y, -sin(an) * wn.x + cos(an) * wn.y, wn.z)); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFlat; uniform vec3 uExposure; uniform float uLit;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`)
      .replace('#include <opaque_fragment>', 'outgoingLight = min(max(outgoingLight - totalEmissiveRadiance, 0.0), vec3(9.0)) * uExposure + totalEmissiveRadiance;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'film' + emissive; return m;
};
const relief = (size, height, k) => { // a normal map from a height function: hand-laid enamel is never quite flat, brass is brushed along its length
  const h = new Float32Array(size * size), d = new Uint8Array(size * size * 4), n = size - 1;
  for (let i = 0; i < h.length; i++) h[i] = height((i % size) / size, Math.floor(i / size) / size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = V(-(h[y * size + (x + 1 & n)] - h[y * size + (x - 1 & n)]) * k, -(h[(y + 1 & n) * size + x] - h[(y - 1 & n) * size + x]) * k, 1).normalize(); d.set([v.x, v.y, v.z].map((q) => 127.5 + q * 127.5).concat(255), (y * size + x) * 4); }
  return Object.assign(new THREE.DataTexture(d, size, size), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
};
const lattice = Array.from({ length: 4096 }, (_, i) => noise(i, 5)), value = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi), g = (i, j) => lattice[(j & 63) * 64 + (i & 63)]; return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v; };
const waves = relief(256, (u, v) => value(u * 8, v * 8) + .5 * value(u * 16, v * 16) + .2 * value(u * 64, v * 64), 3.2), brushed = relief(256, (u, v) => value(u * 4, v * 64) * .6 + value(u * 8, v * 128) * .4, 1.1);
waves.repeat.set(24, 5); brushed.repeat.set(1 / 14, 1 / 5);
const gold = own({ color: '#d9a441', metalness: 1, roughness: .26, normalMap: brushed, normalScale: new THREE.Vector2(.35, .35) }), navy = own({ color: '#0d2547', roughness: .38, clearcoat: 1, clearcoatRoughness: .06 }), stone = own({ color: '#cfc4ae', roughness: .85 });

// a moulding: runs of [y, z] points swept along the whole career, smooth inside a run and hard between runs
const sweep = (runs, nx = 1000) => {
  const pos = [], nor = [], uv = [], idx = [];
  for (const run of runs) {
    const base = pos.length / 3, m = run.length; let len = 0; const along = run.map((p, i) => (len += i ? Math.hypot(p[0] - run[i - 1][0], p[1] - run[i - 1][1]) : 0));
    for (let i = 0; i <= nx; i++) for (let j = 0; j < m; j++) { const a = run[Math.max(0, j - 1)], b = run[Math.min(m - 1, j + 1)], dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz) || 1; pos.push(LEFT + LEN * i / nx, ...run[j]); nor.push(0, dz / l, -dy / l); uv.push(LEN * i / nx, along[j]); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < m - 1; j++) { const a = base + i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
};
const bead = (y, z, r, to) => Array.from({ length: 15 }, (_, i) => { const a = (90 + (to - 90) * i / 14) * Math.PI / 180; return [y + Math.sin(a) * r, z + Math.cos(a) * r]; });

// ---- the dial: opal glass, lit from behind at night. Only rings and ticks are printed here; names, years and title are set by the compositor
const face = (() => {
  const W = 16384, k = W / LEN, cv = document.createElement('canvas'); cv.width = W; cv.height = Math.round(DIAL.depth * k); const g = cv.getContext('2d'), y = (v) => (DIAL.top - v) * k, line = (x0, y0, x1, y1, w) => { g.lineWidth = w * k; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  g.fillStyle = '#f1e8d6'; g.fillRect(0, 0, W, cv.height); g.strokeStyle = 'rgba(42,38,35,.5)';
  for (const [at_, w] of [[-19.2, .32], [-66.5, .32], [-68.2, .9]]) line(0, y(at_), W, y(at_), w);
  for (let i = 0; i < 240; i++) line(i / 240 * W, y(-14.6), i / 240 * W, y(i % 10 ? -17.4 : -19.2), i % 10 ? .22 : .55);
  const rays = g.createLinearGradient(0, y(-70), 0, y(-142)); rays.addColorStop(0, 'rgba(96,70,44,.13)'); rays.addColorStop(.55, 'rgba(96,70,44,.07)'); rays.addColorStop(1, 'rgba(96,70,44,0)'); g.fillStyle = rays;
  for (let i = 0; i < 180; i++) g.fillRect((i + .5) / 180 * W, y(-70), .42 * k, 72 * k);
  return Object.assign(new THREE.CanvasTexture(cv), { colorSpace: THREE.SRGBColorSpace, anisotropy: 16, wrapS: THREE.RepeatWrapping });
})();
const glass = own({ map: face, emissiveMap: face, emissive: new THREE.Color('#ffd9a0'), roughness: .55, clearcoat: 1, clearcoatRoughness: .05, clearcoatNormalMap: waves, clearcoatNormalScale: new THREE.Vector2(.05, .05) }, `totalEmissiveRadiance *= mix(.62, 1.22, smoothstep(0.0, .75, clamp((${DIAL.top.toFixed(1)} - vFlat.y) / ${DIAL.depth.toFixed(1)}, 0.0, 1.0)));`);
{ // deeper than the radius, so no hole opens at the centre while the curve lets go
  const g = sweep([[DIAL.top, -30, -50, -75, -100, -130, -160, -182, -230, -340].map((y) => [y, DIAL.z])]), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { uv.setXY(i, (p.getX(i) - LEFT) / LEN, 1 - (DIAL.top - p.getY(i)) / DIAL.depth); g.attributes.normal.setXYZ(i, 0, 0, 1); }
  add(new THREE.Mesh(g, glass), false);
}
// rim: stone edge, gold bead, blue enamel band with the 24 hours of the day, inner gold bead
add(new THREE.Mesh(sweep([[[.12, CUT - 1], [.12, 75.2]], [[.3, 75.2], [.3, FRONT]], [[.3, FRONT], [-1.3, FRONT]]]), stone));
add(new THREE.Mesh(sweep([bead(-2.4, 76.8, 1.25, -90), bead(-12.9, 76.4, 1.45, -110)]), gold));
add(new THREE.Mesh(sweep([Array.from({ length: 13 }, (_, i) => [-3.4 - 8.3 * i / 12, 76.6 + Math.sin(Math.PI * i / 12)])]), navy));
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), O = new THREE.Object3D(), copies = (geometry, material, list, place, casts = true) => { const m = new THREE.InstancedMesh(geometry, material, list.length); list.forEach((p, i) => m.setMatrixAt(i, place(p, i))); return add(m, casts); };
copies(new THREE.BoxGeometry(1, 1, 1, 1, 4, 1), gold, Array.from({ length: 120 }, (_, i) => i), (i) => M.compose(V(MINI[0] + LEN * (i < 24 ? i / 24 : (i - 23.999) / 96), -7.5, 77.7), Q, i < 24 ? V(1.15, 6.2, .5) : V(.4, 3, .4)));
// the route: a raised strip of enamel in the colour of each country, and the stops as gold rings with a lit centre
const LINE = -27, COLOURS = [[X0, '#15803f'], [X[at('move')] - 18, '#d0202a'], [X[at('toGlasgow')], '#2450c8'], [X[at('backLondon')] - 12, '#d0202a']], strip = sweep([[[2.1, 74.9], [1.9, 75.6], [1.2, 75.95], [0, 76.05], [-1.2, 75.95], [-1.9, 75.6], [-2.1, 74.9]].map(([y, z]) => [LINE + y, z])], 2400);
strip.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: strip.attributes.position.count }, (_, i) => { const x = wrap(strip.attributes.position.getX(i) + 1e-4); return new THREE.Color(COLOURS.findLast((c) => x >= c[0])[1]).toArray(); }).flat(), 3));
const route = own({ vertexColors: true, roughness: .35, clearcoat: 1, clearcoatRoughness: .04 }, 'totalEmissiveRadiance += vColor * uLit;'), cap = own({ color: '#fbf6ea', roughness: .4, clearcoat: 1, clearcoatRoughness: .05, emissive: new THREE.Color('#ffe2b0') });
add(new THREE.Mesh(strip, route));
const stations = X.slice(1, at('backLondon') + 1);
copies(new THREE.TorusGeometry(3.5, .72, 14, 48), gold, stations, (x) => M.makeTranslation(x, LINE, 76.2)); copies(new THREE.CylinderGeometry(3.2, 3.2, .8, 40).rotateX(Math.PI / 2), cap, stations, (x) => M.makeTranslation(x, LINE, 76));

// ---- the green edge: lawn, trees and street lamps, copied from the site's own models with materials the front cut leaves alone
const freed = (m) => Array.isArray(m) ? m.map(freed) : Object.assign(m.clone(), { onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey, userData: m.userData, clippingPlanes: null });
add(new THREE.Mesh(sweep([[[.2, CUT - .4], [.2, 75.1]]]), own({ color: '#4d6f33', roughness: 1, normalMap: waves, normalScale: new THREE.Vector2(.6, .6) })), false);
const kinds = [...new Map(trees.children.filter((o) => /canopy.*lod1$/.test(o.name)).map((o) => [o.geometry.uuid, o])).values()], spots = [];
for (let i = 0; i < 520; i++) if (noise(Math.floor(i / 9), 7) >= .16) { const rear = i % 2, h = (rear ? 6.4 : 4.6) + noise(i, 3) * 2.4; spots.push({ x: LEFT + (i + noise(i, 1) * .8) / 520 * LEN, z: rear ? 68.6 + noise(i, 2) * 1.6 : 72.2 + noise(i, 2) * 1.8, h, w: h * (.85 + noise(i, 4) * .4), yaw: noise(i, 5) * 6.28, kind: Math.floor(noise(Math.floor(i / 5), 6) * kinds.length) }); }
kinds.forEach((kind, k) => {
  const mesh = copies(kind.geometry, freed(kind.material), spots.filter((p) => p.kind === k), (p) => { O.position.set(p.x, .2, p.z); O.rotation.set(0, p.yaw, 0); O.scale.set(p.w, p.h, p.w); O.updateMatrix(); return O.matrix; }, false);
  for (let i = 0; i < mesh.count; i++) { const t = .84 + noise(i, 8) * .22; mesh.setColorAt(i, new THREE.Color(t * (.62 + noise(i, 9) * .2), t * 1.02, t * .55)); }
});
const posts = Array.from({ length: 88 }, (_, i) => LEFT + (i + .5) / 88 * LEN);
const lamps = []; scene.traverse((o) => { const style = o.isInstancedMesh && /^lamp-(uk|br)-/.exec(o.name)?.[1]; if (style) lamps.push([o, posts.filter((x) => (wrap(x) < 0 ? 'br' : 'uk') === style)]); });
for (const [o, list] of lamps) for (const m of [copies(o.geometry, freed(o.material), list, (x) => { O.position.set(x, .3, 75.9); O.rotation.set(0, 0, 0); O.scale.setScalar(1.15); O.updateMatrix(); return O.matrix; }, false).material].flat()) F.sky.track(m);
const ROLL = 'float b = projectionMatrix[0][3] * 1.0e4, a0 = projectionMatrix[1][3] * 1.0e4, ra = 0.0; mat4 P = projectionMatrix; P[0][3] = 0.0; P[1][3] = 0.0; if (abs(b) > 1.0e-6) { w.y += P[3][3] * 1.0e4 * (75.0 - w.z); P[3][3] = 0.0; ra = (w.x - ' + MINI[0].toFixed(2) + ') * b + a0; float r = 1.0 / b; w = vec3(' + MINI[0].toFixed(2) + ' + (r + w.y) * sin(ra), (r + w.y) * cos(ra) - r, w.z); } vec4 q = viewMatrix * vec4(w, 1.0);';
const glow = copies(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uL: { value: 0 } }, vertexShader: `varying vec2 u; void main(){ u = uv - .5; vec3 w = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; ${ROLL} q.xy += position.xy * 15.0; gl_Position = P * q; }`,
  fragmentShader: 'uniform float uL; varying vec2 u; void main(){ float d = length(u) * 2.0; gl_FragColor = vec4(vec3(1.0, .68, .34) * (pow(max(0.0, 1.0 - d), 3.0) * .5 + exp(-d * d * 260.0) * 5.0) * uL, 1.0); }',
}), posts, (x) => M.makeTranslation(x, 5.6, 76.4), false);
// the site's river mirrors a flat city and cannot roll: a plain ribbon of the same water stands in for it
if (river) { river.visible = false; const { width, height } = river.geometry.parameters; add(new THREE.Mesh(new THREE.PlaneGeometry(width, height, 160, 1).rotateX(-Math.PI / 2).translate(river.position.x, river.position.y, river.position.z), own({ color: '#24505f', roughness: .16, clearcoat: 1, clearcoatRoughness: .08, normalMap: waves, normalScale: new THREE.Vector2(.25, .25) })), false); }
// a flock at sunrise, flown by the vertex shader. Two thin curved wings drawn as a distance field, so a bird 20 px wide still reads as one
const flock = new THREE.InstancedBufferGeometry(), birdsU = { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color('#241d2c') } };
flock.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); flock.setIndex([0, 1, 2, 0, 2, 3]); flock.instanceCount = 19;
flock.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: 19 }, (_, i) => { const row = Math.ceil(i / 2); return [-row * 3.1 + noise(i, 21) * 1.8, (i % 2 ? 1 : -1) * row * .95 + noise(i, 22) * 2.4, .8 + noise(i, 23) * .4, noise(i, 24) * 6.28]; }).flat()), 4));
add(new THREE.Mesh(flock, new THREE.ShaderMaterial({
  side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: birdsU,
  vertexShader: `attribute vec4 aB; uniform float uT, uA; varying vec2 vP; varying float vBeat; void main(){ vP = position.xy; vBeat = mix(.18, sin(uT * 10.0 + aB.w), smoothstep(-.5, .4, sin(uT * .9 + aB.w * 2.0))); vec3 w = vec3(-366.0 + uT * 15.0 + aB.x, 59.0 + aB.y + sin(uT * .8 + aB.w) * .7 - vBeat * .12, 4.0); ${ROLL}
    float c = cos(.10 - ra), s = sin(.10 - ra); vec2 o = position.xy * 1.55 * aB.z; q.xy += vec2(c * o.x - s * o.y, s * o.x + c * o.y); gl_Position = uA < .004 ? vec4(3.0, 3.0, 3.0, 1.0) : P * q; }`,
  fragmentShader: `uniform vec3 uC; uniform float uA; varying vec2 vP; varying float vBeat; void main(){ float x = abs(vP.x), wing = vBeat * .52 * sin(min(x, 1.0) * 1.9) * (1.0 - .35 * x) + .10 * (1.0 - (x - .42) * (x - .42) * 6.0) * step(x, 1.0), d = min(abs(vP.y - wing) - .085 * pow(max(0.0, 1.0 - x), .55) - .012, length(vec2(vP.x, (vP.y - .02) * .62)) - .085), aa = max(fwidth(d), 1e-3); gl_FragColor = vec4(uC, uA * (1.0 - smoothstep(-aa, aa, d)) * step(x, .99)); }`,
})), false);

// ---- draw only the stretch of city that belongs to the hour being rendered
const blocks = [...named('citywide-architecture').children.map((c) => [c, c.userData.bounds.min.x, c.userData.bounds.max.x]), ...(trees.userData.batches ?? []).flatMap((b) => b.lods.map((m) => [m, b.bounds.min.x, b.bounds.max.x]))], many = [];
scene.traverse((o) => {
  if (!o.isInstancedMesh || o.count < 2 || o.parent === film || o.parent === trees || o.instanceMatrix.usage === THREE.DynamicDrawUsage) return;
  for (let p = o; p; p = p.parent) if (/ambient|traffic|people|crowd|fleet|distant|river|contact|npc|shadow/.test(p.name)) return;
  many.push({ o, n: o.count, dx: V(0, 0, 0).setFromMatrixPosition(o.matrixWorld).x, m: o.instanceMatrix.array.slice(), c: o.instanceColor?.array.slice() });
});
let drawn = '';
function draw(hour, wide, cut) { // wide: the ground is almost flat, so nothing wraps round and the first shot needs what lies beyond the career's end
  drawn = hour.id + wide + cut; // cut: that same stretch is left out while London is on top, where it would come round and stand among the towers
  const [a, z] = wide ? [-760, 330] : hour.draws, turns = wide ? [0] : [0, LEN, -LEN], here = (x0, x1, pad) => !(cut && x1 < X0 - 8) && turns.some((q) => x1 + q > a - pad && x0 + q < z + pad);
  for (const [o, x0, x1] of blocks) { const on = here(x0, x1, 24); o.traverse((m) => { if (on) m.layers.enable(0); else m.layers.disableAll(); }); }
  for (const { o, n, dx, m, c } of many) { let k = 0; for (let i = 0; i < n; i++) { const x = m[i * 16 + 12] + dx; if (!here(x, x, 12)) continue; o.instanceMatrix.array.set(m.subarray(i * 16, i * 16 + 16), k * 16); if (c) o.instanceColor.array.set(c.subarray(i * 3, i * 3 + 3), k * 3); k++; } o.count = k; o.instanceMatrix.needsUpdate = true; if (c) o.instanceColor.needsUpdate = true; }
  for (const name of ['parked-cars', 'underpass-traffic']) { const o = named(name); if (o) o.visible = hour.id === 'sunrise'; }
}

// ---- the look of each hour: exposure of the clock, strength of the key light, glow, and what shines by itself
const LOOK = {
  sunrise: { exposure: [.355, .415, .49], key: .4, bloom: .7, dial: 0, line: 0, stop: 0, lamps: 0 }, morning: { exposure: [.54, .495, .425], key: .75, bloom: .7, dial: 0, line: 0, stop: 0, lamps: 0 }, golden: { exposure: [.465, .49, .515], key: .6, bloom: .7, dial: .03, line: 0, stop: 0, lamps: 0 },
  dusk: { exposure: [.50, .47, .44], key: .8, bloom: .4, dial: .2, line: .3, stop: .8, lamps: .55 }, night: { exposure: [.8, .75, .7], key: 2.2, bloom: .42, dial: .33, line: .62, stop: 1.6, lamps: 1 } };
const marks = stopMarks(routePoints(stops.length)); let hour = HOURS[0], look = LOOK.sunrise, pose = poseAt(0);
export function setHour(id) {
  hour = HOURS.find((h) => h.id === id); look = LOOK[id]; const i = Math.floor(hour.stop), x = X[i] + ((X[i + 1] ?? X[i]) - X[i]) * (hour.stop - i), night = hue(5, x).x;
  envU.zen.value = hue(0, x); envU.mid.value = hue(1, x); envU.hor.value = hue(2, x); envU.uN.value = night; envU.uK.value = (1 - night) * .95 / (lum(envU.mid.value) * .6 + lum(envU.zen.value) * .4) + night * .9;
  const env = pmrem.fromScene(envScene, 0, .1, 100).texture; for (const m of mine) m.envMap = env;
  exposure.value.set(...look.exposure); glass.emissiveIntensity = look.dial; route.userData.lit.value = look.line; cap.emissiveIntensity = look.stop; glow.material.uniforms.uL.value = look.lamps;
  F.bloom = look.bloom; F.lod = { position: V(hour.middle, 20, 10) }; F.world.jump(marks[i] + ((marks[i + 1] ?? marks[i]) - marks[i]) * (hour.stop - i)); drawn = '';
}

// ---- the pose of one moment
const eye = new THREE.PerspectiveCamera(37, 1.6, 1, 1400), bent = (x, y, z) => { if (!pose.curve) return V(x, y, z); const r = 1 / pose.curve, a = (x - MINI[0]) * pose.curve + pose.turn; return V(MINI[0] + (r + y) * Math.sin(a), (r + y) * Math.cos(a) - r, z); };
const shake = { pixel: [0, 0], lens: [0, 0], sun: [0, 0] }; let focus = 380, aperture = 1, photo = null;
export function photograph(view) { photo = view; } // { near, far, sky: [r, g, b, w], glow }: a slice of the scene in depth, on one flat sky (uPlain), with or without the light that spills over its edges
export function setPose(t) {
  pose = photo ? STRAIGHT : poseAt(t); const d = pose.dive, landed = d >= .93, wide = hour.id === 'sunrise' && d > .3; const cut = !!photo || pose.x > 200; if (drawn !== hour.id + wide + cut) draw(hour, wide, cut); // at 200 it is under the wheel, so nobody sees it come back
  birdsU.uT.value = t; birdsU.uA.value = smooth(4.0, 4.8, t) * (1 - smooth(6.9, 7.4, t)) * .85;
  F.rolled = pose.curve > 0; F.rays = photo ? 0 : 1 + 1.6 * (1 - smooth(.35, .8, d)); F.focus = photo ? PICTURE.far : d < .9 ? 420 : undefined; F.corners = photo ? 0 : 1; if (photo) F.bloom = photo.glow ? look.bloom : 0; skyU.uPlain.value.set(...(photo?.sky ?? [0, 0, 0, 0])); F.post.passes.ao.aoMat.uniforms.uRadius.value = 1.6 + 1.9 * (1 - ease(.4, .95, d));
  front.constant = CUT + 900 * ease(.82, 1, d); back.constant = -BACK + 1400 * ease(.45, .95, d); skyline.visible = landed; hoods.visible = d > .45; film.visible = !landed; skyU.uFade.value = smooth(.62, .90, d);
  for (const o of [...sky, ...stiff]) if (landed) o.layers.enable(0); else o.layers.disableAll();
  const far = Math.hypot(pose.eye[0] - pose.target[0], pose.eye[1] - pose.target[1], pose.eye[2] - 40), mini = Math.hypot(...pose.eye.map((v, i) => v - MINI[i] - (i === 1 ? 1 : 0))); focus = far + (mini - far) * smooth(.15, .6, d); aperture = (photo ? 0 : 1 - smooth(.45, .88, d)) * Math.min(1, focus / 380) ** 2;
  eye.fov = pose.fov; eye.aspect = innerWidth / innerHeight; eye.position.set(...pose.eye); eye.lookAt(...pose.target); eye.updateMatrixWorld(); eye.updateProjectionMatrix(); skyU.uInv.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse); skyU.uEye.value.copy(eye.position); skyU.uRoll.value.set(pose.curve, pose.turn);
}
// what the patched site calls on every frame it draws
F.camera = (camera) => {
  if (pose.dive === 1) { const off = Math.hypot(...pose.eye.map((v, i) => v - camera.position.getComponent(i))); if (hour.id === 'sunrise' && off > .05) throw new Error(`the film lands ${off.toFixed(2)} m away from the site's first shot: correct MINI in timeline.js`); }
  camera.position.set(...pose.eye); camera.lookAt(...pose.target); camera.fov = pose.fov; if (photo) { camera.near = photo.near; camera.far = photo.far; } camera.updateProjectionMatrix();
  const P = camera.projectionMatrix.elements, [ax, ay] = shake.lens.map((v) => v * aperture); P[3] = pose.curve * 1e-4; P[7] = pose.turn * 1e-4; if (photo) P[15] = PICTURE.lift * 1e-4;
  if (ax || ay) { camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; camera.position.add(V(e[0] * ax + e[4] * ay, e[1] * ax + e[5] * ay, e[2] * ax + e[6] * ay)); P[8] -= P[0] * ax / focus; P[9] -= P[5] * ay / focus; }
  P[8] += shake.pixel[0]; P[9] += shake.pixel[1]; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
};
F.light = (toSun, sun) => { // the site's sun stands behind the city; the clock is lit from the front left, and hands back to the site before it lands
  const d = pose.dive, k = 1 - ease(.55, .97, d), up = toSun.y, side = Math.sqrt(1 - up * up), box = 1 - ease(.5, .95, d), c = sun.shadow.camera, quiet = 1 - smooth(.6, .92, d);
  if (k > 0) toSun.lerp(V(-.6223, 0, .7828).multiplyScalar(side).setY(up), k).normalize(); sun.intensity *= 1 + (look.key - 1) * k;
  if (quiet > 0) { const u = V(0, 1, 0).cross(toSun).normalize(), v = toSun.clone().cross(u); toSun.addScaledVector(u, shake.sun[0] * quiet).addScaledVector(v, shake.sun[1] * quiet).normalize(); }
  c.right = 80 + 130 * box; c.left = -c.right; c.top = 56 + 60 * box; c.bottom = -c.top; c.far = 420 + 200 * box; c.updateProjectionMatrix();
  const fog = photo ? 1e4 : 1 + 2.6 * (1 - ease(.35, 1, d)); scene.fog.near *= fog; scene.fog.far *= fog;
  if (d < .9) { const away = (p) => Math.abs(((pose.x - p[0]) % LEN + LEN * 1.5) % LEN - LEN / 2), low = away(SUNRISE) < away(SUNSET) ? SUNRISE : SUNSET; F.sky.uniforms.uSunDir.value.copy(bent(low[0], low[1], -60)).sub(eye.position).normalize(); } // rays leave the film's own sun
};

// ---- one finished frame out of many: time, sub-pixel, lens and sun all move a little between moments, averaged in linear light.
// That is the motion blur, the soft shadows, the depth of field and the smooth edges, all at once.
const size = renderer.getDrawingBufferSize(new THREE.Vector2()), shot = new THREE.FramebufferTexture(size.x, size.y), sum = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, depthBuffer: false }); shot.minFilter = shot.magFilter = THREE.NearestFilter;
const pass = (o) => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: flatUv, ...o }));
const adder = pass({ uniforms: { t: { value: shot }, w: { value: 1 } }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, fragmentShader: 'uniform sampler2D t; uniform float w; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; gl_FragColor = vec4(mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)) * w, w); }' });
const shower = pass({ uniforms: { t: { value: sum.texture } }, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; c = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - .055, step(.0031308, c)); gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.0, 1.0); }' });
const halton = (i, b) => { let f = 1, v = 0; while (i > 0) { f /= b; v += f * (i % b); i = Math.floor(i / b); } return v; }, disc = (angle, r) => [Math.cos(angle) * r, Math.sin(angle) * r];
export function frame(t, n, step) {
  const colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.setRenderTarget(sum); renderer.setClearColor(0, 0); renderer.clear(); renderer.setClearColor(colour, alpha);
  for (let k = 0; k < n; k++) {
    shake.pixel = [(halton(k + 1, 2) - .5) * 2 / size.x, (halton(k + 1, 3) - .5) * 2 / size.y]; shake.lens = disc((k + 1) * 2.39996, Math.sqrt((k + .5) / n) * 1.7); shake.sun = disc(halton(k + 1, 5) * 6.283, Math.sqrt(halton(k + 1, 7)) * .02);
    setPose(t + (k / n - .5) * .5 / 30); step(1000 / 30 / n);
    renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(shot); const auto = renderer.autoClear; renderer.autoClear = false; adder.material.uniforms.w.value = 1 / n; renderer.setRenderTarget(sum); adder.render(renderer); renderer.setRenderTarget(null); if (k === n - 1) shower.render(renderer); renderer.autoClear = auto;
  }
}
export const detailed = () => named('citywide-architecture').children.filter((c) => c.userData.near).length; // blocks of the city already rebuilt at close range
