# Full Auto Ride under ?perf=all: one JSON line with ready time, CPU/GPU per section and pass (p50/p95), draw calls, triangles,
# frame intervals (count over 50 ms) and renderer.info.memory. Same headless Chrome as tools/qa/look-probe.py:
#   THEME=day TIER=high BU_NAME=perf BU_CDP_URL=http://127.0.0.1:9431 browser-harness < tools/perf/ride-profile.py
# Env: THEME day|night, TIER high|medium (pins the post tier on desktop), QUERY (extra), WIDTH/HEIGHT/DPR (1440x900 at 2), OUT (JSON file).
import os, json, time
def J(e):
    r = cdp('Runtime.evaluate', expression=e, returnByValue=True, awaitPromise=True, _response_timeout=900)
    if 'exceptionDetails' in r: raise RuntimeError(str(r['exceptionDetails'])[:600])
    return r['result'].get('value')
def until(e, tries=400, step=.5):
    for _ in range(tries):
        try:
            if J(e): return True
        except Exception: pass
        time.sleep(step)
    return False
tab = new_tab('about:blank'); TAB = tab if isinstance(tab, str) else tab.get('targetId', tab); activate_tab(TAB)
cdp('Emulation.setDeviceMetricsOverride', width=int(os.environ.get('WIDTH', 1440)), height=int(os.environ.get('HEIGHT', 900)), deviceScaleFactor=float(os.environ.get('DPR', 2)), mobile=False)
cdp('Network.enable'); cdp('Network.setBypassServiceWorker', bypass=True)
cdp('Page.enable'); cdp('Page.addScriptToEvaluateOnNewDocument', source='localStorage.setItem("theme", %s)' % json.dumps(os.environ.get('THEME', 'day')))
cdp('Page.addScriptToEvaluateOnNewDocument', source="window.__errs=[];addEventListener('error',e=>__errs.push(e.message));{const e=console.error;console.error=(...a)=>{__errs.push(String(a[0]));e(...a)}}")
t0 = time.time()
goto_url('http://localhost:8000/?perf=all&qa=1&weather=clear' + ('&' + os.environ['QUERY'] if os.environ.get('QUERY') else ''))
until("document.querySelector('[data-intro-skip]') && document.querySelector('[data-intro-skip]').disabled === false", 600, .1)
ready = time.time() - t0  # "Ready to depart.": the intro's start button is enabled
if os.environ.get('TIER'): J("__qaPost.setTier(%s); __qaPost.setTier = () => {}" % json.dumps(os.environ['TIER']))
J("document.querySelector('[data-intro-skip]')?.click()"); time.sleep(3)
J("document.querySelector('[data-ob=\"skip\"]')?.click()")
J("__perf.reset(); document.querySelector('[data-auto]').click()")
until("document.querySelector('[data-auto]').getAttribute('aria-pressed') === 'true'", 40)
ride0 = time.time()
until("document.querySelector('[data-auto]').getAttribute('aria-pressed') === 'false'", 2400)
s = J("JSON.stringify({s: __perf.summary(), mem: __qaRenderer.info.memory, errs: __errs.length})")
d = json.loads(s); r = lambda v: round(v, 2) if isinstance(v, (int, float)) and v is not None else v
out = {'ready_s': round(ready, 2), 'ride_s': round(time.time() - ride0, 1), 'frames': d['s']['frames'], 'errors': d['errs'], 'mem': d['mem'],
       'interval': {k: r(v) for k, v in d['s']['interval'].items()},
       'draws': {k: d['s']['drawCalls'][k] for k in ('p50', 'p95', 'max')}, 'tris': {k: d['s']['triangles'][k] for k in ('p50', 'p95', 'max')},
       'cpu': {k: [r(v['p50']), r(v['p95'])] for k, v in d['s']['cpu'].items()}, 'gpu': {k: [r(v['p50']), r(v['p95'])] for k, v in d['s']['gpu'].items()}}
line = json.dumps(out)
print(line)
if os.environ.get('OUT'): open(os.environ['OUT'], 'w').write(line)
cdp('Target.closeTarget', targetId=TAB)
