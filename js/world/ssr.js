import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { fxOn } from './fx.js';
// Screen-space reflections for flat, upward-facing surfaces (the river, rain puddles): the city already on screen is
// mirrored in them, beyond the landmark-only planar mirror. (Facade glass was tried with depth-rebuilt normals: its rays
// mostly leave the bottom of the screen, so the gain over the analytic CITY reflection was not visible; dropped.) No extra scene render: materials flag reflectivity in the
// colour target's alpha (-weight) while RenderPass draws, and the pass reuses the depth NeuralLook's DepthTap holds.
// Traced at half resolution over a nearly calm surface, smeared upright as rough water does, then shaken by ripples at full size.
// The trace alone used to carry the ripples: one ray a pixel, tilted in patches of 1 to 4 m, hit a wall here and the sky beside it, so the river
// was cut into hard-edged blotches and the lamps in the puddles into squares (?fx=-smear restores that). Off switch: __qaPost.passes.ssr.enabled.
const SMEAR = fxOn('smear');
const gate = { value: 0 }; // 1 only inside RenderPass: the water and puddle mirrors render the same materials and must keep alpha 1
// Chain a reflectivity flag onto a material, as negative alpha (half-float target): cutout leaves and blended glazes write
// 0..1 alpha and must never read as mirrors; an MSAA edge that averages in a dry neighbour turns positive and drops out.
// `weight` is a GLSL float expression valid at the end of the material's main(); the reflecting plane faces straight up.
export function markReflective(material, weight) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey;
  const defaultKey = key === THREE.Material.prototype.customProgramCacheKey ? before.toString() : null; // the default key is the hook's source
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    shader.uniforms.uSsrGate = gate;
    const fs = shader.fragmentShader, end = fs.lastIndexOf('}');
    shader.fragmentShader = 'uniform float uSsrGate;\n' + fs.slice(0, end) + `float ssrW = clamp(${weight}, 0.0, 0.95);\nif (uSsrGate > 0.5 && ssrW > 0.001) gl_FragColor.a = -ssrW; // dry pixels keep their alpha\n}`;
  };
  material.customProgramCacheKey = function () { return (defaultKey ?? key.call(this)) + '|ssr'; };
  material.needsUpdate = true;
}
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// Both the reflected hit and the direct view see the shafts of light before the reflection mix.
const RAYS = `uniform sampler2D tRays; uniform bool uHasRays;
vec3 raysAt(vec2 uv){ return uHasRays ? texture2D(tRays, uv).rgb : vec3(0.0); }`;
const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + 1.0), f.x), f.y); }`;
const TRACE = `${RAYS}
uniform sampler2D tDiffuse, tDepth; uniform mat4 uProj, uInvProj, uCamWorld, uView; uniform float uNear, uFar, uTime;
varying vec2 vUv;
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
${NOISE}
void main(){
  float d = texture2D(tDepth, vUv).x;
  if (texture2D(tDiffuse, vUv).a > -0.01 || d > 0.99999) { gl_FragColor = vec4(0.0); return; }
  vec4 pv = uInvProj * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0); vec3 P = pv.xyz / pv.w;
  vec3 W = (uCamWorld * vec4(P, 1.0)).xyz;
  // swell: a slow world-anchored tilt, so the mirror breaks into vertical streaks instead of a glass sheet
  vec2 g = vec2(n2(W.xz * vec2(0.25, 0.9) + vec2(uTime * 0.35, 0.0)), n2(W.zx * vec2(0.9, 0.25) - vec2(0.0, uTime * 0.27))) - 0.5;
  vec3 N = normalize(mat3(uView) * normalize(vec3(g.x * ${SMEAR ? '0.03' : '0.09'}, 1.0, g.y * ${SMEAR ? '0.03' : '0.09'})));
  vec3 R = reflect(normalize(P), N);
  float t = 0.6, prev = 0.0; vec2 uv = vUv; bool hit = false;
  for (int i = 0; i < 30; i++) {
    vec3 Q = P + R * t;
    if (-Q.z < uNear) break;
    vec4 c = uProj * vec4(Q, 1.0); uv = c.xy / c.w * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
    float sd = texture2D(tDepth, uv).x, dz = -Q.z - lin(sd);
    if (dz > 0.0 && dz < max(0.8, (t - prev) * 2.5) && sd < 0.99999) { hit = true; break; }
    prev = t; t = t * 1.22 + 0.35;
  }
  if (!hit) { gl_FragColor = vec4(0.0); return; }
  float lo = prev, hi = t; // bisect the last step
  for (int j = 0; j < 5; j++) {
    float m = 0.5 * (lo + hi); vec3 Q = P + R * m; vec4 c = uProj * vec4(Q, 1.0); vec2 u2 = c.xy / c.w * 0.5 + 0.5;
    if (-Q.z > lin(texture2D(tDepth, u2).x)) { hi = m; uv = u2; } else lo = m;
  }
  vec2 e = smoothstep(0.0, 0.06, uv) * smoothstep(0.0, 0.06, 1.0 - uv);
  float conf = e.x * e.y * (1.0 - smoothstep(uFar * 0.25, uFar * 0.42, -P.z)); // AOPass's depth-precision limit
  gl_FragColor = vec4(${SMEAR ? 'min(texture2D(tDiffuse, uv).rgb + raysAt(uv), vec3(5.0))' : '(texture2D(tDiffuse, uv).rgb + raysAt(uv))'} * conf, conf);
}`;
// Colour is premultiplied by its confidence, so misses and the banks thin the smear out instead of darkening it.
const BLUR = `uniform sampler2D tDiffuse, tRefl; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  if (texture2D(tDiffuse, vUv).a > -0.01) { gl_FragColor = vec4(0.0); return; }
  vec4 sum = vec4(0.0); float n = 0.0;
  for (int i = -7; i <= 7; i++) { float f = float(i), k = exp(-f * f * 0.05); sum += (texture2D(tRefl, vUv + uTexel * vec2(0.6, f * 1.7)) + texture2D(tRefl, vUv + uTexel * vec2(-0.6, f * 1.7))) * k; n += 2.0 * k; }
  gl_FragColor = sum / n;
}`;
const COMPOSE = `${RAYS}
uniform sampler2D tDiffuse, tRefl, tDepth; uniform mat4 uInvProj, uCamWorld; uniform float uStrength, uTime; varying vec2 vUv;
${NOISE}
void main(){
  vec4 c = texture2D(tDiffuse, vUv); float w = clamp(-c.a * uStrength, 0.0, 1.0);
  c.rgb += raysAt(vUv);
${SMEAR ? `  if (w > 0.0) { // two crossing trains of ripples shake the smeared image and catch a little light; the finer one calms down before its crests alias
    vec4 pv = uInvProj * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0); vec3 P = pv.xyz / pv.w; vec2 W = (uCamWorld * vec4(P, 1.0)).xz;
    float near = 1.0 - smoothstep(60.0, 220.0, -P.z);
    vec2 s = vec2(n2(W * vec2(0.8, 1.9) + vec2(uTime * 0.5, uTime * 0.15)), n2(W.yx * vec2(1.7, 0.7) + vec2(9.0 - uTime * 0.3, uTime * 0.4))) - 0.5
      + (vec2(n2(W * vec2(2.1, 4.6) - vec2(uTime * 0.7, 3.0)), n2(W.yx * vec2(4.1, 2.3) + vec2(uTime * 0.6, 5.0))) - 0.5) * 0.6 * near;
    vec4 r = texture2D(tRefl, vUv + s * vec2(0.005, 0.016) * (0.4 + 0.6 * near));
    if (r.a < 0.02) r = texture2D(tRefl, vUv); // the shaken sample left the water
    c.rgb = mix(c.rgb, r.rgb / max(r.a, 1e-3), r.a * w) * (1.0 + s.y * 0.2 * near * w);
  }` : '  if (w > 0.0) { vec4 r = texture2D(tRefl, vUv); c.rgb = mix(c.rgb, r.rgb / max(r.a, 1e-3), r.a * w); }'}
  gl_FragColor = vec4(c.rgb, 1.0);
}`;
const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
class SSRPass extends Pass {
  constructor(tap, camera, rays) {
    super();
    this.tap = tap; this.camera = camera; this.rays = rays;
    this.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.refl = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.u = { tDiffuse: { value: null }, tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uNear: { value: 1 }, uFar: { value: 1 }, uTime: { value: 0 } };
    const light = { tRays: { value: rays.rays.texture }, uHasRays: { value: false } };
    Object.assign(this.u, light);
    this.trace = new FullScreenQuad(mat(TRACE, this.u));
    if (SMEAR) {
      this.soft = this.refl.clone();
      this.blur = new FullScreenQuad(mat(BLUR, { tDiffuse: this.u.tDiffuse, tRefl: { value: this.refl.texture }, uTexel: { value: new THREE.Vector2() } }));
    }
    const { tDepth, uInvProj, uCamWorld, uTime } = this.u;
    this.compose = new FullScreenQuad(mat(COMPOSE, { ...light, tDepth, uInvProj, uCamWorld, uTime, tDiffuse: { value: null }, tRefl: { value: (this.soft ?? this.refl).texture }, uStrength: { value: 1 } }));
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.u, cam = this.camera, depth = this.tap.enabled ? this.tap.depth : null;
    u.uHasRays.value = this.rays.enabled;
    const w = Math.max(1, readBuffer.width >> 1), h = Math.max(1, readBuffer.height >> 1);
    if (this.refl.width !== w || this.refl.height !== h) { this.refl.setSize(w, h); this.soft?.setSize(w, h); this.blur?.material.uniforms.uTexel.value.set(1 / w, 1 / h); }
    this.compose.material.uniforms.uStrength.value = depth ? 1 : 0;
    if (depth) {
      u.tDiffuse.value = readBuffer.texture; u.tDepth.value = depth;
      u.uProj.value.copy(cam.projectionMatrix); u.uInvProj.value.copy(cam.projectionMatrixInverse);
      u.uCamWorld.value.copy(cam.matrixWorld); u.uView.value.copy(cam.matrixWorldInverse);
      u.uNear.value = cam.near; u.uFar.value = cam.far;
      u.uTime.value = this.reduced?.matches ? 0 : performance.now() / 1000;
      renderer.setRenderTarget(this.refl); this.trace.render(renderer);
      if (this.blur) { renderer.setRenderTarget(this.soft); this.blur.render(renderer); }
    }
    this.compose.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.compose.render(renderer);
  }
  dispose() { super.dispose(); this.refl.dispose(); this.soft?.dispose(); this.blur?.dispose(); this.blur?.material.dispose(); this.trace.dispose(); this.compose.dispose(); this.trace.material.dispose(); this.compose.material.dispose(); }
}
// Inserted right before NeuralLook (after AO and sun rays), so reflected highlights still reach bloom.
export function createSSR(composer, neural, camera, rays) {
  const pass = new SSRPass(neural.tap, camera, rays), scenePass = composer.passes[0], draw = scenePass.render.bind(scenePass);
  scenePass.render = (...args) => { gate.value = pass.enabled ? 1 : 0; draw(...args); gate.value = 0; };
  composer.insertPass(pass, composer.passes.indexOf(neural.look));
  return pass;
}
