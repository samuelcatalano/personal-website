import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { REALISM } from './textures.js';
// Desktop: the statue measured on the owner's photographs (tools/landmarks/wellington/build_hd.py). Phones keep the earlier model.
const HD = REALISM, FILE = HD ? 'assets/processed/landmarks/wellington.hd.glb?v=9' : 'assets/landmarks/wellington.glb?v=sculpt2-lossless1';
// The module owns the cached geometry/materials; worlds own only their cloned roots.
let source;
export function loadWellingtonAsset() {
  return source ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('../../' + FILE, import.meta.url).href)
    .then(g => { if (HD) g.scene.traverse(o => { if (o.isMesh) inRange(o.material); }); return g.scene; }).catch(() => null);
}
// Antialiasing reads a vertex colour at the middle of the pixel. Beside a sliver of a triangle that point lies outside it, the colour shoots
// far past its range (even below zero) and the bloom turns the pixel into a green or blue flash.
function inRange(material) {
  material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= clamp(vColor.rgb, 0.0, 1.0);'); };
  material.customProgramCacheKey = () => 'colour-in-range';
}
export async function upgradeWellington(group, isDisposed, env, pending = loadWellingtonAsset()) {
  const visual = await pending;
  if (!visual || isDisposed()) return;
  const clone = visual.clone(true);
  clone.name = 'wellington-glb';
  clone.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    if (HD && o.material.metalness > 0.5) env?.register(o.material, { k: 0.85, metal: o.material.metalness }); // dark bronze shows its shape only by what it reflects
  });
  group.userData.dispose();
  group.clear().add(clone);
  // Cached resources survive teardown and may be used by another live world.
  group.userData.dispose = () => group.clear();
}
