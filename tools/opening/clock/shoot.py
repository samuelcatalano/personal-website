# The camera crew of render.py: runs inside browser-harness, which brings cdp(), new_tab(), goto_url() and activate_tab(). One browser each.
# STAGE=layers: JOBS "night:0-269 sunrise:205-269" renders hours of the city. STAGE=film: JOBS "en:0-89" puts finished frames together.
# For the live clock of the entrance: STAGE=photos takes the hours in JOBS straight on, STAGE=pictures makes its pictures out of them. SHAPE=round: dial and city. SHAPE=sky.
import base64, io, json, os, time
from PIL import Image, ImageChops, ImageStat
STAGE, SHAPE, WORK, URL, FPS = os.environ['STAGE'], os.environ['SHAPE'], os.environ['WORK'], os.environ['URL'], int(os.environ['FPS'])
WIDTH, HEIGHT, RATIO = {'film': (1440, 900, 1.5), 'round': (2100, 2100, 1.5), 'sky': (2048, 512, 2)}[SHAPE]
HOURS = ('sunrise', 'morning', 'golden', 'dusk', 'night')
# what each picture holds, as a slice in depth, and how it is photographed: as it is on a black sky, then without its glow on black and on white, which tells how much of a pixel it covers
SLICES = {'round': {'dial': 'near: far - 100, far: far - cut', 'city': 'near: far - cut, far: far + 400'}, 'sky': {'sky': 'near: .1, far: .2'}}.get(SHAPE, {})
WAYS = {'': 'sky: [0, 0, 0, 2], glow: true'} if SHAPE == 'sky' else {'': 'sky: [0, 0, 0, 1], glow: true', '-black': 'sky: [0, 0, 0, 1], glow: false', '-white': 'sky: [900, 900, 900, 1], glow: false'}
JOBS = [(name, *map(int, span.split('-'))) for name, span in (job.split(':') for job in os.environ['JOBS'].split())]
CLOCK = '''(() => { const raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window), now = performance.now.bind(performance), queue = new Map(); let on = false, t = 0, id = 1e6;
  window.requestAnimationFrame = (f) => { if (!on) return raf(f); queue.set(++id, f); return id; }; window.cancelAnimationFrame = (i) => { if (!queue.delete(i)) caf(i); }; performance.now = () => on ? t : now();
  window.__clock = { hold() { t = now(); on = true; }, step(ms) { t += ms; const run = [...queue.values()]; queue.clear(); for (const f of run) f(t); } }; window.__errors = []; addEventListener('error', (e) => __errors.push(e.message)); })();
  window.__film = { split: 10, shadow: 8192 }; localStorage.setItem('theme', 'day');'''  # time moves only when a frame is finished

def js(expression):
    r = cdp('Runtime.evaluate', expression=expression, returnByValue=True, awaitPromise=True, _response_timeout=120)
    if 'exceptionDetails' in r: raise SystemExit('page error: ' + str(r['exceptionDetails'])[:900])
    return r['result'].get('value')
def until(expression, seconds=60):
    end = time.time() + seconds
    while time.time() < end:
        if cdp('Runtime.evaluate', expression=expression, returnByValue=True, _response_timeout=60)['result'].get('value'): return
        time.sleep(.2)
    raise SystemExit('waited too long for ' + expression)
def picture(kind, **more): return base64.b64decode(cdp('Page.captureScreenshot', format=kind, _response_timeout=60, **more)['data'])

tab = new_tab('about:blank'); tab = tab if isinstance(tab, str) else tab.get('targetId', tab); activate_tab(tab); start = time.time()
cdp('Emulation.setDeviceMetricsOverride', width=WIDTH, height=HEIGHT, deviceScaleFactor=RATIO, mobile=False); cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True); cdp('Page.enable')
if STAGE in ('layers', 'photos'):
    cdp('Page.addScriptToEvaluateOnNewDocument', source=CLOCK.replace('split: 10', 'split: 10, stars: 0') if SHAPE == 'sky' else CLOCK);  # the live clock draws its own stars
    goto_url(URL + '?nosw&qa=1&weather=clear&reflect=0'); until("document.body?.classList.contains('world-settled')", 90)
    js("document.querySelector('[data-intro-direct]').click()"); time.sleep(1.5)  # past the entrance without the film
    js("document.body.classList.add('ui-hidden'); document.head.append(Object.assign(document.createElement('style'), { textContent: 'body > :not(#world) { visibility: hidden !important } ::-webkit-scrollbar { display: none }' }))"); time.sleep(1)
    js("(async () => { window.__rig = await import('/tools/opening/clock/clock.js'); window.__time = await import('/tools/opening/clock/timeline.js'); __clock.hold(); })()"); time.sleep(.3); print('ready %.0f s' % (time.time() - start), flush=True)
    for hour, a, b in JOBS:
        folder = f'{WORK}/{STAGE}/{hour}'; os.makedirs(folder, exist_ok=True); frames = [0] if STAGE == 'photos' else [i for i in range(a, b + 1) if hour in js(f'__time.hoursAt({i / FPS})')]
        if not frames: continue
        js(f"__rig.setHour('{hour}'); __rig.setPose({frames[0] / FPS}); document.dispatchEvent(new Event('visibilitychange'))")  # back from a hidden tab the site takes its new look at once instead of easing over
        built, still, steps, limit = -1, 0, 0, time.time() + 40
        while time.time() < limit and (still < 20 or steps < 60):  # the city rebuilds its near blocks one at a time
            js('__clock.step(100)'); steps += 1; n = js('__rig.detailed()'); still = still + 1 if n == built else 0; built = n; time.sleep(.01)
        print(hour, len(frames), 'frames,', built, 'detailed blocks, %.0f s' % (time.time() - start), flush=True)
        if STAGE == 'photos':
            for name, slice in SLICES.items():
                for way, sky in WAYS.items():
                    js(f"(async () => {{ const {{ far, cut }} = (await import('/js/entrance/clock.js')).PICTURE; __rig.photograph({{ {slice}, {sky} }}); __rig.frame(0, 18, () => __clock.step(0)); }})()"); open(f'{folder}/{name}{way}.png', 'wb').write(picture('png'))
            continue
        for i in frames:
            js(f"__rig.frame({i / FPS}, {'' if hour == 'sunrise' else '-2 + '}__time.samplesAt({i / FPS}), __clock.step)"); data = picture('jpeg', quality=97); small = Image.open(io.BytesIO(data)).convert('L').resize((96, 60))
            if sum(p <= 1 for p in small.getdata()) > 115: raise SystemExit(f'{hour} frame {i}: black areas. One invalid pixel in the city spreads like this through the bloom: find what draws it')
            open(f'{folder}/{i:04d}.jpg', 'wb').write(data)
    errors = js('JSON.stringify([...new Set(__errors)])')
    if errors != '[]': raise SystemExit('errors in the page: ' + errors[:600])
elif STAGE == 'pictures':
    goto_url(URL + 'tools/opening/clock/composite.html'); until("typeof window.picture === 'function'")
    def blended(name, way='', **options): js(f"picture({json.dumps({h: f'/photos/{h}/{name}{way}.png' for h in HOURS})}, {json.dumps(options)})"); return Image.open(io.BytesIO(picture('png'))).convert('RGB')
    for name in SLICES:
        im = blended(name, strip=SHAPE == 'sky')
        if SHAPE == 'round':
            covered = blended(name, '-white', black={h: f'/photos/{h}/{name}-black.png' for h in HOURS}).convert('L'); im.putalpha(covered)
            middle = covered.getpixel((covered.width // 2, covered.height // 2))
            if covered.getpixel((40, 40)) or middle != (255 if name == 'dial' else 0): raise SystemExit(f'{name}: the sky should be empty and only the dial solid, found {covered.getpixel((40, 40))} and {middle}')
        im.save(f'{WORK}/world-{name}.avif', quality=72, speed=3)
else:
    goto_url(URL + 'tools/opening/clock/composite.html'); until("typeof window.composite === 'function'")
    for lang, a, b in JOBS:
        folder = f'{WORK}/film-{lang}'; os.makedirs(folder, exist_ok=True); before = None
        for i in range(a, b + 1):
            layers = {h: f'/layers/{h}/{i:04d}.jpg' for h in ('sunrise', 'morning', 'golden', 'dusk', 'night') if os.path.exists(f'{WORK}/layers/{h}/{i:04d}.jpg')}
            js(f"composite({i / FPS}, {json.dumps(layers)}, '{lang}')"); data = picture('png'); open(f'{folder}/{i:04d}.png', 'wb').write(data)
            now = Image.open(io.BytesIO(data)).convert('RGB').resize((48, 30), Image.BOX); plain = ImageStat.Stat(now.convert('L')).stddev[0]; step = sum(ImageStat.Stat(ImageChops.difference(now, before)).mean) / 3 if before else 0; before = now
            if plain < 18 or step > 34: raise SystemExit(f'{lang} frame {i}: ' + (f'almost one colour ({plain:.0f})' if plain < 18 else f'a jump of {step:.0f} from the frame before') + '. The approved film stays above 29 and below 25: look at this frame')
            if i == 0: Image.open(io.BytesIO(data)).convert('RGB').save(f'{folder}/still.webp', quality=84, method=6)
print('done %.0f s' % (time.time() - start)); cdp('Target.closeTarget', targetId=tab)
