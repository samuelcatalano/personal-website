import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createParticles, RING, FIELDS } from '../js/world/particles.js';

// Stand-ins for the few three.js classes the module touches: the test follows what reaches the GPU buffer.
class Buffer { constructor(array, stride) { Object.assign(this, { array, stride, ranges: [], version: 0 }); } addUpdateRange(start, count) { this.ranges.push([start, count]); } clearUpdateRanges() { this.ranges.length = 0; } set needsUpdate(v) { if (v) this.version++; } }
class Vector3 { constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); } set(x, y, z) { Object.assign(this, { x, y, z }); return this; } }
class Geometry { constructor() { this.attributes = {}; } setAttribute(k, v) { this.attributes[k] = v; return this; } setIndex() { return this; } dispose() {} }
const THREE = { Vector3, InstancedBufferGeometry: Geometry, InstancedInterleavedBuffer: Buffer, InterleavedBufferAttribute: class { constructor(data, size, offset) { Object.assign(this, { data, size, offset }); } },
  Float32BufferAttribute: class {}, ShaderMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} }, Mesh: class { constructor(g, m) { this.geometry = g; this.material = m; } } };
const make = (o = {}) => { const scene = { items: [], add(m) { this.items.push(m); }, remove() {} }, fx = createParticles(THREE, scene, o); return { fx, buffer: fx.buffer }; };
const frame = (o) => ({ p: { x: 0, y: 0, z: 0 }, h: 0, len: 11, halfW: 1.3, speed: 8, rain: 0, cold: 0, night: 0, wind: { x: 0, z: 0 }, light: { r: 1, g: 1, b: 1 }, ...o });

test('a dry warm drive sends nothing to the GPU', () => {
  const { fx, buffer } = make();
  for (let i = 0; i < 60; i++) fx.update(1 / 60, frame());
  assert.equal(buffer.version, 0);
});

test('wheel spray uploads only the drops born in that frame', () => {
  const { fx, buffer } = make();
  fx.update(1 / 60, frame({ rain: 1 }));
  assert.equal(buffer.version, 1);
  const sent = buffer.ranges.reduce((n, [, count]) => n + count, 0) / FIELDS;
  assert.ok(sent > 0 && sent < 20, `${sent} drops for one frame`);
});

test('phones keep the earlier spray: a quarter of the discs', () => {
  const count = (soft) => { const { fx, buffer } = make({ soft }); for (let i = 0; i < 60; i++) fx.update(1 / 60, frame({ rain: 1 })); return buffer.ranges.reduce((n, [, c]) => n + c, 0) / FIELDS; };
  assert.ok(Math.abs(count(true) / count(false) - 4) < 0.2);
});

test('the ring wraps onto itself and never touches the looping emitters behind it', () => {
  const { fx, buffer } = make({ chimneys: [[5, 9, 3]], fountain: [1, 0, 2] });
  const loops = buffer.array.slice(RING * FIELDS);
  assert.ok(loops.length > 0 && loops.some((v) => v !== 0));
  for (let i = 0; i < 600; i++) {
    fx.update(1 / 30, frame({ rain: 1, cold: 1 }));
    for (const [start, count] of buffer.ranges) assert.ok(start >= 0 && start + count <= RING * FIELDS, `${start}+${count}`);
    buffer.clearUpdateRanges(); // what the renderer does after an upload
  }
  assert.deepEqual(buffer.array.slice(RING * FIELDS), loops);
});

test('smoke leaves from the chimney tops; reduced motion has no particles at all', () => {
  const { buffer } = make({ chimneys: [[5, 9, 3]] });
  const at = RING * FIELDS;
  assert.ok(Math.abs(buffer.array[at] - 5) < .2 && Math.abs(buffer.array[at + 1] - 9) < .01 && Math.abs(buffer.array[at + 2] - 3) < .2);
  assert.equal(make({ reducedMotion: true, chimneys: [[5, 9, 3]] }).fx.points, undefined);
});
