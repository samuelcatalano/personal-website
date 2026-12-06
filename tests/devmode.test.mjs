import test from 'node:test';
import assert from 'node:assert/strict';
import { frameStats, gpuLabel } from '../js/devmode.js';

test('the developer view summarises raw frame intervals honestly', () => {
  const steady = frameStats(Array(120).fill(1000 / 60), 5);
  assert.equal(steady.fps, 60); assert.equal(steady.status, 'smooth');
  const hitchy = frameStats([...Array(100).fill(1000 / 60), ...Array(20).fill(40)], 5);
  assert.equal(hitchy.status, 'heavy', '1 frame in 6 at 40 ms is over twice the 60 fps budget at p95');
  assert.equal(frameStats(Array(120).fill(25), 5).status, 'steady');
  assert.equal(frameStats(Array(120).fill(8.33), 5).fps, 120);
  assert.equal(frameStats([], 0).status, 'idle', 'nothing drawn yet');
  assert.equal(frameStats(Array(120).fill(16.7), 2000).status, 'idle', 'reduced motion and hidden tabs draw on demand');
});

test('the GPU name drops the ANGLE wrapper and driver noise', () => {
  assert.equal(gpuLabel('ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro, Unspecified Version)'), 'Apple M3 Pro');
  assert.equal(gpuLabel('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 (0x00002484) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'NVIDIA GeForce RTX 3070');
  assert.equal(gpuLabel('Mali-G78'), 'Mali-G78');
  assert.equal(gpuLabel(''), '');
});
