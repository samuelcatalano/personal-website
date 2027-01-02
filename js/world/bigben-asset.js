import * as THREE from 'three';
import { loadGlb } from './glb-loader.js';
import { REALISM } from './textures.js';
import { hangDials } from './bigben-dial.js';
import { WESTMINSTER_STONE, finishLocal, westminsterSkyline } from './landmark-finish.js';
// Authored Big Ben + Westminster river front (tools/landmarks/bigben): one mesh / one atlas material (KTX2 baseColor + ORM + emissive).
// The procedural group from landmark-geometry.js stays as the fallback: it is hidden, never removed, so a failed load changes nothing.
const HD = REALISM, GLB_V = HD ? '4' : '9'; // desktop: the tower measured on the owner's photographs, with its own dials (tools/landmarks/bigben/tower.py); phones keep the earlier bake. Bump when the processed GLBs are regenerated (static hosts cache GLBs aggressively)
// Only LOD0 is shipped to the scene: LOD1 (3.3k vs 11.6k tris, 540 KB) saved ~8k triangles but its atlas read ~12% brighter and popped in just past Tower Bridge at night. bigben.lod1.glb stays on disk, unused.
const URLS = [`assets/processed/landmarks/bigben.${HD ? 'hd' : 'lod0'}.glb?v=` + GLB_V];
export const bigBenForced = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('landmarks') === 'procedural';
let pending;
export const loadBigBenAsset = () => pending ??= Promise.all(URLS.map((u) => loadGlb(new URL('../../' + u, import.meta.url).href)))
  .then((lods) => { // night glow: sky.update drives emissive = glowColor * night * glowK (the emissive texture holds the lit windows and the faint stone flood)
    for (const lod of lods) lod.traverse((o) => { if (o.isMesh) { const m = o.material; if (HD) { m.color.setRGB(1, 1, 1); for (const t of [m.map, m.aoMap, m.emissiveMap]) t.anisotropy = 8; /* its east side is seen at a slant */ } else m.color.setRGB(1.3, 1.26, 1.18); /* baked albedo reads darker than the city's sandstone */ m.userData.glow = true; m.userData.glowColor = new THREE.Color(1, 1, 1); m.userData.glowK = 1.6;
      // Round 4 / batch B: real floodlights sit below and fade with height, so the lit tower no longer reads as one evenly gold column:
      // +30% at the base, -22% at the spire (clock faces stay clearly lit). Shader math only; day is unaffected (emissive is 0 by day).
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFloodY;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFloodY = (modelMatrix * vec4(transformed, 1.0)).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFloodY;')
          .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * (1.0 + 0.30 * (1.0 - smoothstep(0.0, 16.0, vFloodY)) - 0.22 * smoothstep(14.0, 32.0, vFloodY));');
        if (HD) { finishLocal(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFin; varying vec3 vFinN;').replace('#include <color_fragment>', '#include <color_fragment>\n' + WESTMINSTER_STONE); } // blind tracery on the river front
      };
      m.customProgramCacheKey = () => 'bigben-flood-gradient-2' + HD; } });
    return lods;
  }).catch(() => null);
// Adds the LOD meshes under the procedural group (same local frame), hides the procedural meshes, returns { update() } (kept for the scene loop; nothing to swap).
export async function upgradeBigBen(group, { isDisposed, track, env, faces }) {
  const lods = await loadBigBenAsset();
  if (!lods || isDisposed()) return null;
  const meshes = lods.map((root, i) => {
    const clone = root.clone(true); clone.name = 'bigben-glb-lod' + i; clone.visible = i === 0;
    clone.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; track?.(o.material); env?.register(o.material, { k: 0.85, metal: 1 }); /* procedural sky env: real gold metalness (landmark-env.js) */ } });
    return clone;
  });
  for (const c of [...group.children]) c.visible = false;
  group.add(...meshes);
  if (HD) { const crown = westminsterSkyline(); track?.(crown.material); env?.register(crown.material, { k: 0.85, metal: 0 }); group.add(crown); }
  if (HD && faces) hangDials(faces, group.position); // the photographed clock hangs lower and is smaller than the fallback's
  return { update() {} };
}
