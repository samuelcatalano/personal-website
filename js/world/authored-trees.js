import * as THREE from 'three';
import { streetEnvironment, STREET_WIND } from './streetscape-state.js';
import { loadGlb } from './glb-loader.js';
import { TREES_URL } from '../boot-assets.js';
import { addTreeUnderstory } from './tree-understory.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MIP_ALPHA_GLSL } from './shader-aa.js';
import { fxOn } from './fx.js';

// Keep the full batch bounds for Three's coarse test. Compact only the draw buffers,
// preserving placement order and tint. Colour and shadow passes have different views.
function instanceFilter(mesh) {
  const matrix = new THREE.Matrix4(), matrices = mesh.instanceMatrix.clone(), colors = mesh.instanceColor.clone();
  const indices = mesh.userData.sourceIndices?.slice();
  const bounds = Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    return mesh.geometry.boundingBox.clone().applyMatrix4(matrix).expandByScalar(.06); // wind
  });
  const slots = bounds.map((_, i) => i);
  return (frustum) => {
    let count = 0, changed = false;
    for (let i = 0; i < bounds.length; i++) {
      if (frustum && !frustum.intersectsBox(bounds[i])) continue;
      if (slots[count] !== i) {
        slots[count] = i;
        mesh.instanceMatrix.copyAt(count, matrices, i);
        mesh.instanceColor.copyAt(count, colors, i);
        if (indices) mesh.userData.sourceIndices[count] = indices[i];
        changed = true;
      }
      count++;
    }
    mesh.count = count;
    if (changed) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  };
}

const LEAF_MIPS = fxOn('leafmip'); // ?fx=-leafmip restores the mip-free leaves (A/B)
const FOLIAGE_CUTOFF = 0.42; // same cutoff as the exported leaf MASK (tools/vegetation/build_trees.py ALPHA_CUTOFF)
const SOURCES = [
  ['botanical', TREES_URL, ['botanical-oak', 'botanical-plane', 'botanical-birch', 'botanical-spruce', 'botanical-ipe']],
];
const rnd = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
const REGIONAL_TREES = {
  sp: [.20,.15,0,0,.65], london: [.35,.52,.13,0,0],
  country: [.35,.05,.30,.30,0], glasgow: [.35,.15,.30,.20,0],
};
const speciesAt=(region,x,z)=>{
  const weights=REGIONAL_TREES[region]??[.25,.25,.20,.20,.10],v=rnd(x,z,43);let sum=0;
  for(let i=0;i<weights.length;i++){sum+=weights[i];if(v<sum)return i;}return 0;
};
// Sun for the canopy backlight: world direction towards the sun (xyz) and day strength (w). scene.js sets it every frame.
export const treeSun = { value: new THREE.Vector4(0.4, 0.7, 0.35, 0.8) };
const PALETTE_FRAGMENT = {
  leaves: '#include <color_fragment>\n diffuseColor.rgb *= vTreeHue;',
  trunk: '#include <color_fragment>',
};
// Authored bent-leaf normals and vertex shade remain intact; add restrained sun transmission and per-tree hue variation.
function leafCanopy(shader) {
  shader.uniforms.uTreeSun = treeSun;
  const decl = '#include <common>\nuniform vec4 uTreeSun;\nvarying vec3 vTreeSunView;\nvarying vec3 vTreeHue;';
  shader.vertexShader = shader.vertexShader.replace('#include <common>', decl)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vTreeSunView = normalize((viewMatrix * vec4(uTreeSun.xyz, 0.0)).xyz);
#ifdef USE_INSTANCING
float treeHash = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
#else
float treeHash = 0.5;
#endif
vTreeHue = 1.0 + 0.05 * sin(treeHash * 6.2831 + vec3(0.0, 2.1, 4.2));`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', decl)
    .replace('#include <opaque_fragment>', `float treeBack = pow(clamp(-vTreeSunView.z, 0.0, 1.0), 4.0) * uTreeSun.w; // sun behind the canopy: light through the leaves
outgoingLight += diffuseColor.rgb * treeBack * 0.45;
#include <opaque_fragment>`);
}
function setPaletteShader(material, kind) {
  material.onBeforeCompile = (shader) => {
    // shortcut: sub-5 cm foliage sway keeps static shadow geometry; add matching depth deformation for closer cameras.
    if (kind !== 'trunk') {
      shader.uniforms.uStreetTime = streetEnvironment.time;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uStreetTime;\n' + STREET_WIND)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
        vec3 direction = vec3(0.92, 0.0, 0.38);
        vec3 localDirection = vec3(dot(instanceMatrix[0].xyz, direction) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz),
          dot(instanceMatrix[1].xyz, direction) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz),
          dot(instanceMatrix[2].xyz, direction) / dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
        float tip = pow(clamp(position.y, 0.0, 1.0), 2.0);
        transformed += localDirection * (0.035 * tip * streetGust(uStreetTime, instanceMatrix[3].xz));
#endif`);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', PALETTE_FRAGMENT[kind]);
    if (kind === 'leaves') leafCanopy(shader);
    if (kind === 'leaves' && LEAF_MIPS) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + MIP_ALPHA_GLSL);
  };
  material.customProgramCacheKey = () => 'authored-tree-palette-' + kind + '-botanical-physical-2' + (kind === 'leaves' && LEAF_MIPS ? '-mip-alpha-1' : '');
}
const urls = SOURCES.map(([, url]) => url);

function disposeRoots(roots) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  roots.forEach((root) => root?.traverse((o) => {
    if (!o.isMesh) return;
    geometries.add(o.geometry);
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      if (!m) return;
      materials.add(m);
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'specularColorMap', 'specularIntensityMap']) if (m[key]) textures.add(m[key]);
    });
  }));
  geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); textures.forEach((t) => t.dispose());
}

// The shadow proxy's leaves keep the old mip-free sampling, so tree shadows stay exactly as they were (only the depth pass reads them).
// Shares the image; the GPU holds a second, mip-free copy of the leaf texture.
function shadowMaterial(material) {
  if (!LEAF_MIPS || !material.map?.generateMipmaps) return material;
  const shadow = material.clone(), map = material.map.clone();
  Object.assign(map, { minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true });
  shadow.map = map; shadow.name = material.name + '-shadow';
  return shadow;
}
function makeTreeMaterial(source) {
  const material = source.clone();
  if (/leaf|leaves|foliage|cluster|vine|prune|crown/i.test(source.name) || source.transparent || source.alphaTest > 0) {
    material.transparent = false; material.depthWrite = true; material.alphaTest = Math.max(FOLIAGE_CUTOFF, source.alphaTest || 0); material.side = THREE.DoubleSide;
    material.alphaToCoverage = true;
    // Tiny leaves must not disappear when averaged alpha falls below the mask cutoff: without mips (the shadow copy, see shadowMaterial) or,
    // with mips, alpha scaled back up per mip level (MIP_ALPHA_GLSL), which stops the canopy sparkling at a distance.
    if(material.map){material.map.minFilter=LEAF_MIPS?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;material.map.generateMipmaps=LEAF_MIPS;material.map.anisotropy=16;material.map.needsUpdate=true;}
  }
  setPaletteShader(material, /leaf|leaves|foliage/i.test(source.name) ? 'leaves' : 'trunk');
  return material;
}

function mergeParts(parts, materialOrder = null) {
  if (parts.some((part) => part.materials.length !== 1)) throw new Error('Expected one material per authored tree primitive');
  const materials = materialOrder ?? parts.map((part) => part.materials[0]);
  parts.forEach(({ geometry, materials: source }) => {
    const index = materials.findIndex((material) => material.name === source[0].name);
    if (index < 0) throw new Error(`Unexpected authored tree material: ${source[0].name}`);
    geometry.clearGroups(); geometry.addGroup(0, geometry.index?.count ?? geometry.attributes.position.count, index);
  });
  const geometry = mergeGeometries(parts.map((part) => part.geometry), true);
  if (!geometry) throw new Error('Authored tree primitives have incompatible geometry attributes');
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return { geometry, materials };
}

export async function createAuthoredTrees(placements, regionOf = null) {
  const settled = await Promise.allSettled(urls.map(url=>loadGlb(url)));
  const failed = settled.find((r) => r.status === 'rejected');
  const roots = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (failed) { disposeRoots(roots); throw failed.reason; }
  const geometries = new Set(), materials = new Set(), textures = new Set(), sourceGeometries = new Set(), sourceMaterials = new Set();
  try {
    const sourceMeshes = new Map();
    roots.forEach((root) => {
      root.updateMatrixWorld(true);
      root.traverse((o) => {
        if (!o.isMesh) return;
        sourceGeometries.add(o.geometry);
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
          if (!m) return;
          sourceMaterials.add(m);
          for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'specularColorMap', 'specularIntensityMap']) if (m[key]) textures.add(m[key]);
        });
        const match = /^(botanical-(?:oak|plane|birch|spruce|ipe))-LOD([01])(?:_\d+)?$/.exec(o.name);
        if (!match) return;
        const [, variant, level] = match, key = `${variant}:${level}`;
        const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld); geometry.computeBoundingBox(); geometries.add(geometry);
        if (!sourceMeshes.has(key)) sourceMeshes.set(key, []);
        sourceMeshes.get(key).push({ geometry, materials: Array.isArray(o.material) ? o.material : [o.material] });
      });
    });

    const variants = SOURCES.flatMap(([, , names]) => names).map((name) => {
      const lod0Parts = sourceMeshes.get(`${name}:0`), lod1Parts = sourceMeshes.get(`${name}:1`);
      if (!lod0Parts?.length || !lod1Parts?.length) throw new Error(`Missing authored tree LOD: ${name}`);
      const lod0 = mergeParts(lod0Parts);
      lod0Parts.forEach(({ geometry }) => { geometry.dispose(); geometries.delete(geometry); });
      geometries.add(lod0.geometry);
      const lod1 = mergeParts(lod1Parts, lod0.materials).geometry;
      lod1Parts.forEach(({ geometry }) => { geometry.dispose(); geometries.delete(geometry); }); geometries.add(lod1);
      const box = lod0.geometry.boundingBox, size = box.getSize(new THREE.Vector3()), scale = 1 / Math.max(size.y, 1e-5), centerX = (box.min.x + box.max.x) / 2, centerZ = (box.min.z + box.max.z) / 2;
      [lod0.geometry, lod1].forEach((geometry) => {
        geometry.translate(-centerX, -box.min.y, -centerZ); geometry.scale(scale, scale, scale); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
      });
      let radius = 0; const pos = lod0.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) radius = Math.max(radius, Math.hypot(pos.getX(i), pos.getZ(i)));
      if (!radius) throw new Error(`Invalid authored tree bounds: ${name}`);
      const treeMaterials = lod0.materials.map(makeTreeMaterial), shadowMaterials = treeMaterials.map(shadowMaterial); [...treeMaterials, ...shadowMaterials].forEach((m) => materials.add(m));
      return { name, radius, lod0: lod0.geometry, lod1, materials: treeMaterials, shadowMaterials };
    });
    sourceGeometries.forEach((g) => { g.dispose(); geometries.delete(g); }); sourceMaterials.forEach((m) => m.dispose());
    const group = new THREE.Group(); group.name = 'trees'; group.userData.renderer = 'botanical';
    const batches = [], object = new THREE.Object3D(), chunks = new Map(), CHUNK = 160;
    placements.forEach((p, i) => {
      const variantIndex = speciesAt(regionOf?.(p.x,p.z),p.x,p.z), variant = variants[variantIndex], chunk = Math.floor(p.x / CHUNK), key = `${variant.name}:${chunk}`;
      if (!chunks.has(key)) chunks.set(key, { variant, trees: [] });
      chunks.get(key).trees.push({ p, i });
    });

    chunks.forEach(({ variant, trees }) => {
      const lods = [
        new THREE.InstancedMesh(variant.lod0, variant.materials, trees.length),
        new THREE.InstancedMesh(variant.lod1, variant.materials, trees.length),
      ], bounds = new THREE.Box3();
      lods.forEach((mesh, level) => {
        mesh.name = `trees-canopy-${variant.name}-lod${level}`; mesh.visible = level === 0; mesh.castShadow = false; mesh.receiveShadow = true; // casters: the shadow proxy below
        mesh.userData.sourceIndices = trees.map((e) => e.i); group.add(mesh);
      });
      // ponytail: one height scale for every tree; placements carry no street/park kind, so the 7–10 m and 10–14 m bands are not split yet
      trees.forEach(({ p, i }, k) => {
        const base = p.base ?? 0.1, height = p.tall ?? Math.min(6.2, (p.h + 0.65) * 1.2) * (0.8 + rnd(p.x, p.z, 2) * 0.25), width = Math.min(p.crown / (2 * variant.radius), height), yaw = rnd(p.x, p.z, 4) * Math.PI * 2;
        object.position.set(p.x, base + 0.02, p.z); object.rotation.set(0, yaw, 0); object.scale.set(width, height, width); object.updateMatrix();
        lods[0].setMatrixAt(k, object.matrix); lods[1].setMatrixAt(k, object.matrix);
        const shade=.88+rnd(p.x,p.z,8)*.16,tint=new THREE.Color().setRGB(shade*(.95+rnd(p.x,p.z,19)*.10),shade,shade*(.94+rnd(p.x,p.z,20)*.10)); // wider per-tree value and hue spread, so a street of one species no longer reads as clones
        lods.forEach(mesh=>mesh.setColorAt(k,tint));
        const radius = Math.min(p.crown / 2, variant.radius * width), top = base + 0.02 + height;
        bounds.expandByPoint(new THREE.Vector3(p.x - radius, base, p.z - radius)); bounds.expandByPoint(new THREE.Vector3(p.x + radius, top, p.z + radius));
      });
      lods.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingBox(); mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 0.06; });
      // Shadow proxy: physical LOD1 (~57% of LOD0 triangles) casts for both visible detail levels; drawn only inside the shadow pass (see setShadowProxies).
      const proxy = new THREE.InstancedMesh(variant.lod1, variant.shadowMaterials, trees.length);
      proxy.name = `trees-shadow-${variant.name}`; proxy.instanceMatrix.copy(lods[1].instanceMatrix); proxy.instanceColor = lods[1].instanceColor.clone();
      proxy.castShadow = true; proxy.visible = false; proxy.computeBoundingBox(); proxy.computeBoundingSphere(); proxy.boundingSphere.radius += 0.06; group.add(proxy);
      batches.push({ lods, proxy, bounds, level: null, filter: lods.map(instanceFilter), filterShadow: instanceFilter(proxy) });
    });

    const shrubs = addTreeUnderstory(group, placements);
    group.userData.batches = batches;
    const view = new THREE.Frustum(), pv = new THREE.Matrix4(), filterShrubs = shrubs && instanceFilter(shrubs);
    group.userData.cull = (camera, light) => {
      const frustum = camera && view.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      filterShrubs?.(frustum);
      for (const batch of batches) {
        batch.filter[batch.level](frustum);
        if (light) batch.filterShadow(light);
      }
    };
    // Keep actual foliage silhouettes in shadows; proxies are hidden during the colour pass.
    group.userData.setShadowProxies = (on) => { for (const b of batches) b.proxy.visible = on && (b.level === 0 || b.level === 1); };
    group.userData.update = (camera, time = 0) => {
      streetEnvironment.time.value = time;
      for (const batch of batches) {
        const d = batch.bounds.distanceToPoint(camera.position), prev = batch.level;
        batch.level = prev === null ? (d < 140 ? 0 : 1) : prev === 0 ? (d > 150 ? 1 : 0) : (d < 130 ? 0 : 1);
        if (prev !== batch.level) batch.lods.forEach((mesh, i) => { mesh.visible = i === batch.level; });
      }
    };
    let disposed = false;
    group.userData.dispose = () => {
      if (disposed) return; disposed = true;
      geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); textures.forEach((t) => t.dispose());
      if (shrubs) { shrubs.geometry.dispose(); shrubs.material.dispose(); }
    };
    return group;
  } catch (error) {
    geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); disposeRoots(roots); throw error;
  }
}
