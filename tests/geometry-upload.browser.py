# Run through browser-harness with the local preview open at /?qa=1&nosw=1&weather=clear (desktop only).
# A drive through London: no four frames in a row send the GPU more geometry than the browser's 16 MB transfer buffer holds (the page would stand still until
# the GPU caught up), and every block in view near enough for its detailed set shows it. In a page just opened, the first view does not wait for that detail behind the
# rest of the scene, which goes to the GPU from `world-settled` on.
assert page_info()['url'].startswith(('http://localhost:', 'http://127.0.0.1:')), 'Open the local preview first'
print(js(r'''(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let k = 0; !document.body.classList.contains('world-settled'); k++) { if (k > 300) throw Error('the city did not finish loading'); await wait(200); }
  const THREE = await import('three'), { stops } = await import('./js/content.js'), { routePoints } = await import('./js/world/layout.js'), { stopMarks } = await import('./js/scroll.js');
  const marks = stopMarks(routePoints(stops.length)), page = document.documentElement, frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), blocks = [];
  __qaScene.traverse((o) => { if (o.userData.lods && o.userData.cell) blocks.push(o); });
  const inView = () => {
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(__qaCamera.projectionMatrix, __qaCamera.matrixWorldInverse));
    return blocks.filter(({ userData: { bounds } }) => bounds.distanceToPoint(__qaCamera.position) <= 108 && frustum.intersectsBox(bounds));
  };
  const isDetailed = ({ userData: { near }, children }) => !!near && children[1].geometry === near[1];
  let firstView = 0;
  while (!inView().every(isDetailed)) { if (++firstView > 90) throw Error('the first view waits for its detail behind the rest of the scene'); await new Promise(requestAnimationFrame); }
  document.querySelector('#intro')?.dispatchEvent(new Event('cancel', { cancelable: true })); await wait(1500);
  const proto = WebGL2RenderingContext.prototype, native = proto.bufferData, sent = [], bare = new Set(); let bytes = 0, detailed = 0, frames = 0;
  proto.bufferData = function (target, data, ...rest) { bytes += data?.byteLength ?? 0; return native.call(this, target, data, ...rest); };
  try {
    const top = (q) => marks[q] * (page.scrollHeight - innerHeight), from = top(8), to = top(11);
    scrollTo({ top: from, behavior: 'instant' }); await wait(5000); bytes = 0;
    await new Promise((done) => {
      const t0 = performance.now(), drive = (to - from) / 700 * 1000;
      const tick = (now) => {
        sent.push(bytes); bytes = 0; frames++;
        for (const block of inView()) { if (isDetailed(block)) detailed++; else bare.add(block.name); }
        const k = (now - t0) / drive; scrollTo({ top: from + (to - from) * Math.min(1, k), behavior: 'instant' });
        k < 1 ? requestAnimationFrame(tick) : done();
      };
      requestAnimationFrame(tick);
    });
  } finally { proto.bufferData = native; }
  const inFlight = Math.max(...sent.map((_, i) => sent.slice(i, i + 4).reduce((a, b) => a + b, 0))) / 1e6, total = sent.reduce((a, b) => a + b, 0) / 1e6;
  if (inFlight > 16) throw Error(`${inFlight.toFixed(1)} MB of geometry on its way to the GPU in four frames`);
  if (bare.size) throw Error(`${bare.size} blocks in view without their detail: ${[...bare].slice(0, 6).join(', ')}`);
  if (total < 100 || detailed < frames) throw Error(`the drive showed too little of the city: ${total.toFixed(0)} MB, ${detailed} blocks in ${frames} frames`);
  return { pass: true, firstViewFrames: firstView, frames, sentMB: Math.round(total), mostInFourFramesMB: +inFlight.toFixed(1), detailedBlocksPerFrame: +(detailed / frames).toFixed(1) };
})()'''))
