import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE, atlasLayers, makeAtlasPixels } from '../js/world/building-atlas.js';

const [albedo] = makeAtlasPixels(true), layers = atlasLayers(albedo);
const lum = (d, i) => .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2];

test('a layer is one repeat of its atlas tile, bottom row first', () => {
  assert.deepEqual([layers.width, layers.height, layers.depth], [240, 496, 8]);
  for (const [s, x, y] of [[SURFACE.roof, 0, 0], [SURFACE.trim, 239, 495], [SURFACE.glass, 17, 300]]) {
    const row = (1 - (s >> 2)) * 512 + 503 - y, from = (row * 1024 + (s % 4) * 256 + 8 + x) * 4, to = ((s * 496 + y) * 240 + x) * 4;
    assert.deepEqual([...layers.data.slice(to, to + 4)], [...albedo.slice(from, from + 4)], `surface ${s} at ${x},${y}`);
  }
});

test('a roof seen from far away keeps its own colour: no trim or brick from the tiles beside it', () => {
  // halve the layer until it is a few pixels wide, as the GPU does for a distant roof, wrapping at the edges
  const { width, height } = layers, base = SURFACE.roof * width * height * 4;
  let w = width, h = height, px = Float32Array.from({ length: w * h }, (_, i) => lum(layers.data, base + i * 4));
  const brightest = Math.max(...px);
  while (w > 8) {
    const W = w >> 1, H = h >> 1, next = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) next[y * W + x] = (px[2 * y * w + 2 * x] + px[2 * y * w + 2 * x + 1] + px[(2 * y + 1) * w + 2 * x] + px[(2 * y + 1) * w + 2 * x + 1]) / 4;
    [w, h, px] = [W, H, next];
    assert.ok(Math.max(...px) <= brightest, `${w} px wide: ${Math.max(...px)} against ${brightest}`);
  }
  assert.ok(brightest < 100, `slate stays dark (${brightest})`);
});
