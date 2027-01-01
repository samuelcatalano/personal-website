# Run through browser-harness with the local preview open (desktop only).
# Traffic seen by the real camera shots: no vehicle appears, vanishes, jumps, spins or turns transparent in the frame, except under a covered passage.
assert page_info()['url'].startswith(('http://localhost:', 'http://127.0.0.1:')), 'Open the local preview first'
print(js(r'''(async () => {
  const THREE = await import('three'), fresh = '?traffic-appearance=' + Date.now();
  const { createAmbient } = await import('./js/world/ambient.js' + fresh);
  const { createRouteTunnel, TUNNEL_BACK } = await import('./js/world/route-tunnel.js');
  const { shotFor, blendShots, SECTION_SHOT } = await import('./js/world/camera.js');
  const { stops } = await import('./js/content.js');
  const { routePoints, routeCurve, swapTunnelFrame, underpassFrames, FRAME_LIFT } = await import('./js/world/layout.js');
  const { stopMarks, fineMarks, routeT } = await import('./js/scroll.js');
  const pts = routePoints(stops.length), curve = routeCurve(THREE, pts), knots = fineMarks(stopMarks(pts), curve), n = stops.length;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1.6, 1, 1400), frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere();
  const ambient = createAmbient(scene, { curve, pts, stops, tunnel: createRouteTunnel(curve) });
  await ambient.ready;
  const vehicles = scene.children.filter((o) => o.userData.length), start = curve.getPointAt(0), back = curve.getTangentAt(0).negate();
  const covers = [swapTunnelFrame(curve, stops), ...underpassFrames(curve, stops)];
  const hidden = (p) => covers.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < 9) // a tunnel or an arch over the road
    || (p.x - start.x) * back.x + (p.z - start.z) * back.z > TUNNEL_BACK || p.z < -110; // behind the back wall of the start tunnel; the end of the street beyond the Ponte Estaiada
  const shoot = (t) => { // the follow camera of scene.js, without its easing
    const bus = curve.getPointAt(t), s = t * (n - 1), i = Math.min(Math.floor(s), n - 2), a = stops[i], b = stops[i + 1], A = SECTION_SHOT[a.section], B = SECTION_SHOT[b.section];
    const lift = (FRAME_LIFT[a.id] ?? 0) * (1 - s + i) + (FRAME_LIFT[b.id] ?? 0) * (s - i), shot = blendShots(shotFor(A, bus, { lift, stop: a.id }), shotFor(B, bus, { lift, stop: b.id }), s - i, A === B ? 0 : 10);
    camera.position.fromArray(shot.position); camera.lookAt(...shot.target); camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  };
  const inFrame = (p, len) => frustum.intersectsSphere(ball.set(p, len / 2));
  const bad = [], dt = 1 / 30;
  let before = null, shown = 0, frames = 0, time = 0;
  const step = (p) => {
    const t = routeT(p, n, knots); shoot(t); time += dt;
    ambient.update({ time, t, progress: p, dt, camera });
    const now = vehicles.map((v) => ({ on: v.visible, p: v.position.clone(), yaw: v.rotation.y, ghost: [].concat(v.children[0]?.children[0]?.material ?? []).some((m) => m.opacity > 0 && m.opacity < 1 && v.userData.fade?.on) }));
    frames++;
    if (before) now.forEach((b, i) => {
      const a = before[i], v = vehicles[i], len = v.userData.length, seen = (a.on && inFrame(a.p, len)) || (b.on && inFrame(b.p, len));
      if (b.on && inFrame(b.p, len)) shown++;
      if (!seen) return;
      const fault = (what, q) => { if (!hidden(q)) bad.push(`${what} ${v.name}#${i} at p ${p.toFixed(3)}, x ${q.x.toFixed(1)} z ${q.z.toFixed(1)}`); };
      if (a.on !== b.on) fault(b.on ? 'appears' : 'vanishes', b.on ? b.p : a.p);
      else if (a.on && a.p.distanceTo(b.p) > 5) { if (inFrame(a.p, len)) fault('leaves by a jump', a.p); if (inFrame(b.p, len)) fault('arrives by a jump', b.p); }
      else if (a.on && Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw))) > 0.2) fault('spins', b.p);
      if (b.ghost) fault('is transparent', b.p);
    });
    before = now;
  };
  try {
    const rest = (p, s) => { for (let k = 0; k < s / dt; k++) step(p); };
    const ride = (p0, p1, s) => { for (let k = 1; k <= s / dt; k++) step(p0 + (p1 - p0) * k * dt / s); };
    rest(0, 25); ride(0, 0.2, 14); rest(0.2, 25); ride(0.2, 0.3, 8); rest(0.2212, 20); ride(0.2212, 1, 60); ride(1, 0, 60);
    const kinds = [...new Set(bad)];
    if (kinds.length) throw Error(`${kinds.length} visible changes, e.g. ${kinds.slice(0, 12).join('; ')}`);
    if (shown / frames < 3) throw Error(`the road is nearly empty: ${(shown / frames).toFixed(1)} vehicles in frame`); // hiding the traffic is not a fix
    return { pass: true, frames, vehiclesInFrame: +(shown / frames).toFixed(1) };
  } finally { ambient.dispose(); }
})()'''))
