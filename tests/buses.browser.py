# Desktop buses built in code (js/world/bus-skins.js). With the local preview open in browser-harness:
# browser-harness < tests/buses.browser.py   (about 10 s)
# - no zero normals and no invalid pixel from any side, by day and at night: one NaN becomes a black block after bloom;
# - an ambient double-decker wears the body of the region it drives in, and the regional bus turns into the 3-axle Caio and back.
assert page_info()['url'].startswith(('http://localhost:', 'http://127.0.0.1:')), 'Open the local preview first'
assert js('innerWidth') >= 768, 'Under 768 px the site uses the phone buses: widen the window'
result = js(r'''(async () => {
  const T = await import('three'), va = await import('./js/world/vehicle-assets.js'), { buildBus } = await import('./js/world/bus.js'), { fadeVehicle } = await import('./js/world/fade.js');
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const W = 480, H = 280, renderer = new T.WebGLRenderer(), scene = new T.Scene(), sun = new T.DirectionalLight('#fff0d8', 5);
  renderer.setSize(W, H); scene.add(sun, new T.HemisphereLight('#cfe0ef', '#8a7f70', 1.5)); va.initVehicleEnv(renderer);
  const target = new T.WebGLRenderTarget(W, H, { type: T.FloatType }), pixels = new Float32Array(W * H * 4), camera = new T.PerspectiveCamera(34, W / H, 0.1, 400), report = {};
  for (const [name, variant, how] of [['caio', 'sao-paulo', { hero: false, asset: 'sao-paulo' }], ['london', 'london', {}], ['glasgow', 'glasgow', {}]]) {
    const bus = buildBus(); await va.upgradeBus(bus, variant, how); scene.add(bus);
    check(bus.children.some((c) => c.getObjectByProperty('isMesh', true)), name + ' has no body');
    let hull = false, triangles = 0;
    bus.traverse((o) => {
      if (!o.isMesh || o.name === 'beam') return;
      hull ||= o.userData.role === 'BusHull'; triangles += o.geometry.index ? o.geometry.index.count / 3 : 0;
      const n = o.geometry.attributes.normal; for (let i = 0; i < n.count; i++) check(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5, `${name} ${o.userData.role}: normal ${i} is zero`);
    });
    check(hull, name + ' fell back to its GLB'); check(triangles < 14000, `${name}: ${triangles} triangles`);
    for (const night of [0, 1]) { va.updateVehicleEnv(night);
      for (const height of [3.4, 9, 20]) for (let yaw = 0; yaw < 360; yaw += 12) {
        const a = yaw * Math.PI / 180; camera.position.set(Math.cos(a) * 19, height, Math.sin(a) * 19); camera.lookAt(0, 1.8, 0); sun.position.set(Math.cos(a + yaw) * 20, 7, Math.sin(a + yaw) * 20);
        renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, W, H, pixels);
        for (let i = 0; i < pixels.length; i++) check(pixels[i] < 60000, `${name}: invalid pixel at yaw ${yaw}, height ${height}, night ${night}`); // false for NaN too
      } }
    report[name] = triangles; scene.remove(bus);
  }
  renderer.dispose(); renderer.forceContextLoss();
  const shown = (bus) => { const s = []; bus.traverse((o) => { let v = true; for (let a = o; a; a = a.parent) v &&= a.visible; if (v && o.userData.role === 'BusHull') s.push(o.material); }); return s.length === 1 && s[0]; };
  const bus = buildBus(); await va.upgradeBus(bus, 'london', { hero: false });
  const london = shown(bus), wheels = bus.userData.wheels;
  va.reskinBus(bus, 'glasgow'); const glasgow = shown(bus);
  check(london && glasgow && london !== glasgow && bus.userData.wheels !== wheels && bus.userData.wheels.length === 2, 'entering Glasgow must swap body and wheels');
  fadeVehicle(bus, 0.5); va.reskinBus(bus, 'london'); fadeVehicle(bus, 1); check(shown(bus) === london && bus.userData.wheels === wheels, 'and back, also in the middle of a fade');
  await va.upgradeBus(bus, 'sao-paulo', { hero: false, asset: 'sao-paulo' }); check(bus.userData.wheels.length === 3 && bus.userData.joint?.bone, 'the regional bus must become the articulated Caio');
  const worn = () => { const m = []; bus.traverse((o) => { if (o.isMesh && o.userData.role) m.push(o.material.uuid); }); return m.join(); }, before = worn();
  for (const livery of ['london', 'glasgow', 'sao-paulo']) va.reskinBus(bus, livery); check(worn() === before, 'a livery change must leave a Caio as it is'); // ambient.js asks for it at the region borders
  await va.upgradeBus(bus, 'london', { hero: false }); check(shown(bus) === london && !bus.userData.joint, 'and leave its joint behind on the way back');
  return { pass: true, triangles: report };
})()''')
assert result and result.get('pass'), result
print(result)
