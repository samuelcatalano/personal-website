import * as THREE from 'three';
// Cables and thin bars (Ponte Estaiada, London Eye). Two pixels wide or less, a cylinder breaks up into dashes. Here a rod is one strip, turned to the camera in the vertex
// shader and a pixel wider on each side, and every pixel takes the exact share the rod covers. position = a point of its axis, normal = the axis, aRod = (side, radius).
// ponytail: blended, so not in the depth buffer; a street-level shot would blur them with the background. The visitor's camera stays high; add a depth pass if it ever comes down.
export function rodStrips() {
  const position = [], normal = [], color = [], rods = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  return {
    rod(p, q, r, tint) {
      const n = b.set(...q).sub(a.set(...p)).normalize();
      for (const [end, side] of [[p, -1], [p, 1], [q, 1], [p, -1], [q, 1], [q, -1]]) { position.push(...end); normal.push(n.x, n.y, n.z); color.push(...tint); rods.push(side, r); }
    },
    geometry() {
      const g = new THREE.BufferGeometry(); for (const [name, data] of [['position', position], ['normal', normal], ['color', color]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
      g.setAttribute('aRod', new THREE.Float32BufferAttribute(rods, 2));
      return g;
    },
  };
}
const TURN = `#include <begin_vertex>
float px = uPixel * max(0.1, -(modelViewMatrix * vec4(position, 1.0)).z); // metres in a pixel at this distance
vRod = vec3(aRod.x * (aRod.y + px), aRod.y, px); vAt = position;
transformed += normalize(cross(normal, transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz) - position)) * vRod.x; // the camera as the group sees it: moved or turned, never scaled`;
const EDGE = `#include <color_fragment>
float rodAt = vRod.x / vRod.z, rodHalf = vRod.y / vRod.z;
diffuseColor.a = clamp(min(rodHalf, rodAt + 0.5) - max(-rodHalf, rodAt - 0.5), 0.0, 1.0);`;
const round = (glint) => `#include <normal_fragment_maps>
{
  vec3 axis = normalize(vNormal), face = normalize(vViewPosition), sun = vec3(0.0); face = normalize(face - axis * dot(face, axis));
  #if NUM_DIR_LIGHTS > 0
    sun = directionalLights[0].direction; sun = normalize(sun - axis * dot(sun, axis) + 1e-5);
  #endif
  float s = clamp(vRod.x / vRod.y, -0.95, 0.95); // thin: one light for the whole width, that of the line where a round cable catches the sun. Thick, from near: round
  normal = normalize(mix(normalize(face * 0.8 + sun * ${glint}), face * sqrt(1.0 - s * s) + cross(axis, face) * s, smoothstep(2.5, 5.0, 2.0 * rodHalf)));
}`;
// light: GLSL after <emissivemap_fragment>, where emissive is the hour (sky.js raises it at dusk) and vAt the place in the group.
// glint: how far a thin rod turns to the sun; `face` looks at the visitor, `sun` at the sun, both across the rod
export function rodMesh(name, strips, light, glint = '1.0') {
  const pixel = { value: .001 }, view = new THREE.Vector4();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: .8, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); material.name = name;
  Object.assign(material.userData, { glow: true, glowColor: new THREE.Color(1, 1, 1), glowK: 1 });
  const patch = [
    ['vertexShader', '#include <common>', '#include <common>\nattribute vec2 aRod; uniform float uPixel; varying vec3 vAt, vRod;'], ['vertexShader', '#include <begin_vertex>', TURN],
    ['fragmentShader', '#include <common>', '#include <common>\nvarying vec3 vAt, vRod;'], ['fragmentShader', '#include <color_fragment>', EDGE], ['fragmentShader', '#include <normal_fragment_maps>', round(glint)],
    ['fragmentShader', '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + light]];
  material.onBeforeCompile = (shader) => { shader.uniforms.uPixel = pixel; for (const [stage, from, to] of patch) shader[stage] = shader[stage].replace(from, to); };
  material.customProgramCacheKey = () => name;
  const mesh = new THREE.Mesh(strips.geometry(), material);
  mesh.name = name; mesh.receiveShadow = true; mesh.renderOrder = 1; // after glass and the soft shadows of cars, which stand behind them
  mesh.onBeforeRender = (renderer, scene, camera) => { pixel.value = 2 / (camera.projectionMatrix.elements[5] * renderer.getCurrentViewport(view).w); mesh.material.uniformsNeedUpdate = true; }; // the size of a pixel one metre away, on the screen or in the river's mirror
  return mesh;
}
