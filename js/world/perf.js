// Opt-in frame timing, enabled by ?perf. Returns null otherwise, so the render loop pays one optional-chain check.
// Console: __perf.summary() reads the window, __perf.reset() starts a new one.
// CPU: JS time per phase (mark). GPU: one EXT_disjoint_timer_query_webgl2 query per named section (gpu); WebGL allows a single
// active query, so sections run back to back and gpu('x') closes the previous one. Composer passes are wrapped by wrapPasses().
const KEEP = 600; // frames per window, about 10 s at 60 fps

const pct = (a, p) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : null);
const stat = (arr) => { const a = [...arr].sort((x, y) => x - y); return { n: a.length, p50: pct(a, .5), p95: pct(a, .95), max: a[a.length - 1] ?? null }; };

export function createPerf(renderer) {
  if (!new URLSearchParams(location.search).has('perf')) return null;
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); // ponytail: WebGL2 only; GPU is null without the extension
  renderer.info.autoReset = false; // composer passes render several times a frame: accumulate, reset once per frame
  let cpu = {}, gpuMs = {}, calls = [], tris = [], frames = 0, t0 = 0, tPrev = 0, open = null;
  const pending = [];
  const push = (a, v) => { a.push(v); if (a.length > KEEP) a.shift(); };
  const closeGpu = () => { if (!open) return; gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(open); open = null; };

  const perf = {
    start() { renderer.info.reset(); t0 = tPrev = performance.now(); frames++; },
    mark(name) { const t = performance.now(); push(cpu[name] ??= [], t - tPrev); tPrev = t; },
    gpu(name) { // starts timing `name`, closing the previous section; skipped while too many queries are in flight
      if (!ext) return; closeGpu();
      if (pending.length < 24) { open = { q: gl.createQuery(), name }; gl.beginQuery(ext.TIME_ELAPSED_EXT, open.q); }
    },
    wrapPasses(composer) { // the whole composer: pass k is timed as 'pass:<ClassName>' (several of one class are summed)
      for (const pass of composer.passes) {
        const render = pass.render.bind(pass), name = `pass:${pass.constructor.name}`;
        pass.render = (...a) => { perf.gpu(name); return render(...a); };
      }
    },
    end() {
      closeGpu();
      push(cpu.total ??= [], performance.now() - t0);
      push(calls, renderer.info.render.calls); push(tris, renderer.info.render.triangles);
      if (!ext) return;
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      while (pending.length && gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE)) {
        const { q, name } = pending.shift();
        if (!disjoint) push(gpuMs[name] ??= [], gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); // one sample per section per frame
        gl.deleteQuery(q);
      }
    },
    reset() { cpu = {}; gpuMs = {}; calls = []; tris = []; frames = 0; },
    summary() {
      const out = { frames, gpuTimer: !!ext, cpu: {}, gpu: {}, drawCalls: stat(calls), triangles: stat(tris) };
      for (const k in cpu) out.cpu[k] = stat(cpu[k]);
      for (const k in gpuMs) out.gpu[k] = stat(gpuMs[k]);
      return out;
    },
  };
  globalThis.__perf = perf;
  return perf;
}
