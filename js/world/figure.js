import * as THREE from 'three';
import { loadReferenceNpcAssets } from './reference-npc.js';
import { loadSamuel } from './samuel.js';
import { fxOn } from './fx.js';
import { createFigureMotion } from './figure-motion.js';
import { REALISM } from './textures.js';
const HEIGHT = 2.2, WIDTH = HEIGHT * 204 / 512;
// The plaza under the closing spot reads 0.06 m (raycast in the page). The GLB's soles sit at y = 0, so the character is lifted onto it; the pool stays at its world height.
const GROUND_Y = .06;
const LOAD_WITHIN = 400; // metres: far enough that the swap from the Memoji happens out of sight.
const RENDER_WITHIN = 200;
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const LEVEL = { up: 0, side: 0 }; // a face modelled straight on
const LOOK_CHAIN = [['spine_03', .2], ['neck_01', .3], ['head', .5]]; // Shared along the spine, so the neck does not twist alone.

// Night scheme without scene lights, which would recompile every material in the city:
// a soft fill from the character's own colours, and a warm pool on the ground to silhouette the black clothes.
// Black clothes on black asphalt: a warm key from the street lamp in front of him and a cool rim from the lit stadium behind draw his outline.
// Written into his own materials, so no light is added to the scene; zero by day. ?fx=-keylight restores the flat fill.
const KEYLIGHT = REALISM && fxOn('keylight');
function keyLight(material, night) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  const edge = material.userData.finelyModelled ? 'nonPerturbedNormal' : 'normal'; // the rim follows the body: with relief on every strand of hair and fold of cloth it made them look wet
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    shader.uniforms.uFigureNight = night;
    shader.fragmentShader = 'uniform float uFigureNight;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
{ vec3 figureView = normalize(vViewPosition);
  float figureKey = max(dot(normal, (viewMatrix * vec4(normalize(vec3(-0.72, 0.62, 0.55)), 0.0)).xyz), 0.0);
  float figureBack = clamp(dot(${edge}, (viewMatrix * vec4(normalize(vec3(0.25, 0.45, -1.0)), 0.0)).xyz) * 0.6 + 0.5, 0.0, 1.0);
  float figureEdge = pow(1.0 - clamp(dot(${edge}, figureView), 0.0, 1.0), 2.4);
  outgoingLight += uFigureNight * (diffuseColor.rgb * ${material.userData.nightTone ?? 'vec3(1.0, 0.72, 0.44)'} * figureKey * ${material.userData.nightKey ?? '1.1'} + vec3(1.0, 0.66, 0.36) * figureKey * 0.035 + vec3(0.52, 0.78, 1.0) * figureEdge * figureBack * ${material.userData.nightRim ?? '0.5'}); }
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key + '|keylight-1';
}
function lightCharacter(root, figure) {
  const materials = [], keyNight = { value: 0 };
  root.traverse((mesh) => {
    if (mesh.name === 'ReferenceEyes') {
      // Steady eye: at the closing distance (~26 m) the eye covers 1 to 2 px, and high-contrast iris or sclera shimmers as the head moves.
      // One flat tone keeps it still. The baked eye colours stay in the GLB and are not used here.
      // It stays out of the night fill below, so it does not glow.
      Object.assign(mesh.material, { vertexColors: false, clearcoat: 0, roughness: .85, polygonOffset: false, needsUpdate: true });
      mesh.material.color.set('#3e312b');
      return;
    }
    if (!mesh.isMesh) return;
    for (const material of [mesh.material].flat()) {
      if (material.userData.sole) continue; // white midsole: no night self-fill, so the shoes do not glow
      Object.assign(material, { emissiveMap: material.map, needsUpdate: true });
      material.emissive.set(0xffffff);
      if (KEYLIGHT) keyLight(material, keyNight);
      materials.push(material);
    }
  });
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const paint = canvas.getContext('2d'), gradient = paint.createRadialGradient(32, 32, 0, 32, 32, 32);
  // Even wash: flat brightness across the pool, with a long feather so the rim fades out instead of reading as a hard ellipse.
  gradient.addColorStop(0, '#5a5a5a');
  gradient.addColorStop(0.4, '#5a5a5a');
  gradient.addColorStop(1, '#000');
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, 64, 64);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), color: '#ffc98a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  pool.position.y = 0.08; // just above the highest ground (road paint 0.074, pavements 0.07, city.js/roadmarks.js); the feet sink into the ground, so only a sliver of shoe sits under the disc
  figure.add(pool);
  return {
    set(night) {
      keyNight.value = night;
      materials.forEach((material) => { material.emissiveIntensity = .04 + night * .18; });
      pool.material.opacity = night * .25;
      pool.visible = night > .01;
    },
    dispose() {
      pool.removeFromParent();
      pool.geometry.dispose();
      pool.material.map.dispose();
      pool.material.dispose();
    },
  };
}

export function buildFigure(onReady = () => {}, { reducedMotion = false, prepare = async () => {}, capture = null } = {}) { // capture: the pedestrians' pack, for body language (desktop)
  const figure = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0, alphaTest: 0.3, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.55 });
  const body = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, HEIGHT).translate(0, HEIGHT / 2, 0), material);
  body.name = 'memoji';
  const at = new THREE.Vector3(), low = new THREE.Vector3(), high = new THREE.Vector3();
  body.onBeforeRender = (renderer, scene, camera) => {
    figure.getWorldPosition(at);
    body.rotation.y = Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
    body.updateMatrixWorld();
  };
  figure.add(body);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#3a352f', transparent: true, opacity: 0.28, depthWrite: false }),
  );
  shadow.name = 'memoji-shadow';
  shadow.position.y = 0.02;
  shadow.scale.x = 1.3;
  figure.add(shadow);
  // The Memoji is only the backup: it is not fetched or drawn unless the character fails to load.
  body.visible = false;
  shadow.visible = false;
  const showMemoji = () => {
    body.visible = true;
    shadow.visible = true;
    new THREE.TextureLoader().load('assets/memoji-wave.png', (texture) => {
      Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
      Object.assign(material, { map: texture, emissiveMap: texture, opacity: 1, needsUpdate: true }); // self-lit: keeps the Memoji's own colours
      onReady();
    });
  };
  figure.userData.showMemoji = showMemoji;

  const greeting = figure.userData.greeting = { sequence: 0, visible: false, elapsed: 0 };
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), bounds = new THREE.Sphere(new THREE.Vector3(), HEIGHT * .7);
  let waveAction = null;
  const onLoop = (event) => { if (event.action === waveAction && greeting.visible) greeting.sequence++; };
  let requested = false, early = false, ready = false, closed = false, library = null, actor = null, light = null, life = null, lifeClock = 0, faceClock = 0, lookChain = [], lookYaw = 0, lookUp = 0;
  const parentTurn = new THREE.Quaternion(), turn = new THREE.Quaternion(), tilt = new THREE.Quaternion(), side = new THREE.Vector3();
  const onScreen = figure.userData.onScreen = new THREE.Vector4(); // centre and half size in the frame, 0..1; all 0 while out of view
  figure.userData.preload = () => { early = true; }; // load and paint on the next update, whatever the distance
  figure.userData.update = (dt, camera, night = 0) => {
    figure.getWorldPosition(at);
    const dx = camera.position.x - at.x, dz = camera.position.z - at.z, distance = Math.hypot(dx, dz);
    if (!requested && (early || distance < LOAD_WITHIN)) {
      requested = true;
      // ponytail: one character, always LOD0; add LODs back if a low-end device struggles with 28k triangles.
      const earlier = () => loadReferenceNpcAssets({ levels: [0] }); // phones, ?fx=-samuel, and a visit where the new file cannot load
      (REALISM && fxOn('samuel') ? loadSamuel().catch((error) => { console.warn('Samuel unavailable; the earlier character stands in', error); return earlier(); }) : earlier()).then((assets) => {
        if (closed) { assets.dispose(); return; }
        library = assets;
        actor = assets.create();
        actor.setSpeed(0);
        waveAction = actor.wave();
        actor.mixer.update(reducedMotion ? 1.3 : .3); // Reduced motion holds the raised hand; otherwise just ends the blend.
        actor.mixer.addEventListener('loop', onLoop);
        actor.root.scale.setScalar(HEIGHT / actor.height); // Same presence as the Memoji it replaces.
        actor.root.position.y = GROUND_Y;
        actor.root.rotation.y = figure.userData.facing ?? Math.atan2(dx, dz);
        // A real sun shadow follows the silhouette and the wave; phones render no shadow maps, so they keep the disc.
        actor.root.traverse((mesh) => { if (mesh.isMesh) mesh.castShadow = mesh.name !== 'ReferenceEyes' && mesh.name !== 'Hair'; });
        shadow.visible = innerWidth < 768;
        figure.add(actor.root);
        light = lightCharacter(actor.root, figure);
        life = capture && !reducedMotion && fxOn('samuelmotion') ? createFigureMotion(actor.root, capture) : null;
        lookChain = LOOK_CHAIN.map(([name, share]) => {
          const bone = actor.root.getObjectByName(name);
          return { bone, share, rest: bone.quaternion.clone() };
        });
        // Stays hidden until its shader programs exist (it loads well before it is in render range), so the first draw does not compile mid-frame.
        actor.root.visible = false;
        prepare(figure).finally(() => { ready = true; onReady(); });
      }).catch((error) => {
        console.warn('Reference character unavailable; showing the Memoji', error);
        if (!closed) showMemoji();
      });
    }
    if (!actor) return;
    light.set(night);
    actor.root.visible = ready && distance < RENDER_WITHIN;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    bounds.center.copy(at).y += HEIGHT / 2;
    const visible = ready && !!waveAction && distance < 60 && frustum.intersectsSphere(bounds), entering = visible && !greeting.visible;
    greeting.visible = visible;
    if (visible) { low.copy(at).project(camera); high.copy(at).setY(at.y + HEIGHT).project(camera); const half = Math.abs(high.y - low.y) / 4; onScreen.set((low.x + high.x) / 4 + .5, (low.y + high.y) / 4 + .5, half / camera.aspect, half * 1.15); } else onScreen.set(0, 0, 0, 0);
    if (entering) {
      if (!reducedMotion) { waveAction.reset().play(); actor.mixer.update(0); }
      greeting.sequence++;
      greeting.elapsed = 0;
    }
    if (!actor.root.visible) return;
    if (reducedMotion) lookChain.forEach(({ bone, rest }) => bone.quaternion.copy(rest));
    else if (!entering) actor.mixer.update(dt);
    if (visible && !entering) greeting.elapsed = reducedMotion ? greeting.elapsed + dt : waveAction.time;
    if (life) { lifeClock += dt; if (entering) actor.mixer.update(0); life.apply(lifeClock, waveAction?.time ?? 99); } // weight, breath and the body's answer to the wave, over the clip the mixer just wrote
    // Eye contact with the viewer: the look is rebuilt after each mixer update, on top of the animation.
    const yaw = actor.root.rotation.y, away = Math.atan2(dx, dz) - yaw, ease = reducedMotion ? 1 : Math.min(1, 4 * dt);
    const { up, side: aside } = library.portrait ?? LEVEL;
    lookYaw += (THREE.MathUtils.clamp(Math.atan2(Math.sin(away), Math.cos(away)) - aside, -.9, .9) - lookYaw) * ease;
    lookUp += (THREE.MathUtils.clamp(Math.atan2(camera.position.y - HEIGHT * .93, distance) - up, -.2, .6) - lookUp) * ease;
    side.set(Math.cos(yaw), 0, -Math.sin(yaw));
    for (const { bone, share } of lookChain) {
      bone.parent.getWorldQuaternion(parentTurn);
      turn.setFromAxisAngle(WORLD_UP, lookYaw * share).multiply(tilt.setFromAxisAngle(side, -lookUp * share));
      bone.quaternion.premultiply(parentTurn.clone().invert().multiply(turn).multiply(parentTurn));
    }
    actor.body?.look(camera.position);
    if (!reducedMotion) faceClock += dt;
    if (actor.body) actor.body.update(faceClock, visible && !reducedMotion ? waveAction.time : null); // last: arms' twist, sleeve and face follow from the pose
    else actor.helpers.update(); // the helper bones follow their parents after the mixer and the look chain
  };
  figure.userData.dispose = () => {
    closed = true;
    greeting.visible = false;
    actor?.mixer.removeEventListener('loop', onLoop);
    actor?.dispose();
    library?.dispose();
    light?.dispose();
  };
  return figure;
}
