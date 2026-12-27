// Pure pixels of the paving PBR set: no DOM, no three.js, so Node tests can read them.
// One periodic PAVING_SIZE m tile per region, packed into RGBA: slope x, slope z, roughness, albedo multiplier.
// The detail sits at slab scale (tone, polish, settlement): from the follow camera a pixel is about 4 cm, so finer grain is never seen.
export const PAVING_SIZE = 14.4;
export const PAVING_TEXELS = 1024; // per tile side: 1.4 cm a texel
export const PAVING_SLOPE = 0.25; // slope stored at full scale
export const PAVING_LAYERS = [ // slab sizes follow the regional paving in textures.js, rounded to fit the tile
  { name: 'sao-paulo', w: 0.72, d: 0.72, bond: false },
  { name: 'london', w: 0.9, d: 0.6, bond: true },
  { name: 'glasgow', w: 1.2, d: 0.6, bond: true },
  { name: 'ashlar', w: 1.2, d: 0.48, bond: true }, // not a floor: coursed stone blocks for upright faces, d is the course height
];
export const ASHLAR = 3;
const hash = (x, y, k) => { let n = Math.imul(x + 131, 374761393) ^ Math.imul(y + 719, 668265263) ^ Math.imul(k + 17, 1442695041); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
const mod = (x, n) => (x % n + n) % n;
const smooth = (t) => t * t * (3 - 2 * t), clamp01 = (t) => Math.max(0, Math.min(1, t));
// Value noise with `cells` periods across the tile
function noise(u, v, cells, k) {
  const x = u * cells, y = v * cells, ix = Math.floor(x), iy = Math.floor(y), s = smooth(x - ix), t = smooth(y - iy);
  const h = (a, b) => hash(mod(ix + a, cells), mod(iy + b, cells), k);
  return (h(0, 0) * (1 - s) + h(1, 0) * s) * (1 - t) + (h(0, 1) * (1 - s) + h(1, 1) * s) * t;
}
export function makePavingLayer(index, size) {
  const { w, d, bond } = PAVING_LAYERS[index], texel = PAVING_SIZE / size, columns = Math.round(PAVING_SIZE / w), rows = Math.round(PAVING_SIZE / d);
  const height = new Float32Array(size * size), rough = new Float32Array(size * size), albedo = new Float32Array(size * size);
  let mean = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, u = (x + 0.5) / size, v = (y + 0.5) / size;
    const row = Math.floor(v * rows), across = u * columns + (bond && row % 2 ? 0.5 : 0), column = mod(Math.floor(across), columns);
    const lx = (across - Math.floor(across) - 0.5) * w, lz = (v * rows - row - 0.5) * d; // metres from the slab centre
    const edge = Math.min(w / 2 - Math.abs(lx), d / 2 - Math.abs(lz)), joint = 1 - smooth(clamp01((edge - 0.008) / 0.02));
    const r = (k) => hash(column, row, index * 10 + k);
    const stain = noise(u, v, 9, index * 10 + 7) * 0.65 + noise(u, v, 23, index * 10 + 8) * 0.35, grain = noise(u, v, 144, index * 10 + 9) - 0.5;
    const relaid = r(4) > 0.94 ? 1 : 0; // a few newer slabs: lighter, not yet polished
    height[i] = (r(1) - 0.5) * 0.026 * lx + (r(2) - 0.5) * 0.026 * lz - joint * 0.0022 + grain * 0.0007; // settled slabs, recessed joints
    rough[i] = 0.77 + (r(3) - 0.5) * 0.30 + (stain - 0.5) * 0.10 + grain * 0.08 + joint * 0.14 + relaid * 0.08; // trodden stone is smoother than its joints
    // In shade only the albedo shows: joints and slab tone carry the pattern there, stains stay faint or the ground looks smoky.
    albedo[i] = 1 + (r(0) - 0.5) * 0.17 + (stain - 0.5) * 0.05 + grain * 0.07 - joint * 0.42 + relaid * 0.06;
    mean += albedo[i];
  }
  const gain = 0.925 / (mean / albedo.length), out = new Uint8ClampedArray(size * size * 4); // same average brightness as the noise tile it replaces
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, row = y * size;
    const sx = (height[row + mod(x + 1, size)] - height[row + mod(x - 1, size)]) / (2 * texel), sz = (height[mod(y + 1, size) * size + x] - height[mod(y - 1, size) * size + x]) / (2 * texel);
    out[i * 4] = 128 + 127 * sx / PAVING_SLOPE; out[i * 4 + 1] = 128 + 127 * sz / PAVING_SLOPE;
    out[i * 4 + 2] = 255 * Math.max(0.46, Math.min(0.97, rough[i])); out[i * 4 + 3] = 255 * albedo[i] * gain / 1.25;
  }
  return out;
}
// Every layer, back to back, as the texture array wants them.
export function makePavingPixels(size = PAVING_TEXELS) {
  const data = new Uint8Array(size * size * 4 * PAVING_LAYERS.length);
  PAVING_LAYERS.forEach((_, k) => data.set(makePavingLayer(k, size), k * size * size * 4));
  return data;
}
