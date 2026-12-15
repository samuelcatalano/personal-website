import * as THREE from 'three';

const grid = { columns: 421, rows: 321 };
const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;

export function createRelief(atlas, heights, width, height, frame, routes, stations) {
  const camera = new THREE.PerspectiveCamera(37, frame.width / frame.height, 5, 6000);
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(frame.width, frame.height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0, 0);

  function heightAt(x, z) {
    const xIndex = clamp(x / width, 0, 1) * (grid.columns - 1);
    const zIndex = clamp(z / height, 0, 1) * (grid.rows - 1);
    const left = Math.min(grid.columns - 2, Math.floor(xIndex));
    const top = Math.min(grid.rows - 2, Math.floor(zIndex));
    const offset = left + top * grid.columns;
    const before = lerp(heights[offset], heights[offset + 1], xIndex - left);
    const after = lerp(heights[offset + grid.columns], heights[offset + grid.columns + 1], xIndex - left);
    const elevation = lerp(before, after, zIndex - top);
    return elevation > 0 ? elevation * 0.0093 : Math.max(-6.5, elevation * 0.00125);
  }

  const map = new THREE.Texture(atlas);
  map.needsUpdate = true;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const geometry = new THREE.PlaneGeometry(width, height, grid.columns - 1, grid.rows - 1);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(width / 2, 0, height / 2);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    vertices.setY(i, heightAt(vertices.getX(i), vertices.getZ(i)));
  }
  geometry.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { atlas: { value: map }, key: { value: new THREE.Vector3(-0.79, 0.43, -0.43).normalize() } },
      vertexShader: `
      varying vec2 mapUV;
      varying vec3 worldNormal;
      void main(){
        mapUV=uv;
        worldNormal=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec2 mapUV;
      varying vec3 worldNormal;
      uniform sampler2D atlas;
      uniform vec3 key;
      void main(){
        vec3 ink=texture2D(atlas,mapUV).rgb;
        float side=dot(normalize(worldNormal),key)-key.y;
        float light=1.+clamp(side*.86,-.60,.30);
        gl_FragColor=vec4(ink*light,1.);
        #include <colorspace_fragment>
      }
    `,
    }),
  );
  scene.add(terrain);

  function routeRibbon(route, color, strokeWidth, elevation, order) {
    const segments = [];
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1],
        b = route.points[i];
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        distance = Math.hypot(dx, dz);
      const count = Math.ceil(distance / 4),
        nx = ((-dz / distance) * strokeWidth) / 2,
        nz = ((dx / distance) * strokeWidth) / 2;
      function edge(at, side) {
        const x = a[0] + dx * at + nx * side,
          z = a[1] + dz * at + nz * side;
        return [x, heightAt(x, z) + elevation, z];
      }
      for (let step = 0; step < count; step++) {
        const a = edge(step / count, 1),
          b = edge(step / count, -1);
        const c = edge((step + 1) / count, 1),
          d = edge((step + 1) / count, -1);
        segments.push(...a, ...b, ...c, ...b, ...d, ...c);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
    geometry.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    );
    mesh.renderOrder = order;
    scene.add(mesh);
    return { geometry, segments: segments.length / 18 };
  }

  const tracks = routes.map((route) => [
    routeRibbon(route, '#f8f6f1', 8.5, 2.0, 5),
    routeRibbon(route, route.color, 5.1, 2.0, 6),
  ]);

  const pinGeometry = (size, depth) => new THREE.CylinderGeometry(size, size, depth, 36);
  const pins = stations.map(({ point, color, hub }) => {
    const radius = hub ? 11 : 7.8;
    const [x, z] = point;
    const root = new THREE.Group();
    root.position.set(x, heightAt(x, z) + 1, z);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 2, 15, 10),
      new THREE.MeshBasicMaterial({ color: '#5c6a5b' }),
    );
    stem.position.y = 6.8;
    const ring = new THREE.Mesh(
      pinGeometry(radius, 4),
      new THREE.MeshBasicMaterial({ color: hub ? '#302d29' : color }),
    );
    ring.position.y = 14.3;
    const core = new THREE.Mesh(
      pinGeometry(radius - 2.65, 1),
      new THREE.MeshBasicMaterial({ color: '#f8f6f1' }),
    );
    core.position.y = 16.45;
    for (const piece of [stem, ring, core]) piece.renderOrder = 7;
    root.add(stem, ring, core);
    scene.add(root);
    return { root, core, color: new THREE.Color(color), paper: new THREE.Color('#f8f6f1') };
  });

  function setView(view) {
    camera.position.set(view.target[0] + view.offset[0], view.offset[1], view.target[1] + view.offset[2]);
    camera.lookAt(view.target[0], view.targetHeight ?? 0, view.target[1]);
    camera.updateMatrixWorld(true);
  }

  function render(view, progress, pinStates) {
    setView(view);
    tracks.forEach((track, i) => {
      for (const ribbon of track)
        ribbon.geometry.setDrawRange(0, Math.ceil(ribbon.segments * progress[i]) * 6);
    });
    pins.forEach(({ root, core, paper, color }, i) => {
      const state = pinStates[i];
      root.visible = state.rise > 0;
      root.scale.y = 0.2 + state.rise * 0.8;
      core.material.color.copy(paper).lerp(color, state.active);
    });
    renderer.render(scene, camera);
  }

  function screen([x, z], lift = 0) {
    const p = new THREE.Vector3(x, heightAt(x, z) + lift, z).project(camera);
    return [((p.x + 1) * frame.width) / 2, ((1 - p.y) * frame.height) / 2];
  }

  function dispose() {
    scene.traverse((object) => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
    map.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return { render, screen, canvas: renderer.domElement, dispose };
}
