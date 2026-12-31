// Draws the crowd: one instanced mesh per person model and detail level, posed on the GPU from a single texture (one row per body on
// screen: 32 rigid bone transforms, then where the body stands and what it wears). Two materials for everybody: colour and shadow depth.
import * as THREE from 'three';
import { SKINNED } from './crowd-rig.js';
import { GROUND_BOUNCE } from './textures.js';
import { SHADOW } from './city-looks.js';

export const ROW = SKINNED * 2 + 5, AT = SKINNED * 8; // texels per row; float offset of the body data after the bones
// Body data, four floats each: [x, y, z, heading] [width, height, texture layer, seed] [top dye, strength] [bottom dye, strength] [unused]
// The fourth short of a position is 0 body, 1 head, 2 hair card, plus 4 on cloth of the lower garment.
const UNIT = 32767; // the packed positions are normalised shorts
const SELF = .42; // metres: a person's own depth, see the shadow lookup
// The photographs were painted for lighting without gamma: in linear light the median face has red/blue 4.3, where the skin patches of a ColorChecker
// measure 2.4 (light) and 2.95 (dark). This much towards grey gives 2.6 and 2.94.
const SKIN_GREY = '0.3';

const pose = (scale) => `
attribute vec4 aJoint, aWeight; attribute float aRow, aKind;
uniform highp sampler2D uPose;
vec3 crowdTurn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 crowdAt; vec3 crowdN;
void crowdPose(vec3 rest, vec3 n) {
  int row = int(aRow + 0.5);
  crowdAt = vec3(0.0); crowdN = vec3(0.0); rest *= ${(UNIT / scale).toFixed(7)};
  for (int i = 0; i < 4; i++) {
    float w = aWeight[i];
    if (w <= 0.0) continue;
    int x = (int(aJoint[i] + 0.5) - 1) * 2;
    vec4 q = texelFetch(uPose, ivec2(x, row), 0);
    crowdAt += w * (crowdTurn(q, rest) + texelFetch(uPose, ivec2(x + 1, row), 0).xyz);
    crowdN += w * crowdTurn(q, n);
  }
  vec4 where = texelFetch(uPose, ivec2(${SKINNED * 2}, row), 0), size = texelFetch(uPose, ivec2(${SKINNED * 2 + 1}, row), 0);
  float s = sin(where.w), c = cos(where.w);
  crowdAt *= size.xyx; crowdN = normalize(crowdN / size.xyx);
  crowdAt = vec3(crowdAt.x * c + crowdAt.z * s, crowdAt.y, crowdAt.z * c - crowdAt.x * s) + where.xyz;
  crowdN = vec3(crowdN.x * c + crowdN.z * s, crowdN.y, crowdN.z * c - crowdN.x * s);
}`;

export function createCrowdMesh({ people, scale }, map, capacity) {
  const data = new Float32Array(ROW * 4 * capacity), texture = new THREE.DataTexture(data, ROW, capacity, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  const uniforms = { uPose: { value: texture }, uPeople: { value: map } };
  Object.assign(map, { anisotropy: 4 });

  const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85, metalness: 0, alphaTest: .5, alphaToCoverage: true });
  material.name = 'crowd';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${pose(scale)}
varying vec2 vPeopleUv; flat varying float vKind, vLayer; flat varying vec4 vTop, vBottom;`)
      .replace('#include <beginnormal_vertex>', `crowdPose(position, normal);
vec3 objectNormal = crowdN;
{ int row = int(aRow + 0.5);
  vPeopleUv = uv; vKind = aKind; vLayer = texelFetch(uPose, ivec2(${SKINNED * 2 + 1}, row), 0).z;
  vTop = texelFetch(uPose, ivec2(${SKINNED * 2 + 2}, row), 0); vBottom = texelFetch(uPose, ivec2(${SKINNED * 2 + 3}, row), 0); }`)
      .replace('#include <begin_vertex>', 'vec3 transformed = crowdAt;')
      // The shadow map has 5 cm texels: a body shadowing itself came out as light and dark stripes on hair and shoulders. Reading it this far
      // towards the sun skips the body's own thickness; walls, trees and other people still shade it, and its far side faces away from the sun anyway.
      .replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
vDirectionalShadowCoord[0].z -= ${(SELF / SHADOW.far).toFixed(6)};
#endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform mediump sampler2DArray uPeople;
varying vec2 vPeopleUv; flat varying float vKind, vLayer; flat varying vec4 vTop, vBottom;`)
      .replace('#include <map_fragment>', `vec4 look = texture(uPeople, vec3(vPeopleUv, vLayer));
float garment = floor(vKind * 0.25 + 0.01), piece = vKind - 4.0 * garment;
bool isCard = piece > 1.5;
look.rgb = mix(look.rgb, vec3(dot(look.rgb, vec3(0.2126, 0.7152, 0.0722))), ${SKIN_GREY} * (piece < 0.5 ? 1.0 - look.a : 1.0)); // everything but cloth
if (piece < 0.5) { // dye the cloth: the photographed folds and weave stay, as lightness; look.a leaves out skin, prints and buttons
  vec4 dye = garment > 0.5 ? vBottom : vTop;
  float weave = dot(look.rgb, vec3(0.2126, 0.7152, 0.0722));
  look.rgb = mix(look.rgb, dye.rgb * weave / (1.0 + 0.35 * weave * max(dye.r, max(dye.g, dye.b))), look.a * dye.a); // the shoulder keeps a worn highlight from turning into paint
}
diffuseColor = vec4(look.rgb, isCard ? look.a : 1.0);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (isCard) normal *= faceDirection; // hair is lit by the head it covers, whichever side of a card shows')
      // sunlit paving throws light back up, as it does on the buildings; without it people read as dark cut-outs against the pavement.
      // directLight still holds the sun after its shadow: somebody in the shade stands on shaded paving and gets less than half of it
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
outgoingLight += diffuseColor.rgb * mix(directLight.color, directionalLights[0].color, 0.45) * ${GROUND_BOUNCE} * (0.9 - 0.6 * inverseTransformDirection(normal, viewMatrix).y);
#endif
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'crowd-5';

  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    // the hair cards stay out of the shadow map: the modelled hair under them already gives the head its outline
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${pose(scale)}`)
      .replace('#include <begin_vertex>', 'crowdPose(position, vec3(0.0, 1.0, 0.0));\nvec3 transformed = crowdAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (mod(aKind, 4.0) > 1.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
  };
  depth.customProgramCacheKey = () => 'crowd-depth-1';

  const group = new THREE.Group();
  group.name = 'crowd';
  const models = people.map((person) => {
    const shared = person.buffers ??= { // the stadium's crowd (stadium-crowd.js) draws the same people
      position: new THREE.BufferAttribute(person.position, 4, true), normal: new THREE.BufferAttribute(person.normal, 4, true), uv: new THREE.BufferAttribute(person.uv, 2, true),
      aJoint: new THREE.BufferAttribute(person.joints, 4), aWeight: new THREE.BufferAttribute(person.weights, 4, true),
      aKind: new THREE.BufferAttribute(Uint8Array.from({ length: person.vertices }, (_, i) => person.position[4 * i + 3]), 1),
    };
    const indices = person.indices ??= person.lods.map((index) => new THREE.BufferAttribute(index, 1));
    return indices.map((index, level) => {
      const geometry = new THREE.InstancedBufferGeometry();
      for (const name in shared) geometry.setAttribute(name, shared[name]);
      geometry.setIndex(index);
      const rows = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aRow', rows);
      geometry.instanceCount = 0;
      const mesh = new THREE.Mesh(geometry, material);
      Object.assign(mesh, { name: `${person.name}-${level}`, castShadow: true, receiveShadow: true, frustumCulled: false, matrixAutoUpdate: false, visible: false, customDepthMaterial: depth });
      group.add(mesh);
      return { mesh, geometry, rows, count: 0 };
    });
  });
  return {
    group, material, data, models,
    begin() { for (const levels of models) for (const level of levels) level.count = 0; },
    add(model, level, row) { const l = models[model][level]; l.rows.array[l.count++] = row; },
    end() {
      for (const levels of models) for (const l of levels) {
        l.geometry.instanceCount = l.count; l.mesh.visible = l.count > 0;
        if (l.count) { l.rows.clearUpdateRanges(); l.rows.addUpdateRange(0, l.count); l.rows.needsUpdate = true; }
      }
      texture.needsUpdate = true;
    },
    dispose() {
      for (const levels of models) for (const l of levels) l.geometry.dispose();
      material.dispose(); depth.dispose(); texture.dispose(); map.dispose();
    },
  };
}
