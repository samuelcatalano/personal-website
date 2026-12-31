# browser-harness < tests/riverside.browser.py (local preview; URL env override: BASE, default http://localhost:8000)
# Riverside Museum on desktop: the front of the owner's photographs (tools/landmarks/riverside/README.md), glass set back behind a black recess, zinc sides, lime light
# inside, and no glass that makes the renderer draw the city twice.
import os
BASE = os.environ.get('BASE', 'http://localhost:8000')
t = new_tab('about:blank'); activate_tab(t if isinstance(t, str) else t.get('targetId', t))
cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True); cdp('Network.setBypassServiceWorker', bypass=True)
goto_url(BASE + '/'); wait_for_load()
print(js(r'''(async () => {
 const T = await import('three'), { buildLandmarks } = await import('./js/world/landmarks.js'), { stops } = await import('./js/content.js'), L = await import('./js/world/layout.js');
 const check = (ok, msg) => { if (!ok) throw Error(msg); }, near = (value, want, off, msg) => check(Math.abs(value - want) < off, `${msg}: ${value.toFixed(3)}, photographs ${want}`);
 const pts = L.routePoints(stops.length), { museum } = L.glasgowSites(stops, pts), g = buildLandmarks(() => {}, stops, pts).details.getObjectByName('riverside-geometry');
 const meshes = []; g.updateMatrixWorld(true); g.traverse((o) => { if (o.isMesh) meshes.push(o); });
 check(!meshes.some((m) => m.material.transmission > 0), 'no transmission: it draws the whole city a second time');
 check(typeof g.userData.finish === 'function', 'the earlier model is not downloaded on top of this one');
 const box = new T.Box3().setFromObject(g), W = box.max.x - box.min.x, west = box.min.x, front = box.max.z, ray = new T.Raycaster(), hit = (from, dir) => { ray.set(new T.Vector3(...from), new T.Vector3(...dir)); return ray.intersectObjects(meshes)[0]; };
 // The line of the roof, from the west, in widths of the front: the spike stands to the right, as on the city front (owner, 2026-12-31)
 const N = 720, top = Array.from({ length: N }, (_, i) => hit([west + (i + .5) / N * W, 60, front - .15], [0, -1, 0])?.point.y ?? 0), peaks = [], dips = [];
 for (let i = 6; i < N - 6; i++) { const w = top.slice(i - 6, i + 7); if (top[i] === Math.max(...w) && top[i] > top[i - 6] + .03 && top[i] > top[i + 6] + .03 && !(peaks.length && i - peaks.at(-1) < 12)) peaks.push(i); if (top[i] === Math.min(...w) && top[i] < top[i - 6] - .03 && top[i] < top[i + 6] - .03 && !(dips.length && i - dips.at(-1) < 12)) dips.push(i); }
 check(peaks.length === 5 && dips.length === 4, `five peaks and four valleys: ${peaks.length}, ${dips.length}`);
 [.122, .398, .669, .778, .901].forEach((u, k) => near((peaks[k] + .5) / N, u, .012, `place of peak ${k + 1}`));
 const floor = box.min.y; // heights of the rounded corners, from the floor
 [.283, .281, .310, .383, .310].forEach((h, k) => near((top[peaks[k]] - floor) / W, h, .012, `height of peak ${k + 1}`)); [.217, .216, .242, .239].forEach((h, k) => near((top[dips[k]] - floor) / W, h, .012, `height of valley ${k + 1}`));
 // Frame, recess and glass
 const post = hit([west + .4, 4, front + 30], [0, 0, -1]), pane = hit([west + W * .5, 4, front + 30], [0, 0, -1]); check(front - post.point.z < .1, 'the frame stands in front'); near(front - pane.point.z, 3.6, .3, 'the glass stands back, metres'); check(pane.object.name === 'riverside-glass', 'glass behind the frame');
 const beside = hit([west + W * .809, 3, front + 30], [0, 0, -1]); check(front - beside.point.z < .1, 'a post beside the spike'); check(hit([west + W * .9, 3, front + 30], [0, 0, -1]).object.name === 'riverside-glass', 'and glass again after it');
 near((hit([west - 10, 4, front - .15], [1, 0, 0]).point.x - west) / W, 0, .004, 'west edge'); const wall = hit([west + W + 30, 4, front - 10], [-1, 0, 0]); check(wall.object.name !== 'riverside-glass' && west + W - wall.point.x < .4, 'the sides are zinc, not glass');
 // At night: lime inside, bright but under the bloom threshold, and no strips along the roof
 check(!meshes.some((m) => /lights|wash/.test(m.name)), 'no neon strips');
 const renderer = new T.WebGLRenderer(), target = new T.WebGLRenderTarget(96, 32, { type: T.FloatType }), scene = new T.Scene(), cam = new T.PerspectiveCamera(5, 3, 1, 400), px = new Float32Array(96 * 32 * 4); scene.add(g);
 for (const m of meshes) if (m.material.userData.glow) m.material.emissive.copy(m.material.userData.glowColor).multiplyScalar(m.material.userData.glowK);
 cam.position.set(museum.x + 60, 28, museum.z + 110); cam.lookAt(museum.x + 1, 4, front - 3.6); cam.updateMatrixWorld(); renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, 96, 32, px); renderer.dispose();
 const mean = [0, 0, 0]; let peak = 0; for (let i = 0; i < px.length; i += 4) { for (let k = 0; k < 3; k++) mean[k] += px[i + k] / 3072; peak = Math.max(peak, .299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2]); }
 check(mean[1] > .16 && mean[1] > 2.5 * mean[2] && mean[0] > 2 * mean[2] && mean[0] < 1.15 * mean[1], 'lime light inside: ' + mean.map((v) => v.toFixed(3))); check(peak < 1.3, 'nothing burns out: ' + peak.toFixed(2));
 const triangles = meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0);
 check(Math.abs(box.min.x - museum.x + 18.031) < .02 && Math.abs(box.max.x - museum.x - 18.031) < .02 && Math.abs(box.min.z - museum.z + 8.511) < .02 && Math.abs(box.max.z - museum.z - 8.511) < .02 && box.max.y < 18.7, 'the same lot as before, so nobody around it moves: ' + JSON.stringify(box));
 check(triangles < 6000, `light enough: ${triangles}`);
 return { passed: true, triangles, meshes: meshes.map((m) => m.name), mean, peak };
})()'''))
