import test from 'node:test';
import assert from 'node:assert/strict';
import { makePavingLayer, PAVING_LAYERS, PAVING_SIZE, ASHLAR } from '../js/world/paving-pixels.js';

// Channels: R/G = ground slope along world x/z (128 = flat), B = roughness, A = albedo multiplier (255 = 1.25).
const N = 256;
const stats = (data, channel) => {
  let sum = 0, min = 255, max = 0;
  for (let i = channel; i < data.length; i += 4) { sum += data[i]; min = Math.min(min, data[i]); max = Math.max(max, data[i]); }
  return { mean: sum / (data.length / 4), min, max };
};

for (const [k, layer] of PAVING_LAYERS.entries()) {
  const data = makePavingLayer(k, N);
  test(`paving layer ${layer.name}: whole slabs fit the tile`, () => {
    assert.ok(Number.isInteger(+(PAVING_SIZE / layer.w).toFixed(6)) && Number.isInteger(+(PAVING_SIZE / layer.d).toFixed(6)));
    if (layer.bond) assert.equal(Math.round(PAVING_SIZE / layer.d) % 2, 0, 'a staggered bond needs an even row count to wrap');
  });
  test(`paving layer ${layer.name}: flat on average, matte, and as bright as the old paving`, () => {
    for (const channel of [0, 1]) assert.ok(Math.abs(stats(data, channel).mean - 128) < 1.5, 'slopes cancel out: no overall tilt');
    const rough = stats(data, 2), albedo = stats(data, 3);
    assert.ok(rough.min >= 0.45 * 255 && rough.max <= 0.98 * 255 && rough.max - rough.min > 40, JSON.stringify(rough));
    assert.ok(Math.abs(albedo.mean / 255 * 1.25 - 0.925) < 0.02, String(albedo.mean / 255 * 1.25)); // the 1 m noise tile it replaces averages 0.925
  });
  test(`paving layer ${layer.name}: wraps without a seam`, () => {
    const step = (a, b) => { let s = 0; for (let y = 0; y < N; y++) s += Math.abs(data[(y * N + a) * 4 + 2] - data[(y * N + b) * 4 + 2]); return s / N; };
    let inner = 0; for (let x = 0; x < N - 1; x++) inner = Math.max(inner, step(x, x + 1));
    assert.ok(step(N - 1, 0) <= inner, 'the edge column differs no more than an ordinary joint');
  });
}
test('wall blocks are their own layer, coursed like masonry', () => {
  const { name, w, d, bond } = PAVING_LAYERS[ASHLAR];
  assert.equal(name, 'ashlar'); assert.ok(bond && w > d, 'long blocks, staggered');
});
