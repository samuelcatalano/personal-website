import * as THREE from 'three';
import { fxOn } from './fx.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { DOF } from './city-looks.js';
// Always-on "neural look": a hand-written screen-space finish, no options. Three passes, named for the ?perf keys:
// DepthTap (after RenderPass) keeps the scene depth, NeuralLookPass (linear HDR, before bloom) sharpens and adds local
// contrast, bounce, shine and aerial perspective, NeuralFilmPass (display space, last) grades and adds vignette, grain and fringe.
// Without a depth texture (medium tier) the depth-driven parts switch off and only the colour terms run.
// Sharpening adapts like AMD CAS: full strength on low-contrast texture detail, none where the 5-tap cross has a relative contrast above
// SHARP_RC[1] (pixel-scale aliasing that sharpening turned into motion sparkle; measured with tools/qa/look-probe.py MODE=flicker).
const SHARP_ADAPT = fxOn('casadapt'), SHARP_RC = [0.3, 0.8];
const CLARITY_SMOOTH = fxOn('claritysmooth'); // local contrast gain read from the 5-tap mean, not the single pixel (same motion-sparkle reason)
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LOOK_FRAG = `uniform sampler2D tDiffuse, tDepth; uniform vec2 uTexel; uniform vec3 uFog;
uniform float uHasDepth, uNear, uFar, uFogNear, uFogFar, uFocus, uLow, uR, uSharp, uClarity, uBounce, uShine, uWet, uRain, uAerial, uDay, uBloomT;
varying vec2 vUv;
vec3 tex(vec2 o){ return texture2D(tDiffuse, vUv + o * uTexel).rgb; }
float raw(vec2 o){ return texture2D(tDepth, vUv + o * uTexel).x; }
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// extra haze in the middle distance only: the near subject stays clear, and three's linear fog already owns the far end
// (the (1 - fog) factor), so nothing is fogged twice; the sky (cleared depth) gets none
float haze(float d){ float z = lin(d); return (1.0 - step(0.99999, d)) * smoothstep(uFogNear * 0.6, uFogFar, z) * (1.0 - clamp((z - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0)); }
void main(){
  vec4 c4 = texture2D(tDiffuse, vUv); vec3 c = c4.rgb;
  vec3 n = tex(vec2(0.0, 1.0)), s = tex(vec2(0.0, -1.0)), e = tex(vec2(1.0, 0.0)), w = tex(vec2(-1.0, 0.0));
  vec3 mn = min(min(c, n), min(min(s, e), w)), mx = max(max(c, n), max(max(s, e), w)); // CAS's cheap cross range
  float sky = 0.0, edge = 0.0, zc = 1.0, aer = 0.0, coc = 0.0;
  if (uHasDepth > 0.5) {
    float d0 = raw(vec2(0.0)), dn = raw(vec2(0.0, 1.0)), ds = raw(vec2(0.0, -1.0)), de = raw(vec2(1.0, 0.0)), dw = raw(vec2(-1.0, 0.0));
    sky = step(0.99999, d0); zc = lin(d0);
    float rel = max(max(abs(lin(dn) - zc), abs(lin(ds) - zc)), max(abs(lin(de) - zc), abs(lin(dw) - zc))) / zc;
    edge = smoothstep(0.03, 0.12, rel); // silhouettes and creases: no sharpening across them
    aer = (haze(d0) + haze(dn) + haze(ds) + haze(de) + haze(dw)) * 0.2; // averaged: the depth blit is aliased, the colour is MSAA-smooth
    if (uFocus > 0.0) coc = max(1.0 - smoothstep(uFocus * 0.25, uFocus * 0.5, zc), uLow * smoothstep(uFocus * ${DOF.farStart.toFixed(3)}, uFocus * ${DOF.farEnd.toFixed(3)}, zc)); // AOPass blurs these zones; do not re-sharpen them
  }
  // 1) CAS-style sharpening, clamped to the cross range: no overshoot for bloom to turn into halos
  vec3 sh = clamp(c + uSharp * (c - (n + s + e + w) * 0.25), mn, mx);
  ${SHARP_ADAPT ? `float mnL = luma(mn), mxL = luma(mx), rc = (mxL - mnL) / max(mxL, 1e-4); // CAS's adaptivity: pixel-scale high contrast (aliased
  float casAmp = 1.0 - smoothstep(${SHARP_RC[0].toFixed(2)}, ${SHARP_RC[1].toFixed(2)}, rc);     // leaf, mullion and wire edges) is not sharpened, so it does not sparkle in motion` : 'float casAmp = 1.0;'}
  c = mix(c, sh, (1.0 - sky) * (1.0 - edge) * (1.0 - coc) * casAmp);
  // 2) local contrast in log2 luminance against a depth-weighted ring (bilateral: silhouettes do not bleed)
  float L = log2(max(luma(c), 1e-4)), acc = L, wsum = 1.0; vec3 avg = c;
  for (int i = 0; i < 8; i++) {
    float ang = float(i) * 0.7853982 + 0.3926991; vec2 o = vec2(cos(ang), sin(ang)) * uR;
    vec3 ci = tex(o); float wi = uHasDepth > 0.5 ? exp(-abs(lin(raw(o)) - zc) / zc * 20.0) : 1.0;
    acc += log2(max(luma(ci), 1e-4)) * wi; avg += ci * wi; wsum += wi;
  }
  float La = acc / wsum; avg /= wsum;
  // gain 0.87..1.32; the darkening side fades out in deep shadow, which otherwise fell to display black at night
  ${CLARITY_SMOOTH ? 'float Lk = log2(max(luma(c4.rgb + n + s + e + w) * 0.2, 1e-4)); // gain from the 5-tap mean: one-pixel features are not boosted on their own (motion sparkle)' : 'float Lk = L;'}
  float k = max(clamp(uClarity * (Lk - La), -0.2, 0.4), -0.2 * smoothstep(0.01, 0.08, luma(c)));
  c *= mix(1.0, exp2(k), 1.0 - sky);
  // 3) fake bounce: shadows take on their surroundings' hue at almost their own brightness (a pure lift read as haze)
  float Lc = luma(c);
  c = mix(c, Lc * 1.1 * avg / max(luma(avg), 1e-4), uBounce * uDay * (1.0 - smoothstep(0.02, 0.15, Lc)) * (1.0 - sky));
  // 4) shine: highlights already near the bloom threshold (glass, chrome, lamps) gain a bounded lift; rain adds wet glints
  float hl = smoothstep(uBloomT * 0.55, uBloomT * 1.2, Lc);
  float wet = uRain * smoothstep(1.4, 2.6, exp2(L - La)) * smoothstep(0.06, 0.2, Lc) * (1.0 - edge);
  c *= 1.0 + min(0.2, uShine * hl + uWet * wet);
  // 5) aerial perspective toward the live fog colour
  c = mix(c, uFog, aer * uAerial);
  gl_FragColor = vec4(c, c4.a);
}`;
const FILM_FRAG = `uniform sampler2D tDiffuse; uniform float uVig, uCA, uGrain, uSeed, uSat, uContrast, uGamma; uniform vec3 uWarm, uLift, uCool, uHot; uniform vec4 uKeen; varying vec2 vUv;
// restrained display-space grade (the city look, faded to night; city-looks.js): saturation, contrast, then gain (uWarm), lift and gamma
vec3 grade(vec3 c){
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(((mix(vec3(l), c, uSat) - 0.5) * uContrast + 0.5) * uWarm, 0.0, 1.0);
  l = dot(c, vec3(0.2126, 0.7152, 0.0722)); // split toning (1,1,1 by day): shadows lean to uCool, highlights to uHot, at the same luminance
  vec3 toned = c * mix(uCool, uHot, smoothstep(0.12, 0.72, l));
  c = min(toned * l / max(dot(toned, vec3(0.2126, 0.7152, 0.0722)), 1e-4), 1.0);
  return pow(c + uLift * (1.0 - c), vec3(1.0 / uGamma));
}
float white(uvec3 v){ // integer hash: white noise, no diagonal structure to crawl between frames
  uint h = v.x * 1973u + v.y * 9277u + v.z * 26699u; h = (h ^ 61u) ^ (h >> 16); h *= 9u; h ^= h >> 4; h *= 0x27d4eb2du; h ^= h >> 15;
  return float(h) / 4294967295.0;
}
void main(){
  vec2 d = vUv - 0.5; float r2 = dot(d, d) * 2.0; // 0 centre, 1 corners
  vec2 off = d * r2 * uCA * (uKeen.z > 0.0 ? smoothstep(1.0, 1.8, length((vUv - uKeen.xy) / uKeen.zw)) : 1.0); // a face a few pixels wide cannot spare one to the fringe
  vec4 c = texture2D(tDiffuse, vUv);
  vec3 col = vec3(grade(texture2D(tDiffuse, vUv - off).rgb).r, grade(c.rgb).g, grade(texture2D(tDiffuse, vUv + off).rgb).b);
  col *= 1.0 - uVig * smoothstep(0.2, 1.0, r2);
  float l = clamp(dot(col, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  col += (white(uvec3(gl_FragCoord.xy, uSeed)) - 0.5) * uGrain * (0.25 + 3.0 * l * (1.0 - l)); // mostly midtones
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
}`;
const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
class DepthTap extends Pass {
  constructor() { super(); this.needsSwap = false; this.depth = null; }
  render(renderer, writeBuffer, readBuffer) {
    this.depth = readBuffer.depthTexture ?? null; // only the scene target owns depth
  }
}
class NeuralLookPass extends Pass {
  constructor(tap) {
    super();
    this.tap = tap;
    this.uniforms = {
      tDiffuse: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2(1, 1) }, uFog: { value: new THREE.Color() },
      uHasDepth: { value: 0 }, uNear: { value: 1 }, uFar: { value: 1 }, uFogNear: { value: 1 }, uFogFar: { value: 2 }, uFocus: { value: 0 }, uLow: { value: 0 }, uR: { value: 8 },
      uSharp: { value: 0.6 }, uClarity: { value: 0.35 }, uBounce: { value: 0.3 }, uShine: { value: 0.12 }, uWet: { value: 0.18 }, uRain: { value: 0 },
      uAerial: { value: 0 }, uDay: { value: 1 }, uBloomT: { value: 0.95 },
    };
    this.material = mat(LOOK_FRAG, this.uniforms); this.quad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.uniforms, depth = this.tap.enabled ? this.tap.depth : null;
    u.tDepth.value = depth; u.uHasDepth.value = depth ? 1 : 0;
    u.tDiffuse.value = readBuffer.texture; u.uTexel.value.set(1 / readBuffer.width, 1 / readBuffer.height);
    u.uR.value = 8 * Math.max(1, readBuffer.height / 1080);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }
  dispose() { super.dispose(); this.material.dispose(); this.quad.dispose(); }
}
class NeuralFilmPass extends Pass {
  constructor() {
    super();
    this.uniforms = {
      tDiffuse: { value: null }, uVig: { value: 0.16 }, uCA: { value: 0.002 }, uKeen: { value: new THREE.Vector4() } /* centre and half size on screen of what stays free of fringe; 0: nothing */, uGrain: { value: 0.03 }, uSeed: { value: 0 },
      uSat: { value: 1.18 }, uContrast: { value: 1.07 }, uWarm: { value: new THREE.Vector3(1.03, 1.0, 0.95) }, uLift: { value: new THREE.Vector3() }, uCool: { value: new THREE.Vector3(1, 1, 1) }, uHot: { value: new THREE.Vector3(1, 1, 1) }, uGamma: { value: 1 },
    };
    this.material = mat(FILM_FRAG, this.uniforms); this.quad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }
  dispose() { super.dispose(); this.material.dispose(); this.quad.dispose(); }
}
export function createNeuralLook(composer, bloom, camera, { scene, sun } = {}) {
  const tap = new DepthTap(), look = new NeuralLookPass(tap), film = new NeuralFilmPass();
  composer.insertPass(tap, 1);
  composer.insertPass(look, composer.passes.indexOf(bloom));
  composer.addPass(film); // last enabled pass: the composer hands it renderToScreen
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const u = look.uniforms;
  let aerial = 0.15; // peak extra haze around the fog's midpoint; each city look sets its own (city-looks.js)
  return {
    tap, look, film,
    setRain(v) { u.uRain.value = v; },
    setFocus(d, low = 0) { u.uFocus.value = d; u.uLow.value = low; },
    setAerial(a) { aerial = a; },
    update() { // once per frame, before composer.render
      const fog = scene?.fog;
      if (fog) { u.uFog.value.copy(fog.color); u.uFogNear.value = fog.near; u.uFogFar.value = Math.max(fog.far, fog.near + 1); } // fog.color is linear (tone-inverted) like this buffer
      u.uAerial.value = fog ? aerial : 0;
      u.uNear.value = camera.near; u.uFar.value = camera.far;
      u.uDay.value = sun ? Math.min(1, sun.intensity / 2.4) : 1; // same day factor as post.render
      u.uBloomT.value = bloom.threshold;
      film.uniforms.uSeed.value = reduced?.matches ? 0 : Math.floor(performance.now() / 41.7) % 65536; // ~24 Hz grain, frozen under reduced motion
    },
  };
}
