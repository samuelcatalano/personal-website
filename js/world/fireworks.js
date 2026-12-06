import * as THREE from 'three';
import { burstPlan, PALETTE, MAX_BURSTS, RISE } from './fireworks-plan.js';
// Fireworks over Wembley: the reward for riding every career stop (main.js starts it once per visit).
// One instanced draw, animated wholly in the vertex shader from a time uniform: no lights, no passes, no per-particle CPU work.
// It is built hidden at startup, so its shader compiles behind the loading screen and not at the finale.
// Each spark is a thin screen-space strip from where it is to where it was a moment ago (two segments, so willow trails
// bend), flying with air drag and gravity. Heads are HDR, above the bloom threshold, so the existing bloom gives the glow.
// Colour blends premultiplied (ONE, ONE_MINUS_SRC_ALPHA): alpha 0 adds light (a glow at night), alpha 1 paints over (colour
// that still reads against the day sky, and the smoke); uNight moves the sparks between the two.
const SPARKS = 240, SMOKE = 5; // per burst
// by palette colour: [launch speed m/s, air drag 1/s, spark life s, kind]; kind 0 peony, 1 willow (gold, drooping), 2 glitter (strobing)
const STYLE = [[34, 1.9, 1.9, 0], [34, 1.9, 1.9, 0], [24, 2.6, 3.4, 1], [30, 2.2, 2.6, 2]];
const LINGER = 7.5; // seconds after the last burst until its smoke has gone
const KIND = { spark: 0, rocket: 1, flash: 2, smoke: 3 };
export function createFireworks(scene, box) {
  const n = MAX_BURSTS * (SMOKE + 2 + SPARKS * 2);
  const burst = new Float32Array(n), kind = new Float32Array(n), seg = new Float32Array(n), seed = new Float32Array(n), dir = new Float32Array(n * 3);
  let i = 0;
  const put = (b, k, s, sd, d) => { burst[i] = b; kind[i] = k; seg[i] = s; seed[i] = sd; dir.set(d, i * 3); i++; };
  const sphere = () => { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u); return [r * Math.cos(a), u, r * Math.sin(a)]; };
  // drawn in this order: all smoke (behind), the flashes, the rockets, then the sparks
  for (let b = 0; b < MAX_BURSTS; b++) for (let s = 0; s < SMOKE; s++) put(b, KIND.smoke, 0, Math.random(), sphere());
  for (let b = 0; b < MAX_BURSTS; b++) put(b, KIND.flash, 0, 0, [0, 0, 0]);
  for (let b = 0; b < MAX_BURSTS; b++) put(b, KIND.rocket, 0, 0, [0, 0, 0]);
  for (let b = 0; b < MAX_BURSTS; b++) for (let s = 0; s < SPARKS; s++) {
    const d = sphere().map((v) => v * (0.9 + Math.random() * 0.1)), sd = Math.random(); // a crisp shell, slightly ragged
    put(b, KIND.spark, 0, sd, d); put(b, KIND.spark, 1, sd, d);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); // x: 0 head .. 1 tail, y: across
  geometry.setIndex([0, 2, 1, 1, 2, 3]);
  for (const [name, arr, size] of [['aBurst', burst, 1], ['aKind', kind, 1], ['aSeg', seg, 1], ['aSeed', seed, 1], ['aDir', dir, 3]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(arr, size));
  geometry.instanceCount = n;
  const uniforms = {
    uTime: { value: 0 }, uNight: { value: 0 }, uRes: { value: new THREE.Vector2(1440, 900) },
    uFloor: { value: box.min.y + 10 }, // rockets leave from about the stadium roof
    uBurst: { value: Array.from({ length: MAX_BURSTS }, () => new THREE.Vector4(0, 0, 0, 1e6)) }, // xyz centre, w start time
    uStyle: { value: Array.from({ length: MAX_BURSTS }, () => new THREE.Vector4(30, 2, 2, 0)) },
    uColor: { value: Array.from({ length: MAX_BURSTS }, () => new THREE.Vector3(1, 1, 1)) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute float aBurst, aKind, aSeg, aSeed; attribute vec3 aDir;
      uniform vec4 uBurst[${MAX_BURSTS}], uStyle[${MAX_BURSTS}]; uniform vec3 uColor[${MAX_BURSTS}];
      uniform float uTime, uFloor, uNight; uniform vec2 uRes;
      varying vec3 vC; varying vec2 vQ; varying float vA, vAlong, vHot, vKind;
      const float G = 8.0, RISE = ${RISE.toFixed(2)};
      vec3 fly(vec3 o, vec3 v, float k, float t) { float e = (1.0 - exp(-k * t)) / k; return o + v * e - vec3(0.0, G / k * (t - e), 0.0); } // linear drag + gravity
      vec4 clip(vec3 p) { return projectionMatrix * modelViewMatrix * vec4(p, 1.0); }
      void main() {
        int b = int(aBurst + 0.5); vec4 B = uBurst[b], S = uStyle[b]; float age = uTime - B.w, px = uRes.y / 900.0;
        vC = uColor[b]; vKind = aKind; vQ = vec2(position.x * 2.0 - 1.0, position.y); vHot = 0.0; vAlong = position.x;
        vec4 pos;
        if (aKind > 1.5) { // billboards: 2 the flash as a shell opens, 3 a puff of its smoke drifting downwind
          float t = aKind > 2.5 ? age - 0.2 : age, r; vec3 c = B.xyz;
          if (aKind > 2.5) {
            c += aDir * S.x / S.y * 0.45 + vec3(1.3, -0.25, 0.0) * max(t, 0.0);
            r = 2.5 + 1.8 * max(t, 0.0) + 2.0 * aSeed;
            vA = step(0.0, t) * smoothstep(0.0, 0.6, t) * (1.0 - smoothstep(2.0, 6.5, t));
            vC = mix(vec3(0.5, 0.49, 0.47) * mix(1.0, 0.3, uNight), vC * 1.6, exp(-2.5 * max(t, 0.0)) * uNight); // grey; at night lit by its burst
          } else { r = 4.5; vA = step(0.0, t) * exp(-t * 16.0); } // a brief pop, not a lamp
          pos = clip(c); pos.xy += vQ * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * r;
        } else {
          vec3 head, tail; float w;
          if (aKind > 0.5) { // the rocket climbs from the roof, slowing, with a short spark trail
            vec3 o = vec3(B.x, uFloor, B.z); float k = clamp((age + RISE) / RISE, 0.0, 1.0), kt = clamp((age + RISE - 0.3) / RISE, 0.0, 1.0);
            head = mix(o, B.xyz, 1.0 - (1.0 - k) * (1.0 - k)); tail = mix(o, B.xyz, 1.0 - (1.0 - kt) * (1.0 - kt));
            vA = step(0.001, k) * step(age, 0.0); w = 1.6; vC = vec3(1.0, 0.72, 0.4); vHot = 0.5;
          } else { // a spark: one of two segments of its trail
            float life = S.z * (0.8 + 0.4 * aSeed), trail = S.w < 0.5 ? 0.36 : S.w < 1.5 ? 1.2 : 0.1, t = age;
            vec3 v = aDir * S.x;
            head = fly(B.xyz, v, S.y, max(t - aSeg * trail * 0.5, 0.0)); tail = fly(B.xyz, v, S.y, max(t - (aSeg + 1.0) * trail * 0.5, 0.0));
            vA = step(0.0, t) * (1.0 - smoothstep(life * 0.6, life, t));
            if (S.w > 1.5) vA *= t < 0.6 ? 1.0 : step(0.5, fract(sin(aSeed * 91.7 + floor(t * 16.0) * 13.13) * 43758.55)); // glitter strobes
            if (S.w > 0.5 && S.w < 1.5) vC = mix(vC, vec3(1.0, 0.3, 0.06), smoothstep(0.3, 1.0, t / life)); // willow embers redden as they cool
            vHot = 1.0 - smoothstep(0.0, 0.12, t); vAlong = (aSeg + position.x) * 0.5;
            w = mix(2.4, 1.1, clamp(t / life, 0.0, 1.0)) * (0.75 + 0.5 * fract(aSeed * 7.31));
          }
          vec4 h = clip(head), tl = clip(tail);
          vec2 d = (h.xy / h.w - tl.xy / tl.w) * uRes; float len = length(d);
          vec2 dir = len > 0.001 ? d / len : vec2(0.0, 1.0);
          pos = mix(h, tl, position.x);
          pos.xy += (vec2(-dir.y, dir.x) * position.y + dir * (1.0 - position.x)) * w * px / uRes * 2.0 * pos.w; // width in pixels; the head reaches one width further
        }
        gl_Position = vA > 0.001 ? pos : vec4(2.0, 2.0, 2.0, 1.0); // spent: off screen
      }`,
    fragmentShader: `uniform float uNight; varying vec3 vC; varying vec2 vQ; varying float vA, vAlong, vHot, vKind;
      void main() {
        if (vKind > 1.5) {
          float a = vA * (1.0 - smoothstep(0.0, 1.0, length(vQ)));
          if (vKind > 2.5) { a *= a * mix(0.22, 0.12, uNight); if (a < 0.003) discard; gl_FragColor = vec4(vC * a, a); return; } // smoke paints over
          a *= a; if (a < 0.003) discard; gl_FragColor = vec4(vec3(1.0, 0.85, 0.6) * a * mix(1.0, 2.5, uNight), 0.0); return; // the flash adds light
        }
        float across = 1.0 - vQ.y * vQ.y, along = clamp(vAlong, 0.0, 1.0), a = vA * across * across * pow(1.0 - along, 1.4);
        if (a < 0.003) discard;
        vec3 c = mix(vC, vec3(1.0, 0.94, 0.82), max(vHot, 1.0 - smoothstep(0.0, 0.1, along)) * 0.55) * mix(1.3, 4.0, uNight); // a white-hot tip, the trail in colour; HDR at night (day stays near 1 so the colour does not wash out)
        gl_FragColor = vec4(c * a, a * (1.0 - uNight));
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; mesh.name = 'fireworks';
  scene.add(mesh);
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  let end = 0;
  return {
    mesh,
    // Starts the show and returns each burst's time from now, in seconds (the sound driver schedules the bangs from it).
    // skip > 0 starts part-way in, < 0 waits first (QA captures).
    start(skip = 0) {
      const plan = burstPlan().slice(0, MAX_BURSTS);
      uniforms.uBurst.value.forEach((v, i) => {
        const p = plan[i];
        if (!p) { v.w = 1e6; return; }
        // the closing shot puts the arch's crown at the top of the frame: burst between the roof and the crown, behind the stadium,
        // and clear of the transit card on the right
        v.set(c.x + p.x * size.x * 0.6, box.min.y + size.y * (0.5 + 0.45 * p.y), box.min.z - 10 - Math.random() * 12, p.t);
        uniforms.uColor.value[i].fromArray(PALETTE[p.color] ?? PALETTE[0]);
        uniforms.uStyle.value[i].fromArray(STYLE[p.color] ?? STYLE[0]);
      });
      uniforms.uTime.value = skip; end = Math.max(0, ...plan.map((p) => p.t)) + LINGER; mesh.visible = plan.length > 0;
      return plan.map((p) => p.t - skip);
    },
    update(dt, night, width, height) {
      if (!mesh.visible) return;
      uniforms.uTime.value += dt; uniforms.uNight.value = night; uniforms.uRes.value.set(width, height);
      if (uniforms.uTime.value > end) mesh.visible = false;
    },
    dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); },
  };
}
