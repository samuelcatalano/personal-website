// The people in Wembley's concourses on desktop: the street's own people (crowd-mesh.js), walking; stadium-walk.js says who and where. The stadium's wall is
// opaque, so they are drawn apart, from the visitor's camera, into a small picture that the pane's shader (stadium-facade.js) shows behind its steel, screens and
// towers. Nothing is transparent and the city is not drawn twice. The picture is twice as fine as the screen and the pane averages it, which smooths the edges.
// ?fx=-concourse, or a visit where the people cannot load: the still figures of stadium-facade.js.
import * as THREE from 'three';
import { createCrowdMesh, ROW, AT } from './crowd-mesh.js';
import { createPose, forward, sample, skin } from './crowd-rig.js';
import { castCrowd, dyeFor, nativeSpeed } from './crowd-life.js';
import { BODY, COLUMN, DOORS, FACETS, FLOORS, HALL, behind, concourseWalkers, gone, placeOf } from './stadium-walk.js';
import { folk } from './stadium-facade.js';

const BODIES = 256, FINE = 2, WIDEST = 4096; // most people in the picture (about 185 are, at the last stop); its pixels for one of the screen; its largest side
const TOP = 7, HALF = .5; // height of the glass; the picture holds half the brightness, so a white shirt under the lamps keeps its folds
const SHIRTS = ['#b01e2a', '#b01e2a', '#1f4fa0', '#1f4fa0', '#e8e6e0'], SPORTY = new Set(['tee', 'knit', 'hoodie', 'track', 'shirt', 'blouse', 'vest', 'plaid']);

export function createStadiumCrowd({ renderer, stadium, pack, map, reducedMotion = false }) {
  const walkers = concourseWalkers(), clips = pack.clips, D3 = THREE.Vector3;
  const cast = castCrowd(walkers.map((w) => ({ look: { kind: w.kind, speed: w.speed / BODY } })), pack.people, clips, undefined, (i) => { const p = placeOf(walkers[i], 0); return { x: p.x + 99 * walkers[i].floor, z: p.z }; });
  const stride = cast.map((c) => nativeSpeed(clips[c.walk], pack.people[c.model].body, c.width) * BODY * clips[c.walk].seconds); // metres one turn of the clip covers
  for (const c of cast) { // match night: some wear the colours
    const { wear, light } = pack.people[c.model];
    if (c.seed < .5 && SPORTY.has(wear?.[0])) c.dyes.splice(0, 4, ...dyeFor(SHIRTS[Math.floor(c.tone * SHIRTS.length)], light[0]));
  }

  const crowd = createCrowdMesh(pack, map, BODIES), D = crowd.data, scene = new THREE.Scene(), root = new THREE.Group(), camera = new THREE.Camera();
  crowd.material.alphaToCoverage = false; // a pixel holds somebody or nobody: the picture's alpha tells the pane which
  const columns = new THREE.InstancedMesh(new THREE.BoxGeometry(2 * COLUMN.half, TOP, 2 * COLUMN.half), new THREE.MeshBasicMaterial({ color: new THREE.Color(.52 * HALF, .47 * HALF, .41 * HALF) }), FACETS / 2);
  const at = new THREE.Matrix4(), up = new D3(0, 1, 0), shade = new D3(.42, 1, .62); // shade: the size of the shadow at somebody's feet
  for (let k = 0; k < columns.count; k++) { const p = behind(k / columns.count * 2 * Math.PI, COLUMN.depth); columns.setMatrixAt(k, at.makeRotationAxis(up, Math.atan2(p.nx, p.nz)).setPosition(p.x, TOP / 2, p.z)); }
  // For depth only: the two upper floors, or from above the heads on one would show through the panes of the next; and the inner wall, or the far side of the bowl would.
  const rim = [], slab = new THREE.BufferGeometry();
  for (const { y } of FLOORS.slice(1)) for (let k = 0; k < FACETS; k++) {
    const [a, b, c, d] = [[k, 0], [k + 1, 0], [k, HALL], [k + 1, HALL]].map(([i, depth]) => { const p = behind(i / FACETS * 2 * Math.PI, depth); return [p.x, y - .02, p.z]; });
    rim.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  for (let k = 0; k < FACETS; k++) {
    const [a, b] = [k, k + 1].map((i) => behind(i / FACETS * 2 * Math.PI, HALL));
    rim.push(a.x, 0, a.z, b.x, 0, b.z, a.x, TOP, a.z, a.x, TOP, a.z, b.x, 0, b.z, b.x, TOP, b.z);
  }
  slab.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3));
  const floors = new THREE.Mesh(slab, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })); floors.renderOrder = -1;
  const blots = new THREE.InstancedMesh(new THREE.CircleGeometry(.5, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false }), BODIES);
  for (const o of [columns, floors, blots]) o.frustumCulled = false;
  root.matrixAutoUpdate = false; root.add(crowd.group, columns, floors, blots);
  scene.add(root, new THREE.HemisphereLight('#ffedd2', '#8a7660', 1.25 * Math.PI * HALF)); // lamps in the ceiling, and what the floor gives back
  camera.matrixWorldAutoUpdate = false;

  const picture = new THREE.WebGLRenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
  folk.picture.value = picture.texture; folk.view.value ??= new THREE.Matrix4(); folk.on.value = 1;
  const clear = new THREE.Color();
  const draw = () => {
    const target = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.getClearColor(clear);
    renderer.setRenderTarget(picture); renderer.setClearColor(0, 0); renderer.autoClear = true;
    renderer.render(scene, camera);
    renderer.setRenderTarget(target); renderer.setClearColor(clear, alpha); renderer.autoClear = auto;
  };

  const model = new THREE.Matrix4(), crop = new THREE.Matrix4(), eye = new D3(), corner = new THREE.Vector4(), pose = createPose(), look = { yaw: 0, pitch: 0, lean: 0, sway: 0 }, grip = [.3, .3];
  const ring = Array.from({ length: FACETS }, (_, k) => behind(k / FACETS * 2 * Math.PI, 0));
  const facing = (p, off = 0) => (eye.x - p.x) * p.nx + (eye.z - p.z) * p.nz > off;
  // Fits the picture to the part of the screen the wall takes up. False: there is none.
  const fit = (view) => {
    const { width, height } = renderer.domElement;
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
    for (const p of ring) if (facing(p, -4)) for (const y of [0, TOP]) {
      corner.set(p.x, y, p.z, 1).applyMatrix4(model);
      if (corner.w < .5) continue;
      x0 = Math.min(x0, corner.x / corner.w); x1 = Math.max(x1, corner.x / corner.w); y0 = Math.min(y0, corner.y / corner.w); y1 = Math.max(y1, corner.y / corner.w);
    }
    x0 = Math.max(-1, x0 - .01); x1 = Math.min(1, x1 + .01); y0 = Math.max(-1, y0 - .01); y1 = Math.min(1, y1 + .01);
    if (x1 - x0 < .02 || y1 - y0 < .02) return false;
    const W = Math.min(WIDEST, Math.ceil(width * .8 * FINE)), H = Math.min(WIDEST, Math.ceil(height * .3 * FINE)); // room for the closing view; a wall that fills more of the screen gets a little less than FINE
    if (picture.width !== W || picture.height !== H) picture.setSize(W, H);
    const w = Math.min(W, Math.ceil((x1 - x0) / 2 * width * FINE)), h = Math.min(H, Math.ceil((y1 - y0) / 2 * height * FINE)), sx = 2 / (x1 - x0), sy = 2 / (y1 - y0);
    picture.viewport.set(0, 0, w, h);
    crop.set(sx, 0, 0, -(x0 + x1) / (x1 - x0), 0, sy, 0, -(y0 + y1) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1);
    camera.projectionMatrix.multiplyMatrices(crop, view.projectionMatrix); camera.matrixWorld.copy(view.matrixWorld); camera.matrixWorldInverse.copy(view.matrixWorldInverse);
    folk.view.value.set(.5 * w / W, 0, 0, .5 * w / W, 0, .5 * h / H, 0, .5 * h / H, 0, 0, 1, 0, 0, 0, 0, 1).multiply(crop).multiply(model); // the model's metres to a place in the picture
    return true;
  };

  let time = 0, glass = null, n = 0, passes = 0; const shown = [];
  const update = (f) => {
    if (!reducedMotion) time += f.dt;
    glass ??= stadium?.getObjectByName('Glass');
    if (!glass) return;
    f.camera.updateMatrixWorld();
    model.multiplyMatrices(f.camera.projectionMatrix, f.camera.matrixWorldInverse).multiply(glass.matrixWorld);
    eye.copy(f.camera.position).applyMatrix4(at.copy(glass.matrixWorld).invert());
    n = 0;
    if (!fit(f.camera)) return;
    root.matrix.copy(glass.matrixWorld);
    crowd.begin();
    for (let i = 0; i < walkers.length && n < BODIES; i++) {
      const w = walkers[i], p = placeOf(w, time), y = FLOORS[w.floor].y;
      if (!facing(p, -45) || (w.floor === 0 && !DOORS.some((d) => Math.abs(d - p.angle) < .4))) continue; // round the back of the bowl (at its ends one sees some way into the bend), or behind the plinth
      corner.set(p.x, y + .6, p.z, 1).applyMatrix4(model);
      if (Math.abs(corner.x) > corner.w * 1.05) continue; // off the screen
      const c = cast[i], body = pack.people[c.model].body, clip = clips[c.walk], row = n * ROW * 4, o = row + AT;
      sample(clip, (c.phase + gone(w, time) / stride[i]) * clip.seconds, pose);
      look.yaw = .5 * Math.sin(time * .31 + c.seed * 40) * Math.sin(time * .17 + c.seed * 90); // they look about
      forward(body, pose, look); skin(body, grip, D, row);
      D[o] = p.x; D[o + 1] = y; D[o + 2] = p.z; D[o + 3] = p.yaw; D[o + 4] = c.width * BODY; D[o + 5] = c.height * BODY; D[o + 6] = c.model; D[o + 7] = c.seed; D.set(c.dyes, o + 8);
      crowd.add(c.model, 1, n);
      blots.setMatrixAt(n, at.makeRotationAxis(up, p.yaw).scale(shade).setPosition(p.x, y + .01, p.z));
      shown[n++] = i;
    }
    crowd.end(); blots.count = n; blots.instanceMatrix.needsUpdate = true;
    draw(); passes++;
  };

  // Links the programs and sends every person to the graphics card now, behind the loading screen, not when the stadium comes into view.
  const target = renderer.getRenderTarget(); renderer.setRenderTarget(picture);
  renderer.compileAsync(scene, camera).then(() => { crowd.begin(); pack.people.forEach((_, m) => crowd.add(m, 1, 0)); crowd.end(); draw(); }, () => {});
  renderer.setRenderTarget(target);

  if (new URLSearchParams(location.search).get('qa') === '1') globalThis.__qaStadium = { // QA scripts: who is in the picture and where, and how often it was drawn
    get passes() { return passes; }, picture, update,
    snapshot: () => shown.slice(0, n).map((i) => { const p = placeOf(walkers[i], time); return { id: i, floor: walkers[i].floor, model: cast[i].model, x: p.x, z: p.z }; }),
  };
  return {
    update,
    dispose() {
      folk.on.value = 0; folk.picture.value = null; picture.dispose(); crowd.dispose();
      for (const o of [columns, floors, blots]) { o.geometry.dispose(); o.material.dispose(); o.dispose?.(); }
      delete globalThis.__qaStadium;
    },
  };
}
