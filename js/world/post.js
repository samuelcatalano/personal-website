import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { AOPass } from './ao-pass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createLensDrops } from './lens-drops.js';
import { createNeuralLook } from './neural-look.js';
import { createSSR } from './ssr.js';
import { NIGHT_GRADE } from './city-looks.js';
import { REALISM } from './textures.js';
import { fxOn } from './fx.js';
// Lamps, globes and headlights are several times brighter than display white (HDR), so the bloom has real light to spread. What follows only
// acts while the street lights are on: bloom fades in above its threshold instead of switching on at it (no halo that pops as a lamp moves),
// and the sun rays fade out, or every lamp would throw streaks away from the sun. ?fx=-hdr restores the previous night.
const HDR = REALISM && fxOn('hdr') ? 1 : 0;
const SunRays = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uStrength: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uStrength; varying vec2 vUv;
void main(){
vec4 base = texture2D(tDiffuse, vUv);
vec2 step = (uSun - vUv) / 40.0 * 0.6;
vec2 p = vUv; vec3 acc = vec3(0.0); float w = 1.0;
for (int i = 0; i < 40; i++) {
p += step;
vec3 c = texture2D(tDiffuse, p).rgb;
acc += smoothstep(2.2, 3.5, dot(c, vec3(0.333))) * c * w;
w *= 0.96;
}
gl_FragColor = vec4(base.rgb + acc / 40.0 * uStrength, base.a);
}`,
};
// Sun rays at half resolution: the 40-tap radial blur is low-frequency, so it runs into a half-size target and is added back at full size.
// Only the sky may emit: a glint on a car roof or a white bus roof is as bright as the sun, and its 40 copies printed a dotted line down the
// road (?fx=-raymask restores that). Reads the scene depth DepthTap holds, as the reflections do.
const RAY_MASK = fxOn('raymask');
const RAYS_ONLY = `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uStrength; varying vec2 vUv;
${RAY_MASK ? 'uniform sampler2D tDepth; uniform bool uHasDepth;' : ''}
void main(){
vec2 step = (uSun - vUv) / 40.0 * 0.6;
vec2 p = vUv; vec3 acc = vec3(0.0); float w = 1.0;
for (int i = 0; i < 40; i++) {
p += step;
vec3 c = texture2D(tDiffuse, p).rgb;
acc += smoothstep(2.2, 3.5, dot(c, vec3(0.333))) * c * w${RAY_MASK ? ' * float(!uHasDepth || texture2D(tDepth, p).x > 0.99999)' : ''};
w *= 0.96;
}
gl_FragColor = vec4(acc / 40.0 * uStrength, 1.0);
}`;
const RAYS_ADD = `uniform sampler2D tDiffuse; uniform sampler2D tRays; varying vec2 vUv;
void main(){ vec4 base = texture2D(tDiffuse, vUv); gl_FragColor = vec4(base.rgb + texture2D(tRays, vUv).rgb, base.a); }`;
class SunRaysHalf extends Pass {
  constructor() {
    super();
    this.uniforms = { tDiffuse: { value: null }, tDepth: { value: null }, uHasDepth: { value: false }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uStrength: { value: 0 } };
    this.tap = null; // the depth tap, handed over once it exists
    this.rays = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.raysQuad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SunRays.vertexShader, fragmentShader: RAYS_ONLY }));
    this.addQuad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, tRays: { value: this.rays.texture } }, vertexShader: SunRays.vertexShader, fragmentShader: RAYS_ADD }));
  }
  render(renderer, writeBuffer, readBuffer) {
    const w = Math.max(1, readBuffer.width >> 1), h = Math.max(1, readBuffer.height >> 1);
    if (this.rays.width !== w || this.rays.height !== h) this.rays.setSize(w, h);
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tDepth.value = this.tap?.depth ?? null; this.uniforms.uHasDepth.value = !!this.tap?.depth;
    renderer.setRenderTarget(this.rays);
    renderer.clear(); this.raysQuad.render(renderer);
    if (!this.needsSwap) return; // SSR adds the rays in its own composite. Keep this fallback for the SSR-off probe.
    this.addQuad.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.addQuad.render(renderer);
  }
  dispose() { super.dispose(); this.rays.dispose(); this.raysQuad.dispose(); this.addQuad.dispose(); }
}
// RenderPass draws into readBuffer. After the first effect consumes the resolved
// scene, alternate only the two colour buffers so scene depth stays intact.
class SceneComposer extends EffectComposer {
  constructor(renderer, sceneTarget) {
    super(renderer, new THREE.WebGLRenderTarget(sceneTarget.width, sceneTarget.height, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.sceneTarget = sceneTarget;
  }
  render(dt) {
    this.readBuffer = this.sceneTarget;
    this.writeBuffer = this.renderTarget1;
    super.render(dt);
  }
  swapBuffers() {
    if (this.readBuffer === this.sceneTarget) this.readBuffer = this.renderTarget2;
    super.swapBuffers();
  }
  setSize(w, h) {
    super.setSize(w, h);
    this.sceneTarget.setSize(this.renderTarget1.width, this.renderTarget1.height);
  }
  dispose() { this.sceneTarget.dispose(); super.dispose(); }
}
export function createPost(renderer, scene, camera, { tier = 'high', sun, sunDir } = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  // Keep edge coverage when desktop drops to medium; only the heavy passes should lose detail.
  const pr = renderer.getPixelRatio(), msaa = t => t === 'high' || globalThis.matchMedia?.('(min-width: 768px)').matches ? 4 : 0;
  const sceneTarget = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples: msaa(tier), depthTexture: tier === 'high' ? new THREE.DepthTexture(size.x * pr, size.y * pr) : null });
  const composer = new SceneComposer(renderer, sceneTarget);
  composer.addPass(new RenderPass(scene, camera));
  const heavy = [];
  let rays = null;
  if (tier === 'high') { // ponytail: medium never builds heavy passes
    rays = new SunRaysHalf();
    if (typeof location === 'undefined' || new URLSearchParams(location.search).get('ao') !== '0') heavy.push(new AOPass(camera)); // ?ao=0 kill switch
    heavy.push(rays);
    heavy.forEach((p) => composer.addPass(p));
  }
  const bloom = new UnrealBloomPass(size, 0.10, 0.2, 0.95); // strength 0.10 (was 0.15): threshold 0.95 kept, so only emissive above it blooms
  composer.addPass(bloom);
  const lens = createLensDrops(renderer); // water beads on the lens, only while it rains
  lens.setSize(size.x * pr, size.y * pr);
  composer.addPass(lens.pass);
  composer.addPass(new OutputPass());
  const neural = createNeuralLook(composer, bloom, camera, { scene, sun }); // always on: depth tap, HDR look before bloom, grade and film last
  const ssr = tier === 'high' ? createSSR(composer, neural, camera, rays) : null; // river and puddle reflections of the on-screen city
  if (rays) rays.tap = neural.tap;
  if (REALISM && fxOn('fringe')) neural.film.uniforms.uCA.value = 0.0007; // a third of the colour fringe: at 0.002 the frame's edges, where the closing character stands, showed rainbow outlines
  const grade = neural.film.uniforms; // the display-space grade runs inside the film pass
  const v = new THREE.Vector3();
  let disposed = false, lights = 0; // how far the street and window lights are on, 0..1 (dusk looks included)
  const post = {
    tier,
    composer, // read by the ?perf timing hook
    dispose() { if (disposed) return; disposed = true; lens.dispose(); composer.passes.forEach((pass) => pass.dispose()); composer.dispose(); },
    passes: { ao: heavy.find((p) => p instanceof AOPass) ?? null, rays, bloom, neural, ssr }, // read by the QA probes (?qa)
    setSize(w, h) { post.setTier(post.tier); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); const r = renderer.getPixelRatio(); lens.setSize(w * r, h * r); },
    setRain(v) { lens.update(v); neural.setRain(v); },
    setFocus(d, low = 0) { post.passes.ao?.setFocus(d, low); neural.setFocus(post.passes.ao ? d : 0, low); }, // no AO, no depth of field to protect; low: 0..1 low-shot gate for the background blur
    setLook(m, night) { // the city look's display grade, faded to the night grade by the theme toggle
      const g = (k) => m[k] + (NIGHT_GRADE[k] - m[k]) * night;
      grade.uSat.value = g('sat'); grade.uContrast.value = g('contrast'); grade.uGamma.value = g('gamma');
      grade.uVig.value = g('vig'); grade.uGrain.value = g('grain');
      for (let i = 0; i < 3; i++) {
        grade.uWarm.value.setComponent(i, m.gain[i] + (NIGHT_GRADE.gain[i] - m.gain[i]) * night);
        grade.uLift.value.setComponent(i, m.lift[i] + (NIGHT_GRADE.lift[i] - m.lift[i]) * night);
        grade.uCool.value.setComponent(i, 1 + (NIGHT_GRADE.cool[i] - 1) * night);
        grade.uHot.value.setComponent(i, 1 + (NIGHT_GRADE.hot[i] - 1) * night);
      }
      neural.setAerial(m.aerial);
      lights = night + (1 - night) * (m.lit ?? 0);
    },
    setTier(t) {
      post.tier = t;
      heavy.forEach((p) => { p.enabled = t === 'high'; });
      const samples = msaa(t);
      if (sceneTarget.samples !== samples) { sceneTarget.samples = samples; sceneTarget.dispose(); }
    },
    render(dt) {
      if (rays && post.tier === 'high' && sun) {
        (sunDir ? v.copy(sunDir) : v.copy(sun.position).sub(sun.target.position).normalize()).multiplyScalar(500).add(camera.position).project(camera); // rays radiate from the visible sun disc
        rays.uniforms.uSun.value.set(v.x / 2 + 0.5, v.y / 2 + 0.5);
        rays.uniforms.uStrength.value = v.z < 1 ? 0.2 * Math.min(1, sun.intensity / 2.4) * (1 - HDR * lights) : 0;
      }
      if (rays) {
        rays.enabled = post.tier === 'high' && rays.uniforms.uStrength.value > 0;
        rays.needsSwap = !ssr.enabled;
      }
      const day = sun ? Math.min(1, sun.intensity / 2.4) : 1; // ponytail: key intensity approximates daylight (overcast reads dimmer); the grade itself comes from setLook
      bloom.strength = 0.10 + 0.10 * (1 - day); // night halo on lamps and lit windows; day keeps the restrained 0.10
      // night: lamps and lit panes reach the threshold and the halo spreads wider; day stays at 0.95 and 0.2
      bloom.threshold = 0.95 - 0.18 * (1 - day); bloom.radius = 0.2 + 0.15 * (1 - day);
      bloom.strength += (0.24 - bloom.strength) * lights; bloom.radius += (0.5 - bloom.radius) * lights; // lamps and lit windows glow as they come on; no change while they are off
      if (bloom.highPassUniforms) bloom.highPassUniforms.smoothWidth.value = 0.01 + 0.35 * HDR * lights;
      neural.update();
      composer.render(dt);
    },
  };
  return post;
}
