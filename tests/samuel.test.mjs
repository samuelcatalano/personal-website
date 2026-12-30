import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const bytes = readFileSync(new URL('../assets/npc/samuel/samuel.glb', import.meta.url));
const size = bytes.readUInt32LE(12), gltf = JSON.parse(bytes.subarray(20, 20 + size)), bin = bytes.subarray(28 + size);
const TYPES = { 5121: Uint8Array, 5120: Int8Array, 5123: Uint16Array, 5122: Int16Array, 5125: Uint32Array, 5126: Float32Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const read = (i) => { const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], T = TYPES[a.componentType], n = WIDE[a.type], from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? n * T.BYTES_PER_ELEMENT; return Array.from({ length: a.count }, (_, k) => [...new T(bin.buffer.slice(bin.byteOffset + from + k * step, bin.byteOffset + from + k * step + n * T.BYTES_PER_ELEMENT))]); };
const mesh = (name) => { const m = gltf.meshes[gltf.nodes.find((n) => n.name === name && n.mesh !== undefined).mesh]; return { ...m.primitives[0], names: m.extras?.targetNames ?? [] }; };

const context = vm.createContext({ URL, THREE: { Vector3: class {} }, SHADOW: { far: 1 } });
vm.runInContext(readFileSync(new URL('../js/world/samuel.js', import.meta.url), 'utf8').replace(/^import .*;$/gm, '').replace(/^export (const|function|async)/gm, (_, w) => w === 'const' ? 'var' : w).replaceAll('import.meta.url', "'file:///js/world/samuel.js'"), context);

test('Samuel: one skeleton moves clothes and skin, and carries the greeting', () => {
  assert.equal(gltf.skins.length, 1);
  const bones = gltf.skins[0].joints.map((j) => gltf.nodes[j].name);
  for (const b of ['pelvis', 'spine_03', 'neck_01', 'head', ...['l', 'r'].flatMap((s) => [`upperarm_${s}`, `upperarm_twist_${s}`, `lowerarm_twist_${s}`, `hand_${s}`, `index_03_${s}`, `foot_${s}`])]) assert.ok(bones.includes(b), `bone ${b}`);
  assert.deepEqual(gltf.animations.map((a) => a.name).sort(), ['Idle', 'Wave']);
  const wave = gltf.animations.find((a) => a.name === 'Wave'), length = Math.max(...wave.samplers.map((s) => gltf.accessors[s.input].max[0]));
  assert.ok(Math.abs(length - 7.5) < .02, `the greeting is ${length} s; the recorded voice needs 7.5 s`);
  assert.deepEqual(mesh('Cloth').names, ['raise']);
  assert.deepEqual([...mesh('Skin').names].sort(), ['bend', 'blink', 'brows', 'open', 'smile']);
  const [hair] = gltf.materials.filter((m) => m.name === 'Hair'); assert.equal(hair.alphaMode, 'BLEND', 'the loose hairs are a cut-out');
  const eyes = gltf.nodes.find((n) => n.name === 'Samuel').extras.eyes; assert.ok(eyes.length === 2 && eyes.flat().every((x) => x > 0 && x < 1), 'the eyes are marked on the sheet');
});

test('Samuel: stands on the ground at his height, every point held by the skeleton', () => {
  assert.equal(gltf.nodes.find((n) => n.name === 'Samuel').extras.height_m, 1.78);
  let low = 9, high = -9;
  for (const name of ['Cloth', 'Skin', 'Hair']) {
    const { attributes: a } = mesh(name), at = read(a.POSITION), weights = read(a.WEIGHTS_0), scale = gltf.accessors[a.WEIGHTS_0].componentType === 5126 ? 1 : 255;
    for (const [, y] of at) { low = Math.min(low, y); high = Math.max(high, y); }
    assert.ok(at.flat().every(Number.isFinite) && read(a.NORMAL).flat().every(Number.isFinite), `${name} has a broken point`);
    assert.ok(weights.every((w) => Math.abs(w.reduce((x, y) => x + y) / scale - 1) < .02), `${name} has a point no bone holds`);
  }
  assert.ok(Math.abs(low) < .02 && Math.abs(high - 1.78) < .03, `from ${low} to ${high} m`);
});

test('Samuel: a file the closing can afford, with nothing private in it', () => {
  assert.ok(bytes.length < 4.5e6, `${bytes.length} bytes`);
  assert.ok(gltf.images.every((i) => i.mimeType === 'image/webp'));
  assert.doesNotMatch(JSON.stringify(gltf), /\/Users\/|\/private\/|\.jpe?g|\.png|@/);
});

test('Samuel: mouth follows the recording, eyes blink now and then', () => {
  const { mouthAt, blinkAt } = context, mouth = Array.from({ length: 750 }, (_, i) => mouthAt(i / 100));
  assert.ok(mouth.every((x) => x >= 0 && x <= 1) && Math.max(...mouth) > .9);
  assert.ok(mouth.slice(0, 45).every((x) => x === 0) && mouth.slice(450).every((x) => x === 0) && mouthAt(-1) === 0, 'closed before and after the voice');
  const lids = Array.from({ length: 6000 }, (_, i) => blinkAt(i / 100)), blinks = lids.filter((x, i) => x > .5 && !(lids[i - 1] > .5)).length;
  assert.ok(lids.every((x) => x >= 0 && x <= 1) && Math.max(...lids) > .95);
  assert.ok(blinks >= 10 && blinks <= 30, `${blinks} blinks in a minute`);
});
