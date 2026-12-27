// Where fallen leaves lie: one patch per tree, on the surface under its crown. Pure, so Node can test it (leaf-litter.js draws them).
const TINTS = {
  sp: [0xf0c234, 0xe3b93a, 0xb9a548], // ipe petals and dry leaves
  london: [0xc48d3f, 0xa9672f, 0xcfa74e], country: [0xb98a45, 0x9c7a3c, 0xa9672f], glasgow: [0xb5602c, 0xc98a35, 0x8f4a28],
};
const rnd = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); }; // as authored-trees.js
const RING = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]);
export const LEAF_REACH = 0.45; // the drawn leaves end here, as a share of the quad's side (leaf-litter.js)
// groundAt(x, z, fallback) -> height of the paving or lawn there (spatial-mask.js createPavementHeight); 0 = carriageway or nothing
export function litterSpots(trees, groundAt, regionOf) {
  return trees.map(({ x, z, crown, base = 0.1 }) => {
    const tints = TINTS[regionOf?.(x, z)] ?? TINTS.london, cx = x + (rnd(x, z, 52) - 0.5) * 0.5, cz = z + (rnd(x, z, 53) - 0.5) * 0.5;
    const around = (size) => RING.map(([i, j]) => groundAt(cx + i * size * LEAF_REACH, cz + j * size * LEAF_REACH, 0));
    let size = crown * (1.1 + rnd(x, z, 51) * 0.35);
    if (base <= 0.3) while (size > 0.5 && around(size).some((h) => h === 0)) size *= 0.85; // the road stays clear: a kerbside tree gets a smaller patch
    const floor = base > 0.3 ? base : Math.max(groundAt(cx, cz, 0), ...around(size));
    return { x: cx, y: Math.max(floor, 0.02) + 0.014, z: cz, size, yaw: rnd(x, z, 54) * Math.PI * 2, tint: tints[Math.floor(rnd(x, z, 55) * tints.length)] };
  });
}
