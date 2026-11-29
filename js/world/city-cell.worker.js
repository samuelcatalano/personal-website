// Geometry worker for city-rollout near cells. Bundled by tools/build-cell-worker.mjs (workers do not see the import map).
// Messages in: {neighbors} once, {kit} once the townhouse kit has loaded, {id, cell, level, useKit} per cell.
import * as THREE from 'three';
import { mergeCell, houseGeometries } from './city-rollout.js';
import { buildChunk } from './facade-kit.js';
let neighbors = [], kit = null, facade = null;
const geometry = (d) => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(d)) g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized)); return g; };
const pack = (g) => ({
  index: g.index ? g.index.array : null,
  attributes: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, { array: a.array, itemSize: a.itemSize, normalized: a.normalized }])),
  box: [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()],
  sphere: [g.boundingSphere.center.toArray(), g.boundingSphere.radius],
});
onmessage = ({ data }) => {
  if (data.neighbors) { neighbors = data.neighbors; return; }
  if (data.kit) { kit = new Map(data.kit.map(([name, m]) => [name, { category: m.category, anchor: m.anchor, roles: Object.fromEntries(Object.entries(m.roles).map(([r, list]) => [r, list.map(geometry)])) }])); return; }
  if (data.facade && !data.id) { facade = { kits: data.facade.kits, ids: new Set(data.facade.availableIds) }; return; }
  const started = performance.now(), { id, cell, level = 0, useKit } = data;
  try {
    if (useKit && !kit) throw new Error('kit not loaded in the cell worker');
    const modules = useKit ? kit : null;
    let built;
    if (data.facade) { // the facade-kit factory path of facade-kit.js, on a chunk-shaped stand-in for the main thread's Group
      if (!facade) throw new Error('facade kits not loaded in the cell worker');
      const byId = new Map(cell.plots.map(({ p }) => [p.id, p])), chunk = { position: { x: cell.x, z: cell.z }, userData: { plotIds: cell.plots.map(({ p }) => p.id) } };
      built = buildChunk(chunk, byId, neighbors, facade.kits, facade.ids, (p) => houseGeometries(p, 'townhouse', neighbors, cell, 0, modules));
    } else built = mergeCell(cell, neighbors, level, modules);
    const geoms = built.map(pack);
    postMessage({ id, geoms, ms: performance.now() - started }, [...new Set(geoms.flatMap((g) => [g.index?.buffer, ...Object.values(g.attributes).map((a) => a.array.buffer)].filter(Boolean)))]);
  } catch (e) { postMessage({ id, error: String(e?.message ?? e) }); }
};
