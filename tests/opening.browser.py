"""The career clock opening. Run with browser-harness against a running local server (URL, default http://localhost:8000/)."""
import json, os, time

URL = os.environ.get('URL', 'http://localhost:8000/')
tab = new_tab('about:blank'); tab = tab if isinstance(tab, str) else tab['targetId']; activate_tab(tab)
cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True); cdp('Emulation.setFocusEmulationEnabled', enabled=True)
cdp('Page.addScriptToEvaluateOnNewDocument', source="window.__errors = []; addEventListener('error', (e) => { if (e.message) __errors.push(e.message); });")

def board(lang='en', width=1280, height=800, query=''):
    """Loads the page and starts the journey; returns once the opening is on screen."""
    cdp('Emulation.setDeviceMetricsOverride', width=width, height=height, deviceScaleFactor=1, mobile=False)
    goto_url(f'{URL}?nosw&qa=1&onboarding=skip&{query}'); time.sleep(.3)
    js(f"localStorage.setItem('lang', '{lang}')"); goto_url(f'{URL}?nosw&qa=1&onboarding=skip&{query}&again')
    until("document.body?.classList.contains('world-settled') && !document.querySelector('[data-intro-skip]').disabled", 60)
    js("document.querySelector('[data-intro-skip]').click()"); until("document.querySelector('#intro').classList.contains('cinema')", 4)
def until(condition, seconds):
    end = time.time() + seconds
    while time.time() < end:
        if js(condition): return
        time.sleep(.04)
    raise AssertionError(f'waited {seconds} s for: {condition}')
CLOSED = "!document.querySelector('#intro').open"
# looks at every frame of the film as it plays, small: how much there is to see in it (tools/opening/clock/shoot.py also refuses jumps between frames)
WATCH = """(() => { const film = document.querySelector('.opening-frame video'), g = new OffscreenCanvas(48, 30).getContext('2d', { willReadFrequently: true }); window.__film = [];
  const look = (_, { mediaTime }) => { g.drawImage(film, 0, 0, 48, 30); const now = g.getImageData(0, 0, 48, 30).data, n = 1440; let sum = 0, square = 0;
    for (let i = 0; i < now.length; i += 4) { const l = .299 * now[i] + .587 * now[i + 1] + .114 * now[i + 2]; sum += l; square += l * l; }
    __film.push([+mediaTime.toFixed(2), Math.sqrt(square / n - (sum / n) ** 2)]); film.requestVideoFrameCallback(look); };
  film.requestVideoFrameCallback(look); })()"""
LENS = "(() => { const c = __qaCamera; return [Math.round(c.view.offsetX), Math.round(c.view.offsetY), +c.zoom.toFixed(3)]; })()"

try:
    # the film lands on the live city, which waits framed exactly like it and then makes room for the panel
    board(width=1600, height=800)
    until("!!document.querySelector('.opening-frame video')", 4); js(WATCH); until("document.querySelector('.opening-frame video')?.currentTime > .3", 6)
    assert js("document.querySelector('.opening-frame video').muted"), 'browsers only start a silent film without asking'
    until("document.querySelector('.opening-frame video')?.currentTime > 4", 8)  # by then its near blocks are built
    frames = js('__qaWorldFrames'); time.sleep(1); assert js('__qaWorldFrames') == frames, 'the covered city rests and leaves the GPU to the film'
    until("document.querySelector('.opening-frame video')?.currentTime > 8", 12)
    assert js(LENS) == [0, 0, 1.25], ('the live picture is framed like the film', js(LENS))
    before = js('__qaWorldFrames'); time.sleep(.3); assert js('__qaWorldFrames') > before + 2, 'the city is drawn again before anyone sees it'
    until(CLOSED, 4); assert not js("document.querySelector('.opening-frame video')"), 'the film is released'
    film = js('__film'); plain = min(film, key=lambda f: f[1]); print(f'{len(film)} frames seen, the plainest {plain[1]:.0f} at {plain[0]} s')
    assert len(film) > 150 and plain[1] > 18, f'nothing to see at {plain[0]} s'  # the approved film never goes below 29; a frame of one colour is 0
    until(f"(() => {{ const [x, , zoom] = {LENS}; return x < -100 && zoom === 1; }})()", 4)

    # any key leaves the film at once
    board('pt'); until("document.querySelector('.opening-frame video')?.currentTime > .3", 6)
    assert 'clock-pt.mp4' in js("document.querySelector('.opening-frame video').src"), 'the film speaks the language of the page'
    cdp('Input.dispatchKeyEvent', type='keyDown', key='a', windowsVirtualKeyCode=65); cdp('Input.dispatchKeyEvent', type='keyUp', key='a', windowsVirtualKeyCode=65)
    start = time.time(); until(CLOSED, 2); print('skipped in %.1f s' % (time.time() - start))

    # a visit that starts further along the route leaves from the clock: it never sees a street in Sao Paulo
    board(query='x#olm'); until(CLOSED, 9); assert js("Math.round(__qaSwap.p * 100)") > 10, 'the bus is where the link said'

    # no motion: the picture and the title, then the city
    cdp('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'reduce'}]); board()
    title = js("(() => { const t = document.querySelector('.opening-tagline'), b = t.getBoundingClientRect(); return [t.textContent, b.width > 200, Math.abs(b.left + b.width / 2 - innerWidth / 2) < 2, b.top > innerHeight * .5]; })()")
    assert title == ['Every career has a journey', True, True, True] and not js("document.querySelector('.opening-frame video')"), title
    until(CLOSED, 6); cdp('Emulation.setEmulatedMedia', features=[])

    # the film never arrives: the same picture and title stand in for it
    cdp('Network.setBlockedURLs', urls=['*clock-en.mp4*']); board(); until("document.querySelector('#intro').classList.contains('opening-still')", 6); until(CLOSED, 6); cdp('Network.setBlockedURLs', urls=[])
    assert js('__errors') == [], js('__errors')
    print('opening passed')
finally:
    cdp('Target.closeTarget', targetId=tab)
