# Fixed-camera look probe: screenshots, the flicker metric and slow-pan GIFs at the cameras in tools/qa/framings.json.
# Run in a dedicated headless Chrome (the owner's Chrome pauses rAF in background tabs):
#   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9431 \
#     --user-data-dir=/tmp/bh-perf --use-angle=metal --enable-gpu --ignore-gpu-blocklist about:blank &
#   OUT=/tmp/probe MODE=flicker THEME=day BU_NAME=perf BU_CDP_URL=http://127.0.0.1:9431 browser-harness < tools/qa/look-probe.py
# Env: OUT (dir, required), MODE shots|flicker|gif (default shots), THEME day|night, ONLY (comma list of framing names),
#      QUERY (extra query string, e.g. "fx=-specaa"), PRE (JS run after load, e.g. "__qaPost.passes.bloom.enabled=false"), WIDTH/HEIGHT/DPR (default 1440x900 at 2), WEATHER (default clear).
# The scene is frozen with an emulated prefers-reduced-motion: the clock, wind, traffic, walkers, grain, lens drops, SSR and water
# all hold still under it, so only the camera moves. The page is driven through ?qa hooks (__qaView sets the fixed camera and draws).
# Flicker metric (MODE=flicker): 17 frames, the camera slid sideways 0.25 render px per frame. Per pixel luminance (0-255):
#   d1 = mean |L[t+1] - L[t]|, d2 = mean |L[t+1] - 2 L[t] + L[t-1]|. A sub-pixel shift of a resolved edge changes its pixels
#   almost linearly, so d2 cancels it; aliasing (specular sparkle, moire, popping cut-outs) is not linear and stays in d2.
#   d2 is the headline number. Results go to OUT/flicker-<theme>.json.
import os, json, time, base64, io, math, subprocess
from PIL import Image, ImageChops, ImageMath, ImageStat

ROOT = os.path.join(os.getcwd(), 'tools', 'qa')  # run from the repository root
FRAMINGS = {k: v for k, v in json.load(open(os.path.join(ROOT, 'framings.json'))).items() if not k.startswith('_')}
OUT, MODE, THEME = os.environ['OUT'], os.environ.get('MODE', 'shots'), os.environ.get('THEME', 'day')
W, H, DPR = int(os.environ.get('WIDTH', 1440)), int(os.environ.get('HEIGHT', 900)), float(os.environ.get('DPR', 2))
MOVE = float(os.environ.get('MOVE', .25))  # flicker: render px per frame (0 = noise floor of the capture itself)
ONLY = [s for s in os.environ.get('ONLY', '').split(',') if s]
os.makedirs(OUT, exist_ok=True)

def J(expression):
    r = cdp('Runtime.evaluate', expression=expression, returnByValue=True, awaitPromise=True, _response_timeout=900)
    if 'exceptionDetails' in r: raise RuntimeError(str(r['exceptionDetails'])[:600])
    return r['result'].get('value')

def until(expression, tries=400, step=.5):
    for _ in range(tries):
        try:
            if J(expression): return True
        except Exception: pass
        time.sleep(step)
    return False

tab = new_tab('about:blank'); TAB = tab if isinstance(tab, str) else tab.get('targetId', tab); activate_tab(TAB)
cdp('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=DPR, mobile=False)
cdp('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'reduce'}])
cdp('Network.enable'); cdp('Network.setBypassServiceWorker', bypass=True); cdp('Network.setCacheDisabled', cacheDisabled=True)
cdp('Page.enable'); cdp('Page.addScriptToEvaluateOnNewDocument', source='localStorage.setItem("theme", %s)' % json.dumps(THEME))
cdp('Page.addScriptToEvaluateOnNewDocument', source="window.__errs=[];addEventListener('error',e=>__errs.push(e.message));{const e=console.error;console.error=(...a)=>{__errs.push(String(a[0]));e(...a)}}")
query = 'qa=1&weather=' + os.environ.get('WEATHER', 'clear') + ('&' + os.environ['QUERY'] if os.environ.get('QUERY') else '')
goto_url('http://localhost:8000/?' + query)
until("document.body.classList.contains('summary-mode') || document.body.classList.contains('world-ready')")
J("document.getElementById('load-experience')?.click()")  # reduced motion opens in summary mode: this is the visitor's own button
until("document.body.classList.contains('world-ready') && typeof __qaView === 'function'")
until("!document.body.classList.contains('intro-on') || document.querySelector('[data-intro-skip]')?.disabled === false", 120)
J("document.querySelector('[data-intro-skip]')?.click()"); time.sleep(2)
J("document.querySelector('[data-ob=\"skip\"]')?.click(); if (!document.body.classList.contains('ui-hidden')) document.querySelector('[data-hide]')?.click();"
  "const s = document.createElement('style'); s.textContent = '.ob,#ui-restore{display:none!important}'; document.head.append(s)")

if os.environ.get('PRE'): J(os.environ['PRE'])  # diagnosis: JS run once after load (e.g. switch a post pass off)

def go_stop(p):
    J("""(async()=>{const s=await import('/js/scroll.js'),c=await import('/js/content.js'),L=await import('/js/world/layout.js');
const n=c.stops.length,m=s.stopMarks(L.routePoints(n)),H=document.documentElement.scrollHeight;
const Y=p=>{const i=Math.floor(p),f=p-i,a=s.scrollYForStop(i,n,H,innerHeight,m),b=s.scrollYForStop(Math.min(n-1,i+1),n,H,innerHeight,m);return a+(b-a)*f};
scrollTo({top:Y(%f),behavior:'instant'})})()""" % p)

def view(p, t, fov):  # set the camera, then wait for two drawn frames (reduced motion draws on demand)
    for _ in range(2):
        n = J("__qaWorldFrames")
        J("__qaView({p:%s,t:%s,fov:%s})" % (json.dumps(p), json.dumps(t), fov))
        until("__qaWorldFrames > %d" % n, 100, .05)
    time.sleep(.15)

def grab(roi):  # full capture, then crop: a clipped captureScreenshot returns a stale frame in headless Chrome
    img = Image.open(io.BytesIO(base64.b64decode(cdp('Page.captureScreenshot', format='png')['data']))).convert('RGB')
    if roi:
        w, h = img.size
        img = img.crop((int(roi[0] * w), int(roi[1] * h), int((roi[0] + roi[2]) * w), int((roi[1] + roi[3]) * h)))
    return img

def slide(f, px):  # camera and target moved sideways by `px` render pixels at the target distance
    p, t = f['p'], f['t']
    d = [t[i] - p[i] for i in range(3)]; dist = math.sqrt(sum(v * v for v in d))
    right = [-d[2], 0, d[0]]; rl = math.hypot(right[0], right[2]); right = [v / rl for v in right]
    render_h = H * min(DPR, 1.5)  # scene.js caps the pixel ratio at 1.5 on desktop
    s = px * 2 * dist * math.tan(math.radians(f['fov'] / 2)) / render_h
    return [p[i] + right[i] * s for i in range(3)], [t[i] + right[i] * s for i in range(3)]

names = [n for n in FRAMINGS if (not ONLY or n in ONLY) and (MODE != 'flicker' or FRAMINGS[n]['flicker'] or n in ONLY)]
names.sort(key=lambda n: FRAMINGS[n]['stop'])
results, last = {}, None
for name in names:
    f = FRAMINGS[name]
    if f['stop'] != last: go_stop(f['stop']); time.sleep(8); last = f['stop']
    view(f['p'], f['t'], f['fov']); time.sleep(4); view(f['p'], f['t'], f['fov'])  # cells, LODs and textures settle
    if MODE == 'shots':
        grab(None).save(os.path.join(OUT, '%s-%s.png' % (name, THEME)))
    elif MODE == 'flicker':
        frames = []
        for k in range(17):
            view(*slide(f, MOVE * k), f['fov']); frames.append(grab(f['roi']).convert('L'))
        d1 = sum(ImageStat.Stat(ImageChops.difference(frames[k + 1], frames[k])).mean[0] for k in range(16)) / 16
        d2 = sum(ImageStat.Stat(ImageMath.lambda_eval(lambda a: a['convert']((abs(a['x'] - 2 * a['y'] + a['z']) + 1) / 2, 'L'),
                 x=frames[k + 1], y=frames[k], z=frames[k - 1])).mean[0] * 2 for k in range(1, 16)) / 15
        results[name] = {'d1': round(d1, 4), 'd2': round(d2, 4)}
        heat = None  # where it flickers: mean |second difference| per pixel, x8, next to the frame
        for k in range(1, 16):
            e = ImageMath.lambda_eval(lambda a: abs(a['x'] - 2 * a['y'] + a['z']), x=frames[k + 1], y=frames[k], z=frames[k - 1])
            heat = e if heat is None else ImageMath.lambda_eval(lambda a: a['h'] + a['e'], h=heat, e=e)
        heat = ImageMath.lambda_eval(lambda a: a['convert'](a['min'](a['h'] * 8 / 15, 255), 'L'), h=heat)
        both = Image.new('L', (heat.width * 2, heat.height)); both.paste(frames[8], (0, 0)); both.paste(heat, (heat.width, 0))
        both.thumbnail((1800, 1800)); both.save(os.path.join(OUT, 'heat-%s-%s%s.png' % (name, THEME, os.environ.get('TAG', ''))))
        print(name, results[name], flush=True)
    elif MODE == 'perf':  # GPU/CPU per frame at this camera (needs QUERY with perf): 90 frames drawn on demand, then __perf.summary()
        J("__perf.reset()")
        for k in range(90): view(*slide(f, k % 2 * .25), f['fov'])
        r = json.loads(J("JSON.stringify(__perf.summary())"))
        results[name] = {'gpu': [round(r['gpu']['total']['p50'], 3), round(r['gpu']['total']['p95'], 3)], 'cpu': [round(r['cpu']['total']['p50'], 3), round(r['cpu']['total']['p95'], 3)],
                         'draws': r['drawCalls']['p50'], 'tris': r['triangles']['p50'], 'mem': J("__qaRenderer.info.memory")}
        print(name, results[name], flush=True)
    elif MODE == 'gif':
        tmp = os.path.join(OUT, '_gif'); os.makedirs(tmp, exist_ok=True)
        for k in range(30):
            view(*slide(f, 3 * k), f['fov'])
            img = grab(f['roi']); img.thumbnail((720, 720)); img.save(os.path.join(tmp, '%02d.png' % k))
        subprocess.run(['magick', '-delay', '6', '-loop', '0', os.path.join(tmp, '*.png'), os.path.join(OUT, '%s-%s.gif' % (name, THEME))], check=True)
        for p in os.listdir(tmp): os.remove(os.path.join(tmp, p))
if MODE in ('flicker', 'perf'):
    json.dump(results, open(os.path.join(OUT, '%s-%s%s.json' % (MODE, THEME, os.environ.get('TAG', ''))), 'w'), indent=1)
print('errors', J("(window.__errs||[]).length"))
cdp('Target.closeTarget', targetId=TAB)
