# The sky as visitors see it (browser-harness < tests/overcast-sky.browser.py): under a closed deck the haze behind the farthest
# buildings is never darker than they are, the deck keeps some relief, and cloud edges are soft instead of a printed dot screen.
import base64, io, os, time
URL = os.environ.get('URL', 'http://localhost:8000/')
from PIL import Image, ImageChops, ImageFilter, ImageStat
def js(e):
    r = cdp('Runtime.evaluate', expression=e, returnByValue=True, awaitPromise=True, _response_timeout=60)
    assert 'exceptionDetails' not in r, r.get('exceptionDetails'); return r['result'].get('value')
def shots(weather, stops):
    t = new_tab('about:blank'); activate_tab(t if isinstance(t, str) else t.get('targetId', t))
    cdp('Emulation.setDeviceMetricsOverride', width=1440, height=900, deviceScaleFactor=2, mobile=False)
    cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True)
    cdp('Page.enable'); cdp('Page.addScriptToEvaluateOnNewDocument', source="localStorage.setItem('theme','day')")
    goto_url(URL + '?qa=1&onboarding=skip&nosw&weather=' + weather)
    for _ in range(150):
        if js("!!document.body&&document.body.classList.contains('world-settled')"): break
        time.sleep(.4)
    else: raise AssertionError('the city did not settle')
    time.sleep(2); js("document.querySelector('#intro')?.dispatchEvent(new Event('cancel',{cancelable:true}))")
    js("{const s=document.createElement('style');s.textContent='.ob,#panel,.bar,header,nav,#route,#arrival,#ui-restore{visibility:hidden!important}#intro{display:none!important}';document.head.append(s)}")
    for p in stops:
        js("(async()=>{const s=await import('/js/scroll.js'),c=await import('/js/content.js'),L=await import('/js/world/layout.js'),n=c.stops.length;scrollTo({top:s.scrollYForStop(%d,n,document.documentElement.scrollHeight,innerHeight,s.stopMarks(L.routePoints(n))),behavior:'instant'})})()" % p)
        time.sleep(9)  # the look eases in over 3.5 s
        yield Image.open(io.BytesIO(base64.b64decode(cdp('Page.captureScreenshot', format='png', _response_timeout=60)['data']))).convert('L')
def patch(im, x, y, w, h): return im.crop((2 * x, 2 * y, 2 * (x + w), 2 * (y + h)))
mean = lambda im: ImageStat.Stat(im).mean[0]
fails = []
def check(ok, msg): print('ok  ' if ok else 'FAIL', msg); ok or fails.append(msg)
for name, im, sky, far in zip(('London', 'Glasgow'), shots('rain', (9, 12)), ((300, 70, 560, 30), (60, 55, 560, 30)), ((440, 118, 220, 20), (60, 105, 240, 30))):
    a, b = mean(patch(im, *sky)), mean(patch(im, *far)); check(a >= b, f'{name} in the rain: sky {a:.0f} against {b:.0f} on the far buildings')
    top = patch(im, sky[0], 4, sky[2], 60).resize((sky[2] // 8, 8), Image.BOX); s = ImageStat.Stat(top).stddev[0]; check(s >= 6, f'{name} deck relief {s:.1f}')
im = patch(next(shots('clear', (5,))), 570, 24, 150, 70)
grain = mean(ImageChops.difference(im, im.filter(ImageFilter.GaussianBlur(2)))); check(grain < 1.6, f'cloud edges: grain {grain:.2f}')
assert not fails, fails
print('PASS')
