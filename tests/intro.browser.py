"""Run with browser-harness. Desktop only: the mobile path is paused."""
import os
import time

mobile = False  # mobile path paused; see CLAUDE.md
board = not mobile or os.environ.get('BOARD') == '1'
out = os.environ.get('OUT')
choice = os.environ.get('BOARD_CHOICE', 'explore')
assert choice in ('guide', 'explore', 'start')
detaches = not mobile and choice != 'start'
action = f'[data-onb-choice={choice}]' if detaches else '[data-intro-skip]'

def arrow(key, code, count=1):
    for _ in range(count):
        cdp('Input.dispatchKeyEvent', type='keyDown', key=key, windowsVirtualKeyCode=code)
        cdp('Input.dispatchKeyEvent', type='keyUp', key=key, windowsVirtualKeyCode=code)

def drive_to(key, code, stop):
    for _ in range(20):
        arrow(key, code)
        current = js("document.querySelector('.intro-stations [aria-current]').dataset.stop")
        if current == stop:
            return
    raise AssertionError(f'{key} did not reach {stop}. Last stop was {current}.')

opaque_ticket_background = r"""(() => {
  const intro = document.getElementById('intro');
  const backdrop = getComputedStyle(intro, '::backdrop');
  const pixel = document.createElement('canvas').getContext('2d');
  pixel.fillStyle = backdrop.backgroundColor;
  pixel.fillRect(0, 0, 1, 1);
  return pixel.getImageData(0, 0, 1, 1).data[3] === 255 &&
    /^url\("[^"]*\/clock-(?:en|pt)\.webp\?v=\d+"\)$/.test(backdrop.backgroundImage) &&
    backdrop.backgroundSize === 'cover' &&
    getComputedStyle(intro).backdropFilter === 'none';
})()"""

tab = new_tab('about:blank')
tab_id = tab if isinstance(tab, str) else tab['targetId']
activate_tab(tab_id)
try:
    cdp('Emulation.setDeviceMetricsOverride', width=375 if mobile else 1280,
        height=812 if mobile else 800, deviceScaleFactor=1, mobile=mobile)
    if mobile:
        cdp('Emulation.setTouchEmulationEnabled', enabled=True)
        cdp('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'reduce'}])
    cdp('Network.enable')
    cdp('Network.setCacheDisabled', cacheDisabled=True)
    cdp('Page.addScriptToEvaluateOnNewDocument', source="""
      localStorage.setItem('lang', '%s'); localStorage.setItem('theme', '%s'); localStorage.removeItem('samuel-portfolio-visited');
      window.__introErrors = [];
      addEventListener('error', e => { if (e.message) __introErrors.push(e.message); });
      const logError = console.error;
      console.error = (...args) => { __introErrors.push(args.join(' ')); logError(...args); };
    """ % ('pt' if mobile else 'en', 'night' if mobile else 'day'))
    url = os.environ.get('URL', 'http://localhost:8000/')
    separator = '&' if '?' in url else '?'
    goto_url(f"{url}{separator}onboarding={'force' if detaches else 'skip'}")
    for _ in range(80):
        if js("!!document.querySelector('#intro[open]') || document.body?.classList.contains('no-webgl')"): break
        time.sleep(.25)
    assert js("document.querySelector('#intro').matches(':modal')"), js("[document.querySelector('#intro')?.outerHTML.slice(0, 130), document.body.className, window.__introErrors]")
    assert js("""(() => {
      const slider = document.querySelector('#intro [role=slider]');
      const max = Number(slider.getAttribute('aria-valuemax'));
      slider.focus();
      for (const [key, expected] of [['End', max], ['ArrowDown', max - 1], ['ArrowUp', max], ['Home', 0]]) {
        slider.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        const actual = Number(slider.getAttribute('aria-valuenow'));
        if (actual !== expected) throw Error(`${key}: slider value ${actual}, expected ${expected}`);
      }
      slider.blur();
      return true;
    })()""")
    assert js(opaque_ticket_background), 'The loading ticket uses the full opaque atlas'
    assert js("document.querySelector('.intro-stations').children.length === 4"), 'Expected four illustrated stops'
    assert js("document.querySelector('.intro-stations [aria-current]').dataset.previewStop === 'sp'")
    assert js("[...document.querySelectorAll('.intro-stations li')].map(e => e.dataset.stop).join(',') === 'puc,move,toGlasgow,backLondon'")
    assert js("""(() => {
      const labels = [...document.querySelectorAll('.intro-stations li')], nodes = document.querySelectorAll('.road .node');
      return labels.every((label, i) => Math.abs((label.getBoundingClientRect().left + label.getBoundingClientRect().width / 2) - (nodes[[0, 6, 10, 13][i]].getBoundingClientRect().left + nodes[[0, 6, 10, 13][i]].getBoundingClientRect().width / 2)) < 1);
    })()"""), 'City labels align with their route stops'
    assert js("""(() => { const slider = document.querySelector('#intro [role=slider]'); slider.focus(); slider.dispatchEvent(new KeyboardEvent('keydown', {key: 'End', bubbles: true, cancelable: true})); return document.querySelector('.intro-stations [aria-current]').dataset.stop === 'backLondon' && document.querySelector('#intro').dataset.preview === 'london'; })()"""), 'The last stop returns to London'
    js("document.querySelector('#intro [role=slider]').dispatchEvent(new KeyboardEvent('keydown', {key: 'Home', bubbles: true, cancelable: true})); document.activeElement.blur()")
    assert js("document.querySelector('.intro-mouse-reference').getBoundingClientRect().height > 0")
    assert js("document.querySelector('.intro-mouse-reference').complete && document.querySelector('.intro-mouse-reference').naturalWidth > 0"), 'Mouse reference image must load'
    assert js("!document.querySelector('.intro-scroll-arrows') && getComputedStyle(document.querySelector('.intro-mouse-reference')).animationName === 'none'"), 'The mouse hint uses the supplied artwork without CSS animation or added arrows'
    assert js("getComputedStyle(document.querySelector('.route-vehicle .mini')).display !== 'none'")
    assert js("getComputedStyle(document.querySelector('.route-vehicle .bus')).display === 'none'")
    assert js("document.querySelectorAll('#intro .actions button').length === 1 && !!document.querySelector('#intro .intro-lang')"), 'The intro has one action button; the language toggle is separate'
    assert js(f"document.querySelector('{action}').getBoundingClientRect().height >= 44")
    assert js("document.querySelector('[data-intro-skip]').textContent.length > 3")  # progress label while loading, the call to start afterwards
    if not mobile: assert js("document.querySelectorAll('#intro-hint kbd').length === 2"), 'The arrows are drawn as key caps'
    assert js("document.querySelector('.intro-card').getBoundingClientRect().right <= innerWidth")
    assert js("getComputedStyle(document.querySelector('#loading')).display === 'none'")
    if out:
        capture_screenshot(os.path.join(out, 'intro-mobile.png' if mobile else 'intro-desktop.png'))
    if mobile:
        assert 'Deslize' in js("document.getElementById('intro-hint').textContent")
        x, y = js("(()=>{const r=document.querySelector('.intro-map').getBoundingClientRect();return [r.x+r.width/2,r.y+90]})()")
        cdp('Input.dispatchTouchEvent', type='touchStart', touchPoints=[{'x': x, 'y': y}])
        cdp('Input.dispatchTouchEvent', type='touchMove', touchPoints=[{'x': x, 'y': y - 50}])
        cdp('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[])
    else:
        assert js("document.querySelector('#intro').open")  # Skip is disabled while the city loads, so it cannot hold the focus yet
        x, y = js("(()=>{const r=document.querySelector('.intro-windshield').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        cdp('Input.dispatchMouseEvent', type='mouseWheel', x=x, y=y, deltaX=0, deltaY=120)
        js("new Promise(requestAnimationFrame)")
    assert js("Number(document.querySelector('#intro').style.getPropertyValue('--p')) > 0")
    assert js("document.querySelector('#intro').dataset.dir === 'down'"), 'Forward should highlight the down arrow for wheel, touch and keyboard'
    if not mobile:
        js("document.querySelector('#intro .intro-lang').focus()")
        assert js("document.activeElement.matches('#intro .intro-lang')")
        drive_to('ArrowLeft', 37, 'puc')
        drive_to('ArrowRight', 39, 'move')
        assert js("document.querySelector('#intro').dataset.dir === 'down'")
        assert js("getComputedStyle(document.querySelector('.route-vehicle .bus')).display !== 'none'")
        if out:
            time.sleep(.25)
            capture_screenshot(os.path.join(out, 'intro-london.png'))
        drive_to('ArrowRight', 39, 'toGlasgow')
        assert js("document.querySelector('#intro').dataset.preview === 'glasgow'")
        assert js("getComputedStyle(document.querySelector('.route-vehicle .bus')).display !== 'none'")
        drive_to('ArrowRight', 39, 'backLondon')
        assert js("document.querySelector('#intro').dataset.preview === 'london'")
        js("document.activeElement.blur()")
        drive_to('ArrowLeft', 37, 'toGlasgow')
        drive_to('ArrowLeft', 37, 'move')
        drive_to('ArrowLeft', 37, 'puc')
        assert js("document.querySelector('#intro').dataset.dir === 'up'")
    if not detaches:
        alignment = js("""(() => {
          const stub = document.querySelector('.intro-side').getBoundingClientRect(); // the boarding pass keeps the action on its tear-off stub
          const skip = document.querySelector('[data-intro-skip]').getBoundingClientRect();
          return { delta: stub.x + stub.width / 2 - skip.x - skip.width / 2, stub: [stub.x, stub.width], skip: [skip.x, skip.width] };
        })()""")
        assert abs(alignment['delta']) < 1, f'Skip should be centered in the ticket stub: {alignment}'
    if not js("document.body.classList.contains('world-settled')"):
        assert js("document.querySelector('[data-intro-skip]').disabled"), 'Skip stays disabled until the whole city has loaded'
    for _ in range(240):
        if js("document.body.classList.contains('world-settled')"): break
        time.sleep(.25)
    assert js("document.body.classList.contains('world-settled')")
    assert js(opaque_ticket_background), 'The rendered city stays covered until boarding'
    assert js("!document.querySelector('[data-intro-skip]').disabled"), 'Skip opens once the city has settled'
    assert js("(() => { const copy = document.documentElement.lang.startsWith('pt') ? 'Começar a viagem' : 'Start the Journey'; return document.querySelector('[data-intro-skip]').textContent === copy; })()"), 'Skip shows the localized start copy'
    js("Object.assign(document.querySelector('.intro-card').style, {transition:'none', transform:'none'})")
    if mobile:
        js("document.querySelector('[data-intro-skip]').click()")
    else:
        cdp('Page.bringToFront')
        cdp('Emulation.setFocusEmulationEnabled', enabled=True)
        x, y = js("""(() => {
          const rect = document.querySelector('.intro-side').getBoundingClientRect();
          return [rect.left + 14, rect.top + 24];
        })()""")
        cdp('Input.dispatchMouseEvent', type='mousePressed', x=x, y=y, button='left', buttons=1, clickCount=1)
        cdp('Input.dispatchMouseEvent', type='mouseMoved', x=x + 90, y=y, button='left', buttons=1)
        cdp('Input.dispatchMouseEvent', type='mouseReleased', x=x + 90, y=y, button='left', buttons=0, clickCount=1)
        assert js("""(() => {
          const intro = document.querySelector('#intro');
          return intro.open && !intro.dataset.started && !intro.querySelector('.intro-peeling') &&
            getComputedStyle(intro.querySelector('.intro-side')).transform === 'none';
        })()"""), 'Dragging the stub neither moves it nor starts boarding'
        js("""(() => {
          const intro = document.querySelector('#intro');
          const card = intro.querySelector('.intro-card');
          const paper = card.querySelector('.intro-side');
          const transitions = [];
          paper.addEventListener('transitionrun', event => {
            if (event.target === paper && card.classList.contains('intro-peeling')) transitions.push(event.propertyName);
          });
          window.__boardingCut = null;
          const observer = new MutationObserver(() => {
            if (!intro.classList.contains('cinema')) return;
            window.__boardingCut = {
              still: getComputedStyle(intro.querySelector('.opening-frame')).backgroundImage.match(/clock-..[.]webp/)?.[0],
              video: intro.querySelector('.opening-frame video')?.src.match(/clock-..[.]mp4/)?.[0],
              released: transitions.includes('transform') && transitions.includes('opacity'),
              filter: getComputedStyle(paper).filter
            };
            observer.disconnect();
          });
          observer.observe(intro, { attributes: true, attributeFilter: ['class'] });
        })()""")
        if detaches:
            x, y = js(f"""(() => {{
              const rect = document.querySelector('{action}').getBoundingClientRect();
              return [rect.x + rect.width / 2, rect.y + rect.height / 2];
            }})()""")
            click_at_xy(x, y)
        else:
            js("document.querySelector('[data-intro-skip]').focus()")
            cdp('Input.dispatchKeyEvent', type='keyDown', key=' ', code='Space', windowsVirtualKeyCode=32)
            cdp('Input.dispatchKeyEvent', type='keyUp', key=' ', code='Space', windowsVirtualKeyCode=32)
    if board:
        if not mobile:
            if detaches:
                assert js("""(() => {
                  const intro = document.querySelector('#intro');
                  const card = intro.querySelector('.intro-card');
                  const paper = card.querySelector('.intro-side');
                  const style = getComputedStyle(paper);
                  return !intro.classList.contains('bell') && !intro.classList.contains('opening') &&
                    card.classList.contains('intro-peeling') && card.querySelectorAll('.intro-side').length === 1 &&
                    style.filter === 'none' && style.transitionDuration === '0.7s, 0.52s' &&
                    style.transitionDelay === '0s, 0.18s' &&
                    getComputedStyle(card.querySelector('.intro-boarded-stamp')).display === 'block';
                })()"""), 'The stub moves for 700 ms and fades after the motion starts'
                assert js("document.querySelector('#intro').dataset.choice") == choice
            else:
                assert js("!document.querySelector('.intro-peeling') && !document.querySelector('#intro').dataset.choice"), 'Start keeps the stub attached'
            assert js(opaque_ticket_background), 'The clock stays behind the ticket as it separates'
            for _ in range(120):
                if js("document.querySelector('#intro').classList.contains('opening')"): break
                time.sleep(.03)
            assert js("document.querySelector('#intro').classList.contains('opening')"), 'The opening follows the stub animation'
            assert js("document.querySelectorAll('#intro .intro-card > .door').length === 2")
            played = 0
            for _ in range(400):  # the film runs 9 s inside the dialog before it closes
                open_now, hidden, at = js("[document.querySelector('#intro').open, document.hidden, document.querySelector('.opening-frame video')?.currentTime ?? 0]")
                played = max(played, at)
                if not open_now: break
                if hidden: cdp('Page.bringToFront')  # Chrome suspends the film's animation frames in a hidden tab.
                time.sleep(.04)
            cut = js("window.__boardingCut")
            assert cut == {'still': 'clock-en.webp', 'video': 'clock-en.mp4', 'released': detaches, 'filter': 'none'}, cut  # the picture behind the ticket carries on as the film's first frame
            assert played > 8, f'The whole film plays: it stopped at {played:.1f} s'
    assert js("!document.querySelector('#intro').open && !document.body.classList.contains('no-webgl')"), js(
        "[document.visibilityState, document.querySelector('#intro').className, document.body.className]"
    )
    assert js("!document.querySelector('#journey-hint')"), 'The scene does not repeat the scroll instructions from the loading intro'
    if not board:
        for _ in range(120):
            if js("document.body.classList.contains('world-ready')"): break
            time.sleep(.25)
        assert js("document.body.classList.contains('world-ready')")
    assert js("""(() => {
      const guide = document.querySelector('.ob[data-kind="step"]:not([hidden]) .ob-card:not([hidden])');
      return guide ? guide.contains(document.activeElement) : document.activeElement.matches('#panel :is(h1, h2)');
    })()"""), js("document.activeElement.outerHTML.slice(0, 220)")
    assert js("window.__introErrors.length === 0"), js("window.__introErrors")
    print('intro passed', 'mobile / PT' if mobile else 'desktop / EN', choice if board else 'early Skip')
finally:
    cdp('Target.closeTarget', targetId=tab_id)
