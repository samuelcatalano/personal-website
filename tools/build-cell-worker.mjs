// Bundles js/world/city-cell.worker.js into js/world/city-cell.worker.bundle.js (committed; GitHub Pages serves it as-is).
// Workers ignore the page import map, so: core 'three' stays an external import of the same CDN URL the map points at,
// the one addon the geometry path needs (BufferGeometryUtils) is fetched from that same pinned CDN and bundled with its
// bare 'three' import rewritten, and glb-loader (GLTF/KTX2, main thread only) is replaced by a stub.
// Usage: node tools/build-cell-worker.mjs   (needs network once; tests/city-cell-worker.test.mjs fails when the bundle drifts)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(readFileSync(join(root, 'index.html'), 'utf8'))[1]).imports;
const cdn = (id) => map[id] ?? Object.entries(map).filter(([k]) => k.endsWith('/') && id.startsWith(k)).map(([k, v]) => v + id.slice(k.length))[0];
const ADDONS = new Set(['three/addons/utils/BufferGeometryUtils.js']);
const plugin = {
  name: 'cell-worker',
  resolveId(id) {
    if (id === 'three') return { id: cdn('three'), external: true };
    if (ADDONS.has(id)) return `\0cdn:${id}`;
    if (id.startsWith('three/')) throw new Error(`cell worker cannot use ${id}: add it to ADDONS in tools/build-cell-worker.mjs`);
    if (/glb-loader\.js$/.test(id)) return '\0glb-stub';
  },
  async load(id) {
    if (id === '\0glb-stub') return 'export const loadGlb = () => Promise.reject(new Error("no GLB loading in the cell worker")); export const initGlbLoader = () => {}; export const isGlbLoaderReady = () => false;';
    if (!id.startsWith('\0cdn:')) return;
    const res = await fetch(cdn(id.slice(5)));
    if (!res.ok) throw new Error(`fetch ${id} failed: ${res.status}`);
    return (await res.text()).replace(/from\s+['"]three['"]/g, `from '${cdn('three')}'`);
  },
};
const bundle = await rolldown({ input: join(root, 'js/world/city-cell.worker.js'), plugins: [plugin] });
await bundle.write({ file: join(root, 'js/world/city-cell.worker.bundle.js'), format: 'esm' });
console.log('wrote js/world/city-cell.worker.bundle.js');
