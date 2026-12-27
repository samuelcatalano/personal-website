"""The career clock entrance of wide screens. Run with browser-harness against a running local server (URL, default http://localhost:8000/).
PART=visit (default) is a first visit from the first picture to the city; PART=others is every other way in."""
import base64, io, json, os, time
from PIL import Image, ImageChops, ImageStat

URL, PART, OUT = os.environ.get('URL', 'http://localhost:8000/'), os.environ.get('PART', 'visit'), os.environ.get('OUT')
tab = new_tab('about:blank'); tab = tab if isinstance(tab, str) else tab['targetId']; activate_tab(tab)
cdp('Page.enable'); cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True); cdp('Network.clearBrowserCache'); cdp('Emulation.setFocusEmulationEnabled', enabled=True)
cdp('Page.addScriptToEvaluateOnNewDocument', source="""
  localStorage.setItem('lang', 'en'); localStorage.removeItem('theme'); window.__errors = []; addEventListener('error', (e) => { if (e.message) __errors.push(e.message); });
  for (const kind of ['error', 'warn']) { const say = console[kind]; console[kind] = (...words) => { __errors.push(words.join(' ')); say(...words); }; }""")

def until(condition, seconds):
    end = time.time() + seconds
    while time.time() < end:
        if js(condition): return
        time.sleep(.03)
    raise AssertionError(f'waited {seconds} s for: {condition}')
def visit(query='onboarding=force', width=1440, height=900):
    cdp('Emulation.setDeviceMetricsOverride', width=width, height=height, deviceScaleFactor=1, mobile=False)
    cdp('Page.navigate', url=f'{URL}?nosw&qa=1&{query}'); time.sleep(.15); until("document.querySelector('#intro')?.open", 10)
def key(name, code):
    for kind in ('keyDown', 'keyUp'): cdp('Input.dispatchKeyEvent', type=kind, key=name, code=name, windowsVirtualKeyCode=code)
def wheel(dy): cdp('Input.dispatchMouseEvent', type='mouseWheel', x=720, y=600, deltaX=0, deltaY=dy)
def shot(name=None):
    data = base64.b64decode(cdp('Page.captureScreenshot', format='png')['data'])
    if OUT and name: open(os.path.join(OUT, f'entrance-{name}.png'), 'wb').write(data)
    return Image.open(io.BytesIO(data)).convert('RGB')
def stop(): time.sleep(.9); return js("document.querySelector('.entrance-year').getAttribute('aria-valuetext')")
# two points of the dial: the corners are a little darker, nothing else comes between them
def alike(im, a, b): return max(abs(p - q) for p, q in zip(im.getpixel(a), im.getpixel(b)))
SAYS, READY, CLOSED = "document.querySelector('.entrance')?.dataset.says", "document.querySelector('.entrance')?.dataset.says === 'hint'", "!document.querySelector('#intro').open"
# every word on the dial stays inside its inner ring; every word at all inside the window; every button is large enough to press
FITS = """(() => { const u = parseFloat(getComputedStyle(document.querySelector('#intro')).getPropertyValue('--u')), cx = innerWidth / 2, cy = innerHeight / 2 + 296 * u, bad = [];
  for (const e of document.querySelectorAll('.entrance h2, #entrance-role, .entrance-hint, .entrance-stop b, .entrance-stop span, .entrance .plate, .entrance-direct, .entrance-links a, .entrance-lang')) { if (!e.getClientRects().length) continue;
    const text = document.createRange(); text.selectNodeContents(e); const r = (e.matches('.plate, .entrance-lang') ? e : text).getBoundingClientRect(), name = `${e.className || e.tagName} "${e.textContent.trim().slice(0, 20)}"`;
    if (r.left < 4 || r.right > innerWidth - 4 || r.top < 4 || r.bottom > innerHeight - 3) bad.push('outside the window: ' + name);
    if (e.closest('.entrance-dial')) { for (const x of [r.left, r.right]) for (const y of [r.top, r.bottom]) if (((x - cx) / (308 * u)) ** 2 + ((y - cy) / (301 * u)) ** 2 > 1) { bad.push('over the ring: ' + name); break; } }
    if (e.matches('.plate, .entrance-lang') && r.height < 36) bad.push(`only ${r.height} px high: ${name}`); }
  return bad; })()"""

try:
    if PART == 'visit':
        visit()
        assert js("document.querySelector('#intro').matches(':modal') && !document.querySelector('.intro-card')"), 'on a wide screen the clock takes the place of the ticket'
        assert js("[document.querySelector('#entrance-name').textContent, document.querySelector('#entrance-role').textContent.length > 40, [...document.querySelectorAll('[data-guide-choice] .plate')].map((b) => b.textContent)]") == ['Samuel Catalano', True, ['Show me around', 'Explore on my own']], 'who he is and what comes next are there before any picture'
        until("document.querySelector('.entrance').dataset.clock === 'live'", 3)
        assert js(f"{SAYS} === 'loading' && [...document.querySelectorAll('.entrance .plate')].every((b) => b.getAttribute('aria-disabled') === 'true')")
        js("document.querySelector('[data-onb-choice=explore]').click()"); assert not js("document.querySelector('#intro').dataset.started"), 'nothing to board before the city is there'
        for name, code in (('PageDown', 34), (' ', 32), ('End', 35)): key(name, code)
        time.sleep(.3); assert js('scrollY') == 0, 'the keys never move the page behind the clock'
        shot('loading'); until(READY, 40); time.sleep(2.3); rest = shot('ready')
        assert alike(rest, (720, 885), (560, 790)) < 30, ('the dial goes on to the edge of the window, with nothing over it', rest.getpixel((720, 885)), rest.getpixel((560, 790)))
        assert js("[...document.querySelectorAll('.entrance-links a')].map((a) => a.textContent)") == ['Resume', 'LinkedIn', 'GitHub']
        assert js("[document.activeElement.dataset.onbChoice, document.activeElement.matches(':focus-visible'), document.querySelector('.entrance-news').textContent]") == ['guide', False, 'Ready to depart.'], 'the first button has the focus; its ring waits for the keyboard'
        assert not js("performance.getEntriesByType('resource').some((r) => /boarding-atlas/.test(r.name))"), "the ticket's own picture is not downloaded"
        until("document.body.classList.contains('world-settled')", 30); until("(async () => { const drawn = __qaWorldFrames; await new Promise((r) => setTimeout(r, 500)); return __qaWorldFrames === drawn; })()", 12)  # the finished city rests behind the clock, once its near blocks are built
        # turning the years: wheel, keys, slider, drag
        assert js("document.querySelector('.entrance-year').getAttribute('aria-valuenow')") == '14'
        wheel(100); assert stop() == '2003, PUC-SP, São Paulo', 'after the current job comes the first one'; assert js(SAYS) == 'stop'
        key('ArrowRight', 39); assert stop().startswith('2011, Arizona'); key('ArrowUp', 38); assert stop().startswith('2003')
        for _ in range(24): cdp('Input.dispatchKeyEvent', type='keyDown', key='ArrowRight', code='ArrowRight', windowsVirtualKeyCode=39, autoRepeat=True); time.sleep(.02)
        assert stop()[:4] in ('2012', '2014', '2017'), ('a held key turns at a walking pace', stop()); key('Home', 36); assert stop().startswith('2003')
        js("document.querySelector('.entrance-year').focus()"); key('ArrowUp', 38); assert stop().startswith('2011'), 'a slider counts up with the up arrow'
        key('End', 35); assert stop().startswith('2024'); key('Home', 36); assert stop().startswith('2003')
        for kind, x, down in (('mousePressed', 640, 1), *(('mouseMoved', 640 - 20 * i, 1) for i in range(1, 14)), ('mouseReleased', 380, 0)): cdp('Input.dispatchMouseEvent', type=kind, x=x, y=330, button='left', buttons=down, clickCount=1); time.sleep(.016)
        assert stop()[:4] in ('2014', '2017', '2019'), 'dragging the dial to the left moves on in time'
        for w, h in ((1920, 1080), (1366, 640), (1024, 768), (1100, 520), (2560, 1080), (1440, 900)):
            cdp('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False); time.sleep(.25); assert js(FITS) == [], (w, h, js(FITS))
        js("document.querySelector('.entrance [data-lang]').click()"); time.sleep(.3); assert js("[document.querySelector('[data-onb-choice=explore]').textContent, document.querySelector('.entrance-links a').textContent]") == ['Explorar sozinho', 'Currículo']; assert js(FITS) == [], js(FITS)
        js("document.querySelector('.entrance [data-lang]').click()"); time.sleep(.5)
        # boarding: the words leave, the clock comes back to today and moves in, and the film carries on from that very picture
        js("""(() => { const intro = document.querySelector('#intro'); window.__seam = null; new MutationObserver((_, watcher) => { if (!intro.classList.contains('cinema')) return; watcher.disconnect();
          __seam = { still: getComputedStyle(intro.querySelector('.opening-frame')).backgroundImage.match(/clock-..[.]webp/)?.[0], film: intro.querySelector('.opening-frame video')?.src.match(/clock-..[.]mp4/)?.[0], words: getComputedStyle(intro.querySelector('.entrance-dial')).opacity }; }).observe(intro, { attributes: true, attributeFilter: ['class'] }); })()""")
        js("document.querySelector('[data-onb-choice=explore]').click()"); start = time.time(); assert js("document.querySelector('#intro').dataset.choice") == 'explore'
        until("document.querySelector('#intro').classList.contains('cinema')", 3); live = shot('seam-live'); print('the film took over %.2f s after the click' % (time.time() - start))
        assert js('__seam') == {'still': 'clock-en.webp', 'film': 'clock-en.mp4', 'words': '0'}, js('__seam')
        film = Image.open(os.path.join(os.environ.get('ROOT', os.getcwd()), 'assets/opening/clock-en.webp')).convert('RGB').resize((1440, 900), Image.LANCZOS)
        for name, box in (('sky', (0, 0, 1440, 60)), ('skyline', (380, 60, 1060, 200)), ('dial', (380, 260, 1060, 740))):
            apart = sum(ImageStat.Stat(ImageChops.difference(live.crop(box), film.crop(box))).mean) / 3; print(f'{name}: {apart:.1f} of 255 between the live clock and the first frame'); assert apart < 6, name
        until("document.querySelector('.opening-frame video')?.currentTime > 2.2", 6); played = 0; turning = shot('film'); assert alike(turning, (720, 885), (560, 700)) < 30, 'nothing covers the dial in the film either'
        assert js("(() => { const b = document.querySelector('.opening-skip'), r = b.getBoundingClientRect(); return b.textContent === 'Skip intro' && r.height >= 40 && innerWidth - r.right > 10 && innerWidth - r.right < 60 && innerHeight - r.bottom > 10 && innerHeight - r.bottom < 60; })()"), 'the way out of the film is in the corner'
        for _ in range(500):
            open_now, at = js("[document.querySelector('#intro').open, document.querySelector('.opening-frame video')?.currentTime ?? 0]"); played = max(played, at)
            if not open_now: break
            time.sleep(.03)
        assert played > 8, f'the whole film plays: it stopped at {played:.1f} s'
        assert js("[!!document.querySelector('.entrance-clock'), document.activeElement.matches('#panel :is(h1, h2)'), document.body.classList.contains('journey-started')]") == [False, True, True], 'the clock is put away and the panel has the focus'
        time.sleep(1.5); shot('city'); assert js('__qaCamera.zoom') == 1, 'the city makes room for the panel'
    else:
        # somebody who has been here before just starts, with the keyboard
        visit('onboarding=skip', 1280, 800); until(READY, 40)
        assert js("[...document.querySelectorAll('.entrance .plate')].filter((b) => b.offsetParent).map((b) => b.textContent)") == ['Start the Journey']; assert js(FITS) == [], js(FITS)
        key(' ', 32); assert js("document.querySelector('#intro').dataset.started") == 'true'; until("document.querySelector('.opening-frame video')?.currentTime > .1", 5)
        wheel(240); key('PageDown', 34); until(CLOSED, 2); assert js('scrollY') == 0, 'whoever scrolls or presses a key during the film leaves it, and arrives at the first stop'
        # the first scene is enough to leave: Esc, or straight to the CV, without the film and with the city as it always is
        for leave in ('key', 'cv'):
            visit('onboarding=skip', 1280, 800); until(READY, 40)
            if leave == 'key': key('Escape', 27)
            else: js("document.querySelector('.entrance [data-intro-direct]').click()")
            until(CLOSED, 2); assert not js("document.querySelector('.opening-frame video')"); time.sleep(1.6); assert js("[__qaCamera.zoom, !!document.querySelector('.entrance-clock')]") == [1, False]
        assert js("document.querySelector('.profile-more').open"), 'the CV link opens the full profile'
        # a window that was wide and is made narrow keeps its screen; one that opens narrow has the ticket, exactly as before
        visit('onboarding=skip', 1280, 800); cdp('Emulation.setDeviceMetricsOverride', width=960, height=800, deviceScaleFactor=1, mobile=False); time.sleep(.4); assert js("document.querySelector('.entrance-dial').offsetParent !== null") and js(FITS) == [], js(FITS)
        visit('onboarding=skip', 960, 800); assert js("!!document.querySelector('.intro-card') && !document.querySelector('.entrance')")
        # an old page from the cache beside new modules (sw.js serves the page after 4 s): the ticket, and a site that works
        old = cdp('Page.addScriptToEvaluateOnNewDocument', source="document.addEventListener('readystatechange', () => document.getElementById('entrance')?.remove())")['identifier']; visit('onboarding=skip', 1280, 800); assert js("!!document.querySelector('.intro-card') && __errors.length === 0"), js('__errors'); cdp('Page.removeScriptToEvaluateOnNewDocument', identifier=old)
        # no motion: the clock stands on today and only the line fills; then the title, then the city
        cdp('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'reduce'}]); visit(width=1280, height=800); until("document.querySelector('.entrance').dataset.clock === 'live'", 3)
        assert js("document.querySelector('.entrance-year').getAttribute('aria-valuenow')") == '14'; until(READY, 40); js("document.querySelector('[data-onb-choice=explore]').click()"); until("document.querySelector('#intro').classList.contains('opening-still')", 2); until(CLOSED, 7)
        cdp('Emulation.setEmulatedMedia', features=[])
        # a browser that cannot draw off the page: the film's first picture stands in, and everything else still works
        old = cdp('Page.addScriptToEvaluateOnNewDocument', source='delete HTMLCanvasElement.prototype.transferControlToOffscreen')['identifier']; visit(width=1280, height=800); until("document.querySelector('.entrance').dataset.clock === 'still'", 3)
        assert 'clock-en.webp' in js("getComputedStyle(document.querySelector('.entrance'), '::before').backgroundImage"); until(READY, 40); shot('still'); js("document.querySelector('[data-onb-choice=guide]').click()"); until("document.querySelector('.opening-frame video')?.currentTime > .1", 5)
        cdp('Page.removeScriptToEvaluateOnNewDocument', identifier=old)
    assert js('__errors') == [], js('__errors')
    print(f'entrance passed: {PART}')
finally:
    cdp('Target.closeTarget', targetId=tab)
