# browser-harness < tests/towerbridge-asset.browser.py (local preview; use a fresh cache-disabled tab; URL env override: BASE, default http://localhost:8000)
# Authored Tower Bridge for desktop (tools/landmarks/towerbridge/build_hd.py): one baked atlas plus the shared road material, the proportions of the owner's
# photographs, triangle budget, envelope, night glow, one model at all distances, procedural fallback hidden when the GLB is active and untouched when it fails to load.
import os
BASE = os.environ.get('BASE', 'http://localhost:8000')
t = new_tab('about:blank'); activate_tab(t if isinstance(t, str) else t.get('targetId', t))
cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True); cdp('Network.setBypassServiceWorker', bypass=True)
goto_url(BASE + '/'); wait_for_load()
print(js(r'''(async () => {
  const THREE = await import('three');
  const { PALETTE: P } = await import('/js/world/palette.js');
  const { blockMaterial } = await import('/js/world/textures.js');
  const referenceRoad = blockMaterial(P.road);
  const { loadTowerBridgeAsset, upgradeTowerBridge } = await import('/js/world/towerbridge-asset.js?t=' + Date.now());
  const { createTowerBridge } = await import('/js/world/landmark-geometry.js');
  const check = (v, m) => { if (!v) throw Error(m); };
  const { initGlbLoader } = await import('/js/world/glb-loader.js');
  const r = new THREE.WebGLRenderer(); initGlbLoader(r); // KTX2 needs a renderer
  const lods = await loadTowerBridgeAsset(); check(lods && lods.length === 1, 'only the highest-quality model loads (Meshopt + KTX2)');
    const out = [];
  for (const [i, lod] of lods.entries()) {
    const meshes = []; lod.traverse((o) => { if (o.isMesh) meshes.push(o); });
    check(meshes.length === 2, 'one atlas mesh and the shared asphalt');
    const m = meshes.find((x) => x.material.name === 'TowerBridgeAtlas')?.material, tris = meshes.reduce((n, x) => n + (x.geometry.index ? x.geometry.index.count : x.geometry.attributes.position.count) / 3, 0);
    check(m && !m.transparent && m.map?.isCompressedTexture && m.aoMap?.isCompressedTexture && m.emissiveMap?.isCompressedTexture, 'opaque atlas: KTX2 base colour / ORM / emissive');
    check(m.userData.glow === true && m.userData.glowK > 0, 'night light registered');
    const road=meshes.find(x=>x.material.name==='TowerBridgeRoad');
    check(road && road.material.color.equals(referenceRoad.color) && road.material.map===referenceRoad.map && road.material.roughness===referenceRoad.roughness && road.material.metalness===referenceRoad.metalness && road.material.customProgramCacheKey()===referenceRoad.customProgramCacheKey(), 'same asphalt colour, texture and day/night shader as city roads');
    const b = new THREE.Box3().setFromObject(lod);
    check(b.min.x >= -9.5 && b.max.x <= 9.5 && b.min.z >= -29.41 && b.max.z <= 29.41 && b.min.y > -1.06 && b.max.y <= 32.01, 'inside the ground kept free for the bridge ' + JSON.stringify(b));
    check(b.max.y > 30.9 && b.max.z > 28.5, 'full bridge: towers to 31 m, side spans reach the shore gateways');
    check(tris <= 12000, 'triangle budget ' + tris);
    // Outline of the owner's photographs (2026-12-30), as shares of the height from the road to the top of the gilded crown.
    const points = []; for (const x of meshes) { const pos = x.geometry.attributes.position; for (let j = 0; j < pos.count; j++) points.push(new THREE.Vector3().fromBufferAttribute(pos, j).applyMatrix4(x.matrixWorld)); }
    const ROAD = 5.2, whole = b.max.y - ROAD, up = (list, f) => (f(...list.map((q) => q.y)) - ROAD) / whole, near = (z) => Math.abs(Math.abs(z) - 14.6) < 3.4;
    const share = { turrets: [up(points.filter((q) => near(q.z) && Math.abs(q.x) > 2.9), Math.max), 0.88], walkwayFloor: [up(points.filter((q) => Math.abs(q.z) < 9 && q.y > 12), Math.min), 0.49], gateway: [up(points.filter((q) => Math.abs(q.z) > 25.7), Math.max), 0.35] };
    const pier = points.filter((q) => near(q.z) && q.y < 2 && q.y > -0.2).reduce((w, q) => Math.max(w, Math.abs(q.x)), 0) / whole; share.pierHalfLength = [pier, 0.31];
    const wrong = Object.entries(share).filter(([, [is, photo]]) => Math.abs(is / photo - 1) > 0.1).map(([k, [is, photo]]) => `${k} ${is.toFixed(3)}, photo ${photo}`);
    check(!wrong.length, 'outline of the photographs: ' + wrong.join('; '));
    out.push({ lod: i, tris: Math.round(tris), share: Object.fromEntries(Object.entries(share).map(([k, v]) => [k, +v[0].toFixed(3)])) });
  }
  referenceRoad.dispose();
  // Highest-quality model stays visible; procedural fallback is hidden
  const group = createTowerBridge(100, -45); // the real landmark group: origin = river centreline
  const procKids = [...group.children]; check(procKids.length > 0, 'procedural child present');
  let authoredMetal;lods[0].traverse(o=>{if(o.material?.name==='TowerBridgeAtlas')authoredMetal=o.material.metalness});
  const api = await upgradeTowerBridge(group, { isDisposed: () => false, track: () => {}, env: {register(m,{metal}){if(metal!=null)m.metalness=metal}} }); check(api, 'upgrade returns an updater');
  lods.forEach(root=>root.traverse(o=>{if(o.material?.name==='TowerBridgeAtlas')check(o.material.metalness===authoredMetal,'runtime environment must preserve authored roof metalness')}));
  const glb = group.children.filter((c) => c.name.startsWith('towerbridge-glb-lod')); check(glb.length === 1, 'only the highest-quality GLB is added');
  const procMass = procKids.filter((c) => /(mass|trim|glass)$/.test(c.name));
  const procLights = procKids.filter((c) => /(lightsWarm|lightsCool|wash)$/.test(c.name));
  check(procMass.length >= 1 && procMass.every((c) => !c.visible), 'procedural structure hidden while GLB active');
  check(procLights.length >= 1 && procLights.every((c) => !c.visible), 'old night-light overlays hidden: they sit on the old geometry, the GLB carries the night light');
  const at = (z) => api.update(new THREE.Vector3(100, 5, -45 + z));
  at(0); check(glb[0].visible, 'near keeps the highest-quality model');
  at(29.4 + 175); check(glb[0].visible, 'far keeps the highest-quality model');
  return JSON.stringify({ pass: true, out });
})()'''))
# fallback: block the GLBs, a fresh module instance must leave the procedural group visible
cdp('Network.setBlockedURLs', urls=['*towerbridge.hd.glb*', '*towerbridge.lod0.glb*'])
print(js(r'''(async () => {
  const THREE = await import('three');
  const { upgradeTowerBridge } = await import('/js/world/towerbridge-asset.js?fallback=' + Date.now());
  const { createTowerBridge } = await import('/js/world/landmark-geometry.js');
  const group = createTowerBridge(0, 0), kids = [...group.children];
  const api = await upgradeTowerBridge(group, { isDisposed: () => false, track: () => {}, env: null });
  if (api !== null || group.children.length !== kids.length || !kids.every((c) => c.visible)) throw Error('fallback must leave the procedural bridge untouched');
  return JSON.stringify({ fallback: 'ok' });
})()'''))
cdp('Network.setBlockedURLs', urls=[])
