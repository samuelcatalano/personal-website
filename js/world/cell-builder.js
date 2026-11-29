// Main-thread client of city-cell.worker.bundle.js: builds one rollout cell's near geometry off the main thread.
// build() resolves to three BufferGeometry[3] (mass, trim, glass) identical to mergeCell(); it rejects when the worker is
// unavailable or fails, and the caller falls back to the synchronous mergeCell. One request at a time.
import * as THREE from 'three';

const toGeometry = (o) => {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(o.attributes)) g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
  if (o.index) g.setIndex(new THREE.BufferAttribute(o.index, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...o.box[0]), new THREE.Vector3(...o.box[1]));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...o.sphere[0]), o.sphere[1]);
  return g;
};
const plain = (g) => { const s = g.index ? g.toNonIndexed() : g; return Object.fromEntries(Object.entries(s.attributes).map(([k, a]) => [k, { array: a.array, itemSize: a.itemSize, normalized: a.normalized }])); };

export function createCellBuilder(neighbors) {
  let worker = null, job = null, nextId = 0, failed = false;
  const fail = (error) => { failed = true; worker?.terminate(); worker = null; job?.reject(error); job = null; };
  try {
    if (/[?&]cellworker=0\b/.test(location.search)) throw new Error('cell worker disabled'); // kill switch, like ?kits=0
    worker = new Worker(new URL('./city-cell.worker.bundle.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (!job || data.id !== job.id) return;
      const { resolve, reject } = job; job = null;
      if (data.error) reject(new Error(data.error)); else resolve(Object.assign(data.geoms.map(toGeometry), { ms: data.ms }));
    };
    worker.onerror = (e) => { e.preventDefault?.(); fail(new Error('cell worker failed')); };
    worker.onmessageerror = () => fail(new Error('cell worker message error'));
    worker.postMessage({ neighbors });
  } catch (e) { failed = true; worker = null; }
  return {
    get available() { return !failed; },
    get busy() { return !!job; },
    setKit(modules) { // the townhouse kit's geometry, copied once: the worker rebuilds its own Map
      if (!worker) return;
      try { worker.postMessage({ kit: [...modules].map(([name, m]) => [name, { category: m.category, anchor: m.anchor, roles: Object.fromEntries(Object.entries(m.roles).map(([r, list]) => [r, list.map(plain)])) }]) }); } catch (e) { fail(e); }
    },
    setFacade(facade) { // the shop/midrise/office/tower GLB kits (Maps of typed arrays) plus the ids that get them
      if (!worker) return;
      try { worker.postMessage({ facade: { kits: facade.kits, availableIds: [...facade.availableIds] } }); } catch (e) { fail(e); }
    },
    build(cell, level, useKit, facade = false) {
      if (!worker || job) return Promise.reject(new Error('cell worker unavailable'));
      return new Promise((resolve, reject) => { job = { id: ++nextId, resolve, reject }; worker.postMessage({ id: job.id, cell, level, useKit, facade }); });
    },
    dispose() { worker?.terminate(); worker = null; failed = true; job?.reject(new Error('disposed')); job = null; },
  };
}
