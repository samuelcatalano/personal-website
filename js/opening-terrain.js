import * as THREE from 'three';
import { CITIES, FOV, FRAME, MAP, ROUTES, project } from './opening-path.js';

const grid = { columns: 421, rows: 321 };
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const PAPER = '#f8f6f1', AFAR = 1102; // camera distance at which route and pins have their drawn size
const PINS = [{ city: 'sp', color: '#1f8a4c' }, { city: 'ldn', color: '#b51f27', hub: true }, { city: 'gla', color: '#b51f27' }];
const ISLES = [...project(-30, 63), ...project(12, 44)]; // the part of the map which assets/opening/isles.webp redraws for the close-up

const printed = (bitmap) => {
  const texture = new THREE.Texture(bitmap);
  texture.flipY = false; // the bitmaps are decoded upside down, off the main thread (js/opening-film.js)
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};

// breathe() lets the page draw between the heavy steps: all this runs while the visitor still reads the ticket.
export async function createRelief({ atlas, isles, heights }, size, breathe) {
  function heightAt(x, z) {
    const xIndex = clamp(x / MAP.width, 0, 1) * (grid.columns - 1), zIndex = clamp(z / MAP.height, 0, 1) * (grid.rows - 1);
    const left = Math.min(grid.columns - 2, Math.floor(xIndex)), top = Math.min(grid.rows - 2, Math.floor(zIndex));
    const offset = left + top * grid.columns;
    const before = lerp(heights[offset], heights[offset + 1], xIndex - left);
    const after = lerp(heights[offset + grid.columns], heights[offset + grid.columns + 1], xIndex - left);
    const elevation = lerp(before, after, zIndex - top);
    return elevation > 0 ? elevation * 0.0093 : Math.max(-6.5, elevation * 0.00125);
  }

  const geometry = new THREE.PlaneGeometry(MAP.width, MAP.height, grid.columns - 1, grid.rows - 1);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(MAP.width / 2, 0, MAP.height / 2);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) vertices.setY(i, heightAt(vertices.getX(i), vertices.getZ(i)));
  await breathe();
  geometry.computeVertexNormals();
  await breathe();

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, FRAME.width / FRAME.height, 5, 6000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0, 0);
  function fit({ across, ratio }) {
    if (renderer.getPixelRatio() === ratio && renderer.domElement.width === Math.floor(across * ratio)) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(across, (across * FRAME.height) / FRAME.width, false);
  }
  await breathe();
  fit(size);
  await breathe();
  const map = printed(atlas), detail = printed(isles);
  map.anisotropy = detail.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const near = { value: 0 }, stroke = { value: 1 };
  scene.add(new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {
      atlas: { value: map }, detail: { value: detail }, near,
      isles: { value: new THREE.Vector4(ISLES[0] / MAP.width, 1 - ISLES[3] / MAP.height, ISLES[2] / MAP.width, 1 - ISLES[1] / MAP.height) },
      key: { value: new THREE.Vector3(-0.79, 0.43, -0.43).normalize() },
    },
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
      uniform sampler2D atlas,detail;
      uniform vec4 isles;
      uniform vec3 key;
      uniform float near;
      void main(){
        vec2 plate=(mapUV-isles.xy)/(isles.zw-isles.xy);
        vec2 edge=min(plate,1.-plate);
        vec3 ink=mix(texture2D(atlas,mapUV).rgb,texture2D(detail,plate).rgb,near*smoothstep(0.,.08,min(edge.x,edge.y)));
        float side=dot(normalize(worldNormal),key)-key.y;
        float light=1.+clamp(side*.86,-.60,.30);
        gl_FragColor=vec4(ink*light,1.);
        #include <colorspace_fragment>
      }
    `,
  })));

  // A flat ribbon from city to city, not draped on the relief, which made it wobble over the coasts. The stroke is set per frame, so it keeps its width on screen.
  function ribbon({ from, to, points }, color, width, order) {
    const last = points.length - 1, ends = [from, to].map((city) => heightAt(...CITIES[city]) + 2);
    const position = [], side = [], index = [];
    points.forEach(([x, z], i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(last, i + 1)], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const across = [((a[1] - b[1]) / length) * (width / 2), ((b[0] - a[0]) / length) * (width / 2)];
      for (const sign of [1, -1]) { position.push(x, lerp(ends[0], ends[1], i / last), z); side.push(across[0] * sign, across[1] * sign); }
      if (i < last) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    });
    const strip = new THREE.BufferGeometry();
    strip.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    strip.setAttribute('side', new THREE.Float32BufferAttribute(side, 2));
    strip.setIndex(index);
    strip.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(strip, new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) }, stroke },
      vertexShader: 'attribute vec2 side; uniform float stroke; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(side.x,0.,side.y)*stroke,1.); }',
      fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor=vec4(color,1.);\n#include <colorspace_fragment>\n}',
      side: THREE.DoubleSide, depthTest: false, depthWrite: false,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return (progress) => strip.setDrawRange(0, Math.ceil(last * progress) * 6);
  }
  const tracks = ROUTES.map((route) => [ribbon(route, PAPER, 8.5, 5), ribbon(route, route.from === 'sp' ? '#1f8a4c' : '#b51f27', 5.1, 6)]);

  const disc = (radius, depth, color, y) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 48), new THREE.MeshBasicMaterial({ color }));
    mesh.position.y = y;
    mesh.renderOrder = 7;
    return mesh;
  };
  const pins = PINS.map(({ city, color, hub }) => {
    const [x, z] = CITIES[city], radius = hub ? 11 : 7.8, root = new THREE.Group();
    root.position.set(x, heightAt(x, z) + 1, z);
    const core = disc(radius - 2.65, 1, PAPER, 16.45);
    root.add(disc(1.7, 15, '#5c6a5b', 6.8), disc(radius, 4, hub ? '#302d29' : color, 14.3), core);
    scene.add(root);
    return { root, core, color: new THREE.Color(color), paper: new THREE.Color(PAPER) };
  });

  // The one printed name, in the visitor's language
  const plate = document.createElement('canvas');
  plate.width = 1024; plate.height = 128;
  const name = new THREE.CanvasTexture(plate);
  name.colorSpace = THREE.SRGBColorSpace;
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(256, 32), new THREE.MeshBasicMaterial({ map: name, transparent: true, depthWrite: false }));
  ocean.rotation.x = -Math.PI / 2;
  const [oceanX, oceanZ] = project(-49, 34.5);
  ocean.position.set(oceanX, 1.5, oceanZ);
  scene.add(ocean);
  let written = '';
  function writeOcean(text) {
    if (text === written) return;
    written = text;
    const ink = plate.getContext('2d');
    ink.clearRect(0, 0, plate.width, plate.height);
    ink.font = '500 64px Inter';
    ink.letterSpacing = '11px';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillStyle = '#697e7e';
    ink.fillText(text.toUpperCase(), plate.width / 2, plate.height / 2);
    name.needsUpdate = true;
  }

  for (const texture of [map, detail]) { renderer.initTexture(texture); await breathe(); }

  function screen(city, lift = 0) {
    const [x, z] = CITIES[city], p = new THREE.Vector3(x, heightAt(x, z) + 1 + lift * stroke.value, z).project(camera);
    return [((p.x + 1) * FRAME.width) / 2, ((1 - p.y) * FRAME.height) / 2];
  }
  return {
    canvas: renderer.domElement, screen, writeOcean, fit,
    render({ target, offset, targetHeight }, progress, pinStates, slide) {
      const distance = Math.hypot(...offset);
      stroke.value = (distance / AFAR) ** 0.88; // a touch larger up close
      near.value = 1 - THREE.MathUtils.smoothstep(distance, 300, 750);
      camera.position.set(target[0] + offset[0], offset[1], target[1] + offset[2]);
      camera.lookAt(target[0], targetHeight, target[1]);
      camera.updateMatrixWorld(true);
      camera.setViewOffset(FRAME.width, FRAME.height, slide[0], slide[1], FRAME.width, FRAME.height);
      tracks.forEach((track, i) => track.forEach((draw) => draw(progress[i])));
      pins.forEach(({ root, core, paper, color }, i) => {
        const { rise, active } = pinStates[i];
        root.visible = rise > 0;
        root.scale.set(stroke.value, stroke.value * (0.2 + rise * 0.8), stroke.value);
        core.material.color.copy(paper).lerp(color, active);
      });
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((object) => { object.geometry?.dispose(); object.material?.dispose(); });
      for (const texture of [map, detail, name]) texture.dispose();
      for (const bitmap of [atlas, isles]) bitmap.close();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
