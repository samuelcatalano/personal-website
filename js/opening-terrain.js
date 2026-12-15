import * as THREE from 'three';
import { CITIES, FOV, FRAME, INK_LIFT, MAP, ROUTES, project } from './opening-path.js';

const grid = { columns: 421, rows: 321 };
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
export const INK = { sp: '#187650', ldn: '#ad3447', gla: '#315bd6' };
const OCEAN = project(-45, 27);
const ISLES = [...project(-30, 63), ...project(12, 44)]; // the part of the map which assets/opening/isles.webp redraws for the close-up

const printed = (bitmap) => {
  const texture = new THREE.Texture(bitmap);
  texture.flipY = false; // the bitmaps are decoded upside down, off the main thread (js/opening-film.js)
  texture.colorSpace = THREE.NoColorSpace;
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
  const viewport = { value: new THREE.Vector2() };
  function fit({ across, ratio }) {
    viewport.value.set(across, across * FRAME.height / FRAME.width);
    if (renderer.getPixelRatio() === ratio && renderer.domElement.width === Math.floor(across * ratio)) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(across, (across * FRAME.height) / FRAME.width, false);
  }
  await breathe();
  fit(size);
  await breathe();
  const map = printed(atlas), detail = printed(isles);
  map.anisotropy = detail.anisotropy = Math.min(12, renderer.capabilities.getMaxAnisotropy());
  const near = { value: 0 };
  scene.add(new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {
      atlas: { value: map }, detail: { value: detail }, near,
      isles: { value: new THREE.Vector4(ISLES[0] / MAP.width, 1 - ISLES[3] / MAP.height, ISLES[2] / MAP.width, 1 - ISLES[1] / MAP.height) },
      key: { value: new THREE.Vector3(-0.79, 0.43, -0.43).normalize() },
    },
    vertexShader: `
      varying vec2 mapUV;
      varying vec3 worldNormal;
      varying float altitude;
      void main(){
        mapUV=uv;
        altitude=position.y;
        worldNormal=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 mapUV;
      varying vec3 worldNormal;
      varying float altitude;
      uniform sampler2D atlas,detail;
      uniform vec4 isles;
      uniform vec3 key;
      uniform float near;
      void main(){
        vec2 plate=(mapUV-isles.xy)/(isles.zw-isles.xy);
        vec2 edge=min(plate,1.-plate);
        vec3 ink=mix(texture2D(atlas,mapUV).rgb,texture2D(detail,plate).rgb,near*smoothstep(0.,.08,min(edge.x,edge.y)));
        float side=dot(normalize(worldNormal),key)-key.y;
        // Red encodes land and water. Green and blue store measured East/South surface slopes.
        float land=smoothstep(.29,.75,ink.r);
        float high=smoothstep(1.3,16.,altitude);
        vec2 measuredSlope=(ink.gb-vec2(128./255.))*1.56;
        vec3 normal=normalize(worldNormal);
        vec3 preciseNormal=normalize(normal+vec3(measuredSlope.x,0.,measuredSlope.y)*mix(.72,.53,near));
        float detailLight=dot(preciseNormal,key)-key.y;
        float light=1.+clamp(mix(side,detailLight,.76)*.90,-.43,.18);
        vec3 sea=mix(vec3(.42,.70,.84),vec3(.55,.78,.89),smoothstep(-6.7,.7,altitude));
        vec3 earth=mix(vec3(.85,.88,.82),vec3(.45,.65,.49),high*.86);
        earth=mix(earth,vec3(.73,.77,.69),(1.-smoothstep(.86,.99,ink.r))*land*.37);
        vec3 mapColor=mix(sea,earth*light,land);
        gl_FragColor=vec4(mapColor,1.);
        #include <colorspace_fragment>
      }
    `,
  })));

  // Keep the colored core and the light casing in screen pixels, with terrain depth testing.
  const stations = Object.fromEntries(Object.entries(CITIES).map(([id, [x, z]]) =>
    [id, new THREE.Vector3(x, heightAt(x, z) + INK_LIFT[id], z)]));
  const ocean = new THREE.Vector3(OCEAN[0], 0, OCEAN[1]);
  function ribbon({ from, to, points }) {
    const last = points.length - 1;
    const positions = [], tangents = [], sides = [], fractions = [], indices = [];
    const line = points.map(([x, z], i) => new THREE.Vector3(x, lerp(stations[from].y, stations[to].y, i / last), z));
    const tangent = new THREE.Vector3();
    line.forEach((point, i) => {
      tangent.subVectors(line[Math.min(last, i + 1)], line[Math.max(0, i - 1)]).normalize();
      for (const side of [-1, 1]) {
        positions.push(point.x, point.y, point.z);
        tangents.push(tangent.x, tangent.y, tangent.z);
        sides.push(side);
        fractions.push(i / last);
      }
      const k = 2 * i;
      if (i < last) indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    });
    const strip = new THREE.BufferGeometry();
    strip.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    strip.setAttribute('tangent3', new THREE.Float32BufferAttribute(tangents, 3));
    strip.setAttribute('side', new THREE.Float32BufferAttribute(sides, 1));
    strip.setAttribute('fraction', new THREE.Float32BufferAttribute(fractions, 1));
    strip.setIndex(indices);
    const uniforms = {
      viewport, ink: { value: new THREE.Color(INK[from]) },
      progress: { value: 0 }, settled: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false,
      vertexShader: `
        attribute vec3 tangent3;
        attribute float side, fraction;
        uniform vec2 viewport;
        varying float across, along;
        void main() {
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          vec4 q = projectionMatrix * modelViewMatrix * vec4(position + tangent3, 1.);
          vec2 direction = normalize((q.xy / q.w - p.xy / p.w) * viewport);
          across = 5.0 * side;
          along = fraction;
          p.xy += vec2(-direction.y, direction.x) * across * 2. / viewport * p.w;
          gl_Position = p;
        }`,
      fragmentShader: `
        uniform vec3 ink;
        uniform float progress, settled;
        varying float across, along;
        void main() {
          float edge = max(fwidth(along), .000001);
          float drawn = 1. - smoothstep(progress - edge, progress + edge, along);
          float halfWidth = mix(2.7, 1.95, settled);
          float feather = max(.2, fwidth(across) * .53);
          float fill = 1. - smoothstep(halfWidth-feather,halfWidth+feather,abs(across));
          float casing = 1. - smoothstep(halfWidth+1.0-feather,halfWidth+1.0+feather,abs(across));
          float guide = .24 * smoothstep(0., .035, progress) * (1.-smoothstep(.12,.70,along-progress));
          float opacity = mix(fill * guide, casing * mix(1.,.89,settled), drawn);
          float border = drawn * (1.-fill);
          vec3 lineInk = mix(ink, vec3(.96,.98,1.), settled*.14);
          gl_FragColor = vec4(mix(lineInk,vec3(.96,.98,1.),border), opacity);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(strip, material);
    scene.add(mesh);
    return { line, uniforms, mesh };
  }
  const tracks = ROUTES.map(ribbon);

  for (const texture of [map, detail]) { renderer.initTexture(texture); await breathe(); }

  const projected = new THREE.Vector3(), head = new THREE.Vector3(), place = new THREE.Vector3();
  function projectToFrame(point, out) {
    projected.copy(point).project(camera);
    out.x = (projected.x + 1) * FRAME.width / 2;
    out.y = (1 - projected.y) * FRAME.height / 2;
    return out;
  }
  return {
    canvas: renderer.domElement, fit,
    screen(city, out) { return projectToFrame(stations[city], out); },
    ocean(out) { return projectToFrame(ocean, out); },
    place(lon,lat,out) {
      const [x,z] = project(lon,lat);
      return projectToFrame(place.set(x,heightAt(x,z)+1.2,z),out);
    },
    routePoint(index, progress, out) {
      const line = tracks[index].line, at = progress * (line.length - 1), i = Math.min(Math.floor(at), line.length - 2);
      head.lerpVectors(line[i], line[i + 1], at - i);
      return projectToFrame(head, out);
    },
    render({ target, offset, targetHeight }, progress, settled, slide) {
      const distance = Math.hypot(...offset);
      near.value = 1 - THREE.MathUtils.smoothstep(distance, 300, 750);
      camera.position.set(target[0] + offset[0], offset[1], target[1] + offset[2]);
      camera.lookAt(target[0], targetHeight, target[1]);
      camera.updateMatrixWorld(true);
      camera.setViewOffset(FRAME.width, FRAME.height, slide[0], slide[1], FRAME.width, FRAME.height);
      tracks.forEach(({ uniforms, mesh }, i) => {
        mesh.visible = progress[i] > 0;
        uniforms.progress.value = progress[i];
        uniforms.settled.value = settled[i];
      });
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((object) => { object.geometry?.dispose(); object.material?.dispose(); });
      for (const texture of [map, detail]) texture.dispose();
      for (const bitmap of [atlas, isles]) bitmap.close();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
