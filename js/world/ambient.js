import * as THREE from 'three';
import { createBoat, estaiadaRoute } from './landmark-geometry.js';
import { buildVehicle } from './vehicles.js';
import { upgradeBus, reskinBus, upgradeMini, upgradeCab, loadFleetCatalog, loadVehicleAsset, regionalFleetModel, upgradeFleet, rollWheels } from './vehicle-assets.js';
import { RIVER_Z, LANDMARKS, ukStart, stopIndex, swapAt, swapTunnelFrame, secondaryBusAssetAt, scotRange, regions } from './layout.js';
import { stopMarks, fineMarks, routeT } from '../scroll.js';
import { addBeams, refitBeams } from './beams.js';
import { fadeVehicle, disposeFade } from './fade.js';
import { PORTAL, straighten } from './route-tunnel.js';
import { firstInBand } from './hero-yield.js';
import { laneSide } from './lanes.js';
import { loadGlb } from './glb-loader.js';
let thamesBoat;
const THAMES_BOAT_SCALE = 0.4; // Match the compressed landmark/river scale; never stretch individual axes.
const cab = () => buildVehicle('cab'); // London black cab (LEVC TX)
const car = (type, color) => buildVehicle(type, { color });
function boat(hull = '#6b4f3a', cabin = '#f4f4f4', sx = 1, style = 'cruiser') {
  const m = createBoat(hull, cabin, style);
  m.name = `thames-boat-${style}`;
  m.userData.boatStyle = style;
  m.scale.x = sx;
  return m;
}
// Traffic. `relative` vehicles keep a fixed offset from the player (same lane, glued to the scroll position); the rest drive the oncoming lane on their own:
// a base speed by type, eased down toward a zebra crossing (and back up) by integrating acceleration each frame, a minimum gap to the vehicle ahead, yaw eased toward the road tangent.
const FADE = 0.6; // s: a vehicle that must appear/vanish inside the camera frustum fades; outside it toggles instantly (and always under reduced motion)
const HIDE = 110; // m from the player beyond which an ambient vehicle may appear/vanish at a region border
const BRIDGE_FAR = 80; // m: Estaiada cars only appear/vanish beyond this from the player
const SPEED = { london: 10, glasgow: 10, caio: 10, cab: 13, mini: 13, car: 13.5 }; // m/s
const SP_RANGE = 0.062, MIN_SPAWN = 110; // Sao Paulo cars loop inside [route start, swap + SP_RANGE] (curve t) instead of the whole route: respawn at the east end only when >= MIN_SPAWN m from the player
const ACC = 3, DEC = 6, GAP = 3.5, ZEBRA_AT = 9, SLOW = 24; // m/s^2 up, m/s^2 down, bumper gap (m), zebra offset past a stop (roadmarks.js), slow-down radius (m)
const CARS = Array.from({ length: 16 }, (_, i) => [['#151a20', '#b9bec5', '#a31d2a', '#142b4a', '#173b2d', '#e8e6df', '#5d6b78', '#7b4a2a', '#1f5560', '#b78a2a', '#6d1f3a'][(i * 3) % 11], ['mini', 'sedan', 'suv', 'mini', 'sedan', 'van', 'sedan', 'hatch', 'suv', 'sedan', 'hatch', 'suv', 'sedan', 'hatch', 'suv', 'sedan'][i]]); // metallic black, silver, red, dark blue, dark green, white, slate, bronze, teal, mustard and wine
const REGION_FADE = 0.25;
function updateRegionalBus(v, target, dt, isDisposed, nearPlayer = false) {
  if (!v.modelReady) return;
  if (v.regionSwap?.phase === 'live') return;
  if (v.regionSwap?.phase === 'out') v.regionSwap.asset = target;
  if (!v.regionSwap && target !== v.modelAsset && target !== v.failedAsset) {
    if (nearPlayer) {
      const swap = { asset: target, phase: 'live', wheelRotation: v.mesh.userData.wheels?.[0]?.rotation.z };
      v.regionSwap = swap;
      const variant = target === 'sao-paulo' ? 'sao-paulo' : 'london';
      const asset = target === 'sao-paulo' ? 'sao-paulo' : 'bus';
      upgradeBus(v.mesh, variant, { hero: false, isDisposed, asset }).then(() => {
        if (isDisposed() || v.regionSwap !== swap) return;
        if (v.mesh.userData.visualAsset !== asset) v.failedAsset = target;
        else {
          v.modelAsset = target; v.mesh.userData.regionAsset = target; v.mesh.userData.regionTransitions = (v.mesh.userData.regionTransitions ?? 0) + 1; v.len = v.mesh.userData.length;
          if (Number.isFinite(swap.wheelRotation)) v.mesh.userData.wheels.forEach((w) => { w.rotation.z = swap.wheelRotation; });
          v.tail = refitBeams(v.mesh);
        }
        v.regionSwap = null;
      }).catch(() => { if (v.regionSwap === swap) { v.failedAsset = target; v.regionSwap = null; } });
      return;
    }
    v.regionSwap = { asset: target, phase: 'out', time: 0 };
  }
  const swap = v.regionSwap;
  if (!swap) return;
  swap.time += dt;
  if (swap.phase === 'out') {
    v.mesh.scale.setScalar(Math.max(0.001, 1 - swap.time / REGION_FADE));
    if (swap.time < REGION_FADE) return;
    swap.phase = 'loading';
    swap.wheelRotation = v.mesh.userData.wheels?.[0]?.rotation.z;
    const variant = swap.asset === 'sao-paulo' ? 'sao-paulo' : 'london';
    const asset = swap.asset === 'sao-paulo' ? 'sao-paulo' : 'bus';
    v.mesh.scale.setScalar(1); v.mesh.visible = false; fadeVehicle(v.mesh, 1);
    upgradeBus(v.mesh, variant, { hero: false, isDisposed, asset }).then(() => {
      if (isDisposed()) return;
      if (v.mesh.userData.visualAsset !== asset) v.failedAsset = swap.asset;
      else {
        v.modelAsset = swap.asset; v.mesh.userData.regionAsset = swap.asset; v.mesh.userData.regionTransitions = (v.mesh.userData.regionTransitions ?? 0) + 1; v.len = v.mesh.userData.length;
        if (Number.isFinite(swap.wheelRotation)) v.mesh.userData.wheels.forEach((w) => { w.rotation.z = swap.wheelRotation; });
        v.tail = refitBeams(v.mesh);
      }
      v.mesh.scale.setScalar(0.001); swap.phase = 'in'; swap.time = 0;
    });
  } else if (swap.phase === 'in') {
    v.mesh.scale.setScalar(Math.min(1, swap.time / REGION_FADE));
    if (swap.time >= REGION_FADE) { v.mesh.scale.setScalar(1); v.regionSwap = null; }
  }
}
export function createAmbient(scene, { curve, pts, stops, reducedMotion = false, tunnel = null, dip = null }) {
  const knots = fineMarks(stopMarks(pts), curve), len = curve.getLength(), swapFrame = swapTunnelFrame(curve, stops);
  let disposed = false, miniIndex = 0;
  const MINI_PAINT = [{ body: '#285b8f', roof: '#f4f1ea' }, { body: '#1f4a35', roof: '#f4f1ea' }, { body: '#b3161f', roof: '#f4f1ea' }, { body: '#d9a520', roof: '#1b1d20' }, { body: '#c9ccd1', roof: '#1b1d20' }, { body: '#2f7f86', roof: '#f4f1ea' }];
  const D = (type, offset, extra = {}) => {
    const palette = type === 'mini' ? MINI_PAINT[miniIndex++ % MINI_PAINT.length] : undefined;
    return { mesh: buildVehicle(type, { color: palette?.body }), palette, type, offset, uk: true, scot: false, ...extra };
  };
  const G = (i, offset, extra) => ({ mesh: car(CARS[i][1], CARS[i][0]), body: CARS[i][0], type: 'car', offset, ...extra });
  const traffic = [
    // London: 2 buses, 4 cabs, 3 Minis, 3 generic cars
    D('london', -0.16, { lane: 1.75, relative: true }), D('london', 0.35, { regionBus: true, uk: undefined, scot: undefined }),
    D('cab', 0.22, { lane: 1.75, relative: true }), D('cab', 0.25), D('cab', 0.55), D('cab', 0.75),
    D('mini', 0.08), D('mini', 0.42), D('mini', 0.64),
    G(4, 0.5, { uk: true, scot: false }), G(8, 0.83, { uk: true, scot: false }), G(6, 0.95, { uk: true, scot: false }),
    // Glasgow (only inside the Scotland range): 2 buses, 2 generic cars
    D('glasgow', -0.12, { lane: 1.75, relative: true, scot: true }), D('glasgow', 0.4, { scot: true }),
    G(1, 0.3, { uk: true, scot: true }), G(7, 0.6, { uk: true, scot: true }),
    // Sao Paulo: generic cars (the player there is the Mini); the articulated Caio buses are appended below
    G(1, 0.17, { uk: false }), G(2, 0.33, { uk: false }), G(5, 0.06, { uk: false }), G(9, 0.27, { uk: false }),
    // Extra density (appended: the first 20 keep their slots). Sao Paulo: ten more cars on the same short loop
    ...[[10, 0.01], [11, 0.09], [12, 0.115], [13, 0.14], [14, 0.21], [15, 0.24], [0, 0.3], [3, 0.36], [6, 0.39], [4, 0.41]].map(([c, o]) => G(c, o, { uk: false })),
    // Sao Paulo: seven Caio buses on the same short loop as the cars (bus placeholder, upgraded to the Caio asset below)
    ...[0.03, 0.10, 0.17, 0.24, 0.31, 0.37, 0.42].map((o) => { const b = D('london', o, { type: 'caio', uk: false }); b.mesh.name = 'caio'; return b; }),
    // London: 1 bus, 3 cabs, 2 Minis, 3 generic cars
    D('london', 0.71), D('cab', 0.47), D('cab', 0.88), D('cab', 0.12), D('mini', 0.6), D('mini', 0.79),
    G(11, 0.385, { uk: true, scot: false }), G(13, 0.675, { uk: true, scot: false }), G(15, 0.99, { uk: true, scot: false }),
  ].map((v, i) => ({ lane: -1.75, livery: v.type === 'london' || v.type === 'glasgow' ? v.type : null, ...v, modelReady: !v.regionBus, base: SPEED[v.type] * (v.type === 'car' ? 0.9 + 0.2 * ((i * 7) % 5) / 4 : 0.94 + 0.12 * ((i * 7) % 5) / 4), p: v.offset, v: 0, brake: 0, yaw: null, x: 0, z: 0, active: false, fade: 0 }));
  traffic.forEach((v) => { v.v = v.base; v.len = v.mesh.userData.length; v.tail = null; if (v.regionBus) { v.mesh.name = 'regional-bus'; v.mesh.userData.regionBus = true; } addBeams(v.mesh, v.mesh.userData.front, v.mesh.userData.beamY); v.tail = v.mesh.children[v.mesh.children.length - 1]; scene.add(v.mesh); });
  // Ponte Estaiada, two cars each way: 'in' cars take the avenue's oncoming lane, turn onto the S-ramp and cross to the far-bank ground;
  // 'out' cars come back over the river, down the ramp and away along the avenue. Spawns/despawns only happen BRIDGE_FAR m from the player.
  const er = estaiadaRoute(pts[stopIndex(stops, LANDMARKS.estaiada)].x, curve, RIVER_Z), uIn = er.uj + 9 / len, uOut = er.uj - 9 / len;
  const laneAt = (u, o = new THREE.Vector3()) => { const p = curve.getPointAt(Math.min(1, Math.max(0, u))), t = curve.getTangentAt(Math.min(1, Math.max(0, u))), lane = -1.75 * laneSide((u - swapFrame.t) * swapFrame.speed); return o.set(p.x + lane * t.z, p.y + 0.07, p.z - lane * t.x); }; // same regional oncoming lane for bridge cars and traffic spacing
  const side = (q, o) => new THREE.Vector3(q.x - q.tz * o, q.y + 0.12, q.z + q.tx * o); // o m right of travel far -> near, on the asphalt
  const paths = {
    in: new THREE.CatmullRomCurve3([3, 2, 1].map((k) => laneAt(er.uj + k * 3 / len)).concat(er.trafficStations.slice().reverse().map((q) => side(q, -(q.lane??1.75))))),
    out: new THREE.CatmullRomCurve3(er.trafficStations.map((q) => side(q, q.lane??1.75)).concat([1, 2, 3].map((k) => laneAt(er.uj - k * 3 / len)))),
  };
  for (const c of Object.values(paths)) c.plen = c.getLength();
  const atJ = (c, q) => { let best = 0; for (let k = 1; k <= 400; k++) if (c.getPointAt(k / 400).distanceTo(q) < c.getPointAt(best / 400).distanceTo(q)) best = k; return best / 400 * c.plen; };
  const sIn = atJ(paths.in, side(er.stations.at(-1), -1.75)), sOut = atJ(paths.out, side(er.stations.at(-1), 1.75)); // path distance where each lane meets the kerb line
  // The hero (scroll-driven, cannot brake) drives the lane at -1.75 m from the centre line (right-hand traffic); the ramp is on the +nb side, so the turns no longer cross it and the band below stays empty. Kept as a guard.
  // ponytail: a car already inside the band when the hero arrives is not undone, and the hero zone is a fixed radius (HERO_CLEAR) round the junction, not the hero's real length; per-vehicle sweep tests if that is not enough.
  const cj = curve.getPointAt(er.uj), tj = curve.getTangentAt(er.uj), HERO_CLEAR = 7, HERO_YIELD_M = 12, HERO_BAND = [-3.6, 0.1]; // m: hero within this of the junction blocks it; lateral band (hero lane +- half a car)
  const heroLine = Object.fromEntries(Object.entries(paths).map(([k, c]) => [k, firstInBand(Array.from({ length: 401 }, (_, i) => { const q = c.getPointAt(i / 400); return (q.x - cj.x) * tj.z - (q.z - cj.z) * tj.x; }), ...HERO_BAND) * c.plen])); // path distance where each lane first enters the hero's band (-plen if never)
  const bridge = [[3, 'in', 'road', 25], [7, 'in', 'path', 0.55], [2, 'out', 'path', 0.2], [9, 'out', 'path', 0.75]].map(([c, kind, phase, at], k) => {
    const mesh = car(CARS[c][1], CARS[c][0]); addBeams(mesh, mesh.userData.front, mesh.userData.beamY); mesh.rotation.order = 'YZX'; scene.add(mesh);
    const tail = mesh.children[mesh.children.length - 1], base = kind === 'in' ? 11.5 : 12.5;
    return { mesh, kind, phase, p: 0, t0: uIn + at / len, s: at * paths[kind].plen, body: CARS[c][0], slot: 4 + k, tail, base, v: base, brake: 0, x: 0, z: 0, len: mesh.userData.length };
  });
  const shadowGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#181a1b', transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  shadowMaterial.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 contactUv;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\ncontactUv = uv;');
    shader.fragmentShader = 'varying vec2 contactUv;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= 1.0 - smoothstep(0.25, 0.5, length(contactUv - 0.5));\n#include <opaque_fragment>');
  };
  const contacts = new THREE.InstancedMesh(shadowGeometry, shadowMaterial, traffic.length + bridge.length), contactTransform = new THREE.Object3D();
  contacts.name = 'traffic-contact-shadows'; contacts.frustumCulled = false; scene.add(contacts);
  const isDisposed = () => disposed;
  const ready = Promise.all(traffic.map(async (v, i) => {
    if (v.type === 'caio') { // Sao Paulo residents are always the Caio (same shared geometry as the regional bus), with beams re-fitted to its bounds
      await upgradeBus(v.mesh, 'sao-paulo', { hero: false, isDisposed, asset: 'sao-paulo' });
      if (v.mesh.userData.visualAsset === 'sao-paulo') { v.len = v.mesh.userData.length; v.tail = refitBeams(v.mesh); }
    } else if (v.type === 'london' || v.type === 'glasgow') {
      if (v.regionBus) await loadVehicleAsset('sao-paulo');
      await upgradeBus(v.mesh, v.type, { hero: false, isDisposed });
      if (v.regionBus) { v.modelAsset = 'bus'; v.mesh.userData.regionAsset = 'bus'; v.modelReady = true; }
      v.tail = refitBeams(v.mesh);
    }
    else if (v.type === 'cab') { await upgradeCab(v.mesh, { isDisposed }); v.tail = refitBeams(v.mesh); }
    else if (v.type === 'mini') { await upgradeMini(v.mesh, { hero: false, ...v.palette, isDisposed }); v.tail = refitBeams(v.mesh); }
    else {
      const catalog = await loadFleetCatalog(), slot = traffic.slice(0, i).filter((p) => p.type === 'car' && p.uk === v.uk).length;
      const model = regionalFleetModel(catalog, v.uk ? 'uk' : 'br', slot);
      if (!model || disposed) return;
      await upgradeFleet(v.mesh, model, { body: v.body, isDisposed });
      if (disposed || !v.mesh.userData.fleetModel) return;
      v.len = v.mesh.userData.length;
      v.tail = refitBeams(v.mesh);
    }
  }));
  const bridgeReady = Promise.all(bridge.map(async (b) => {
    const catalog = await loadFleetCatalog(), model = regionalFleetModel(catalog, 'br', b.slot);
    if (model && !disposed) await upgradeFleet(b.mesh, model, { body: b.body, isDisposed });
    if (!disposed && b.mesh.userData.fleetModel) { b.len = b.mesh.userData.length; b.tail = refitBeams(b.mesh); }
  }));
  const zebras = stops.map((_, i) => curve.getPointAt(Math.min(1, i / (stops.length - 1) + ZEBRA_AT / len)));
  const auto = traffic.filter((v) => !v.relative);
  // Thames only: stop at London's suburban edge, before the Clyde/Glasgow stretch.
  const bx = pts[ukStart(stops)].x - 15, bw = regions(stops, pts)[0].sub[1] - bx;
  const boatPalette = [['#6b4f3a', '#f4f4f4', 1], ['#2b4a7a', '#f4f4f4', 1.2], ['#a8442f', '#e0c880', 0.85], ['#2f6b4a', '#f4f4f4', 1.1]];
  const boatStyles = ['launch', 'cruiser', 'service', 'launch', 'cruiser'];
  const boats = Array.from({ length: 5 }, (_, i) => {
    const mesh = boat(...boatPalette[i % 4], boatStyles[i]);
    mesh.position.set(bx + bw * (i + 0.5) / 5, 0.1, RIVER_Z + (i % 2 ? 4 : -4));
    mesh.rotation.y = i % 2 ? Math.PI : 0;
    scene.add(mesh);
    return mesh;
  });
  const boatsReady = (thamesBoat ??= loadGlb(new URL('../../assets/uber-boat/exports/uber_boat.glb', import.meta.url).href).catch(() => null)).then((source) => {
    if (!source || disposed) return;
    boats.forEach((mesh) => {
      const visual = source.clone(true);
      visual.name = 'mercury-clipper-visual';
      visual.scale.setScalar(THAMES_BOAT_SCALE);
      mesh.clear();
      mesh.scale.setScalar(1);
      mesh.add(visual);
      mesh.userData.boatStyle = 'mercury-clipper';
      mesh.userData.boatHalfWidth = 8.634 * THAMES_BOAT_SCALE / 2;
    });
  });
  const invP = (t) => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (routeT(m, pts.length, knots) < t) a = m; else b = m; } return (a + b) / 2; }; // route progress for a curve t
  bridge.forEach((b) => { if (b.phase === 'road') b.p = invP(b.t0); });
  const rangeP = invP(swapAt(stops) + SP_RANGE); // route progress of the Sao Paulo loop's east end
  traffic.forEach((v) => { if (v.uk === false) { v.range = [0, rangeP]; v.p *= rangeP / 0.43; } });
  const rangeBus = invP(swapAt(stops) - 20 / len); // Caio buses never cross the border (unlike the cars, which may drive a little way into London): past the swap every bus is the double-decker
  traffic.forEach((v) => { if (v.type === 'caio') { v.range = [0, rangeBus]; v.p = v.offset * rangeBus / 0.43; } });
  const lanePos = (p, tn, lane) => ({ x: p.x + tn.z * lane, z: p.z - tn.x * lane }); // same side convention as the frame loop
  const tOf = (v) => routeT(v.p, pts.length, knots);
  const lat = (t, v) => v.lane * laneSide((t - swapFrame.t) * swapFrame.speed); // lateral offset: the lane's travel direction (sign of v.lane) is fixed, its side flips: right-hand in Sao Paulo, left-hand in the UK
  let lastRoute = null;
  const M0 = curve.getPointAt(1e-4).distanceTo(curve.getPointAt(0)) / 1e-4; // metres per curve t at the route start (tunnel cars' spacing order)
  traffic.forEach((v) => { v.mesh.rotation.order = 'YZX'; }); // yaw, then ramp pitch (route-start tunnel, SP -> London dip)
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(), SEEN_MARGIN = 4, tmp = new THREE.Vector3(), here = new THREE.Vector3(), nrm = new THREE.Vector3(), swap = swapAt(stops), [scotIn, scotOut] = scotRange(stops), wrap = (p) => ((p % 1) + 1) % 1;
  return {
    boatsReady,
    ready: Promise.all([ready, bridgeReady, boatsReady]),
    dispose() { disposed = true; traffic.forEach((v) => disposeFade(v.mesh)); scene.remove(contacts); contacts.dispose(); shadowGeometry.dispose(); shadowMaterial.dispose(); },
    update({ time, t: route, dt = 0, camera }) {
      let seen = () => false; // ponytail: no camera (tests) = nothing is on screen
      if (camera) { camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); seen = (x, z, len) => frustum.intersectsSphere(ball.set(tmp.set(x, 1.5, z), len / 2 + SEEN_MARGIN)); }
      const move = !reducedMotion && dt > 0;
      if (move) {
        const road = bridge.filter((b) => b.phase === 'road'); // bridge cars on the avenue share the oncoming lane: same speed profile and spacing
        for (const v of auto.concat(road)) { // speed profile: ease toward the target, slower near a zebra crossing
          let near = SLOW; for (const z of zebras) near = Math.min(near, Math.hypot(v.x - z.x, v.z - z.z));
          const target = v.base * (0.3 + 0.7 * Math.min(1, Math.max(0, (near - 3) / (SLOW - 3))) ** 2), prev = v.v;
          v.v += Math.max(-DEC * dt, Math.min(ACC * dt, target - v.v));
          v.brake += (Math.min(1, Math.max(0, (prev - v.v) / dt / 2)) - v.brake) * Math.min(1, dt * 8);
          if (v.tun != null) { // in the route-start tunnel: drive on until out of sight, then hold for the east-end respawn
            v.tun += v.v * dt;
            if (v.tun - v.len / 2 > PORTAL + 1) Object.assign(v, { tun: null, hold: true, active: false, fade: 0 });
            continue;
          }
          const np = v.p - v.v * dt / len; // oncoming: against the route
          const rg = v.range ?? [0, 1]; // ambient cars loop over their range (SP: its short loop; the rest: the whole route); bridge cars (kind) wrap
          const enteredHold = !v.kind && !v.hold && np < rg[0];
          if (enteredHold && tunnel && rg[0] === 0 && v.fade === 1) { v.tun = 0; v.p = 0; continue; } // fully shown at the route start: down the ramp, not gone
          if (enteredHold) v.hold = true; // left the west end: vanish, respawn at the east end
          if (v.hold) { // ponytail: waits (invisible) until the east end is >= MIN_SPAWN m from the player and 20 m clear of other cars
            const q = curve.getPointAt(routeT(rg[1], pts.length, knots));
            if (!enteredHold && !v.fade && (q.distanceTo(here) > MIN_SPAWN || (v.type === 'caio' && q.distanceTo(here) > 40 && !seen(q.x, q.z, v.len))) && !auto.some((o) => o !== v && (o.active || o.fade > 0) && Math.hypot(o.x - q.x, o.z - q.z) < 20)) { v.hold = false; v.p = rg[1]; v.v = v.base; v.active = true; v.x = q.x; v.z = q.z; } // active now: the next held car sees it
          } else v.p = v.kind ? wrap(np) : np;
        }
        // still in (or already back in) the lane while turning: fixed leaders for the spacing, so nobody drives through them
        const turning = bridge.filter((b) => b.phase === 'path' && (b.kind === 'in' ? b.s < sIn : b.s > sOut))
          .map((b) => ({ tt: b.kind === 'in' ? uIn - b.s / len : uOut + (paths.out.plen - b.s) / len, at: b.mesh.position, len: b.len, v: b.v, fixed: true }));
        // spacing on real distance: curve t (getPointAt) is only roughly arc length (coarse three.js table: 12 'm' of t can be 6 m), progress p even less
        const act = auto.filter((v) => v.active || v.fade > 0).concat(road).map((v) => Object.assign(v, v.tun != null ? { tt: -v.tun / M0, at: v.mesh.position } : { tt: tOf(v), at: null })).concat(turning).sort((a, b) => a.tt - b.tt);
        // Both spacing passes share each lane sample until a correction moves the car.
        const where = (v) => v.at ??= laneAt(v.tt, v.lanePoint ??= new THREE.Vector3());
        for (let pass = 0; pass < 2; pass++) act.forEach((v, i) => {
          if (!i || v.fixed) return; // ponytail: no wrap pair (route ends are never both in view)
          const lead = act[i - 1], min = (v.len + lead.len) / 2 + GAP, d = where(v).distanceTo(where(lead));
          if (d < min) { v.tt = Math.min(v.tt + 1.5 / len, lead.tt + (v.tt - lead.tt) * min / Math.max(d, 0.1) + (d < 0.1 ? min / len : 0)); if (v.tun != null) v.tun = Math.max(0, -v.tt * M0); else { v.p = invP(Math.min(1, v.tt)); v.at = null; } v.v = Math.min(v.v, lead.v); } // at most ~1.5 m back per pass (two passes)
        });
      }
      here.copy(curve.getPointAt(Math.min(1, Math.max(0, route))));
      const first = lastRoute === null, jump = first || Math.abs(route - lastRoute) > 0.02; lastRoute = route; // first frame or a nav jump: settle every vehicle at once
      if (jump) for (const v of auto) {
        const t = routeT(v.p, pts.length, knots), nearby = t >= 0 && t <= 1 && curve.getPointAt(t).distanceTo(here) <= HIDE;
        if (nearby) continue;
        v.active = false; if (!first) v.fade = 0; if (v.tun != null) Object.assign(v, { tun: null, hold: true });
      } // re-place distant vehicles one by one; cars already near the player stay visible through a nav jump
      for (const v of traffic) {
        const t = v.relative ? route + v.offset : routeT(v.p, pts.length, knots);
        const sameRegion = (route < swap) === (t < swap), regionBus = v.regionBus || v.type === 'london' || v.type === 'glasgow', inside = t >= 0 && t <= 1;
        const point = inside ? curve.getPointAt(t) : null;
        const nearPlayer = inside && point.distanceTo(here) <= HIDE, keepNearby = nearPlayer && (v.active || v.fade > 0);
        const inRegion = (!regionBus || sameRegion) && (v.range || v.uk === undefined || (t >= swap) === v.uk) && (v.scot === undefined || (t >= scotIn && t < scotOut) === v.scot);
        const want = inside && !v.hold && (inRegion || keepNearby);
        // Region borders can share a frame. An active vehicle stays through the swap while near the player, then fades once it has driven out of range.
        let tan, candidate;
        if (v.tun == null && (jump || !inside || v.relative || v.hold || regionBus || (!v.active && want) || !nearPlayer)) { // tunnel cars stay on: their t is pinned at the route start, so this lane check would see the entrance, not them
          // Clearance retries wanted inactive cars until a lane opens; it never hides an already active nearby vehicle.
          if (!want || v.relative || keepNearby) v.active = want;
          else {
            tan = curve.getTangentAt(t);
            candidate = lanePos(point, tan, lat(t, v));
            v.active = !traffic.some((o) => o !== v && (o.active || o.fade > 0) && o.lane === v.lane && Math.hypot(o.x - candidate.x, o.z - candidate.z) < (v.len + o.len) / 2 + GAP) && !bridge.some((b) => Math.hypot(b.x - candidate.x, b.z - candidate.z) < (v.len + b.len) / 2 + GAP);
          }
        }
        if (v.fade !== +v.active) { // toggle instantly while off screen (its new place if appearing, its last place otherwise); fade only if it is in view
          let lp = v;
          if (!v.fade && v.active) {
            tan ??= curve.getTangentAt(t);
            lp = candidate ?? lanePos(point, tan, lat(t, v));
          }
          v.fade = first || reducedMotion || !dt || !inside || !seen(lp.x, lp.z, v.len) ? +v.active : v.active ? Math.min(1, v.fade + dt / FADE) : Math.max(0, v.fade - dt / FADE);
        }
        v.mesh.visible = v.fade > 0; fadeVehicle(v.mesh, v.fade);
        if (v.regionBus) updateRegionalBus(v, secondaryBusAssetAt(t, swap), dt, isDisposed, nearPlayer);
        if (!v.active && !v.fade) continue; // a fading-out car keeps driving (spawn checks still see it); off the route ends (hold) it just vanishes
        if (v.livery) { const livery = v.regionBus && t < swap ? 'sao-paulo' : t >= scotIn && t < scotOut ? 'glasgow' : 'london'; if (livery !== v.livery && v.mesh.userData.wheels) { reskinBus(v.mesh, livery); v.livery = livery; } } // buses wear the livery of the region they are in, also after a respawn or past a region border
        const p = point ?? curve.getPointAt(t);
        tan ??= curve.getTangentAt(t);
        nrm.set(tan.z, 0, -tan.x).normalize();
        v.mesh.position.copy(p).addScaledVector(nrm, lat(t, v)).setY(0.07);
        straighten(v.mesh); tunnel?.place(v.mesh, v.tun); dip?.place(v.mesh);
        const ds = (v.mesh.position.x - v.x) * Math.cos(v.mesh.rotation.y) - (v.mesh.position.z - v.z) * Math.sin(v.mesh.rotation.y); // signed travel along the heading
        if (Math.abs(ds) < 5 && !(v.regionBus && v.regionSwap?.phase === 'loading')) rollWheels(v.mesh.userData.wheels ?? [], ds); // wheels roll; skip respawn jumps and the hidden model load
        v.x = v.mesh.position.x; v.z = v.mesh.position.z;
        const yaw = Math.atan2(-tan.z, tan.x) + (v.lane < 0 ? Math.PI : 0);
        v.yaw = v.yaw === null || !move ? yaw : v.yaw + (((yaw - v.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 8); // ease around bends
        v.mesh.rotation.y = v.yaw;
        v.tail.userData.swell?.(1 + 1.4 * v.brake); // brake lights: the tail glow pool (night only) swells while slowing
      }
      const heroNear = here.distanceTo(cj) < HERO_CLEAR;
      const lane = auto.filter((v) => v.active || v.fade > 0).concat(bridge.filter((b) => b.phase === 'road')), merge = [uOut - 8 / len, er.uj + 35 / len];
      for (const kind of ['in', 'out']) { // ramp/deck: same-direction cars keep their gap (a car held at the junction queues the next)
        const onPath = bridge.filter((b) => b.kind === kind && b.phase === 'path').sort((a, b) => b.s - a.s);
        onPath.forEach((b, i) => {
          if (!move) return;
          b.v += Math.max(-DEC * dt, Math.min(ACC * dt, b.base - b.v));
          let s1 = b.s + b.v * dt;
          if (heroNear && heroLine[kind] >= 0 && b.s <= heroLine[kind] - b.len / 2 - 0.5 && s1 > heroLine[kind] - b.len / 2 - 0.5) { s1 = b.s; b.v = 0; } // give way to the hero: wait at the band's edge until it has passed
          if (kind === 'out' && b.s <= sOut - b.len / 2 - 0.5 && s1 > sOut - b.len / 2 - 0.5 && (lane.some((v) => { const t = tOf(v); return t > merge[0] && t < merge[1]; }) || bridge.some((o) => o.kind === 'in' && o.phase === 'path' && o.s < sIn + 6))) { s1 = b.s; b.v = 0; } // give way to the avenue (and to a car turning in) before pulling out
          const at = paths[kind].getPointAt(Math.min(1, Math.max(0, s1 / paths[kind].plen))), clear = (v) => at.distanceTo(v.mesh.position) >= (v.len + b.len) / 2 + GAP; // real distance: path s shortens nothing on the bend
          if (i) { const lead = onPath[i - 1]; if (lead.s - s1 < (lead.len + b.len) / 2 + GAP || !clear(lead)) { s1 = b.s; b.v = Math.min(b.v, lead.v); } }
          const inLane = kind === 'in' ? s1 < sIn : s1 > sOut - b.len / 2, t1 = kind === 'in' ? uIn - s1 / len : uOut + (paths.out.plen - s1) / len;
          if (kind === 'in' && s1 < sIn && bridge.some((o) => o.kind === 'out' && o.phase === 'path' && o.s > sOut - o.len / 2 - 0.3)) { s1 = b.s; b.v = 0; } // a car already pulling out (not one waiting at the line) has the junction: wait before turning in
          if (inLane) for (const v of lane) if (tOf(v) < t1 && !clear(v)) { s1 = b.s; b.v = Math.min(b.v, v.v); } // in the lane: also queue behind the avenue car ahead (incl. the bridge car that just merged)
          b.s = s1;
        });
      }
      for (const b of bridge) {
        const path = paths[b.kind];
        if (b.phase === 'road') {
          const t = tOf(b);
          if (b.kind === 'in' && t <= uIn) { b.phase = 'path'; b.s = (uIn - t) * len; }
          else if (b.kind === 'out' && t < uOut - 10 / len && laneAt(t, tmp).distanceTo(here) > BRIDGE_FAR && bridge.every((o) => o === b || o.kind !== 'out' || o.phase !== 'path' || o.s > o.len + GAP + b.len)) { b.phase = 'path'; b.s = 0; b.v = b.base; } // respawn on the far bank (always > BRIDGE_FAR away)
        } else if (b.s >= path.plen) {
          b.phase = 'road';
          if (b.kind === 'out') b.p = invP(uOut - (b.s - path.plen) / len);
          else { let D = 25; const busy = (t) => { laneAt(t, tmp); return lane.some((v) => v !== b && tmp.distanceTo(v.mesh.position) < (v.len + b.len) / 2 + GAP + 4); }; while (D < 400 && (curve.getPointAt(Math.min(1, uIn + D / len)).distanceTo(here) < BRIDGE_FAR || busy(uIn + D / len))) D += 5; b.p = invP(uIn + D / len); b.v = b.base; } // next 'in' car starts out of sight, in a free gap
        }
        if (b.phase === 'road') { // the avenue car runs through the hero's lane at the junction and cannot be stopped in time: it drives off (fades out) while the hero is just ahead of it, and fades back in once the hero has passed
          const headOn = (here.x - b.x) * tj.x + (here.z - b.z) * tj.z < 0 && Math.hypot(here.x - b.x, here.z - b.z) < HERO_YIELD_M;
          const yielding = here.distanceTo(cj) < HERO_CLEAR && headOn;
          b.fade = reducedMotion || !dt ? +!yielding : Math.min(1, Math.max(0, (b.fade ?? 1) + (yielding ? -dt : dt) / FADE));
          b.mesh.visible = b.fade > 0; fadeVehicle(b.mesh, b.fade);
        }
        const m = b.mesh, x0 = m.position.x, z0 = m.position.z;
        if (b.phase === 'road') { const t = tOf(b), tg = curve.getTangentAt(Math.min(1, Math.max(0, t))); laneAt(t, m.position); m.rotation.set(0, Math.atan2(-tg.z, tg.x) + Math.PI, 0); dip?.place(m); }
        else { const k = Math.min(1, Math.max(0, b.s / path.plen)), tg = path.getTangentAt(k); m.position.copy(path.getPointAt(k)); m.rotation.set(0, Math.atan2(-tg.z, tg.x), Math.atan2(tg.y, Math.hypot(tg.x, tg.z))); } // pitch with the ramp
        const ds = Math.hypot(m.position.x - x0, m.position.z - z0); b.x = m.position.x; b.z = m.position.z;
        if (move && ds < 5) rollWheels(m.userData.wheels ?? [], ds); // skip respawn jumps
        b.tail.userData.swell?.(1 + 1.4 * b.brake);
      }
      [...traffic, ...bridge].forEach((v, i) => {
        const m = v.mesh, scale = m.visible ? (v.fade ?? 1) : 0;
        contactTransform.position.copy(m.position); contactTransform.position.y += 0.012;
        contactTransform.rotation.copy(m.rotation); contactTransform.scale.set(v.len * 0.9 * scale, 1, 1.7 * scale);
        contactTransform.updateMatrix(); contacts.setMatrixAt(i, contactTransform.matrix);
      });
      contacts.instanceMatrix.needsUpdate = true;
      boats.forEach((b, i) => {
        b.position.y = 0.1 + (reducedMotion ? 0 : Math.sin(time * 1.1 + i * 2) * 0.25);
        b.rotation.z = reducedMotion ? 0 : Math.sin(time * 0.9 + i) * 0.04;
      });
    },
  };
}
