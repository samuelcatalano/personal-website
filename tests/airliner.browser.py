# Desktop airliner built in code (js/world/airliner.js). With the local preview open in browser-harness, in a window of at least 768 px:
# browser-harness < tests/airliner.browser.py   (about 5 s)
# - no invalid pixel from any side, by day and at night: one NaN becomes a black block after bloom;
# - far away it dissolves into the haze: neither gloss nor cabin lights stay behind on top of the horizon colour;
# - the lamps of the aircraft move to its own wingtips.
assert page_info()['url'].startswith(('http://localhost:', 'http://127.0.0.1:')), 'Open the local preview first'
assert js('innerWidth') >= 768, 'Under 768 px the site uses the A330: widen the window'
result = js(r'''(async () => {
  const T = await import('three'), va = await import('./js/world/vehicle-assets.js'), { buildVehicle } = await import('./js/world/vehicles.js');
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const W = 480, H = 280, renderer = new T.WebGLRenderer(), scene = new T.Scene(), sun = new T.DirectionalLight('#fff0d8', 5), plane = buildVehicle('a330');
  renderer.setSize(W, H); scene.add(sun, new T.HemisphereLight('#cfe0ef', '#8a7f70', 1.5), plane); va.initVehicleEnv(renderer);
  await va.upgradePlane(plane);
  const body = plane.getObjectByName('Airliner'); check(body, 'the airliner fell back to the A330');
  const { nav, strobe } = plane.userData; check(plane.children.includes(nav) && plane.children.includes(strobe), 'the lamps stay on the aircraft');
  nav.geometry.computeBoundingBox(); const reach = nav.geometry.boundingBox.max.z; check(reach > 16 && reach < 17.6, `lamps at ${reach} m`);
  const target = new T.WebGLRenderTarget(W, H, { type: T.FloatType }), pixels = new Float32Array(W * H * 4), camera = new T.PerspectiveCamera(40, W / H, 0.1, 400);
  const draw = () => { renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, W, H, pixels); };
  const material = body.material, haze = new T.Color(0.6, 0.5, 0.4); let left = 0;
  for (const night of [0, 1]) { va.updateVehicleEnv(night);
    for (const height of [-14, 3, 24]) for (let yaw = 0; yaw < 360; yaw += 24) {
      const a = yaw * Math.PI / 180; camera.position.set(Math.cos(a) * 46, height, Math.sin(a) * 46); camera.lookAt(0, 1, 0); sun.position.set(Math.cos(a + yaw) * 40, 14, Math.sin(a + yaw) * 40);
      draw(); for (let i = 0; i < pixels.length; i++) check(pixels[i] < 60000, `invalid pixel at yaw ${yaw}, height ${height}, night ${night}`); // false for NaN too
      material.color.setScalar(0); material.emissive.copy(haze); material.emissiveIntensity = 1; // what scene.js does at the far end of the flight
      draw(); for (let i = 0; i < pixels.length; i += 4) if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 0) left = Math.max(left, pixels[i] - haze.r, pixels[i + 1] - haze.g, pixels[i + 2] - haze.b);
      material.color.setScalar(1); material.emissive.setScalar(0);
    } }
  check(left < 0.01, `${left.toFixed(3)} of light left on top of the haze`);
  renderer.dispose(); renderer.forceContextLoss();
  return { pass: true, triangles: body.geometry.index.count / 3, lamps: +reach.toFixed(2) };
})()''')
assert result and result.get('pass'), result
print(result)
