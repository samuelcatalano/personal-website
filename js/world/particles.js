// Every particle that is not rain or fireworks: the hero vehicle's exhaust steam and wheel spray, chimney smoke and the plaza fountain.
// They live on the GPU: a particle is written once, when it is born (where, how fast, when, for how long), and the vertex shader works out where
// it is now with a closed formula. No per-frame simulation; a frame uploads only the particles born in it, and the looping emitters upload never.
// One instanced draw of soft camera-facing discs, in world space, so spray trails behind the vehicle.
export const RING = 1800, FIELDS = 10; // slots the vehicle reuses in turn (about 3 s of heavy spray); floats per particle
const KIND = { steam: 0, spray: 1, smoke: 2, water: 3 };
const PUFFS = 26, JETS = 6; // smoke discs per chimney; the fountain's arcs (plaza-water.js draws the same six)
const rnd = (a, b) => a + Math.random() * (b - a);
// Endless emitters, as [x, y, z, vx, vy, vz, birth, -life, size, kind]: a negative life starts over when it ends.
function loops(chimneys, fountain) {
  const out = [];
  for (const [x, y, z] of chimneys) { const life = rnd(7.5, 9.5); for (let i = 0; i < PUFFS; i++) out.push([x, y, z, 0, rnd(0.75, 0.95), 0, -life * i / PUFFS, -life, rnd(0.4, 0.5), KIND.smoke]); }
  if (fountain) {
    const [x, y, z] = fountain;
    for (let j = 0; j < JETS; j++) {
      const a = j * 2 * Math.PI / JETS, c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < 30; i++) { const k = rnd(0.93, 1.07); out.push([x, y + 0.73, z, c * 1.56 * k + rnd(-0.06, 0.06), 2.34 * k, s * 1.56 * k + rnd(-0.06, 0.06), -rnd(0, 0.61), -0.61, rnd(0.07, 0.12), KIND.water]); } // lands where the arc does
      for (let i = 0; i < 10; i++) out.push([x + c * 0.95, y + 0.36, z + s * 0.95, rnd(-0.4, 0.4), rnd(0.7, 1.2), rnd(-0.4, 0.4), -rnd(0, 0.3), -0.3, rnd(0.09, 0.15), KIND.water]); // splash
    }
  }
  return out;
}
// THREE is passed in (as in layout.js routeCurve), so Node can test what is uploaded.
// soft: many faint discs that read as mist and wisps (desktop). false keeps the phones' previous steam and spray: fewer, stronger discs.
export function createParticles(THREE, scene, { reducedMotion = false, soft = true, chimneys = [], fountain = null } = {}) {
  if (reducedMotion) return { update() {}, dispose() {} };
  const look = soft ? { steam: 6, spray: 600, drop: [0.3, 0.45], faint: [0.2, 0.1] } : { steam: 1, spray: 150, drop: [0.24, 0.24], faint: [0.5, 0.42] };
  const fixed = loops(chimneys, fountain), data = new Float32Array((RING + fixed.length) * FIELDS);
  for (let i = 0; i < RING; i++) data[i * FIELDS + 7] = 1, data[i * FIELDS + 6] = -1e3; // long dead
  fixed.forEach((p, i) => data.set(p, (RING + i) * FIELDS));
  const buffer = new THREE.InstancedInterleavedBuffer(data, FIELDS, 1), geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)).setIndex([0, 1, 2, 2, 1, 3]);
  geometry.setAttribute('aFrom', new THREE.InterleavedBufferAttribute(buffer, 3, 0)).setAttribute('aVel', new THREE.InterleavedBufferAttribute(buffer, 3, 3)).setAttribute('aLife', new THREE.InterleavedBufferAttribute(buffer, 4, 6));
  geometry.instanceCount = RING + fixed.length;
  const uniforms = { uTime: { value: 0 }, uNight: { value: 0 }, uWind: { value: new THREE.Vector3() }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uFaint: { value: new THREE.Vector3(...look.faint, 0) } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec3 aFrom, aVel; attribute vec4 aLife; uniform float uTime, uNight; uniform vec3 uWind, uLight, uFaint; varying vec2 vQ; varying vec4 vC;
      float h1(float n) { return fract(sin(n * 91.7) * 43758.5453) - 0.5; }
      void main() {
        float life = abs(aLife.y), age = uTime - aLife.x, turn = floor(age / life), size = aLife.z, kind = aLife.w, a;
        bool gone = aLife.y > 0.0 && age >= life; if (aLife.y < 0.0) age -= turn * life;
        float k = clamp(age / life, 0.0, 1.0); vec3 p = aFrom, c;
        if (kind < 0.5) { // steam: slows down, rises and widens
          p += aVel * 2.0 * (1.0 - exp(-0.5 * age)); size *= 1.0 + 1.5 * k;
          a = uFaint.x * (1.0 - k) * min(1.0, k * 8.0); c = vec3(0.84, 0.86, 0.9) * mix(1.0, 0.38, uNight);
        } else if (kind < 1.5) { // spray: thrown up and back, falls again
          p += aVel * age - vec3(0.0, 3.0 * age * age, 0.0); size *= 1.0 + 2.2 * k;
          a = uFaint.y * (1.0 - k) * min(1.0, k * 8.0); c = vec3(0.78, 0.88, 0.97) * mix(1.0, 0.38, uNight);
        } else if (kind < 2.5) { // smoke: leaves the pot straight up, then the wind takes it; every turn wanders its own way
          float s = aLife.x * 3.17 + aFrom.x + turn; p += aVel * age + uWind * 0.4 * age * age / (age + 2.5) + vec3(h1(s), h1(s + 7.0) * 0.4, h1(s + 3.0)) * (0.1 + 0.16 * age);
          size *= 1.0 + 4.2 * k; a = 0.3 * smoothstep(0.0, 0.1, k) * pow(1.0 - k, 1.5); c = mix(vec3(0.7, 0.68, 0.66), vec3(0.19, 0.195, 0.22), uNight);
        } else { // water: a ballistic drop
          p += aVel * age - vec3(0.0, 4.9 * age * age, 0.0); size *= 1.0 + 0.9 * k;
          a = 0.42 * (1.0 - 0.6 * k) * min(1.0, k * 12.0); c = vec3(0.86, 0.93, 0.95) * mix(1.0, 0.3, uNight);
        }
        vec4 mv = viewMatrix * vec4(p, 1.0); a *= 1.0 - smoothstep(110.0, 190.0, -mv.z); mv.xy += position.xy * size * 0.5;
        vQ = position.xy; vC = vec4(c * mix(vec3(1.0), uLight, 0.4), a); gl_Position = gone || a < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv; // spent: off screen
      }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vC;
      void main() { float a = clamp(1.0 - length(vQ), 0.0, 1.0); a *= a * vC.a; if (a < 0.003) discard; gl_FragColor = vec4(vC.rgb, a); }`,
  });
  const points = new THREE.Mesh(geometry, material); points.name = 'particles'; points.frustumCulled = false; points.renderOrder = 6; scene.add(points);
  let cursor = 0, steamDebt = 0, sprayDebt = 0;
  return {
    points, buffer,
    // p: world position of the vehicle, h: yaw, len/halfW: its size, speed in m/s, rain/cold 0..1, night 0..1, wind {x, z} in m/s, light: the key light's colour
    update(dt, { p, h, len, halfW, speed, rain, cold, night, wind, light }) {
      if (!dt) return;
      const now = uniforms.uTime.value += dt; uniforms.uNight.value = night; uniforms.uWind.value.set(wind.x, 0, wind.z); if (soft) uniforms.uLight.value.set(light.r, light.g, light.b);
      const fx = Math.cos(h), fz = -Math.sin(h), sx = Math.sin(h), sz = Math.cos(h); // forward and right on the ground plane
      const first = cursor; let born = 0;
      const spawn = (...particle) => { data.set(particle, cursor * FIELDS); cursor = (cursor + 1) % RING; born++; };
      steamDebt += dt * cold * (3.2 + Math.min(speed, 10) * 0.25) * look.steam;
      for (; steamDebt >= 1; steamDebt--) // exhaust: a thin pipe low at the rear corner
        spawn(p.x - fx * (len / 2 + 0.05) + sx * halfW * 0.45, 0.34, p.z - fz * (len / 2 + 0.05) + sz * halfW * 0.45, -fx * rnd(0.4, 1.2) + rnd(-0.15, 0.15), rnd(0.35, 0.7), -fz * rnd(0.4, 1.2) + rnd(-0.15, 0.15), now - rnd(0, dt), rnd(1.6, 2.6), 0.28, KIND.steam);
      sprayDebt += dt * rain * Math.min(speed / 6, 1) * look.spray;
      for (; sprayDebt >= 1; sprayDebt--) {
        const side = Math.random() < 0.5 ? -1 : 1, back = Math.random() < 0.7 ? 0.3 : -0.3; // mostly the rear axle
        spawn(p.x - fx * len * back + sx * side * halfW, 0.12, p.z - fz * len * back + sz * side * halfW, -fx * rnd(1, 2.6) + sx * side * rnd(0.2, 1), rnd(0.9, 2.2), -fz * rnd(1, 2.6) + sz * side * rnd(0.2, 1), now - rnd(0, dt), rnd(0.5, 0.9), rnd(...look.drop), KIND.spray);
      }
      if (!born) return;
      const tail = Math.min(born, RING - first);
      buffer.addUpdateRange(first * FIELDS, tail * FIELDS); if (born > tail) buffer.addUpdateRange(0, Math.min(born - tail, RING) * FIELDS); // wrapped
      buffer.needsUpdate = true;
    },
    dispose() { scene.remove(points); geometry.dispose(); material.dispose(); },
  };
}
