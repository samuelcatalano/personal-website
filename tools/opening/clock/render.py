#!/usr/bin/env python3
"""Renders the career clock out of the live city itself: the opening film, and the three pictures the live clock of the entrance is drawn from.

    python3 tools/opening/clock/render.py            # everything, about fifteen minutes on an M3 Max
    python3 tools/opening/clock/render.py --only world                  # the pictures of the live clock; render the film again after them, it opens with them,
                                                                        # and run first_look.py: the entrance's first paint is their miniature
    python3 tools/opening/clock/render.py --work DIR --only film        # names, title or grade changed: reuse the layers in DIR
    python3 tools/opening/clock/render.py --work DIR --only layers --hours sunrise   # only this hour's stretch of the city changed: then --only film with the same DIR.
                                                                        # Without --only, the pictures of the live clock are taken again too

Writes assets/opening/world-{sky,city,dial}.avif (js/entrance/clock.js), clock-{en,pt}.mp4 and their first frames, clock-{en,pt}.webp.
Run it again after changing what the film shows: the first shot, its street, the look of the day, a year, a city or the title.
The film must end on exactly the picture the live city shows next, so clock.js stops with an error when its last pose is not the site's first shot.

1. Copies the site into a work folder and patches the copy (PATCHES): long meshes are cut so they can bend, the shared vertex chunk
   rolls the city round a cylinder, and a few hooks hand the camera, the light and the level of detail to clock.js.
2. Renders five layers, one per hour of the day. Every frame is the average of 5 to 18 moments: motion blur, soft shadows and depth of field.
3. Blends the layers round the wheel, prints names, years and title from js/content.js, and encodes one film per language.
   The first second is drawn by the live clock's own code (js/entrance/painter.js), so the page and the film meet on the same picture.

Needs Google Chrome, ffmpeg and browser-harness. Nothing here ships with the site.
"""
import argparse, functools, http.server, os, shutil, socket, subprocess, sys, tempfile, threading, time
from pathlib import Path

HERE, ROOT = Path(__file__).resolve().parent, Path(__file__).resolve().parents[3]
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
FPS, SECONDS, HOURS, LANGS = 30, 9, ('sunrise', 'morning', 'golden', 'dusk', 'night'), ('en', 'pt')

ROLL = '''
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', `
	const float rollX = -255.45; float rollB = projectionMatrix[0][3] * 1.0e4, rollT = projectionMatrix[1][3] * 1.0e4; mat4 rollP = projectionMatrix; rollP[0][3] = 0.0; rollP[1][3] = 0.0; // [3][3], only for the live clock's pictures: rows further back stand higher
	if (abs(rollB) > 1.0e-6) { vec4 rw = modelMatrix * mvPosition; rw.y += rollP[3][3] * 1.0e4 * (75.0 - rw.z); rollP[3][3] = 0.0; float ra = (rw.x - rollX) * rollB + rollT, rr = 1.0 / rollB; rw.xy = vec2(rollX + (rr + rw.y) * sin(ra), (rr + rw.y) * cos(ra) - rr); mvPosition = viewMatrix * rw; }
	else mvPosition = modelViewMatrix * mvPosition;`).replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position = rollP * mvPosition;');
const FILM = globalThis.__film;
'''
# (file, text that must be there exactly once, what takes its place). A change in the site that moves one of these stops the render here, by name.
PATCHES = [  # the level of detail follows FILM.lod, a bare position: no `send`, the film waits for whole blocks anyway
    ('js/main.js', 'world = w;', 'world = globalThis.__film.world = w;'),
    ('js/world/scene.js', "if (fxOn('specaa')) installSpecularAA();", ROLL + "if (fxOn('specaa')) installSpecularAA();"),
    ('js/world/scene.js', "const SHADOW_TEXELS = fxOn('shadow') ? 3072 : 2048;", 'const SHADOW_TEXELS = FILM.shadow;'),
    ('js/world/scene.js', 'createUrbanRoadMeshes(urbanRoadRects)', 'createUrbanRoadMeshes(urbanRoadRects.flatMap((r) => { const n = Math.ceil(r.w / FILM.split); return Array.from({ length: n }, (_, i) => ({ ...r, x: r.x - r.w / 2 + r.w * (i + .5) / n, w: r.w / n })); }))'),
    ('js/world/scene.js', "perf?.mark('u:camera');", "perf?.mark('u:camera'); FILM.camera?.(camera); const lodCamera = FILM.lod ?? camera;"),
    ('js/world/scene.js', 'architecture.userData.update?.(camera, send)', 'architecture.userData.update?.(lodCamera)'),
    ('js/world/scene.js', 'paulista?.userData.update(camera, send)', 'paulista?.userData.update(lodCamera)'),
    ('js/world/scene.js', 'trees?.userData.update(camera, clock,', 'trees?.userData.update(lodCamera, clock,'),
    ('js/world/scene.js', 'bigBenLod?.update(camera.position)', 'bigBenLod?.update(lodCamera.position)'),
    ('js/world/scene.js', 'seLod?.update(camera.position)', 'seLod?.update(lodCamera.position)'),
    ('js/world/scene.js', 'towerBridgeLod?.update(camera.position)', 'towerBridgeLod?.update(lodCamera.position)'),
    ('js/world/scene.js', 'maspLod?.update(camera.position)', 'maspLod?.update(lodCamera.position)'),
    ('js/world/scene.js', 'lod.update(camera.position)', 'lod.update(lodCamera.position)'),
    ('js/world/scene.js', 'LD.copy(sky.sunDir);', 'LD.copy(sky.sunDir); FILM.light?.(LD, sun);'),
    ('js/world/scene.js', 'post.setFocus?.(camera.position.distanceTo(bus.position), lowShot);', 'post.setFocus?.(FILM.focus ?? camera.position.distanceTo(bus.position), FILM.focus ? 0 : lowShot);'),
    ('js/world/scene.js', 'trees.userData.cull(fullMirror ? null : camera,', 'trees.userData.cull(fullMirror || FILM.rolled ? null : camera,'),
    ('js/world/crowd3d.js', 'const REACH = 260, BODIES = 400,', 'const REACH = 1e4, BODIES = 800,'),  # everybody from the start: on the way down nobody may appear in the middle of the picture
    ('js/world/crowd3d.js', 'if (frustum.intersectsSphere(ball)) order.push(i);', 'if (globalThis.__film.rolled || frustum.intersectsSphere(ball)) order.push(i);'),
    ('js/world/scene.js', '  const nightGoal = createNightGoal();', '  Object.assign(FILM, { post, sky });\n  const nightGoal = createNightGoal();'),
    ('js/world/post.js', "grade.uVig.value = g('vig'); grade.uGrain.value = g('grain');", "const corners = globalThis.__film.corners ?? 1; grade.uVig.value = g('vig') * corners; grade.uGrain.value = g('grain') * corners; grade.uCA.value = .002 * corners;"),
    ('js/world/post.js', 'if (bloom.highPassUniforms)', 'bloom.strength *= globalThis.__film.bloom ?? 1; if (rays) rays.uniforms.uStrength.value *= globalThis.__film.rays ?? 1;\n      if (bloom.highPassUniforms)'),
]


def copy_site(work):
    """A copy that can be patched: code is copied, everything else is linked."""
    site = work / 'site'
    if site.exists(): shutil.rmtree(site)
    (site / 'tools').mkdir(parents=True)
    for entry in ROOT.iterdir():
        if entry.name in ('js', 'css'): shutil.copytree(entry, site / entry.name)
        elif entry.name == 'index.html': shutil.copy(entry, site)
        elif entry.name not in ('tools', '.git', 'node_modules', 'dist'): (site / entry.name).symlink_to(entry)
    for entry in (ROOT / 'tools').iterdir():
        if entry.name != 'opening': (site / 'tools' / entry.name).symlink_to(entry)
    shutil.copytree(HERE, site / 'tools/opening/clock')
    for made in ('layers', 'photos'): (work / made).mkdir(exist_ok=True); (site / made).symlink_to(work / made)
    for name, old, new in PATCHES:
        text = (site / name).read_text()
        if text.count(old) != 1: sys.exit(f'{name}: expected this once, found it {text.count(old)} times. Bring PATCHES up to date:\n  {old}')
        (site / name).write_text(text.replace(old, new))
    voxel = site / 'js/world/voxel.js'; text = voxel.read_text(); head = 'export function buildMeshes(list,'  # boxes longer than 16 m are cut into 10 m pieces
    if text.count(head) != 1: sys.exit('js/world/voxel.js: buildMeshes(list, ...) has changed. Bring render.py up to date.')
    start = text.index('{\n', text.index(head)) + 2
    voxel.write_text(text[:start] + "  list = list.flatMap((b) => { const deep = Math.abs(Math.cos(b.ry || 0)) < 0.1, long = deep ? b.d : b.w, n = b.plant ? 1 : Math.ceil(long / globalThis.__film.split); if (n < 2 || long < 16) return [b]; const c = Math.cos(b.ry || 0), s = Math.sin(b.ry || 0); return Array.from({ length: n }, (_, i) => { const o = -long / 2 + (i + .5) * long / n; return deep ? { ...b, x: b.x + s * o, z: b.z + c * o, d: long / n } : { ...b, x: b.x + c * o, z: b.z - s * o, w: long / n }; }); });\n" + text[start:])
    return site


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, *args): pass  # a browser that closes a page drops its connections


def free_port():
    with socket.socket() as s: s.bind(('127.0.0.1', 0)); return s.getsockname()[1]


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('--work', type=Path, help='work folder; kept when given, a temporary one otherwise'); ask.add_argument('--browsers', type=int, default=3)
    ask.add_argument('--only', choices=('world', 'layers', 'film')); ask.add_argument('--hours', nargs='+', choices=HOURS); ask.add_argument('--frames', help='A-B, for a trial: composited frames stay in the work folder and nothing is encoded')
    args = ask.parse_args(); work = (args.work or Path(tempfile.mkdtemp(prefix='career-clock-'))).resolve(); work.mkdir(parents=True, exist_ok=True)
    site, port, last = copy_site(work), free_port(), FPS * SECONDS - 1; first, last = map(int, args.frames.split('-')) if args.frames else (0, last)
    server = Server(('127.0.0.1', port), functools.partial(Quiet, directory=str(site))); threading.Thread(target=server.serve_forever, daemon=True).start()
    ports = [free_port() for _ in range(args.browsers)]
    browsers = [subprocess.Popen([CHROME, '--headless=new', f'--remote-debugging-port={p}', f'--user-data-dir={work}/browser-{i}', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for i, p in enumerate(ports)]

    def shoot(stage, jobs, shape='film'):
        """One job list per browser, all at once."""
        crew = [subprocess.Popen(['browser-harness'], stdin=open(HERE / 'shoot.py'), stdout=open(work / f'{stage}-{shape}-{i}.log', 'w'), stderr=subprocess.STDOUT, env={**os.environ, 'BU_NAME': f'clock{i}', 'BU_CDP_URL': f'http://127.0.0.1:{ports[i]}', 'STAGE': stage, 'SHAPE': shape, 'JOBS': job, 'WORK': str(work), 'URL': f'http://127.0.0.1:{port}/', 'FPS': str(FPS)}) for i, job in enumerate(jobs) if job]
        if any(p.wait() for p in crew): sys.exit(f'{stage} failed, see {work}/{stage}-{shape}-*.log')

    try:
        time.sleep(1.5)
        spans = lambda hours: ' '.join(f'{h}:{first}-{last}' for h in hours)
        if args.only in (None, 'world'):
            for shape in ('round', 'sky'): shoot('photos', [spans(HOURS[i::args.browsers]) for i in range(args.browsers)], shape); shoot('pictures', ['all:0-0'], shape)
            for name in ('sky', 'city', 'dial'): shutil.copy(work / f'world-{name}.avif', ROOT / 'assets/opening'); print(f'world-{name}.avif {os.path.getsize(work / f"world-{name}.avif") / 1e6:.2f} MB')
        if args.only in (None, 'layers'):
            if args.hours: jobs = [' '.join(f'{h}:{span}' for h in args.hours) for span in ('0-102', '103-204', '205-269')]
            elif args.frames: jobs = [spans(HOURS[i::args.browsers]) for i in range(args.browsers)]
            else: jobs = (['night:0-269 sunrise:205-269', 'dusk:0-269 morning:0-269', 'golden:0-269 sunrise:0-204'] + [''] * args.browsers)[:max(3, args.browsers)] if args.browsers >= 3 else [spans(HOURS[i::args.browsers]) for i in range(args.browsers)]  # the way down to the street is one take, so traffic and people never jump
            shoot('layers', jobs)
        if args.only in (None, 'film'):
            for lang in LANGS:
                step = (last - first) // args.browsers + 1
                shoot('film', [f'{lang}:{a}-{min(last, a + step - 1)}' for a in range(first, last + 1, step)])
                if args.frames: continue
                out = ROOT / f'assets/opening/clock-{lang}'
                subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{work}/film-{lang}/%04d.png', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '22', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,setparams=colorspace=bt709:color_primaries=bt709:color_trc=iec61966-2-1', '-movflags', '+faststart', '-an', f'{out}.mp4'], check=True)
                shutil.copy(work / f'film-{lang}/still.webp', f'{out}.webp'); print(f'{out.name}.mp4 {os.path.getsize(f"{out}.mp4") / 1e6:.1f} MB')
        print('work folder:', work)
    finally:
        for b in browsers: b.terminate()
        server.shutdown()


if __name__ == '__main__': main()
