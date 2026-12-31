import * as THREE from 'three';
import { articulateCaio } from './caio-joint.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { fixed, paint } from './vehicles.js';
import { destMat } from './buses.js';
import { updateFadedVehicle } from './fade.js';
import { lacquer } from './lacquer.js';
import { applyLampField } from './lamp-field.js';
import { fxOn } from './fx.js';
import { REALISM } from './textures.js';
import { glaze, skinMap } from './bus-hull.js';
// Authored vehicle GLBs (tools/vehicles/*), loaded once and shared. Resolves null on failure so callers keep their procedural model.
// Desktop buses are built in code from measured photographs (bus-skins.js); phones, a failed build and ?fx=-buses keep the GLBs below.
const BUILT = REALISM && fxOn('buses') ? { bus: 'london', 'glasgow-bus': 'glasgow', 'sao-paulo': 'sao-paulo' } : {};
const AIRLINER = REALISM && fxOn('plane'); // the same for the aircraft of the flyover (airliner.js); ?fx=-plane keeps a330.glb
const URLS = { a330: 'a330.glb', bus: 'double-decker-bus.glb', 'glasgow-bus': 'double-decker-bus.glb', 'sao-paulo': 'sao-paulo-bus.glb', mini: 'mini-cooper-2011.glb', cab: 'london-cab.glb' };
// Full-quality Meshopt preserves source vertex/image bytes and normals; ?glb=processed opts into the older simplified assets.
const PROCESSED = { mini: 'processed/vehicles/mini-cooper-2011.lod0.glb' };
const FULL = { mini: 'mini-cooper-2011', ...Object.fromEntries(['toyota-corolla', 'vw-t-cross', 'nissan-qashqai', 'honda-hr-v', 'land-rover-range-rover', 'mercedes-e63-amg-s-wagon'].map(id => [id, id])) };
// Fleet models with a processed GLB (same coordinates, so catalog axles/beam anchors still apply). honda-hr-v stays raw: its triangles share no vertices, so it cannot be simplified.
for (const id of ['toyota-corolla', 'vw-t-cross', 'nissan-qashqai', 'land-rover-range-rover', 'mercedes-e63-amg-s-wagon']) PROCESSED[id] = `processed/vehicles/${id}.glb`;
const PIPELINE_V = '8'; // bump when processed GLBs are regenerated (cache busting); a330 and bus carry their own ?v= in loadVehicleAsset (the service worker serves .glb from cache, so rebuild = new ?v=)
const useProcessed = typeof location === 'undefined' || new URLSearchParams(location.search).get('glb') === 'processed';
const cache = new Map();
let fleetCatalog;
export function loadFleetCatalog() {
  return fleetCatalog ??= fetch(new URL('../../tools/vehicles/regional-fleet/models.json', import.meta.url), { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw Error('Fleet catalog unavailable'); return r.json(); })
    .then((data) => data.models).catch(() => []);
}
export function regionalFleetModel(catalog, region, slot) {
  const pool = catalog.filter((m) => [].concat(m.region).includes(region)); // region: "uk" | "br" | ["uk","br"]
  return pool[slot % pool.length];
}
export function loadVehicleAsset(type) {
  if (!cache.has(type)) cache.set(type, (async () => {
    if (BUILT[type]) try { return (await import('./bus-skins.js')).buildBusBody(BUILT[type]); } catch (e) { console.warn('Bus not built, using its GLB', e); }
    if (type === 'a330' && AIRLINER) try { return await buildPlane(); } catch (e) { console.warn('Airliner not built, using its GLB', e); }
    const model = URLS[type] ? null : (await loadFleetCatalog()).find((m) => m.id === type);
    const raw = URLS[type] ? 'assets/vehicles/' + URLS[type] : model?.path, tries = [useProcessed && PROCESSED[type] ? 'assets/' + PROCESSED[type] : FULL[type] ? `assets/processed/vehicles/${FULL[type]}.full.glb` : null, raw].filter(Boolean);
    for (const path of tries) { // processed first, raw source as fallback
      const url = new URL('../../' + path, import.meta.url); if (URLS[type] === URLS.bus) url.searchParams.set('v', 'w7'); else if (type === 'a330') url.searchParams.set('v', 'w2'); else if (type === 'mini' && path !== raw) url.searchParams.set('v', PIPELINE_V); // bump when authored assets are rebuilt
      if (model?.sha256) url.searchParams.set('v', path === raw ? model.sha256 : PIPELINE_V + model.sha256.slice(0, 8));
      if (path.endsWith('.full.glb')) url.searchParams.set('v', 'full1-' + (model?.sha256?.slice(0, 8) ?? 'mini2011'));
      try { return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url.href)).scene; } catch { /* next candidate */ }
    }
    return null;
  })().catch(() => null));
  return cache.get(type);
}
const buildPlane = async () => {
  const [{ buildAirliner }, { airlinerMaterial }] = await Promise.all([import('./airliner.js'), import('./airliner-livery.js')]);
  return buildAirliner((sheets) => phys('airliner', () => airlinerMaterial(sheets, lampNight)));
};
// Swap a procedural vehicle's body for the GLB, keeping its behaviour children (nav lights, beams...) named in `keep`.
export function adoptVisual(vehicle, visual, keep) {
  updateFadedVehicle(vehicle, () => {
    for (const c of [...vehicle.children]) if (!keep.includes(c.name)) vehicle.remove(c);
    visual.name = vehicle.name + '-glb';
    vehicle.add(visual);
  });
}
// The scene prepares a new model's shaders when it arrives, not on its first draw: on a real link the fleet lands after the startup pass.
// Programs once per model and variant, since paint colour does not change a program; ambient models also get their fade copies linked.
let prepareVisual = null;
const preparedVariants = new Set();
let unprepared = []; // models that landed before the scene could prepare them (its startup pass links programs only)
const prepareModel = (glb, variant, hero) => {
  if (!prepareVisual) { unprepared.push([glb, variant, hero]); return; }
  const link = !preparedVariants.has(variant); preparedVariants.add(variant);
  prepareVisual(glb, { link, fade: link && !hero }); // every copy: its own textures (London vs Glasgow destination blinds)
};
export function setVisualPreparer(prepare) {
  prepareVisual = prepare; preparedVariants.clear();
  const early = unprepared; unprepared = [];
  if (prepare) for (const args of early) prepareModel(...args);
}
// One double-decker geometry; London/Glasgow differ only by palette. GLB material names are semantic and are replaced by the
// project's shared materials (so night glow, cabin light and destination displays keep working through sky.update).
export const BUS_VARIANTS = {
  london: { body: '#9e2a2b', accent: '#6a1c1e', dest: ['london', '19', 'Finsbury Park', '#ffb347'] }, // no stripe: BusStripe falls back to the body red
  'sao-paulo': { body: '#0a8f3c', accent: '#9bd02a', sweep: '#e6eee6', dest: ['sao-paulo', '', '', '#ffb347'] },
  // stylised First-Glasgow-style repaint (colour blocking only, no logos/text): purple body and white roof, white + lilac diagonal sweep, pale-violet rear, magenta line; the London roundel is painted out
  glasgow: { body: '#5b2a86', accent: '#33174f', stripe: '#e0398f', skirtF: '#33174f', sweep: '#f1eef6', lilac: '#b79ad6', rear: '#7b4bb0', mark: '#7b4bb0', mark2: '#7b4bb0', dest: ['glasgow', '6', 'Renfrew Street', '#ff7a1a'] },
};
if (BUILT.bus) { // white print on black in London, white and amber lamps in Glasgow and Sao Paulo
  Object.assign(BUS_VARIANTS.london, { dest: ['london', '19', 'Finsbury Park', '#f3f0e4', '#0b0a09', 'blind'] });
  Object.assign(BUS_VARIANTS.glasgow, { dest: ['glasgow', '6', 'Renfrew Street', '#f1f0ff', '#0b0a09', 'lamps'] });
  Object.assign(BUS_VARIANTS['sao-paulo'], { dest: ['sao-paulo', '', 'SACOMÃ', '#ffa13d', '#17181a', 'amber'], mirror: '#19754f' });
}
// GLB material names are semantic; each maps to a shared project material (night glow keeps working through sky.update).
// Realistic finish for the authored cars: clear-coated paint, metal chrome and reflective glass, all lit by one small
// prefiltered studio environment generated in-browser (no texture download). Only these materials get it, so the rest of
// the scene keeps its approved look; intensity follows day/night (updateVehicleEnv).
let envTex = null; const envMats = new Set(), physCache = new Map();
let skyEnv = null; // the live sky map from landmark-env.js, once scene.js hands it over: { map, rotation }
const rearLights = new Map();
const frontLights = new Map();
const parkedLenses = new Map();
const lampNight = { value: 0 }, texturedLamps = new Map();
const CAB_ENV_NIGHT = [['cabBody', 0.16], ['cabGlass', 0.28], ['cabTrim', 0.18], ['fleetGlass', 0.2], ['busWheel', 0.35], ['busGlass', 0.0192], ['caioGlass', 0.0192]]; // bus windows: 6% of their day value, as before the lamplight
export function initVehicleEnv(renderer) {
  if (envTex) return;
  const pm = new THREE.PMREMGenerator(renderer); envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  for (const m of envMats) { m.envMap = envTex; m.needsUpdate = true; }
}
// Vehicles reflect the same sky the city uses, instead of a generic room; the room map stays the fallback.
export function setVehicleSkyEnv(env) { skyEnv = env; }
// Paint picks up the street lamps like the facades beside it (lamp-field.js): without this the bus was nearly black in a lit street.
let lampLight = null;
export function setVehicleLampField(uniforms) { lampLight = REALISM && fxOn('lamplight') ? uniforms : null; }
export function updateVehicleEnv(night) {
  lampNight.value = night;
  if (skyEnv) {
    for (const m of envMats) if (m.envMap !== skyEnv.map) { m.envMap = skyEnv.map; m.envMapRotation = skyEnv.rotation; } // materials registered later get the same map on their next frame
  }
  for (const m of envMats) m.envMapIntensity = m.userData.envDay * (1 - (lampLight ? 0.55 : 0.94) * night);
  for (const [key, floor] of CAB_ENV_NIGHT) {
    const m = physCache.get(key); if (m) m.envMapIntensity = m.userData.envDay * (1 - night) + floor * night;
  }
  const glass = physCache.get('glass'); if (glass) glass.envMapIntensity = glass.userData.envDay * (1 - night) + 0.13 * night;
  const fleetLights = physCache.get('fleetLights'); if (fleetLights) fleetLights.emissiveIntensity = 0.9 * night;
  const lights = physCache.get('cabLights'); if (lights) lights.emissiveIntensity = 0.9 * night;
  for (const m of rearLights.values()) m.emissiveIntensity = 0.8 * night;
  for (const m of frontLights.values()) m.emissiveIntensity = 2.0 * night;
}
const phys = (key, make) => physCache.get(key) ?? physCache.set(key, (() => {
  const m = make(); m.userData.envDay = m.envMapIntensity; if (envTex) m.envMap = envTex; envMats.add(m);
  if (lampLight && /paint|body/i.test(key)) applyLampField(m, lampLight, 0.5);
  return m;
})()).get(key);
// Shader tweaks chained onto a material (fade.js chains its dither after them). Underbody: darkens paint toward the ground (sills,
// arches, shadowed lower body) from the model-space height. Fresnel: glass turns opaque/mirror-like at grazing angles.
const tweak = (m, key, vert, frag) => {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { prev?.(s, r); s.vertexShader = vert(s.vertexShader); s.fragmentShader = frag(s.fragmentShader); };
  m.customProgramCacheKey = () => key; return m;
};
const lowAO = (m) => tweak(m, 'lowAO', (v) => 'varying float vH;\n' + v.replace('#include <begin_vertex>', '#include <begin_vertex>\n vH = position.y;'),
  (f) => 'varying float vH;\n' + f.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.32, 1.0, smoothstep(0.1, 0.55, vH));'));
const fresnel = (m, a0) => tweak(m, 'fres' + a0, (v) => v,
  (f) => f.replace('#include <opaque_fragment>', 'diffuseColor.a = mix(' + a0.toFixed(2) + ', 1.0, pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.5));\n#include <opaque_fragment>'));
const carPaint = (c) => phys('paint' + c, () => lacquer(lowAO(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, metalness: 0.08, clearcoat: 0.35, clearcoatRoughness: 0.16, envMapIntensity: 0.22 }))));
const busPaint = (c) => phys('busPaint' + c, () => lacquer(lowAO(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.06 }))));
const busHull = (skin) => phys('busPaint:' + skin.name, () => glaze(lacquer(lowAO(new THREE.MeshPhysicalMaterial({ map: skinMap(skin), roughness: 0.45, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.06 }))), skin, lampNight));
// Automotive glass: dark blue-green tint, mirror-like at grazing angles, clearer head-on; vertex colours (where authored) carry the frit border.
const glass = (key, color, a0, env, vc) => phys(key, () => fresnel(new THREE.MeshPhysicalMaterial({ color, vertexColors: !!vc, roughness: 0.04, metalness: 0, envMapIntensity: env, transparent: true, opacity: a0, depthWrite: false }), a0));
// The GLBs use closed shells behind the panes. Trace a virtual saloon in bus space
// so ceiling lights and reflections move at different depths as the camera passes.
const busGlass = (caio) => phys(caio ? 'caioGlass' : 'busGlass', () => {
  const material = new THREE.MeshStandardMaterial({ color: caio ? '#2d4851' : '#263b46', roughness: 0.19, envMapIntensity: 0.32, side: caio ? THREE.DoubleSide : THREE.FrontSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.uBusNight = lampNight;
    const varyings = 'varying vec3 vBusPane, vBusEye;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBusPane = position;
      vBusEye = transpose(mat3(modelViewMatrix)) * -(modelViewMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = varyings + `uniform float uBusNight;
      vec2 busBox(vec3 p, vec3 invRay, vec3 lo, vec3 hi) {
        vec3 a = (lo - p) * invRay, b = (hi - p) * invRay;
        vec3 enter = min(a, b), leave = max(a, b);
        return vec2(max(max(enter.x, enter.y), enter.z), min(min(leave.x, leave.y), leave.z));
      }
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 view = normalize(vViewPosition), ray = -normalize(vBusEye), p = vBusPane;
      // Floor/ceiling heights follow the two authored bodies and the double-decker's mid deck.
      float floorY = ${caio ? '0.87' : 'p.y > 2.65 ? 2.79 : 0.92'};
      float roofY = ${caio ? '2.69' : 'floorY > 2.0 ? 4.08 : 2.53'};
      float lengthX = ${caio ? '8.18' : '5.66'};
      vec3 invRay = mix(vec3(-1.0), vec3(1.0), step(0.0, ray)) / max(abs(ray), vec3(0.0001));
      vec2 cabin = busBox(p, invRay, vec3(-lengthX, floorY, -1.16), vec3(lengthX, roofY, 1.16));
      float farWall = max(0.12, cabin.y);
      float cabinDetail = 1.0 - smoothstep(32.0, 60.0, length(vViewPosition));
      vec3 hit = p + ray * farWall;
      float overhead = smoothstep(roofY - 0.09, roofY - 0.02, hit.y);
      float floorShade = smoothstep(floorY + 0.03, floorY + 0.52, hit.y);
      float lamp = overhead * (1.0 - smoothstep(0.055, 0.16, abs(abs(hit.z) - 0.52)));
      vec3 daylight = mix(${caio ? 'vec3(0.11, 0.16, 0.18), vec3(0.24, 0.31, 0.32)' : 'vec3(0.04, 0.045, 0.052), vec3(0.18, 0.19, 0.18)'}, floorShade);
      vec3 lit = mix(${caio ? 'vec3(0.035, 0.07, 0.09), vec3(0.16, 0.23, 0.25)' : 'vec3(0.05, 0.055, 0.06), vec3(0.25, 0.26, 0.27)'}, floorShade);
      vec3 saloon = mix(daylight, lit, uBusNight) + lamp * vec3(0.60, 0.62, 0.64) * uBusNight;
      if (cabinDetail > 0.001) {
        if (floorY < 2.0 && p.x > lengthX - 1.05) {
          vec2 dash = busBox(p, invRay, vec3(lengthX - 1.08, floorY + 0.10, -1.0), vec3(lengthX - 0.18, floorY + 0.56, 1.0));
          if (dash.x > 0.08 && dash.x < min(dash.y, farWall))
            saloon = mix(saloon, vec3(0.033, 0.044, 0.050), cabinDetail);
        }
      }
      float grazing = pow(1.0 - clamp(dot(normal, view), 0.0, 1.0), 3.0);
      vec3 reflected = inverseTransformDirection(reflect(-view, normal), viewMatrix);
      vec3 sky = mix(vec3(0.09, 0.12, 0.14), vec3(0.33, 0.49, 0.61), smoothstep(-0.08, 0.62, reflected.y));
      sky *= mix(1.0, 0.22, uBusNight);
      outgoingLight = mix(saloon, sky, ${caio ? '0.10 + 0.49 * grazing' : '0.14 + 0.57 * grazing'}) + outgoingLight * (0.11 + 0.16 * grazing);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => caio ? 'caio-saloon-v1' : 'double-decker-saloon-v1';
  return material;
});
const CAR_FINISH = {
  CarChrome: () => phys('chrome', () => new THREE.MeshPhysicalMaterial({ color: '#e4e6e8', roughness: 0.14, metalness: 1, envMapIntensity: 0.7 })),
  CarRim: () => phys('rim', () => new THREE.MeshPhysicalMaterial({ color: '#4a4e54', roughness: 0.28, metalness: 0.85, clearcoat: 0.6, envMapIntensity: 0.5 })),
  CarGlass: () => glass('glass', '#08141b', 0.78, 0.6),
  CarTrim: () => phys('trim', () => new THREE.MeshPhysicalMaterial({ color: '#16181b', roughness: 0.55, metalness: 0, clearcoat: 0.3, envMapIntensity: 0.25 })),
};
const CAB_FINISH = {
  CabBody: () => phys('cabBody', () => lacquer(lowAO(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.008, 0.009, 0.011), vertexColors: true, roughness: 0.29, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.4 })))),
  CabGlass: () => glass('cabGlass', new THREE.Color(0.05, 0.085, 0.10), 0.62, 0.6, true),
  CabRubber: () => phys('cabRubber', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0.015, 0.018, 0.021), vertexColors: true, roughness: 0.8, envMapIntensity: 0.1 })),
  CabTrim: () => phys('cabTrim', () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.53, 0.57, 0.61), vertexColors: true, roughness: 0.23, metalness: 0.8, envMapIntensity: 0.7 })),
  CabInterior: () => phys('cabInterior', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0.075, 0.081, 0.088), vertexColors: true, roughness: 0.85, envMapIntensity: 0.1 })),
  CabLights: () => phys('cabLights', () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.22, emissive: 0xffffff, emissiveIntensity: 0, envMapIntensity: 0.15 });
    // Three's vertex colors tint diffuse only; keep the shared lamp emission red/amber/white too.
    m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;'); };
    return m;
  }),
};
const ROLES = {
  ...CAB_FINISH,
  BusBody: (v) => busPaint(v.body), BusAccent: (v) => busPaint(v.accent), BusStripe: (v) => busPaint(v.stripe ?? v.body), BusSkirtF: (v) => busPaint(v.skirtF ?? v.accent), BusSweep: (v) => busPaint(v.sweep ?? v.body), BusLilac: (v) => busPaint(v.lilac ?? v.body), BusRear: (v) => busPaint(v.rear ?? v.body), BusMark: (v) => busPaint(v.mark ?? '#f0efe9'), BusMark2: (v) => busPaint(v.mark2 ?? '#1c3f94'), BusTrim: () => fixed('dark'),
  BusRubber: () => fixed('tyre'), BusMetal: () => fixed('chrome'), BusWheel: () => phys('busWheel', () => new THREE.MeshPhysicalMaterial({ color: '#aeb4ba', roughness: 0.5, metalness: 0.25, envMapIntensity: 0.25 })), BusHeadlight: () => fixed('head'), BusTaillight: () => fixed('tail'), // pressed-steel bus rim (BusWheel), kept matte enough to read under night lighting
  BusHull: (v, m) => m.userData.skin ? busHull(m.userData.skin) : m, BusMirror: (v) => busPaint(v.mirror ?? '#dfae12'), BusPod: () => busPaint('#d9d9d2'), BusBellows: () => phys('busBellows', () => new THREE.MeshStandardMaterial({ color: '#b9bcbb', vertexColors: true, roughness: 0.85, envMapIntensity: 0.1 })),
  BusDisplay: (v) => destMat(...v.dest), BusInterior: () => fixed('dark'),
  CarBody: (v) => carPaint(v.body), CarRoof: (v) => carPaint(v.roof), CarStripe: () => carPaint('#f2f0e9'), CarGlass: CAR_FINISH.CarGlass, CarTrim: CAR_FINISH.CarTrim, CarInterior: () => phys('miniInterior', () => new THREE.MeshStandardMaterial({ color: '#655d51', roughness: 0.85, envMapIntensity: 0.18 })), CarPlate: () => fixed('plate'), CarRim: CAR_FINISH.CarRim,
  CarChrome: CAR_FINISH.CarChrome, CarHeadlight: () => fixed('head'), CarTaillight: () => fixed('tail'),
};
const FLEET_FINISH = {
  FleetBody: (v) => phys('fleetBody' + v.body, () => lacquer(lowAO(new THREE.MeshPhysicalMaterial({ color: v.body, vertexColors: true, roughness: 0.34, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.34 })))),
  FleetGlass: () => glass('fleetGlass', '#2c3f48', 0.72, 0.6, true),
  FleetTrim: () => phys('fleetTrim', () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.3, metalness: 0.45, envMapIntensity: 0.35 })),
  FleetRubber: () => phys('fleetRubber', () => new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8, envMapIntensity: 0.1 })),
  FleetInterior: () => phys('fleetInterior', () => new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85, envMapIntensity: 0.1 })),
  FleetLights: (v) => phys(v.parked ? 'fleetLightsOff' : 'fleetLights', () => { // parked cars own an unlit copy: updateVehicleEnv only drives 'fleetLights'
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.22, emissive: 0xffffff, emissiveIntensity: 0, envMapIntensity: 0.15 });
    m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;'); };
    return m;
  }),
};
const CASTS = new Set(['BusHull', 'BusMirror', 'BusPod', 'BusBellows', 'BusBody', 'BusAccent', 'BusStripe', 'BusSkirtF', 'BusSweep', 'BusLilac', 'BusRear', 'BusMark', 'BusMark2', 'CarBody', 'CarRoof', 'CabBody']); // only painted shells cast: trim/glass/wheels add shadow-pass calls for no visible gain
// Keep the authored paint role on each component while sharing materials for equal model roles and instance colours.
const fleetPaint = (name, c) => phys('fleetPaint:' + name + ':' + c, () => lacquer(lowAO(new THREE.MeshPhysicalMaterial({ name, color: c, roughness: 0.38, metalness: 0.08, clearcoat: 0.35, clearcoatRoughness: 0.16, envMapIntensity: 0.22 })), { coat: 0.4, rough: 0.16 })); // ordinary traffic stays subdued (2026-10-30), the hero vehicles shine
// Source materials of the authored cars that no role replaces. Glass (untextured, dark, blended) becomes the shared tinted fresnel glass; tyres lose their
// stray metalness (they rendered shiny blue-black); every other metallic material gets the studio env, otherwise metals have nothing to reflect and render black.
const finished = new WeakSet();
function finishSource(m) {
  if (m.transparent && !m.map && m.color.r + m.color.g + m.color.b < 0.3) return CAR_FINISH.CarGlass();
  if (finished.has(m)) return m; finished.add(m);
  if (/^(tire|tyre|rubber|TIREEES|.*_Tires)$/i.test(m.name)) { m.metalness = 0.05; m.roughness = Math.max(m.roughness, 0.8); return m; }
  if (m.metalness > 0.3) { m.userData.envDay = m.envMapIntensity = 0.38; if (envTex) m.envMap = envTex; envMats.add(m); }
  return m;
}
function rearLight(m) {
  if (!rearLights.has(m)) {
    const copy = m.clone(); copy.emissive.set('#c4151c'); copy.emissiveIntensity = 0;
    rearLights.set(m, copy);
  }
  return rearLights.get(m);
}
function frontLight(m) {
  if (!frontLights.has(m)) {
    const copy = m.clone(); copy.color.set('#f4f3eb'); copy.emissive.set('#fff1dc');
    copy.emissiveIntensity = 0; copy.metalness = 0; copy.roughness = 0.25;
    frontLights.set(m, copy);
  }
  return frontLights.get(m);
}
function parkedLens(m) {
  if (parkedLenses.has(m)) return parkedLenses.get(m);
  const copy = m.clone();
  copy.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 lampPosition;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlampPosition = position;');
    s.fragmentShader = 'varying vec3 lampPosition;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float headLens = smoothstep(0.76, 0.96, lampPosition.x) * smoothstep(0.42, 0.58, lampPosition.y) * (1.0 - smoothstep(1.0, 1.16, lampPosition.y));
      float paleLens = smoothstep(0.48, 0.78, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
      diffuseColor.rgb *= 1.0 - headLens * paleLens * 0.92;`);
  };
  copy.customProgramCacheKey = () => 'parkedLens-v1';
  parkedLenses.set(m, copy); return copy;
}
function texturedRearLight(m) {
  if (texturedLamps.has(m)) return texturedLamps.get(m);
  const copy = m.clone();
  copy.onBeforeCompile = (s) => {
    s.uniforms.lampNight = lampNight;
    s.vertexShader = 'varying vec3 lampPosition;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlampPosition = position;');
    s.fragmentShader = 'uniform float lampNight; varying vec3 lampPosition;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float redLens = smoothstep(0.02, 0.12, diffuseColor.r - max(diffuseColor.g, diffuseColor.b) * 1.8);
      float rearLens = (1.0 - smoothstep(-1.2, -0.9, lampPosition.x)) * smoothstep(0.35, 0.55, lampPosition.y);
      float whiteLens = smoothstep(0.12, 0.4, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
      float frontLens = smoothstep(1.2, 1.6, lampPosition.x) * smoothstep(0.4, 0.55, lampPosition.y) * (1.0 - smoothstep(1.05, 1.25, lampPosition.y)) * smoothstep(0.4, 0.6, abs(lampPosition.z));
      totalEmissiveRadiance += vec3(1.0, 0.012, 0.006) * redLens * rearLens * lampNight * 3.0;
      totalEmissiveRadiance += vec3(1.0, 0.92, 0.8) * whiteLens * frontLens * lampNight * 2.0;`);
  };
  copy.customProgramCacheKey = () => 'texturedVehicleLights-v2';
  texturedLamps.set(m, copy); return copy;
}
const WHEELS = ['FL', 'FR', 'ML', 'MR', 'RL', 'RR'];
export { rollWheels } from './wheel-roll.js'; // pure kinematics, tested in Node (tests/wheel-roll.test.mjs)
// Weld UV/normal seams for connectivity only; never cut a tyre or body panel by triangle centroid.
function wheelComponents(g, classify) {
  const p = g.attributes.position, idx = g.index.array, parent = new Int32Array(p.count), positions = new Map();
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i)*1e5)},${Math.round(p.getY(i)*1e5)},${Math.round(p.getZ(i)*1e5)}`;
    parent[i] = positions.get(key) ?? i; if (!positions.has(key)) positions.set(key, i);
  }
  for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]); parent[find(idx[i+1])] = a; parent[find(idx[i+2])] = a; }
  const pieces = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const root = find(idx[i]), piece = pieces.get(root) ?? { triangles: [], votes: [0,0], count: 0 };
    let x=0,y=0,z=0; for(let k=0;k<3;k++){x+=p.getX(idx[i+k])/3;y+=p.getY(idx[i+k])/3;z+=p.getZ(idx[i+k])/3;}
    const a=classify(x,y,z); if(a>=0)piece.votes[a]++; piece.count++; piece.triangles.push(idx[i],idx[i+1],idx[i+2]); pieces.set(root,piece);
  }
  const keep=[], wheels=[[],[]];
  for(const piece of pieces.values()) {
    const a=piece.votes[0]>piece.votes[1]?0:1, target=piece.votes[a]/piece.count>.8?wheels[a]:keep;
    for(const i of piece.triangles)target.push(i);
  }
  return {keep,wheel:wheels};
}
// Dark static disc behind each wheel, appended to the body's rubber (no extra call): hides the authored tyre/rim gap that would flicker once spinning.
function withDiscs(g, keep, xs, r, half, seg = 20, centerY = r) {
  const base = g.attributes.position.count, n = base + xs.length * 2 * (seg + 1), out = new THREE.BufferGeometry(), index = [...keep];
  for (const k in g.attributes) { const a = g.attributes[k], b = new a.array.constructor(n * a.itemSize); b.set(a.array); out.setAttribute(k, new THREE.BufferAttribute(b, a.itemSize, a.normalized)); }
  const P = out.attributes.position, N = out.attributes.normal, C = out.attributes.color; let i = base;
  for (const x of xs) for (const sz of [-1, 1]) {
    const c = i;
    for (let k = -1; k < seg; k++, i++) {
      const t = k / seg * Math.PI * 2, rr = k < 0 ? 0 : r * 0.9;
      P.setXYZ(i, x + rr * Math.cos(t), centerY + rr * Math.sin(t), sz * (half - 0.05)); N?.setXYZ(i, 0, 0, sz); C?.setXYZ(i, 0.02, 0.02, 0.02); if (C?.itemSize === 4) C.setW(i, 1);
      if (k >= 0) index.push(...(sz > 0 ? [c, c + 1 + k, c + 1 + (k + 1) % seg] : [c, c + 1 + (k + 1) % seg, c + 1 + k]));
    }
  }
  out.setIndex(index); out.computeBoundingSphere(); return out;
}
// Ambient wheels spin per axle: both wheels of an axle share its line, so each axle is one geometry per wheel material pivoted on
// that line (two calls per material per car, vs one when static). Built once per asset and shared by every clone.
const axleCache = new Map();
function axleWheels(key, src, axles) {
  if (axleCache.has(key)) return axleCache.get(key);
  src.updateMatrixWorld(true);
  const res = { axles: [], body: new Map(), materials: new Map() }, push = (m, k, g) => (m.get(k) ?? m.set(k, []).get(k)).push(g);
  if (axles?.markers && !src.getObjectByName('FL')?.children.length) { // São Paulo axle markers are empty; split embedded wheel triangles around all three pairs
    const pairs = [['FL', 'FR'], ['ML', 'MR'], ['RL', 'RR'], ['TL', 'TR']].filter((p) => src.getObjectByName(p[0])), centers = pairs.map((pair) => {
      const a = src.getObjectByName(pair[0]).getWorldPosition(new THREE.Vector3()), b = src.getObjectByName(pair[1]).getWorldPosition(new THREE.Vector3());
      return { name: pair.join('-'), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: [a.z, b.z] };
    }), r = axles.radius ?? 0.52, parts = pairs.map(() => []), v = new THREE.Vector3();
    src.traverse((o) => {
      if (!o.isMesh || !/(Rubber|Trim|Metal)/.test(o.material.name) || !o.geometry.index) return;
      const g = o.geometry, p = g.attributes.position, idx = g.index.array, keep = [], wheel = pairs.map(() => []);
      for (let t = 0; t < idx.length; t += 3) {
        v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.x += p.getX(idx[t + k]) / 3, v.y += p.getY(idx[t + k]) / 3, v.z += p.getZ(idx[t + k]) / 3;
        const a = centers.findIndex((c) => Math.abs(v.z) > 0.3 && Math.hypot(v.x - c.x, v.y - c.y) < r + 0.005 && c.z.some((z) => Math.abs(v.z - z) < 0.24));
        (a < 0 ? keep : wheel[a]).push(idx[t], idx[t + 1], idx[t + 2]);
      }
      if (keep.length === idx.length) return;
      const sub = (list) => { const s = new THREE.BufferGeometry(); for (const n in g.attributes) s.setAttribute(n, g.attributes[n]); s.setIndex(list); return s; };
      res.body.set(o.material.name, /Rubber/.test(o.material.name) ? withDiscs(g, keep, centers.map((c) => c.x), r, 0.55) : sub(keep));
      wheel.forEach((list, a) => list.length && parts[a].push([o.material.name, sub(list), 1]));
    });
    centers.forEach(({ name, x, y }, a) => res.axles.push({ name, x, y, radius: r, parts: parts[a] }));
  } else if (src.getObjectByName('FL')) { // authored wheel nodes (Mini, buses): merge each axle's pair
    for (const pair of [['FL', 'FR'], ['ML', 'MR'], ['RL', 'RR']].filter((p) => src.getObjectByName(p[0])?.children.length)) {
      const c = src.getObjectByName(pair[0]).getWorldPosition(new THREE.Vector3()), byMat = new Map();
      for (const n of pair) src.getObjectByName(n).traverse((o) => { if (o.isMesh) push(byMat, o.material.name, o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-c.x, -c.y, 0)); });
      res.axles.push({ name: pair.join('-'), x: c.x, y: c.y, radius: c.y, parts: [...byMat].map(([n, gs]) => [n, mergeGeometries(gs), 0]) });
    }
  } else if (axles) { // wheels merged into the rubber/trim meshes (fleet, cab): split their triangles inside the tyre cylinders by index
    const r = axles.wheelRadius ?? axles.height, y = axles.height, xs = [axles.front, axles.rear], parts = [[], []];
    src.traverse((o) => {
      if (!o.isMesh || (!/Rubber|Trim/.test(o.material.name) && !axles.wheelMaterials?.includes(o.material.name)) || !o.geometry.index) return;
      res.materials.set(o.material.name, o.material);
      const g = o.geometry, idx = g.index.array;
      const {keep,wheel} = wheelComponents(g, (vx,vy,vz) => Math.abs(vz) > axles.halfTrack - 0.28 ? xs.findIndex(x => Math.hypot(vx-x,vy-y)<r+.005) : -1);
      if (keep.length === idx.length) return;
      const sub = (list) => { const s = new THREE.BufferGeometry(); for (const n in g.attributes) s.setAttribute(n, g.attributes[n]); s.setIndex(list); return s; };
      res.body.set(o.material.name, /Rubber/.test(o.material.name) ? withDiscs(g, keep, xs, r, axles.halfTrack, 20, y) : sub(keep));
      wheel.forEach((list, a) => list.length && parts[a].push([o.material.name, sub(list), 1]));
    });
    // pivot = the axle centre measured from the tyres (tools/vehicles/regional-fleet/measure_axles.py), not the box of whichever triangles were classified: a partial split cannot move it
    xs.forEach((x, a) => res.axles.push({ x, y, radius: r, parts: parts[a] }));
  }
  return axleCache.set(key, res).get(key);
}
// The Caio's tail-lamp quads are wound to face into the bus (the GLB relied on doubleSided); the shared single-sided 'tail' material needs them facing the rear (-x).
const faceRear = (g) => {
  if (g.userData.rearFaced) return; g.userData.rearFaced = true;
  const n = g.attributes.normal, ix = g.index; let sx = 0; for (let i = 0; i < n.count; i++) sx += n.getX(i);
  if (sx <= 0 || !ix) return;
  for (let i = 0; i < n.count; i++) n.setX(i, -n.getX(i));
  const a = ix.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
  n.needsUpdate = ix.needsUpdate = true;
};
// The authored display UVs follow glTF (v = 0 at the top) but destMat's canvas texture keeps three's flipY default, so the board rendered upside down.
// Flip v once on the shared geometry (all clones share it) and keep the single shared, night-glowing destMat material.
const flipDisplayV = (g) => { if (g.userData.vFlipped) return; const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); uv.needsUpdate = true; g.userData.vFlipped = true; };
// Swap a procedural vehicle's body for a shared authored GLB (geometry shared, materials per palette). Procedural stays on failure.
function upgrade(vehicle, key, v, hero, isDisposed = () => false, axles, other) {
  return Promise.all([loadVehicleAsset(key), other && loadVehicleAsset(other.key)]).then(([src, src2]) => {
    if (!src || isDisposed()) return;
    let { glb, wheels, joint } = dress(src, key, v, hero, axles);
    vehicle.userData.joint = joint; // ambient Caios bend at the bellows on the tunnel ramps (rest())
    if (src2) { // both cities' double-deckers in one vehicle: reskinBus shows the one of the region it drives in
      const b = dress(src2, other.key, other.v, hero, axles), a = { glb, wheels };
      b.glb.visible = false; vehicle.userData.bodies = { [v.dest[0]]: a, [other.v.dest[0]]: b };
      glb = new THREE.Group(); glb.add(a.glb, b.glb);
    } else delete vehicle.userData.bodies;
    adoptVisual(vehicle, glb, ['beam']);
    const variant = `${key}:${!!v.parked}:${hero}`;
    prepareModel(glb, variant, hero);
    vehicle.userData.visualAsset = key === 'glasgow-bus' ? 'bus' : key;
    vehicle.userData.wheels = hero ? WHEELS.map((n) => glb.getObjectByName(n)).filter(Boolean) : wheels;
    const box = new THREE.Box3().setFromObject(glb.clone()), size = box.getSize(new THREE.Vector3()), lampY = box.min.y + size.y * 0.55, lampZ = size.z * 0.34;
    Object.assign(vehicle.userData, { length: size.x, dimensions: size.toArray(), front: box.max.x, beamY: lampY,
      beamAnchors: { front: [[box.max.x, lampY, -lampZ], [box.max.x, lampY, lampZ]], rear: [[box.min.x, lampY, -lampZ], [box.min.x, lampY, lampZ]] } });
  });
}
// A copy of a loaded model with the project's materials for livery `v`: { glb, wheels, joint }.
function dress(src, key, v, hero, axles) {
  const glb = src.clone(true);
  let wheels = [], joint = null;
  if (!hero) {
    for (const n of WHEELS) { const w = glb.getObjectByName(n); w?.parent.remove(w); }
    const split = axleWheels(key, src, axles);
    glb.traverse((o) => { if (o.isMesh && split.body.has(o.material.name)) o.geometry = split.body.get(o.material.name); });
    wheels = split.axles.map(({ name, x, y, radius, parts }) => {
      const w = new THREE.Group(); w.name = name ?? 'wheel'; w.position.set(x, y, 0); if (radius) w.userData.radius = radius;
      for (const [name, g, shared] of parts) { const m = new THREE.Mesh(g, split.materials.get(name) ?? { name }); if (shared) m.position.set(-x, -y, 0); w.add(m); } // shared: indexes the car-space buffer
      glb.add(w); return w;
    });
    if (key === 'sao-paulo') joint = articulateCaio(glb, wheels, src.userData.joint);
  }
  const paintMaterials = new Set(v.paintMaterials ?? []);
  if (key === 'mini') {
    const head = glb.getObjectByName('Body_CarHeadlight');
    if (head?.geometry.index) {
      const g = head.geometry, p = g.attributes.position, indices = g.index.array, front = [], rear = [];
      for (let i = 0; i < indices.length; i += 3) {
        const x = (p.getX(indices[i]) + p.getX(indices[i + 1]) + p.getX(indices[i + 2])) / 3;
        (x < -1.2 ? rear : front).push(indices[i], indices[i + 1], indices[i + 2]);
      }
      const part = (ix) => { const out = g.clone(); out.setIndex(ix); return out; };
      head.geometry = part(front); const lamp = new THREE.Mesh(part(rear), fixed('tail')); lamp.name = 'miniRearClear'; head.parent.add(lamp);
    }
  }
  glb.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === 'miniRearClear') return;
    const name = o.material.name.replace(/\.\d+$/, '');
    o.userData.role = name; // reskinBus maps it back to a livery
    if (name === 'BusDisplay') flipDisplayV(o.geometry);
    if (name === 'BusTaillight') faceRear(o.geometry);
    if (name === 'BusGlass') o.material = busGlass(key === 'sao-paulo');
    else if (paintMaterials.has(name)) o.material = fleetPaint(name, v.body);
    else if (FLEET_FINISH[name] ?? ROLES[name]) o.material = (FLEET_FINISH[name] ?? ROLES[name])(v, o.material);
    else if (!v.parked && /^(REAR_TAIL_LIGHT|M_2022_Honda_HR_V_eHEV_BrakeLightsBase)$/i.test(name)) o.material = rearLight(o.material);
    else if (!v.parked && /^(FRONT_DRL_LIGHTS|M_2022_Honda_HR_V_eHEV_(DRLs|HeadLightsBase|HeadLightsGlass))$/i.test(name)) o.material = frontLight(o.material);
    else {
      o.material = finishSource(o.material);
      // Wheel parts share the body atlas; the headlamp mask also catches upper rim pixels.
      if (!v.parked && !wheels.includes(o.parent) && o.material.map && /^(Index_0_[12](_SS)?|Index_1_1|BADG|qlight_tex1|Glass_light|Light)$/.test(name)) o.material = texturedRearLight(o.material);
    }
    if (v.parked && /light|lamp|head|tail|drl/i.test(name)) {
      o.material = o.material.clone();
      if (o.material.emissive) o.material.emissive.set(0x000000);
      if ('emissiveIntensity' in o.material) o.material.emissiveIntensity = 0;
    }
    if (v.parked && o.material.map && /^(Index_0_[12](_SS)?|Index_1_1|BADG|qlight_tex1|Glass_light|Light)$/.test(name)) o.material = parkedLens(o.material);
    if (FLEET_FINISH[name]) o.material.name = name;
    if (name === 'BusInterior') o.visible = false; // retained in the asset as a fallback backing
    o.castShadow = CASTS.has(name) || name === 'FleetBody' || !!v.shadowMaterials?.includes(name); o.receiveShadow = true;
  });
  return { glb, wheels, joint };
}
// The flyover keeps the shadow and the lamps of vehicles.js; a built airliner moves the lamps to its own wingtips.
export async function upgradePlane(plane, isDisposed = () => false) {
  const visual = await loadVehicleAsset('a330');
  if (!visual || isDisposed()) return;
  adoptVisual(plane, visual, ['nav', 'strobe']);
  for (const [lamp, geometry] of Object.entries(visual.userData.lights ?? {})) plane.userData[lamp].geometry = geometry;
  prepareModel(visual, 'a330', true);
}
// Re-livery an upgraded bus in place (shared cached materials, no allocation): ambient buses wear the livery of the region they are driving in.
export const reskinBus = (vehicle, variant) => updateFadedVehicle(vehicle, () => {
  const bodies = vehicle.userData.bodies;
  if (!bodies) return BUILT.bus && vehicle.userData.visualAsset === 'sao-paulo' ? undefined : repaint(vehicle, variant); // a built Caio has one livery; at the border its body is replaced
  if (!bodies[variant]) return; // about to be replaced by the Caio
  for (const k in bodies) bodies[k].glb.visible = k === variant;
  vehicle.userData.wheels = bodies[variant].wheels;
});
const repaint = (vehicle, variant) => vehicle.traverse((o) => { if (o.isMesh && o.userData.role) o.material = ROLES[o.userData.role]?.(BUS_VARIANTS[variant], o.material) ?? o.material; });
export async function upgradeBus(vehicle, variant, { hero = true, isDisposed, asset = 'bus' } = {}) {
  const isSaoPaulo = asset.startsWith('sao-paulo'), body = (k) => ({ key: BUILT.bus && k === 'glasgow' ? 'glasgow-bus' : asset, v: BUS_VARIANTS[k] });
  const other = BUILT.bus && !hero && !isSaoPaulo ? body(variant === 'glasgow' ? 'london' : 'glasgow') : null;
  await upgrade(vehicle, body(variant).key, BUS_VARIANTS[variant], hero, isDisposed, isSaoPaulo ? { markers: true, radius: 0.52 } : undefined, other);
  if (!isSaoPaulo || isDisposed?.() || vehicle.userData.visualAsset !== asset) return;
  const glb = vehicle.getObjectByName(vehicle.name + '-glb'); if (!glb) return;
  const box = new THREE.Box3().setFromObject(glb.clone()), size = box.getSize(new THREE.Vector3()), lampY = 0.95, lampZ = size.z * 0.34;
  Object.assign(vehicle.userData, { length: size.x, dimensions: size.toArray(), front: box.max.x, beamY: lampY, beamAnchors: { front: [[box.max.x, lampY, -lampZ], [box.max.x, lampY, lampZ]], rear: [[box.min.x, lampY, -lampZ], [box.min.x, lampY, lampZ]] } });
}
// bus geometry: desktop bus-skins.js; phones tools/vehicles/double-decker-bus-dd and caio-millennium-volvo-b10m
export const upgradeMini = (vehicle, { hero = true, body = '#f2f0e9', roof = '#c9252b', isDisposed } = {}) => upgrade(vehicle, 'mini', { body, roof }, hero, isDisposed);
export const upgradeCab = (vehicle, { isDisposed } = {}) => upgrade(vehicle, 'cab', {}, false, isDisposed);
// parked: static kerbside car (hero path keeps the authored wheels, no spinning axles) with unlit lamps
export async function upgradeFleet(vehicle, model, { body = '#2f6fcf', isDisposed, parked = false } = {}) {
  await upgrade(vehicle, model.id, { body, parked, paintMaterials: model.paintMaterials, shadowMaterials: model.shadowMaterials }, parked, isDisposed, model.axles);
  if (isDisposed?.() || !vehicle.children.some((c) => c.name === vehicle.name + '-glb')) return;
  Object.assign(vehicle.userData, { fleetModel: model.id, length: model.dimensions.length,
    front: Math.max(...model.beamAnchors.front.map((p) => p[0])), beamY: model.beamAnchors.front[0][1], beamAnchors: model.beamAnchors });
}
