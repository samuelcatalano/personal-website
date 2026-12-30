import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fxOn } from '../js/world/fx.js';
import { DOF, NIGHT_GRADE } from '../js/world/city-looks.js';

function load(file, globals) {
  const source = readFileSync(new URL(`../js/world/${file}.js`, import.meta.url), 'utf8')
    .replace(/^import .*;.*$/gm, '').replace(/^export /gm, '');
  const context = vm.createContext(globals);
  vm.runInContext(source, context);
  return context;
}

test('sky environment filters its basis once, recomposes only when the sky changes, and releases every target once', () => {
  const resources = [], draws = [];
  class Resource { constructor() { this.disposals = 0; resources.push(this); } dispose() { this.disposals++; } }
  class Color {
    constructor(r = 0, g = r, b = r) { this.set(r, g, b); }
    set(r, g = r, b = r) { if (r instanceof Color) return this.copy(r); if (g === r && r > 1) [r, g, b] = [r >> 16, r >> 8 & 255, r & 255].map(v => v / 255); Object.assign(this, { r, g, b }); return this; }
    clone() { return new Color().copy(this); }
    copy(c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }
    lerp(c, t) { for (const k of 'rgb') this[k] += (c[k] - this[k]) * t; return this; }
    lerpColors(a, c, t) { return this.copy(a).lerp(c, t); }
    multiplyScalar(k) { for (const c of 'rgb') this[c] *= k; return this; }
    add(c) { for (const x of 'rgb') this[x] += c[x]; return this; }
  }
  class Scene { constructor() { this.children = []; } add(mesh) { this.mesh = mesh; this.children.push(mesh); } }
  class PMREMGenerator extends Resource { fromScene(scene) { assert.ok(scene.mesh); return Object.assign(new Resource(), { width: 768, height: 1024, texture: {} }); } }
  class WebGLRenderTarget extends Resource { constructor(width, height) { super(); Object.assign(this, { width, height, texture: {} }); } }
  class Mesh { constructor(geometry, material) { Object.assign(this, { geometry, material }); } }
  class ShaderMaterial extends Resource { constructor(o) { super(); this.uniforms = o.uniforms; } }
  class FullScreenQuad extends Resource { constructor(material) { super(); this.material = material; } render() { draws.push(1); } }
  class Euler { constructor() { this.y = 0; } }
  const sky = { zen: new Color(.2, .4, .8), hor: new Color(.5, .7, .9), light: new Color(1, .9, .7) };
  const c = load('landmark-env', { THREE: { Color, Euler, Scene, PMREMGenerator, WebGLRenderTarget, Mesh, SphereGeometry: Resource, ShaderMaterial }, FullScreenQuad, REALISM: true, fxOn, DAY: sky, NIGHT: sky, SUN_DIR: { x: 1, y: .3, z: 0 } });
  const env = c.createLandmarkEnv({ getRenderTarget: () => null, setRenderTarget() {} });
  const live = (zen, clear = 1) => ({ zen, hor: sky.hor, light: sky.light, clear, sunDir: { x: 0, y: .3, z: 1 } });
  const map = env.map, material = { userData: {} };
  env.register(material, { k: .5 });
  assert.equal(material.envMap, map); assert.equal(material.envMapRotation, env.rotation);
  env.update(0, 0, live(sky.zen));
  const settled = draws.length;
  env.update(0, 0, live(sky.zen));
  assert.equal(draws.length, settled, 'an unchanged sky costs nothing');
  env.update(0, 0, live(new Color(.9, .5, .3)));
  assert.equal(draws.length, settled + 1, 'a new sky is one draw');
  assert.equal(env.map, map, 'same texture: no material has to swap maps');
  assert.equal(material.envMapIntensity, .5);
  env.update(1, 1, live(sky.zen));
  assert.ok(Math.abs(material.envMapIntensity - .3) < 1e-9, 'night keeps 60% of the day strength');
  assert.ok(Math.abs(env.rotation.y + Math.PI / 2) < 1e-9, 'the bright lobe turns with the key light'); // three looks the map up at azimuth + rotation.y: key at 90 deg, map lobe at 0
  env.dispose(); env.dispose();
  assert.ok(resources.every(r => r.disposals === 1), JSON.stringify(resources.map(r => [r.constructor.name, r.disposals])));
});

test('postprocessing releases each pass and composer once', () => {
  const passes = [];
  class Pass { constructor() { this.disposals = 0; passes.push(this); } dispose() { this.disposals++; } }
  class ShaderPass extends Pass { constructor(shader) { super(); this.uniforms = shader.uniforms; } }
  class Composer { constructor(_renderer, target) { this.targets = [target, new Target()]; this.passes = []; this.disposals = 0; Composer.instance = this; } addPass(pass) { this.passes.push(pass); } insertPass(pass, i) { this.passes.splice(i, 0, pass); } dispose() { this.disposals++; this.targets.forEach(target => target.dispose()); } }
  class Target { dispose() { this.disposals = (this.disposals ?? 0) + 1; } }
  class Vector2 { constructor(x = 1, y = 1) { Object.assign(this, { x, y }); } set() { return this; } }
  class Vector3 {}
  class Color { copy() { return this; } }
  const FullScreenQuad = class { dispose() {} render() {} };
  const THREE = { Vector2, Vector3, Vector4: class {}, WebGLRenderTarget: Target, DepthTexture: class {}, HalfFloatType: 1, ShaderMaterial: class { dispose() {} }, Color };
  const { createNeuralLook } = load('neural-look', { THREE, Pass, FullScreenQuad, DOF, fxOn });
  const c = load('post', { NIGHT_GRADE, REALISM: true, fxOn, createLensDrops: () => ({ pass: new Pass(), setSize() {}, update() {}, dispose() {} }), THREE, EffectComposer: Composer, Pass, FullScreenQuad, RenderPass: Pass, AOPass: Pass, ShaderPass, UnrealBloomPass: Pass, OutputPass: Pass, URLSearchParams, createNeuralLook,
    createSSR: (composer, neural) => { const p = new Pass(); composer.insertPass(p, composer.passes.indexOf(neural.look)); return p; } });
  const post = c.createPost({ getSize: () => new Vector2(), getPixelRatio: () => 1 }, {}, {});
  // depth tap right after the scene render, HDR look just before bloom, film grain last (it takes renderToScreen)
  const list = Composer.instance.passes, { tap, look, film } = post.passes.neural;
  assert.equal(list[1], tap);
  assert.equal(list.indexOf(look), list.indexOf(post.passes.bloom) - 1);
  assert.equal(list.at(-1), film);
  assert.equal(list[list.indexOf(look) - 1], post.passes.ssr); // reflections land before the look pass and bloom
  // the display-space grade lives inside the film pass: no extra full-screen pass of its own
  assert.ok(!list.some(p => p instanceof ShaderPass));
  assert.deepEqual(['uSat', 'uContrast', 'uWarm'].filter(k => k in film.uniforms), ['uSat', 'uContrast', 'uWarm']);
  assert.deepEqual([tap, look, film].map(p => p.constructor.name), ['DepthTap', 'NeuralLookPass', 'NeuralFilmPass']); // ?perf keys
  post.dispose(); post.dispose();
  assert.equal(Composer.instance.sceneTarget.disposals, 1);
  assert.equal(Composer.instance.disposals, 1);
  assert.ok(Composer.instance.targets.every(target => target.disposals === 1));
  assert.ok(passes.every(pass => pass.disposals === 1));
});
