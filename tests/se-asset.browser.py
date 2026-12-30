# browser-harness < tests/se-asset.browser.py (local preview; use a fresh cache-disabled tab; URL env overrides http://localhost:8000/)
# Authored Catedral da Se (tools/landmarks/se): runtime loads only LOD0 (Meshopt + KTX2), one atlas material, envelope, night glow flag, fixed appearance across distances, procedural fallback.
import os, time
URL = os.environ.get('URL', 'http://localhost:8000/')
t = new_tab('about:blank'); activate_tab(t if isinstance(t, str) else t.get('targetId', t))
cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True)
goto_url(URL); wait_for_load()
print(js(r'''(async () => {
  const THREE = await import('three');
  const { loadSeAsset } = await import('/js/world/se-asset.js?t=' + Date.now());
  const check = (v, m) => { if (!v) throw Error(m); };
  const { initGlbLoader } = await import('/js/world/glb-loader.js');
  const r = new THREE.WebGLRenderer(); initGlbLoader(r); // KTX2 needs a renderer
  const lods = await loadSeAsset(); check(lods && lods.length === 1, 'only LOD0 loads (Meshopt + KTX2)');
  const out = [];
  for (const [i, lod] of lods.entries()) {
    const meshes = []; lod.traverse((o) => { if (o.isMesh) meshes.push(o); });
    check(meshes.length === 1, 'one mesh per LOD');
    const m = meshes[0].material, g = meshes[0].geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    check(m.name === 'SeAtlas' && !m.transparent, 'single opaque atlas material');
    check(m.map?.isCompressedTexture && m.aoMap?.isCompressedTexture && m.emissiveMap?.isCompressedTexture, 'KTX2 base colour / ORM / emissive');
    check(m.userData.glow === true, 'night glow registered');
    const b = new THREE.Box3().setFromObject(lod);
    check(b.min.x > -15.95 && b.max.x < 15.95 && b.min.z > -7.45 && b.max.z < 11.05 && b.min.y > -0.05 && b.max.y < 39.45, 'inside the procedural envelope ' + JSON.stringify(b));
    check(b.max.y > 38.5 && b.max.x > 15 && b.max.z > 10, 'fills the envelope (tower crosses, buttresses, stairs)');
    check(tris <= (i ? 4000 : 12000), 'triangle budget LOD' + i);
    check(i || tris > 8000, 'the front carries its carved dressing (archivolts, niches, pinnacles, crockets): ' + tris + ' triangles');
    out.push({ lod: i, tris: Math.round(tris) });
  }
  return JSON.stringify({ pass: true, out });
})()'''))
# integration: procedural group hidden under LOD0, LOD0 stays visible at every distance, fallback on a failed load, ?landmarks=procedural
print(js(r"""(async () => {
  const THREE = await import('three');
  const check = (v, m) => { if (!v) throw Error(m); };
  const { createSe } = await import('/js/world/landmark-geometry.js');
  const mod = await import('/js/world/se-asset.js?u=' + Date.now());
  const group = createSe(100, 0), proc = [...group.children], tracked = [], regs = [];
  const lod = await mod.upgradeSe(group, { isDisposed: () => false, track: (m) => tracked.push(m), env: { register: (m, o) => regs.push([m, o]) } });
  check(lod, 'upgrade returns an updater');
  check(proc.every((c) => !c.visible), 'procedural meshes hidden when the GLB is active');
  const glb = group.children.filter((c) => c.name.startsWith('se-glb-lod')); check(glb.length === 1, 'one LOD root added');
  check(tracked.length === 1 && regs.length === 1 && regs.every(([, o]) => o.metal === 1), 'glow material tracked (sky) and registered with the landmark env');
  const at = (x, y, z) => { lod.update(new THREE.Vector3(x, y, z)); return glb.map((g) => g.visible ? 1 : 0).join(''); };
  // box front edge is z=11 (local), so camera z = 11 + d
  const L = [at(100, 0, 11 + 100), at(100, 0, 11 + 155), at(100, 0, 11 + 200), at(100, 0, 11 + 155), at(100, 0, 11 + 100)];
  check(L.join() === '1,1,1,1,1', 'LOD0 stays visible at every distance: ' + L.join());
  // failed load -> null and the procedural group stays visible
  const realFetch = window.fetch; window.fetch = () => Promise.reject(new Error('offline'));
  let kept;
  try {
    const bad = await import('/js/world/se-asset.js?v=' + Date.now()), g2 = createSe(0, 0);
    kept = (await bad.upgradeSe(g2, { isDisposed: () => false })) === null && g2.children.every((c) => c.visible);
  } finally { window.fetch = realFetch; }
  check(kept, 'procedural fallback stays visible when the GLB fails to load');
  check(mod.seForced() === false, 'not forced by default');
  return JSON.stringify({ pass: true, lod: L });
})()""")) 
goto_url(URL + '?landmarks=procedural'); wait_for_load()
print(js("(async () => (await import('/js/world/se-asset.js?f=' + Date.now())).seForced())()"))
