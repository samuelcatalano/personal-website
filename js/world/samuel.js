// The closing character on desktop: Samuel, rebuilt from eighteen of his own photographs (tools/npc/samuel). Clothes, skin and loose hairs: three skinned meshes, one
// skeleton. The face is a single portrait, thrown onto the head from where it was taken; that is why he holds his head to the visitor as he did to that camera.
// The clips move the bones; everything that follows from the bones is worked out here on every frame: the twist of the arms, the shape of the
// raised sleeve and of the bent elbow, the blink, the smile and the mouth. Phones, and ?fx=-samuel, keep the earlier character (reference-npc.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SHADOW } from './city-looks.js';

export const SAMUEL_URL = new URL('../../assets/npc/samuel/samuel.glb?v=7', import.meta.url).href;
// How loud his recorded greeting is (assets/audio/samuel-wave.mp3), fifteen steps a second, from a (silent) to j. The voice starts with the wave.
const VOICE = 'aaaaaaaabegihjfcaaaaaaaaaadheedffifecaaaaaaaabghgghghgdbaaaaaaaaa', STEPS = 15;
export const mouthAt = (t) => { const x = t * STEPS, i = Math.floor(x), at = (k) => (VOICE.charCodeAt(k) - 97 || 0) / 9; return x < 0 ? 0 : at(i) + (at(i + 1) - at(i)) * (x - i); };
// Eyes shut for a sixth of a second every two to six seconds; now and then twice
export const blinkAt = (t) => {
  let from = 0;
  for (let k = 0; from <= t; k++) {
    const r = Math.abs(Math.sin(k * 127.1 + 3.7) * 43758.5453) % 1, start = from + 2 + 4 * r, x = (t - start) / .17;
    if (x >= 0 && x < 1) return Math.sin(Math.PI * x) ** .6;
    from = r > .8 ? start - 1.75 : start;
  }
  return 0;
};
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const RAISED = 1.29; // radians the upper arm swings from hanging to the T-pose the sleeve was scanned in
const BENT = 1.553; // radians the elbow closes, from standing, in the pose its corrective shape was made for
const PORTRAIT = { up: .215, side: -.05 }; // radians: his face comes from one photograph, taken from a little above and to the side. He holds his head so that whoever he looks at stands there
const SELF = .5; // metres: a body's own depth, so the 5 cm texels of the shadow map never draw his arm or his fringe on him; buildings still shade him

// At the closing an eye is one pixel tall and drowns in the skin around it. As a miniature painter would, darken it with distance; from near, the photograph is left alone.
const EYES = (eyes) => !eyes.length ? '' : `
{ vec2 samuelStep = fwidth(vMapUv) * 2048.0; float samuelAway = smoothstep(9.0, 32.0, max(samuelStep.x, samuelStep.y)), samuelEye = 0.0; vec2 e;
${eyes.map(([u, v, x, y]) => `  e = (vMapUv - vec2(${u.toFixed(5)}, ${(v + y * 7).toFixed(5)})) / vec2(${(x * 54).toFixed(5)}, ${(y * 21).toFixed(5)}); samuelEye = max(samuelEye, exp(-dot(e, e)));`).join('\n')}
  diffuseColor.rgb *= 1.0 - 0.80 * samuelAway * samuelEye; }`;
function dress(mesh, eyes = []) {
  const skin = mesh.name !== 'Cloth', { map, normalMap } = mesh.material;
  if (mesh.name === 'Hair') Object.assign(mesh.material, { depthWrite: false, alphaTest: .03 }); // loose hairs round the outline, over whatever stands behind him
  for (const t of [map, normalMap]) if (t) t.anisotropy = 8;
  if (!skin) mesh.material.normalScale.set(.7, .7); // the scan already has the folds: at full strength cotton shines like leather
  Object.assign(mesh.material.userData, { finelyModelled: true, nightKey: skin ? 'mix(0.46, 0.66, samuelSkin)' : '1.1', nightTone: skin ? 'mix(vec3(1.0, 0.84, 0.68), vec3(1.0, 0.84, 0.70), samuelSkin)' : undefined, nightRim: skin ? 'mix(0.05, 0.10, samuelSkin)' : '0.42 * (gl_FrontFacing ? 1.0 : 0.0) * smoothstep(0.004, 0.015, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)))' }); // no rim on the inside of the shirt, which is painted near black. Read by keyLight in figure.js; his skin is lighter than the earlier character's
  mesh.material.customProgramCacheKey = () => `samuel-${mesh.name}`;
  mesh.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
vDirectionalShadowCoord[0].z -= ${(SELF / SHADOW.far).toFixed(6)};
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `diffuseColor *= texture2D(map, vMapUv, ${skin ? '-0.9' : '-0.5'});${mesh.name === 'Skin' ? EYES(eyes) : ''}`) // seen from afar the sheets shrink eight (cloth) to forty times (face): a sharper level keeps folds, face and print
      // skin is smoother than hair and beard, and light bleeds a little redder round its edge; worn cotton has a soft bloom at its own
      .replace('#include <roughnessmap_fragment>', skin ? `float samuelLight = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), samuelSkin = smoothstep(0.10, 0.26, samuelLight) * smoothstep(0.03, 0.12, diffuseColor.r - diffuseColor.b);
float roughnessFactor = mix(0.82, 0.56, samuelSkin);` : 'float roughnessFactor = roughness;')
      .replace('#include <lights_physical_fragment>', skin ? '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(0.30, 1.0, samuelSkin); // thousands of strands scatter the sky: hair never mirrors it' : '#include <lights_physical_fragment>')
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
{ vec3 samuelSun = directionalLights[0].direction; float samuelFacing = dot(normal, samuelSun), samuelView = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  ${skin ? 'outgoingLight += samuelSkin * diffuseColor.rgb * vec3(1.0, 0.36, 0.20) * directLight.color * 0.12 * smoothstep(-0.45, 0.05, samuelFacing) * (1.0 - smoothstep(0.05, 0.45, samuelFacing));'
    : 'outgoingLight += directLight.color * vec3(0.030, 0.029, 0.031) * pow(1.0 - samuelView, 3.0);'} }
#endif
#include <opaque_fragment>`);
  };
}

const UP = new THREE.Vector3(0, 1, 0);
export function createBody(root) {
  const bone = (n) => root.getObjectByName(n), q = new THREE.Quaternion(), p = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), all = {};
  root.traverse((o) => { if (o.isBone) all[o.name] = { bone: o, rest: o.quaternion.clone() }; });
  const about = (rest, now, out) => { out.copy(rest).invert().multiply(now); out.x = out.z = 0; return out.lengthSq() < 1e-9 ? out.identity() : out.normalize(); }; // the part of a turn that runs along the bone
  const arms = ['l', 'r'].map((s) => ({ upper: all[`upperarm_${s}`], loose: all[`upperarm_twist_${s}`], fore: all[`lowerarm_twist_${s}`], hand: all[`hand_${s}`] }));
  const shape = {}; root.traverse((m) => { for (const [name, i] of Object.entries(m.morphTargetDictionary ?? {})) shape[name] = (x) => { m.morphTargetInfluences[i] = x; }; });
  const chest = bone('spine_03'), upper = bone('upperarm_r'), elbow = all.lowerarm_r, hang = new THREE.Vector3(); let set = false;
  const { skeleton } = root.getObjectByName('Skin'), head = bone('head'), unbind = skeleton.boneInverses[skeleton.bones.indexOf(head)], held = new THREE.Matrix4(), to = new THREE.Vector3(), from = new THREE.Vector3(), here = new THREE.Vector3();
  const lens = new THREE.Vector3(Math.sin(PORTRAIT.side) * Math.cos(PORTRAIT.up), Math.sin(PORTRAIT.up), Math.cos(PORTRAIT.side) * Math.cos(PORTRAIT.up)); // where the portrait's camera stood, seen from his head
  const lift = () => { chest.getWorldQuaternion(p).invert(); return w.copy(UP).applyQuaternion(upper.getWorldQuaternion(q)).applyQuaternion(p); }; // which way the arm points, seen from the chest
  return {
    shape,
    // His head ends the look the spine began: whoever stands at `eye` sees the face as the portrait's camera did, give or take a little life. Call after the pose, before update.
    look(eye, share = .85, most = .5) {
      head.updateWorldMatrix(true, false); held.multiplyMatrices(head.matrixWorld, unbind); from.copy(lens).transformDirection(held); to.copy(eye).sub(here.setFromMatrixPosition(head.matrixWorld)).normalize();
      q.setFromUnitVectors(from, to); const turn = q.angleTo(p.identity()); q.slerpQuaternions(p, q.clone(), share * Math.min(1, most / Math.max(turn, 1e-6)));
      head.parent.getWorldQuaternion(p); head.quaternion.premultiply(q.premultiply(p.clone().invert()).multiply(p));
    },
    // clock: seconds, runs on. waved: seconds into the greeting, or null when he is not greeting
    update(clock = 0, waved = null) {
      if (!set) { set = true; const now = Object.values(all).map(({ bone: b }) => b.quaternion.clone()); for (const b of Object.values(all)) b.bone.quaternion.copy(b.rest); hang.copy(lift()); Object.values(all).forEach(({ bone: b }, i) => b.quaternion.copy(now[i])); }
      for (const { upper: u, loose, fore, hand } of arms) {
        loose.bone.quaternion.copy(loose.rest).multiply(about(u.rest, u.bone.quaternion, q).invert()); // the shoulder end of the arm, and the sleeve, stay out of its twist
        fore.bone.quaternion.copy(fore.rest).multiply(p.identity().slerp(about(hand.rest, hand.bone.quaternion, q), .62)); // the forearm takes its share of the hand's
      }
      shape.raise?.(smooth(v.copy(lift()).angleTo(hang) / RAISED));
      shape.bend?.(Math.min(1.05, (elbow.bone.quaternion.angleTo(elbow.rest) / BENT) ** 1.35)); // measured: how much of the shape each angle needs
      const talk = waved === null ? 0 : mouthAt(waved), glad = waved === null ? 0 : smooth(waved / .5) * (1 - smooth((waved - 4.4) / 1.2));
      shape.open?.(talk * .4); shape.smile?.(.18 * glad); // the portrait already smiles, lips closed: the shapes only stir it, and much more of them pulls the mouth out of true
      shape.brows?.(.65 * smooth(waved / .35) * (1 - smooth((waved - 1.1) / .8))); shape.blink?.(blinkAt(clock) * .6);
    },
  };
}

export async function loadSamuel() {
  const { scene, animations } = await new GLTFLoader().loadAsync(SAMUEL_URL), root = scene.getObjectByName('Samuel'), meshes = ['Cloth', 'Skin', 'Hair'].map((n) => root?.getObjectByName(n)), clip = (n) => animations.find((a) => a.name === n);
  if (meshes.some((m) => !m?.isSkinnedMesh) || !clip('Wave')) throw new Error('Samuel is incomplete');
  const { skeleton } = meshes[0], height = root.userData.height_m;
  for (const mesh of meshes) { mesh.skeleton = skeleton; mesh.frustumCulled = false; mesh.receiveShadow = true; dress(mesh, root.userData.eyes); }
  return {
    height,
    portrait: PORTRAIT,
    create() {
      const body = createBody(root), mixer = new THREE.AnimationMixer(root), idle = clip('Idle') && mixer.clipAction(clip('Idle')).play();
      // The mixer writes a bone only when its clip moved it. Weight, breath and the look are laid over the pose afterwards, so each frame starts from what the clip last said.
      const bones = [], play = mixer.update.bind(mixer); root.traverse((o) => { if (o.isBone) bones.push([o, o.quaternion.clone(), o.position.clone()]); });
      mixer.update = (dt) => { for (const [b, r, at] of bones) { b.quaternion.copy(r); b.position.copy(at); } play(dt); for (const [b, r, at] of bones) { r.copy(b.quaternion); at.copy(b.position); } return mixer; };
      return { root, mixer, height, body, setSpeed() {}, wave() { const greeting = mixer.clipAction(clip('Wave')).reset().play(); idle?.crossFadeTo(greeting, .25, false); return greeting; }, dispose() { mixer.stopAllAction(); mixer.uncacheRoot(root); root.removeFromParent(); } };
    },
    dispose() { for (const { geometry, material } of meshes) { geometry.dispose(); material.map?.dispose(); material.normalMap?.dispose(); material.dispose(); } skeleton.dispose(); },
  };
}
