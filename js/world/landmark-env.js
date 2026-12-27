import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { DAY, NIGHT, SUN_DIR } from './sky.js';
import { REALISM } from './textures.js';
import { fxOn } from './fx.js';
// Image-based light that follows the journey: one prefiltered map (PMREM layout) holding the sky the visitor sees now, the city around it
// and the ground bounce. No texture download, and never a PMREM per frame: filtering is linear, so the shape of each ingredient is filtered
// ONCE at startup (two maps, one ingredient per colour channel) and a single full-screen draw mixes them with the current colours, only when
// those change. Every material keeps pointing at the same texture, so nothing swaps, pops or relinks.
// Only registered materials use it at full weight; the rest of the city gets it at CITY_ENV (scene.js).
const LIVE = REALISM && fxOn('liveenv'); // off (phones, ?fx=-liveenv): the previous look, a plain dome in fixed day and night colours
// Stylised, low-saturation sky: a pure blue dome tints stone and slate cold. Glossy coats undo it in their shader (UNMUTE_GLSL).
const BEIGE = new THREE.Color(0xd9cfbf), MUTE = 0.55, MUTE_GAIN = 0.8;
const mute = (c, out) => out.copy(c).lerp(BEIGE, MUTE).multiplyScalar(MUTE_GAIN);
// Clamped to display white, which drops the sun's disc: a coat gets the sun from the key light, and that one knows about shadows.
export const UNMUTE_GLSL = (c) => `clamp((${c} * ${(1 / MUTE_GAIN).toFixed(4)} - vec3(${BEIGE.toArray().map((v) => (v * MUTE).toFixed(4))})) * ${(1 / (1 - MUTE)).toFixed(4)}, 0.0, 1.0)`;
const GROUND = { day: new THREE.Color(0xb59a74).multiplyScalar(0.55), night: new THREE.Color(0x1c2230).multiplyScalar(0.5) };
const MOON = new THREE.Color(0xaec4ff).multiplyScalar(LIVE ? 0.25 : 0.63);
const SUN_GAIN = LIVE ? 1.2 : 5; // only the glow around the sun: now that it stands where the key light does, a full disc would count the sun twice and glint in the shade
const WINDOW = new THREE.Color(1.6, 1.12, 0.62);
const CITY_GAIN = 1.12; // the buildings cover part of the sky: keeps the average light within about 5% of the plain dome
const level = (zen, hor) => [zen, hor].reduce((sum, c) => sum + c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, 0);
// Ingredient weights by direction. Map 0: zenith, horizon, ground. Map 1: sun or moon disc, building walls, lit windows.
// Buildings: azimuth columns with their own height, so roofs, bonnets and rounded panels reflect a broken skyline instead of a bare gradient.
const BASIS = `uniform vec3 sunDir; uniform float uPart, uCity; varying vec3 d;
  float h1(float n){ return fract(sin(n * 91.7 + 3.1) * 43758.5453); }
  void main(){ vec3 r = normalize(d); float h = r.y;
    float s = smoothstep(0.0, 0.6, h), below = 1.0 - smoothstep(-0.15, 0.0, h);
    float col = (atan(r.z, r.x) / 6.2831853 + 0.5) * 38.0, id = floor(col), a = h1(id);
    float wall = uCity * step(h, mix(0.05, 0.46, a * a)) * (1.0 - below);
    vec3 dome = vec3(s, 1.0 - s, 0.0) * (1.0 - below) * (1.0 - wall) + vec3(0.0, 0.2, 0.8) * below;
    dome.b *= mix(1.0, mix(0.7, 1.12, smoothstep(-0.95, -0.2, h)), uCity); // asphalt under the vehicle, paler pavements further out
    float floorId = floor(h * 70.0), pane = step(0.35, fract(h * 70.0)) * step(0.3, fract(col * 5.0));
    float lit = step(0.62, h1(id * 7.0 + floorId * 3.0 + floor(col * 5.0)));
    gl_FragColor = vec4(uPart < 0.5 ? dome : vec3(pow(max(dot(r, sunDir), 0.0), 40.0) * (1.0 - wall), wall * mix(0.62, 1.2, h1(id + 57.0)) * (1.0 - 0.35 * pane), wall * pane * lit), 1.0); }`;
const MIX = `uniform sampler2D tDome, tCity; uniform vec3 uZen, uHor, uGround, uDisc, uWall, uWindow; varying vec2 vUv;
  void main(){ vec3 a = texture2D(tDome, vUv).rgb, b = texture2D(tCity, vUv).rgb;
    gl_FragColor = vec4(a.r * uZen + a.g * uHor + a.b * uGround + b.r * uDisc + b.g * uWall + b.b * uWindow, 1.0); }`;
export function createLandmarkEnv(renderer) {
  const color = () => ({ value: new THREE.Color() });
  const u = { tDome: { value: null }, tCity: { value: null }, uZen: color(), uHor: color(), uGround: color(), uDisc: color(), uWall: color(), uWindow: color() };
  const material = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: MIX, depthTest: false, depthWrite: false });
  const quad = new FullScreenQuad(material), rotation = new THREE.Euler(), haze = new THREE.Color();
  let basis = [], target = null, drawn = null;
  const draw = () => { // also after a lost GPU context: these maps live only in video memory
    basis.forEach((t) => t.dispose());
    const pm = new THREE.PMREMGenerator(renderer);
    basis = [0, 1].map((part) => {
      const scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, uniforms: { sunDir: { value: SUN_DIR }, uPart: { value: part }, uCity: { value: LIVE ? 1 : 0 } },
        vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: BASIS,
      }));
      scene.add(mesh);
      const map = pm.fromScene(scene, 0.03);
      mesh.geometry.dispose(); mesh.material.dispose();
      return map;
    });
    pm.dispose();
    [u.tDome.value, u.tCity.value] = basis.map((t) => t.texture);
    if (!target) { // the PMREM layout is just a 2D texture with this mapping (three r169 PMREMGenerator._createRenderTarget)
      target = new THREE.WebGLRenderTarget(basis[0].width, basis[0].height, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
      target.texture.mapping = basis[0].texture.mapping; target.texture.name = 'live-sky-env';
    }
    drawn = null;
  };
  const levels = [DAY, NIGHT].map((set) => level(mute(set.zen, new THREE.Color()), mute(set.hor, new THREE.Color())));
  const inputs = [u.uZen, u.uHor, u.uGround, u.uDisc, u.uWall, u.uWindow].map((x) => x.value);
  const compose = () => {
    const now = inputs.flatMap((c) => [c.r, c.g, c.b]);
    if (drawn && now.every((v, i) => Math.abs(v - drawn[i]) < 0.002)) return;
    drawn = now;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target); quad.render(renderer); renderer.setRenderTarget(previous);
  };
  // sky: { zen, hor, light } as authored (on-screen colours, linear), clear 0..1 (sun not hidden by cloud), sunDir (towards the key light)
  const mix = (night, lit, sky) => {
    // The journey changes the hue of this light, not its strength: the approved day and night levels stay (owner call 2026-12-27).
    mute(sky.zen, u.uZen.value); mute(sky.hor, u.uHor.value);
    const gain = LIVE ? CITY_GAIN * (levels[0] + (levels[1] - levels[0]) * night) / level(u.uZen.value, u.uHor.value) : 1;
    u.uZen.value.multiplyScalar(gain); u.uHor.value.multiplyScalar(gain);
    u.uGround.value.lerpColors(GROUND.day, GROUND.night, night).multiplyScalar(LIVE ? CITY_GAIN : 1);
    u.uDisc.value.copy(sky.light).multiplyScalar(SUN_GAIN).lerp(MOON, night).multiplyScalar(sky.clear);
    u.uWall.value.copy(u.uGround.value).multiplyScalar(0.9).add(haze.copy(u.uHor.value).multiplyScalar(0.36 + 0.2 * night)); // facades: part haze, part sunlit stone
    u.uWindow.value.copy(WINDOW).multiplyScalar(lit);
    compose();
  };
  draw();
  mix(0, 0, { zen: DAY.zen, hor: DAY.hor, light: DAY.light, clear: 1 });
  const fixed = { zen: new THREE.Color(), hor: new THREE.Color(), light: DAY.light, clear: 1 };
  const mats = []; let strength = 1, disposed = false;
  const apply = (m) => { m.envMapIntensity = m.userData.envK * strength; };
  return {
    get map() { return target.texture; }, rotation, // rotation turns the bright lobe to the key light's azimuth: share it wherever the map is used
    restore() { draw(); compose(); },
    dispose() { if (disposed) return; disposed = true; basis.forEach((t) => t.dispose()); target.dispose(); quad.dispose(); material.dispose(); mats.length = 0; },
    // k = envMapIntensity at full day, metal = the authored metalness (loaders tone it down for materials with nothing to reflect)
    register(m, { k = 1, metal = null } = {}) { m.userData.envK = k; if (metal !== null) m.metalness = metal; m.envMap = target.texture; m.envMapRotation = rotation; mats.push(m); apply(m); m.needsUpdate = true; },
    update(night, lit, sky) { // lit: how far the windows are on, 0..1
      if (LIVE) { mix(night, lit, sky); rotation.y = Math.atan2(SUN_DIR.z, SUN_DIR.x) - Math.atan2(sky.sunDir.z, sky.sunDir.x); }
      else mix(night, 0, { ...fixed, zen: fixed.zen.lerpColors(DAY.zen, NIGHT.zen, night), hor: fixed.hor.lerpColors(DAY.hor, NIGHT.hor, night) });
      strength = 1 - 0.4 * night;
      for (const m of mats) apply(m);
    },
  };
}
