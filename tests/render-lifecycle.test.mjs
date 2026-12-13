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

test('landmark environment releases temporary scenes and both targets once', () => {
  const resources = [];
  class Resource { constructor() { this.disposals = 0; resources.push(this); } dispose() { this.disposals++; } }
  class Color { clone() { return this; } lerp() { return this; } multiplyScalar() { return this; } }
  class Scene { constructor() { this.children = []; } add(mesh) { this.mesh = mesh; this.children.push(mesh); } }
  class PMREMGenerator extends Resource { fromScene(scene) { assert.ok(scene.mesh); const target = new Resource(); target.texture = {}; return target; } }
  class Mesh { constructor(geometry, material) { Object.assign(this, { geometry, material }); } }
  const sky = { zen: new Color(), hor: new Color() };
  const c = load('landmark-env', { THREE: { Color, Scene, PMREMGenerator, Mesh, SphereGeometry: Resource, ShaderMaterial: Resource }, DAY: sky, NIGHT: sky, SUN_DIR: {} });
  const env = c.createLandmarkEnv({});
  assert.deepEqual(resources.map(r => r.disposals), [1, 1, 1, 0, 1, 1, 0]);
  env.dispose(); env.dispose();
  assert.deepEqual(resources.map(r => r.disposals), [1, 1, 1, 1, 1, 1, 1]);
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
  const THREE = { Vector2, Vector3, WebGLRenderTarget: Target, DepthTexture: class {}, HalfFloatType: 1, ShaderMaterial: class { dispose() {} }, Color };
  const { createNeuralLook } = load('neural-look', { THREE, Pass, FullScreenQuad, DOF, fxOn });
  const c = load('post', { NIGHT_GRADE, createLensDrops: () => ({ pass: new Pass(), setSize() {}, update() {}, dispose() {} }), THREE, EffectComposer: Composer, Pass, FullScreenQuad, RenderPass: Pass, AOPass: Pass, ShaderPass, UnrealBloomPass: Pass, OutputPass: Pass, URLSearchParams, createNeuralLook,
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
