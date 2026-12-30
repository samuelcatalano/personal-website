import * as THREE from 'three';
import { loadGlb } from './glb-loader.js';
import { REALISM, blockMaterial } from './textures.js';
import { PALETTE as P } from './palette.js';
// Authored Tower Bridge (tools/landmarks/towerbridge). Desktop: the bridge measured on the owner's photographs (build_hd.py), one baked atlas (KTX2 colour, ORM, night
// light) and the shared asphalt. Phones keep the earlier model (build_towerbridge.py): LOD0 has one mesh with one primitive per material: the vertex-colour PBR atlas, a night
// light material (windows, walkway glazing, lamps, gilt, strips) two floodlit stone bands and the shared asphalt finish. Same local frame as createTowerBridge (origin =
// river centreline, x across the carriageway, z along the crossing). Same pattern as bigben-asset.js; the procedural group stays as the fallback:
// it is hidden, never removed, so a failed load changes nothing.
const HD = REALISM, GLB_V = HD ? '5' : '18'; // bump when the processed GLBs are regenerated (static hosts cache GLBs aggressively)
const URLS = [`assets/processed/landmarks/towerbridge.${HD ? 'hd' : 'lod0'}.glb?v=` + GLB_V];
export const towerBridgeForced = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('landmarks') === 'procedural';
let pending, roadMaterial;
// Night glow is data-driven: sky.update sets emissive = glowColor * night * glowK for every material marked glow. Only the light and floodlit
// stone materials glow; the atlas (piers, steel, slate, trim, deck) never does.
const GLOW = {
  TowerBridgeLights: { color: '#ffd9a0', k: 2.2 },
  TowerBridgeFloodLow: { color: '#ffb566', k: 0.5 },
  TowerBridgeFloodHigh: { color: '#ffb566', k: 0.18 },
};
export const loadTowerBridgeAsset = () => pending ??= Promise.all(URLS.map((u) => loadGlb(new URL('../../' + u, import.meta.url).href)))
  .then((lods) => {
    for (const lod of lods) lod.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.name === 'TowerBridgeRoad') {
        if (!roadMaterial) { roadMaterial = blockMaterial(P.road); roadMaterial.name = 'TowerBridgeRoad'; }
        o.material.dispose(); o.material = roadMaterial; return;
      }
      const m = o.material;
      if (HD) { // the emissive map holds the floodlit stone, the lit windows and the white lines of the chains
        Object.assign(m.userData, { glow: true, glowColor: new THREE.Color(1, 1, 1), glowK: 1.6 });
        for (const t of [m.map, m.aoMap, m.emissiveMap]) t.anisotropy = 8; // half of its walls are seen at a slant
        return;
      }
      m.color.setRGB(1.05, 1.03, 1); // vertex colours, warmed slightly toward the city's stone
      const g = GLOW[m.name];
      if (g) Object.assign(m.userData, { glow: true, glowColor: new THREE.Color(g.color), glowK: g.k });
    });
    return lods;
  }).catch(() => null);
// Adds the highest-quality mesh under the procedural group, hides the procedural meshes, and returns the scene updater.
export async function upgradeTowerBridge(group, { isDisposed, track, env }) {
  const lods = await loadTowerBridgeAsset();
  if (!lods || isDisposed()) return null;
  const meshes = lods.map((root, i) => {
    const clone = root.clone(true); clone.name = 'towerbridge-glb-lod' + i; clone.visible = i === 0;
    clone.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true; track?.(o.material);
      if (o.material === roadMaterial) return;
      // A full-metal override darkens the approved green; retain the atlas's authored finish.
      env?.register(o.material, { k: 0.85, metal: o.material.name === 'TowerBridgeAtlas' ? o.material.metalness : 1 });
    });
    return clone;
  });
  for (const c of group.children) c.visible = false; // the old procedural light strips and wash sit on the old geometry: the GLB carries the night light now
  group.add(...meshes);
  return { update() {}, piers: HD ? 'hd' : true };
}
