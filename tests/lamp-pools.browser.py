# Run with the local preview open: browser-harness < tests/lamp-pools.browser.py
# The light of a street lamp lands on the road, the kerb and the pavement alike, from any distance. It once lay under the pavements and came through from some
# distance on, along a line that moved with the camera. The dark foot of the post, which stands in the brightest spot, stays dark.
assert page_info()['url'].startswith(('http://localhost:', 'http://127.0.0.1:')), 'Open the local preview first'
print(js(r'''(async () => {
  const T = await import('three'), { createLampPools } = await import('./js/world/lamps.js?' + Date.now()), { buildLamps } = await import('./js/world/lamp-mesh.js?' + Date.now());
  const renderer = new T.WebGLRenderer(), W = 1440, H = 900, target = new T.WebGLRenderTarget(W, H, { type: T.FloatType }), scene = new T.Scene(), camera = new T.PerspectiveCamera(40, W / H, 1, 1400);
  const slab = (x, w, top) => { const mesh = new T.Mesh(new T.BoxGeometry(w, .2, 60), new T.MeshBasicMaterial({ color: 0 })); mesh.position.set(x, top - .1, 0); scene.add(mesh); };
  slab(-15, 30, .06); slab(.225, .45, .172); slab(15.45, 30, .14); // road, kerb and the highest pavement of the city
  const pools = createLampPools(scene, [[1.2, 0], [1.2, 14]], 10, [], false), posts = buildLamps([[1.2, 0, 0, 'uk'], [1.2, 14, 0, 'br']]); pools.update(1); posts.userData.setNight(1); scene.add(posts); // no lamp in the scene lights the metal
  const spots = { road: [-.4, .06, .3], kerb: [.2, .172, .3], pavement: [2.2, .14, .3] }, at = new T.Vector3(), pixel = new Float32Array(4), dark = [], light = {};
  const look = (distance, z = 0) => { camera.position.set(1 - distance * .5, distance * .57, z + distance * .65); camera.lookAt(1, 0, z); camera.updateMatrixWorld(); renderer.setRenderTarget(target); renderer.render(scene, camera); };
  const red = (spot) => { at.fromArray(spot).project(camera); renderer.readRenderTargetPixels(target, Math.floor((at.x + 1) / 2 * W), Math.floor((at.y + 1) / 2 * H), 1, 1, pixel); return +pixel[0].toFixed(3); };
  for (const distance of [25, 50, 75, 100, 150, 200]) {
    look(distance);
    for (const [name, spot] of Object.entries(spots)) { const value = red(spot); (light[name] ??= []).push(value); if (value < .03) dark.push(`${name} from ${distance} m`); }
  }
  const feet = [[0, .149], [14, .13]].map(([z, radius]) => { look(12, z); return red([1.2 - .61 * radius, .16, z + .79 * radius]); }); // the side of the foot that faces the camera, between the pavement and the light
  posts.userData.dispose(); pools.dispose(); target.dispose(); renderer.dispose();
  if (dark.length) throw Error('no lamplight on the ' + dark.join(', the '));
  if (Math.max(...feet) > .02) throw Error(`the foot of a post glows: ${feet}`);
  return { pass: true, light, feet };
})()'''))
