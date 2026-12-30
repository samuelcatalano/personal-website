# The river mirrors the city as water does (browser-harness < tests/river-reflection.browser.py): smeared, not cut into hard-edged
# patches like camouflage, and the reflection the owner approved is still there.
import base64, io, os, time
URL = os.environ.get('URL', 'http://localhost:8000/')
from PIL import Image, ImageChops, ImageStat
def js(e):
    r = cdp('Runtime.evaluate', expression=e, returnByValue=True, awaitPromise=True, _response_timeout=60)
    assert 'exceptionDetails' not in r, r.get('exceptionDetails'); return r['result'].get('value')
def river():  # the open stretch between the bridge and the houses at the first London stop
    im = Image.open(io.BytesIO(base64.b64decode(cdp('Page.captureScreenshot', format='png', _response_timeout=60)['data']))).convert('L')
    return im.crop((1040, 780, 1520, 940))
t = new_tab('about:blank'); activate_tab(t if isinstance(t, str) else t.get('targetId', t))
cdp('Emulation.setDeviceMetricsOverride', width=1440, height=900, deviceScaleFactor=2, mobile=False)
cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True)
cdp('Page.enable'); cdp('Page.addScriptToEvaluateOnNewDocument', source="localStorage.setItem('theme','day')")
goto_url(URL + '?qa=1&onboarding=skip&nosw&weather=clear')
for _ in range(150):
    if js("!!document.body&&document.body.classList.contains('world-settled')"): break
    time.sleep(.4)
else: raise AssertionError('the city did not settle')
time.sleep(2); js("document.querySelector('#intro')?.dispatchEvent(new Event('cancel',{cancelable:true}))")
js("{const s=document.createElement('style');s.textContent='.ob,#panel,.bar,header,nav,#route,#arrival,#ui-restore{visibility:hidden!important}#intro{display:none!important}';document.head.append(s)}")
js("(async()=>{const s=await import('/js/scroll.js'),c=await import('/js/content.js'),L=await import('/js/world/layout.js'),n=c.stops.length;scrollTo({top:s.scrollYForStop(7,n,document.documentElement.scrollHeight,innerHeight,s.stopMarks(L.routePoints(n))),behavior:'instant'})})()")
time.sleep(5); im = river()
up = ImageChops.difference(im, ImageChops.offset(im, 0, 3)).histogram(); hard = 100 * sum(up[10:]) / sum(up)
js("__qaPost.passes.ssr.enabled=false"); time.sleep(1); bare = river(); js("__qaPost.passes.ssr.enabled=true")
shift = ImageStat.Stat(ImageChops.difference(im, bare)).mean[0]
print(f'hard edges {hard:.0f}% of the river, reflection moves it by {shift:.1f} of 255')
assert hard < 25, f'{hard:.0f}% of the river stands on a hard edge'
assert shift > 5, 'the reflection of the city is gone'
print('PASS')
