# browser-harness < tests/estaiada.browser.py (local preview; URL env override: BASE, default http://localhost:8000)
# Ponte Estaiada on desktop: the tower of the owner's photographs (tools/landmarks/estaiada/README.md), yellow stays that land on the deck's edges, and the floodlight of
# the night photograph instead of neon strips.
import os
BASE = os.environ.get('BASE', 'http://localhost:8000')
t = new_tab('about:blank'); activate_tab(t if isinstance(t, str) else t.get('targetId', t))
cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True); cdp('Network.setBypassServiceWorker', bypass=True)
goto_url(BASE + '/'); wait_for_load()
print(js(r'''(async () => {
 const T = await import('three'), { buildLandmarks } = await import('./js/world/landmarks.js'), { stops } = await import('./js/content.js');
 const L = await import('./js/world/layout.js'), { estaiadaRoute } = await import('./js/world/landmark-geometry.js'), { buildCity } = await import('./js/world/city.js');
 const check = (ok, msg) => { if (!ok) throw Error(msg); }, near = (value, want, off, msg) => check(Math.abs(value - want) < off, `${msg}: ${value.toFixed(3)}, photographs ${want}`);
 const pts = L.routePoints(stops.length), curve = L.routeCurve(T, pts), ex = pts[L.stopIndex(stops, L.LANDMARKS.estaiada)].x, Z = L.RIVER_Z + 13.5, H = 46;
 const g = buildLandmarks(() => {}, stops, pts).details.getObjectByName('estaiada-geometry'), meshes = []; g.updateMatrixWorld(true); g.traverse((o) => { if (o.isMesh) meshes.push(o); });
 const stays = meshes.find((m) => m.name === 'estaiada-stays'), solid = meshes.filter((m) => m !== stays && !/lights|wash/.test(m.name)), ray = new T.Raycaster();
 const reach = (y, dz) => { ray.set(new T.Vector3(ex + 40, y, Z + dz), new T.Vector3(-1, 0, 0)); const hit = ray.intersectObjects(solid)[0]; return hit ? hit.point.x - ex : -40; };
 // The X: two legs that lean together, touch at the waist and open again. Half width at a height, in heights of the tower.
 near(reach(.5, 1.85) / H, .273, .008, 'half width at the ground'); near(reach(29, .8) / H, .050, .008, 'half width at the waist'); near(reach(45, .35) / H, .126, .008, 'half width near the top');
 near(reach(14, 1.2) / H, .168, .008, 'the leg is straight between the ground and the waist');
 check(reach(1.5, 0) < 11, 'the foot is open: a gateway goes through it'); check(reach(5, 0) > 10, 'and closed above the gateway');
 ray.set(new T.Vector3(ex, 1.9, Z + 6), new T.Vector3(0, 0, -1)); check(ray.intersectObjects(solid)[0]?.distance < 7, 'a beam between the legs carries the deck');
 // Stays: yellow, eighteen in each fan over the river and twelve on the short ramp, ending on the deck's edges
 check(stays, 'stays have a mesh of their own');
 const p = stays.geometry.attributes.position, c = stays.geometry.attributes.color, st = estaiadaRoute(ex, curve, L.RIVER_Z).stations; let yellow = 0, low = 0;
 for (let i = 0; i < p.count; i++) {
  if (c.getX(i) > .5 && c.getZ(i) < .5 * c.getX(i)) yellow++;
  const x = p.getX(i) + ex, y = p.getY(i), z = p.getZ(i) + L.RIVER_Z; let best = null;
  for (let k = 0; k < st.length - 1; k++) { // the nearest place on the centre line
   const a = st[k], b = st[k + 1], u = Math.min(1, Math.max(0, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2))), d = Math.hypot(x - a.x - (b.x - a.x) * u, z - a.z - (b.z - a.z) * u);
   if (!best || d < best[0]) best = [d, a.y + (b.y - a.y) * u];
  }
  if (y < best[1] + 1) { low++; check(best[0] > 3.7 && best[0] < 4.5, `a stay lands on the edge of the deck, not ${best[0].toFixed(2)} m from its centre`); }
 }
 check(yellow === 60 * 6 && low > 300, `sixty yellow stays, one strip each: ${yellow / 6}; ${low} points near the deck`);
 // Night, as in the photograph at night: cool light on the outer faces, amber between the legs, nothing that burns out, no strips
 check(!meshes.some((m) => /lights|wash/.test(m.name)), 'no neon strips and no loose panels of light');
 const renderer = new T.WebGLRenderer(), target = new T.WebGLRenderTarget(32, 32, { type: T.FloatType }), scene = new T.Scene(), cam = new T.PerspectiveCamera(4, 1, .1, 200), px = new Float32Array(32 * 32 * 4); scene.add(g);
 for (const m of meshes) if (m.material.userData.glow) m.material.emissive.copy(m.material.userData.glowColor).multiplyScalar(m.material.userData.glowK);
 const look = (from, to) => { cam.position.set(ex + from[0], from[1], Z + from[2]); cam.lookAt(ex + to[0], to[1], Z + to[2]); cam.updateMatrixWorld(); renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, 32, 32, px);
  const sum = [0, 0, 0]; let peak = 0; for (let i = 0; i < px.length; i += 4) { for (let k = 0; k < 3; k++) sum[k] += px[i + k] / 1024; peak = Math.max(peak, .299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2]); } return { r: sum[0], g: sum[1], b: sum[2], peak }; };
 const outer = look([30, 14, .8], [7.7, 14, .8]), inner = look([-6, 9, .5], [6.4, 9, .5]), yellowGreen = look([30, 20, 24], [3, 20, 4]); renderer.dispose();
 check(outer.b > outer.r && outer.g > .25, 'outer face in cool light ' + JSON.stringify(outer)); check(inner.r > 1.6 * inner.b && inner.r > .2, 'inner face in amber light ' + JSON.stringify(inner));
 check(Math.max(outer.peak, inner.peak, yellowGreen.peak) < .95, 'the light stays under the bloom threshold');
 // Limits: the lot, the height and the planters of the quay
 const b = new T.Box3().setFromObject(g), triangles = meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0);
 check(b.min.x >= ex - 16 && b.max.x <= ex + 16 && b.min.z >= -80.02 && b.max.z <= -11.5 && b.min.y > -.5 && b.max.y <= 46.7, 'inside its lot ' + JSON.stringify(b)); check(triangles < 9000, `light enough: ${triangles}`);
 const boxes = [], add = (...q) => boxes.push(q); add.plant = () => {}; buildCity(add, stops, pts, curve);
 for (const [x, , z, w, h, d] of boxes.filter((q) => q[1] < 1 && q[4] > .3 && q[4] < 1 && Math.abs(q[2] - Z) < 4 && Math.abs(q[0] - ex) < 18)) for (const s of [-1, 1])
  check(Math.abs(x - ex - s * 11) > w / 2 + 1.75 || Math.abs(z - Z) > d / 2 + 2.1, `a planter stands inside a foot of the tower: ${(x - ex).toFixed(1)}`);
 return { passed: true, triangles, meshes: meshes.map((m) => m.name), outer, inner, bounds: [b.min.toArray(), b.max.toArray()] };
})()'''))
