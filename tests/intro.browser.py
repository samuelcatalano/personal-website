"""Run with browser-harness. Desktop only: the mobile path is paused."""
import os
import time

mobile = False  # mobile path paused; see CLAUDE.md
board = not mobile or os.environ.get('BOARD') == '1'
out = os.environ.get('OUT')

def arrow(key, code, count=1):
    for _ in range(count):
        cdp('Input.dispatchKeyEvent', type='keyDown', key=key, windowsVirtualKeyCode=code)
        cdp('Input.dispatchKeyEvent', type='keyUp', key=key, windowsVirtualKeyCode=code)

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
    goto_url(os.environ.get('URL', 'http://localhost:8000/'))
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
    assert js("getComputedStyle(document.querySelector('#intro')).backdropFilter.includes('blur(9px)')")
    assert js("document.querySelector('.intro-stations').children.length === 3"), 'Expected three illustrated stops'
    assert js("document.querySelector('.intro-stations [aria-current]').dataset.previewStop === 'sp'")
    assert js("document.querySelector('.intro-mouse-reference').getBoundingClientRect().height > 0")
    assert js("document.querySelector('.intro-mouse-reference').complete && document.querySelector('.intro-mouse-reference').naturalWidth > 0"), 'Mouse reference image must load'
    assert js("!document.querySelector('.intro-scroll-arrows') && getComputedStyle(document.querySelector('.intro-mouse-reference')).animationName === 'none'"), 'The mouse hint uses the supplied artwork without CSS animation or added arrows'
    assert js("getComputedStyle(document.querySelector('.route-vehicle .mini')).display !== 'none'")
    assert js("getComputedStyle(document.querySelector('.route-vehicle .bus')).display === 'none'")
    assert js("document.querySelectorAll('#intro .actions button').length === 1 && !!document.querySelector('#intro .intro-lang')"), 'The intro has one action button; the language toggle is separate'
    assert js("document.querySelector('[data-intro-skip]').getBoundingClientRect().height >= 44")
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
        js("document.querySelector('[data-intro-skip]').focus()")
        arrow('ArrowLeft', 37, 10)
        arrow('ArrowRight', 39, 9)
        assert js("document.querySelector('.intro-stations [aria-current]').dataset.previewStop === 'london'"), 'Right should drive forward while Skip has focus'
        assert js("document.querySelector('#intro').dataset.dir === 'down'")
        assert js("getComputedStyle(document.querySelector('.route-vehicle .bus')).display !== 'none'")
        if out:
            time.sleep(.25)
            capture_screenshot(os.path.join(out, 'intro-london.png'))
        arrow('ArrowRight', 39, 6)
        assert js("document.querySelector('.intro-stations [aria-current]').dataset.previewStop === 'glasgow'")
        assert js("getComputedStyle(document.querySelector('.route-vehicle .bus')).display !== 'none'")
        js("document.activeElement.blur()")
        at_glasgow = js("Number(document.querySelector('#intro').style.getPropertyValue('--p'))")
        arrow('ArrowLeft', 37)
        assert js("Number(document.querySelector('#intro').style.getPropertyValue('--p'))") < at_glasgow
        arrow('ArrowLeft', 37, 20)
        assert js("document.querySelector('.intro-stations [aria-current]').dataset.previewStop === 'sp'"), 'Left should drive backward after the control loses focus'
        assert js("document.querySelector('#intro').dataset.dir === 'up'")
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
    assert js("!document.querySelector('[data-intro-skip]').disabled"), 'Skip opens once the city has settled'
    assert js("(() => { const copy = document.documentElement.lang.startsWith('pt') ? 'Começar a viagem' : 'Start the Journey'; return document.querySelector('[data-intro-skip]').textContent === copy; })()"), 'Skip shows the localized start copy'
    js("Object.assign(document.querySelector('.intro-card').style, {transition:'none', transform:'none'})")
    if mobile:
        js("document.querySelector('[data-intro-skip]').click()")
    else:
        js("""(() => {
          const intro=document.querySelector('#intro');window.__boardingFrames=[];
          function frame(){
            if(intro.classList.contains('opening')){
              const shift=side=>new DOMMatrix(getComputedStyle(intro.querySelector('.door.'+side)).transform).m41;
              __boardingFrames.push({opacity:Number(getComputedStyle(intro.querySelector('.door.l')).opacity),left:shift('l'),right:shift('r')});  // the ticket fades into the opening's black (js/opening.js)
            }
            if(intro.open)requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        })()""")
        js("document.querySelector('[data-intro-skip]').focus()")
        cdp('Input.dispatchKeyEvent', type='keyDown', key=' ', code='Space', windowsVirtualKeyCode=32)
        cdp('Input.dispatchKeyEvent', type='keyUp', key=' ', code='Space', windowsVirtualKeyCode=32)
    if board:
        if not mobile:
            assert js("""(() => {
              const intro = document.querySelector('#intro');
              return intro.classList.contains('bell') && !intro.classList.contains('opening') &&
                intro.querySelector('.dest .cur').textContent === 'STOP REQUESTED';
            })()"""), 'Show the stop request before opening the glass panels'
            for _ in range(45):
                if js("document.querySelector('#intro').classList.contains('opening')"): break
                time.sleep(.03)
            assert js("document.querySelectorAll('#intro .intro-card > .door').length === 2")
            for _ in range(300):  # the film opening runs ~6.4 s inside the dialog before it closes
                if not js("document.querySelector('#intro').open"): break
                time.sleep(.04)
            assert js("__boardingFrames.some(f=>f.opacity===1&&f.left<0&&f.right>0)"), 'The glass panels should slide apart before the overlay fades'
            assert js("__boardingFrames.some(f=>f.opacity>0&&f.opacity<1)"), 'The intro should fade while the glass panels finish opening'
    assert js("!document.querySelector('#intro').open && !document.body.classList.contains('no-webgl')")
    assert js("!document.querySelector('#journey-hint')"), 'The scene does not repeat the scroll instructions from the loading intro'
    if not board:
        for _ in range(120):
            if js("document.body.classList.contains('world-ready')"): break
            time.sleep(.25)
        assert js("document.body.classList.contains('world-ready')")
    assert js("document.activeElement.matches('#panel :is(h1, h2)')")
    assert js("window.__introErrors.length === 0"), js("window.__introErrors")
    print('intro passed', 'mobile / PT' if mobile else 'desktop / EN', 'ready Skip' if board else 'early Skip')
finally:
    cdp('Target.closeTarget', targetId=tab_id)
