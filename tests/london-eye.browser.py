# Desktop London Eye built in code (js/world/london-eye.js). With the local preview open in browser-harness, in a window of at least 768 px:
# browser-harness < tests/london-eye.browser.py   (about 5 s)
# - the outline of the earlier wheel, and the same place for the people around it;
# - 32 capsules that stay level at any angle of the wheel;
# - no invalid pixel by day or at night, and only the small lamps reach the bloom;
# - nobody walks through the legs.
assert page_info()['url'].startswith(('http://localhost:', 'http://127.0.0.1:')), 'Open the local preview first'
result = js(r'''(async () => {
  const T = await import('three'), { createLondonEyeHD } = await import('./js/world/london-eye.js'), { createLondonEye } = await import('./js/world/landmark-geometry.js');
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const X = 40, Z = -32, now = createLondonEyeHD(X, Z), old = createLondonEye(X, Z), { wheel, frame, stays } = now, pods = wheel.getObjectByName('eye-pods');
  const box = (o) => { o.updateWorldMatrix(true, true); return new T.Box3().setFromObject(o); }, a = box(frame), b = box(old.frame);
  check(Math.abs(a.min.x - b.min.x) < 0.02 && Math.abs(a.max.x - b.max.x) < 0.02 && Math.abs(a.max.z - b.max.z) < 0.02, 'the frame ends where the earlier one did: the crowd gathers in front of it');
  check(wheel.position.equals(old.wheel.position) && pods.count === 32, 'same hub, 32 capsules');
  const m = new T.Matrix4(), p = new T.Vector3(), up = new T.Vector3(); let reach = 0;
  for (const turn of [0, 0.73, 2.4, 5.9]) {
    wheel.rotation.z = turn; wheel.userData.level(); wheel.updateWorldMatrix(true, true);
    for (let k = 0; k < 32; k++) {
      pods.getMatrixAt(k, m); m.premultiply(pods.matrixWorld); up.setFromMatrixColumn(m, 1);
      check(up.distanceTo(new T.Vector3(0, 1, 0)) < 1e-5, `capsule ${k} leans at ${turn}`);
      const q = pods.geometry.attributes.position; if (!turn) for (let i = 0; i < q.count; i++) { p.fromBufferAttribute(q, i).applyMatrix4(m).sub(wheel.position); reach = Math.max(reach, Math.hypot(p.x, p.y)); }
    }
  }
  check(reach > 16.9 && reach < 17.15, `the outline is that of the earlier wheel: ${reach.toFixed(2)} m`);
  for (const s of [-1, 1]) check(stays.userData.solids.some((r) => r.x0 < X + 3.6 * s && r.x1 > X + 3.6 * s && r.z0 < Z + 7.4 && r.z1 > Z + 7.4), 'the walkers must know where a leg stands');
  const W = 480, H = 400, renderer = new T.WebGLRenderer({ antialias: true }), scene = new T.Scene(), sun = new T.DirectionalLight('#fff0d8', 3), hemi = new T.HemisphereLight('#cfe0ef', '#8a7f70', 1); renderer.setSize(W, H); scene.add(wheel, frame, stays, sun, hemi);
  const target = new T.WebGLRenderTarget(W, H, { type: T.FloatType, samples: 4 }), pixels = new Float32Array(W * H * 4), camera = new T.PerspectiveCamera(32, W / H, 0.1, 400), glow = new Set(); let bright = 0, lit = 0;
  for (const g of [wheel, frame, stays]) g.traverse((o) => { if (o.material?.userData.glow) glow.add(o.material); });
  for (const night of [0, 1]) {
    for (const g of glow) g.emissive.copy(g.userData.glowColor).multiplyScalar(night * g.userData.glowK); sun.intensity = night ? 0.1 : 3; hemi.intensity = night ? 0.1 : 1; // the hour, as sky.js sets it
    for (const height of [3, 38]) for (let yaw = 0; yaw < 360; yaw += 30) {
      const t = yaw * Math.PI / 180; camera.position.set(X + Math.sin(t) * 70, height, Z + Math.cos(t) * 70); camera.lookAt(X, 17, Z); sun.position.set(X + Math.cos(t * 2) * 60, 30, Z + Math.sin(t * 2) * 60); sun.target.position.set(X, 17, Z); sun.target.updateMatrixWorld();
      renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, W, H, pixels);
      for (let i = 0; i < pixels.length; i += 4) { const l = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]; check(l < 60000, `invalid pixel at yaw ${yaw}, height ${height}, night ${night}`); if (night && l > 0.02) { lit++; if (l > 0.77) bright++; } } // false for NaN too; 0.77: the bloom threshold at night
    }
  }
  check(lit > 1000 && bright / lit < 0.03, `${(100 * bright / lit).toFixed(1)}% of the lit wheel is over the bloom threshold: only the lamps should be`);
  renderer.dispose(); renderer.forceContextLoss();
  return { pass: true, reach: +reach.toFixed(2), lampShare: +(bright / lit).toFixed(3) };
})()''')
assert result and result.get('pass'), result
print(result)
