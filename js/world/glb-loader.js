import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { trackLoad } from './load-progress.js';
// Shared loader for pipeline GLBs (tools/pipeline): Meshopt geometry + KTX2/Basis textures. KTX2 needs the renderer to pick a GPU format,
// so scene.js calls initGlbLoader(renderer) once; GLBs without KTX2 textures load fine either way.
let renderer, ktx2, decoderInitialized = false;
export const initGlbLoader = (r) => {
  renderer = r;
  if (!decoderInitialized) {
    decoderInitialized = true;
    // One shared worker also leaves the synchronous decoder intact if worker creation is blocked.
    try { MeshoptDecoder.useWorkers(1); } catch { /* main-thread decoding remains available */ }
  }
};
export const isGlbLoaderReady = () => Boolean(renderer);
// The Basis transcoder ships with the pinned three build; resolve it through the importmap so the version never drifts.
const transcoderPath = () => new URL('./', import.meta.resolve('three/addons/libs/basis/basis_transcoder.js')).href;
const textures = () => ktx2 ??= new KTX2Loader().setTranscoderPath(transcoderPath()).detectSupport(renderer);
// The pedestrian pack: a plain binary (crowd-pack.js reads it) and one compressed texture array.
export async function loadCrowdFiles(url, textureUrl) {
  const [buffer, map] = await Promise.all([
    trackLoad(url, fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.arrayBuffer(); })),
    trackLoad(textureUrl, textures().loadAsync(textureUrl)), MeshoptDecoder.ready]);
  return { buffer, map, decoder: MeshoptDecoder };
}
export function loadGlb(url) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if (renderer) loader.setKTX2Loader(textures());
  return trackLoad(url, loader.loadAsync(url).then((g) => g.scene));
}
