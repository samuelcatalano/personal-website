# browser-harness < tests/stadium-crowd.browser.py (local preview; URL env override: BASE, default http://localhost:8000; about a minute)
# Wembley's concourses on desktop: the street's own people walk behind the glass, on both floors and past the doors. They stand still for a visitor who asked for
# less motion, cost nothing while the stadium is out of sight, and ?fx=-concourse brings the earlier still figures back.
import os, json, time
BASE = os.environ.get('BASE', 'http://localhost:8000')
def run(source):
    r = cdp('Runtime.evaluate', expression=source, returnByValue=True, awaitPromise=True, _response_timeout=60)
    if 'exceptionDetails' in r: raise RuntimeError(str(r['exceptionDetails'])[:700])
    return r['result'].get('value')
def visit(query, still=False):
    t = new_tab('about:blank'); t = t if isinstance(t, str) else t.get('targetId', t); activate_tab(t)
    cdp('Emulation.setDeviceMetricsOverride', width=1440, height=900, deviceScaleFactor=1, mobile=False)
    cdp('Emulation.setEmulatedMedia', features=[dict(name='prefers-reduced-motion', value='reduce' if still else 'no-preference')])
    cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True); cdp('Network.setBypassServiceWorker', bypass=True); cdp('Page.enable')
    cdp('Page.addScriptToEvaluateOnNewDocument', source="window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message)));{const w=console.error;console.error=(...a)=>{__errs.push(a.map(String).join(' ').slice(0,300));w(...a)}}")
    goto_url(BASE + '/?qa=1&onboarding=skip&nosw&weather=clear' + query)
    for _ in range(200):
        if run("!!document.body&&document.body.classList.contains('world-settled')"): break
        time.sleep(.3)
    else: raise RuntimeError('the city did not settle: ' + str(run('JSON.stringify(window.__errs)')))
    run("document.querySelector('#intro')?.dispatchEvent(new Event('cancel',{cancelable:true}))"); return t
def go(stop):
    run("(async()=>{const s=await import('/js/scroll.js'),c=await import('/js/content.js'),L=await import('/js/world/layout.js');const n=c.stops.length,m=s.stopMarks(L.routePoints(n)),D=document.documentElement.scrollHeight;scrollTo({top:s.scrollYForStop(%d,n,D,innerHeight,m),behavior:'instant'})})()" % stop); time.sleep(4)
# The share of the picture that changes in a second, on the lower floor between the stair towers, from a camera held still where
# the last stop's stands: nothing else moves there. The bus waits at the stop before, so the fireworks have not begun.
CHANGED = r'''(async () => {
 const T = await import('three'), g = __qaScene.getObjectByName('wembley-geometry').getObjectByName('Glass'), c = document.createElement('canvas'), k = c.getContext('2d', { willReadFrequently: true }), dom = __qaRenderer.domElement;
 __qaView({ p: [830.5, 10.6, 17.6], t: [835, 4.4, -58], fov: 20 }); await new Promise((ok) => setTimeout(ok, 1500));
 const frame = () => new Promise((ok) => requestAnimationFrame(() => { __qaPost.render(0); ok(); }));
 const at = [[-7, 2.75], [7, 4.05]].map(([x, y]) => new T.Vector3(x, y, 13.24 * Math.sqrt(1 - x * x / 421.9)).applyMatrix4(g.matrixWorld).project(__qaCamera)), X = at.map((p) => (p.x + 1) / 2 * dom.width), Y = at.map((p) => (1 - p.y) / 2 * dom.height);
 const x = Math.min(...X), y = Math.min(...Y), w = c.width = Math.round(Math.abs(X[1] - X[0])), h = c.height = Math.round(Math.abs(Y[1] - Y[0]));
 const shot = async () => { await frame(); k.drawImage(dom, x, y, w, h, 0, 0, w, h); return k.getImageData(0, 0, w, h).data; };
 const a = await shot(); await new Promise((ok) => setTimeout(ok, 1000)); const b = await shot();
 let moved = 0; for (let i = 0; i < a.length; i += 4) moved += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 75;
 __qaView(null); return moved / (w * h);
})()'''
PEOPLE = "globalThis.__qaStadium ? JSON.stringify(__qaStadium.snapshot()) : 'null'"

tab = visit(''); go(5); idle = run("globalThis.__qaStadium?.passes ?? -1"); time.sleep(1); out_of_sight = run("globalThis.__qaStadium?.passes ?? -1") - idle
go(19); a = json.loads(run(PEOPLE)); time.sleep(1); b = json.loads(run(PEOPLE)); go(18); changed = run(CHANGED); errors = run('JSON.stringify(window.__errs)'); cdp('Target.closeTarget', targetId=tab)
assert changed > .06, 'the people behind the glass do not move: %.4f of the picture changes' % changed
assert out_of_sight == 0, 'the stadium is drawn while out of sight'
assert a and 120 < len(a) < 256, 'people in the picture, which has room for 256: %s' % (a and len(a))
later = {p['id']: p for p in b}; walked = [((p['x'] - later[p['id']]['x']) ** 2 + (p['z'] - later[p['id']]['z']) ** 2) ** .5 for p in a if p['id'] in later]
assert len(walked) > 100 and min(walked) > .25, 'somebody stands still: %.2f' % min(walked)
assert len({p['model'] for p in a}) > 15 and {p['floor'] for p in a} >= {1, 2}, 'different people on both floors'
assert errors == '[]', errors
tab = visit('', still=True); go(19); shown = json.loads(run(PEOPLE)); go(18); still = run(CHANGED); cdp('Target.closeTarget', targetId=tab)
assert still < .002 and len(shown) > 120, 'reduced motion: %.4f changes, %d people' % (still, len(shown))
tab = visit('&fx=-concourse'); go(18); earlier = run(CHANGED); cdp('Target.closeTarget', targetId=tab)
assert earlier < .01, 'the switch keeps the still figures: %.4f changes' % earlier
print({'pass': True, 'changed': round(changed, 3), 'people': len(a), 'still': round(still, 4), 'earlier': round(earlier, 4)})
