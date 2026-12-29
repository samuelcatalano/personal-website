# Bakes the entrance's first look: the live clock's own first picture, tiny and soft, inside css/entrance.css (--first-look),
# so the city is there from the first paint, before any picture arrives. Run it again after render.py --only world or a change to js/entrance:
#   browser-harness < tools/opening/clock/first_look.py        (from the repo root, with python3 -m http.server 8000 running)
import json, os, re, time
URL = os.environ.get('URL', 'http://localhost:8000/')
W, H, SMALL = 3200, 2000, 320  # in pixels of a 1440 x 900 window (--u): enough for ultra-wide and for tall windows; then this many wide
new_tab(URL + 'docs/'); wait_for_load()  # any page of this origin that does not start the site
js('''(async () => {
  const at = (path) => import(new URL('../js/entrance/' + path, location.href)), [{ createPainter, loadWorld }, { createTurning }, { framing }, { dialWords, places }] = await Promise.all(['painter.js', 'turning.js', 'clock.js', 'career.js'].map(at));
  const canvas = Object.assign(document.createElement('canvas'), { width: %d, height: %d }), painter = createPainter(canvas, await loadWorld(new URL('../', location.href))); painter.print(dialWords('en'), places);
  const rest = framing('rest', 1440, 900), view = { ...rest, x: %d / 2, y: rest.y + (%d - 900) / 2 };
  painter.draw({ ...createTurning({ places, expected: 7300 }).at(0), time: 0, ratio: 1, view });
  let from = canvas; // halved step by step, so no window or cloud is skipped
  for (let w = %d / 2; ; w = Math.max(w / 2, %d)) {
    const to = Object.assign(document.createElement('canvas'), { width: w, height: Math.round(w * %d / %d) }), pen = to.getContext('2d'), last = w === %d;
    if (last) pen.filter = 'blur(1.1px)'; pen.drawImage(from, 0, 0, to.width, to.height); from = to; if (last) break; // soft on purpose: magnified ten times, sharp edges would show the pixels
  }
  window.firstLook = from.toDataURL('image/webp', .8);
})().catch((e) => { window.firstLook = 'error ' + e.stack; }); 0''' % (W, H, W, H, W, SMALL, H, W, SMALL))
for _ in range(60):
    found = js('window.firstLook')
    if found: break
    time.sleep(.5)
assert found and found.startswith('data:image/webp'), found
css = open('css/entrance.css', encoding='utf-8').read()
css, n = re.subn(r'(--first-look: url\()[^)]*(\))', lambda m: m[1] + found + m[2], css)
assert n == 1, 'css/entrance.css has no --first-look'
open('css/entrance.css', 'w', encoding='utf-8').write(css)
print('first look:', len(found), 'characters')
