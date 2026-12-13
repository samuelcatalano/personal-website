import * as THREE from 'three';

// Three's PCF shadow map stores packed depth in RGBA. Seed the normal shadow
// pass with the cached texels and their depth, so moving casters still depth-test.
export function cacheStaticShadows(renderer, sun, scene, camera, roots) {
  const shadow = sun.shadow, draw = renderer.shadowMap.render.bind(renderer.shadowMap);
  const fixed = new THREE.Group(), dynamic = new THREE.Group();
  // Read-only draw lists. The objects keep their original parents and world matrices.
  fixed.children = roots;
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { packedMap: { value: null }, depthMap: { value: null } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D packedMap, depthMap;
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy);
        gl_FragDepth = texelFetch(depthMap, p, 0).r;
        gl_FragColor = texelFetch(packedMap, p, 0);
      }`,
  });
  const copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  copy.castShadow = true;
  copy.frustumCulled = false;
  copy.customDepthMaterial = material;
  dynamic.children = [copy, scene];
  const inverse = new THREE.Matrix4(), delta = new THREE.Matrix4();
  const cells = roots[0].getObjectByName('citywide-architecture')?.children ?? [];
  const geometry = [];
  let target, valid = false, stable = 0;
  // The regional sun eases asymptotically. Bound drift over the whole light box
  // in shadow coordinates, always relative to the stored map (no cumulative drift).
  const sameProjection = () => {
    const m = delta.multiplyMatrices(shadow.matrix, inverse).elements;
    for (let axis = 0; axis < 3; axis++) {
      let error = Math.abs(m[12 + axis]);
      for (let j = 0; j < 3; j++) error += Math.abs(m[4 * j + axis] - Number(axis === j));
      if (error > (axis === 2 ? 1e-6 : .01 / shadow.mapSize.getComponent(axis))) return false;
    }
    return true;
  };
  const changed = (cell, i) => geometry[i] !== cell.children[0].geometry.id;
  return {
    render(lights, world, view, streaming) {
      if (world !== scene || view !== camera || lights.length !== 1 || lights[0] !== sun || !shadow.map ||
          streaming || !sameProjection() || roots.some(root => !root.visible)) {
        valid = false;
        stable = 0;
        inverse.copy(shadow.matrix).invert();
        return draw(lights, world, view);
      }
      // Avoid building a second map during the drive or for a single paused frame.
      if (++stable < 3) return draw(lights, world, view);
      if (!valid || cells.some(changed)) {
        for (let i = 0; i < cells.length; i++) geometry[i] = cells[i].children[0].geometry.id;
        inverse.copy(shadow.matrix).invert();
        const live = shadow.map;
        target ??= new THREE.WebGLRenderTarget(live.width, live.height, {
          minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
          depthTexture: new THREE.DepthTexture(live.width, live.height),
        });
        shadow.map = target;
        try { draw(lights, fixed, view); } finally { shadow.map = live; }
        material.uniforms.packedMap.value = target.texture;
        material.uniforms.depthMap.value = target.depthTexture;
        valid = true;
      }
      for (const root of roots) root.visible = false;
      try { draw(lights, dynamic, view); } finally { for (const root of roots) root.visible = true; }
    },
    dispose() { target?.dispose(); copy.geometry.dispose(); material.dispose(); },
  };
}
