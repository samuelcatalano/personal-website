# browser-harness < tests/bigben-asset.browser.py (local preview; use a fresh cache-disabled tab)
# Authored Big Ben (tools/landmarks/bigben): loads the LOD0 GLB (LOD1 is no longer loaded) (Meshopt + KTX2), one atlas material, envelope, night glow flag, procedural fallback hidden.
import time
t = new_tab('about:blank'); activate_tab(t if isinstance(t, str) else t.get('targetId', t))
cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True)
goto_url('http://localhost:8000/'); wait_for_load()
print(js(r'''(async () => {
  const THREE = await import('three');
  const { loadBigBenAsset } = await import('/js/world/bigben-asset.js?t=' + Date.now());
  const check = (v, m) => { if (!v) throw Error(m); };
  const { initGlbLoader } = await import('/js/world/glb-loader.js');
  const r = new THREE.WebGLRenderer(); initGlbLoader(r); // KTX2 needs a renderer
  const lods = await loadBigBenAsset(); check(lods && lods.length === 1, 'LOD0 loads (Meshopt + KTX2)');
  const out = [];
  for (const [i, lod] of lods.entries()) {
    const meshes = []; lod.traverse((o) => { if (o.isMesh) meshes.push(o); });
    check(meshes.length === 1, 'one mesh per LOD');
    const m = meshes[0].material, g = meshes[0].geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    check(m.name === 'BigBenAtlas' && !m.transparent, 'single opaque atlas material');
    check(m.map?.isCompressedTexture && m.aoMap?.isCompressedTexture && m.emissiveMap?.isCompressedTexture, 'KTX2 base colour / ORM / emissive');
    check(m.userData.glow === true, 'night glow registered');
    const b = new THREE.Box3().setFromObject(lod);
    check(b.min.x > 1.7 && b.max.x < 38.5 && b.min.z > -4.1 && b.max.z < 4.7 && b.min.y > -0.05 && b.max.y < 34.1, 'inside the landmark envelope ' + JSON.stringify(b));
    check(tris <= (i ? 4000 : 12000), 'triangle budget LOD' + i);
    // The tower keeps the outline of the owner's photographs (2026-12-30): widths as a share of the shaft's, sliced above the Parliament roof.
    const pos = g.attributes.position, ix = g.index, v = new THREE.Vector3(), corner = (n) => v.fromBufferAttribute(pos, ix ? ix.getX(n) : n).applyMatrix4(meshes[0].matrixWorld).toArray();
    const width = (y) => { let lo = Infinity, hi = -Infinity;
      for (let t = 0; t < tris * 3; t += 3) { const p = [corner(t), corner(t + 1), corner(t + 2)];
        for (let e = 0; e < 3; e++) { const a = p[e], c = p[(e + 1) % 3]; if ((a[1] - y) * (c[1] - y) > 0 || a[1] === c[1]) continue;
          const x = a[0] + (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]); if (x > 31) { lo = Math.min(lo, x); hi = Math.max(hi, x); } } }
      return hi - lo; };
    // Photo values: shaft 12.4 m, clock stage 13.7, eaves 11.6, lantern rail 6.8, spire 2.8 half way up, over 95.2 m.
    const shaft = width(13), share = { slender: [shaft / 34, 0.136], clock: [width(19.6) / shaft, 1.14], eaves: [width(23.05) / shaft, 0.93], lantern: [width(25.8) / shaft, 0.54], spire: [width(29.5) / shaft, 0.23] };
    const wrong = Object.entries(share).filter(([, [is, photo]]) => Math.abs(is / photo - 1) > 0.1).map(([k, [is, photo]]) => `${k} ${is.toFixed(3)}, photo ${photo}`);
    check(!wrong.length, 'outline of the photographs: ' + wrong.join('; '));
    // The dials hang inside the gilded ring, on all four sides, and leave the fallback's place.
    const { hangDials } = await import('/js/world/bigben-dial.js'); const faces = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.55, 3.55), new THREE.MeshBasicMaterial({ map: new THREE.Texture() }), 4);
    hangDials(faces, { x: 0, z: 0 }); faces.computeBoundingBox(); const f = faces.boundingBox;
    check(Math.abs((f.max.y - f.min.y) / shaft - 0.56) < 0.03 && Math.abs((f.max.y + f.min.y) / 2 - 19.6) < 0.1, 'dial size and height');
    check(f.max.z < b.max.z && f.max.z > 4.2 && Math.abs((f.max.x + f.min.x) / 2 - 35.15) < 0.01, 'dials sit in the frame');
    out.push({ lod: i, tris: Math.round(tris), shaft: +shaft.toFixed(2), share: Object.fromEntries(Object.entries(share).map(([k, v]) => [k, +v[0].toFixed(3)])) });
  }
  return JSON.stringify({ pass: true, out });
})()'''))
