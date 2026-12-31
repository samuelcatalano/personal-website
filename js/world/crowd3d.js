// The city's pedestrians on desktop. people.js decides where everybody goes, crowd-scenes.js who sits, waits or talks, crowd-life.js who each
// person is, crowd-rig.js how a body moves; crowd-mesh.js and crowd-props.js draw them. Phones, and a visit where this pack cannot load,
// keep the earlier walkers (npc3d.js).
import * as THREE from 'three';
import { loadCrowdFiles } from './glb-loader.js';
import { PEOPLE_URL, PEOPLE_TEXTURE_URL } from '../boot-assets.js';
import { parsePack } from './crowd-pack.js';
import { createCrowdMesh, ROW, AT } from './crowd-mesh.js';
import { ARM_L, ARM_R, B, HEAD, createPose, forward, maskOf, mix, reachFoot, sample, skin, worldP, worldQ } from './crowd-rig.js';
import { PARTS, WAVE_AFTER, castCrowd, nativeSpeed, waveClock, waveWeight } from './crowd-life.js';
import { BAGS, UMBRELLAS, createCrowdProps } from './crowd-props.js';

const REACH = 260, BODIES = 400, MARGIN = 5; // metres drawn; most bodies at once; metres past the edge of the picture, so shadows do not pop
const NEAR_MESH = 80; // pixels of height from which the full mesh is drawn; below it the far mesh still has two triangles per pixel
const CLOSE = 130; // metres; further out (under 20 pixels) a pose is refreshed every other frame, and small things and shoe shadows are left out
const PAVEMENT = .1, FLOOR = .02, HIP_ABOVE_SEAT = .11;
const TALKING = maskOf('spine2', 'neck', 'head', 'clavicle_l', 'upperarm_l', 'forearm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'forearm_r', 'hand_r');
const WAVING = ARM_R.map((v, i) => i === B.spine1 || i === B.spine2 ? .6 : v); // the chest goes with the arm
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (rate, dt) => 1 - Math.exp(-rate * dt), smooth = (t) => t * t * (3 - 2 * t), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export async function createCrowd3d(scene, { people, pts, stops, lookTargets = [], pavementHeight, viewHeight = () => 1080, dress = () => {}, reducedMotion = false }) {
  const { buffer, map, decoder } = await loadCrowdFiles(PEOPLE_URL, PEOPLE_TEXTURE_URL);
  const pack = parsePack(buffer, decoder), clips = pack.clips, plan = people.plan, N = plan.length, xOf = (id) => pts[stops.findIndex((s) => s.id === id)]?.x ?? Infinity;
  const cityOf = (i) => people.route.x[i] < xOf('move') ? 0 : people.route.x[i] < xOf('glasgow') - 70 || people.route.x[i] > xOf('tribal') + 70 ? 1 : 2; // where the walk starts; nobody strolls between cities
  const cast = castCrowd(plan, pack.people, clips, cityOf, (i) => ({ x: people.route.x[i], z: people.route.z[i] })), bodies = cast.map((c) => pack.people[c.model].body), pace = cast.map((c, i) => nativeSpeed(clips[c.walk], bodies[i], c.width));
  const crowd = createCrowdMesh(pack, map, BODIES), props = createCrowdProps(BODIES, dress), D = crowd.data, W = ROW * 4;
  dress(crowd.material);
  scene.add(crowd.group, props.group);
  const landmarks = lookTargets.map((o) => new THREE.Box3().setFromObject(o)).filter((b) => !b.isEmpty()).map((b) => b.getCenter(new THREE.Vector3()));

  // One set of numbers per person; rows of the pose texture are lent to whoever is on screen.
  const F = () => new Float32Array(N), x = F(), y = F(), z = F(), yaw = F(), speed = F(), walk = F(), phase = F(), clock = F(), lookYaw = F(), lookPitch = F(), sway = F();
  const shelter = F(), lift = F(), gesture = F(), voice = F(), fist = F(); // umbrella open 0..1; seated bodies rest on their seat, not on the ground; seconds into a wave; speaking 0..1; how far the right hand is closed
  const now = new Array(N).fill(null), before = new Array(N).fill(null), nowAt = F(), beforeAt = F(), fade = F().fill(1); // posture playing, the one it replaces, and how far the change is
  const foot = Array.from({ length: 2 }, () => ({ x: F(), z: F(), ax: F(), az: F(), fromX: F(), fromZ: F(), step: F().fill(-1), held: new Uint8Array(N) })); // offset from the capture, anchor on the ground, step in progress
  const row = new Int16Array(N).fill(-1), free = Array.from({ length: BODIES }, (_, i) => BODIES - 1 - i), seen = new Uint8Array(N), order = [], distance = F();
  const pose = createPose(), other = createPose(), spare = createPose(), extra = { yaw: 0, pitch: 0, lean: 0, sway: 0 }, grip = [0, 0], palm = new Float32Array(3), head = new Float32Array(3);
  cast.forEach((c, i) => { phase[i] = c.phase; clock[i] = c.clock; });
  const part = (i, name) => { const list = PARTS[cast[i].family][name]; return list[Math.floor(cast[i].seed * 997) % list.length]; };

  // Conversations. The standing people crowd.js already pairs up in the tunnel plaza talk to each other too.
  const groups = new Map(), acts = plan.map((p) => p.act ?? null);
  plan.map((p, i) => p.path.type === 'idle' && !p.act ? i : -1).filter((i) => i >= 0).forEach((i, k) => { acts[i] = { type: 'talk', group: `pair-${k >> 1}`, role: k & 1, size: 2 }; });
  acts.forEach((act, i) => { if (act?.group !== undefined) groups.set(act.group, [...(groups.get(act.group) ?? []), i]); });

  const contact = new THREE.InstancedMesh(new THREE.CircleGeometry(.5, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1f1b18', transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), BODIES * 2);
  contact.material.onBeforeCompile = (shader) => { // soft at the rim; the blot under a lifted shoe fades (the instance's y scale carries the strength)
    shader.vertexShader = 'varying vec2 vBlot; varying float vStrength;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvBlot = uv - 0.5; vStrength = instanceMatrix[1][1];');
    shader.fragmentShader = 'varying vec2 vBlot; varying float vStrength;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= (1.0 - smoothstep(0.1, 0.5, length(vBlot))) * vStrength;\n#include <opaque_fragment>');
  };
  Object.assign(contact, { name: 'crowd-contact', frustumCulled: false, matrixAutoUpdate: false });
  contact.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(contact);
  const blot = contact.instanceMatrix.array;

  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0);
  const groundOf = (i, px, pz) => { const base = plan[i].path.y ?? (plan[i].path.type === 'lane' ? PAVEMENT : FLOOR); return pavementHeight?.(px, pz, base) ?? base; };

  // Everybody inside the picture, nearest first if there are more than there are bodies.
  const choose = (camera, route) => {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const c = camera.position;
    order.length = 0; seen.fill(0);
    for (let i = 0; i < N; i++) {
      const dx = route.x[i] - c.x, dz = route.z[i] - c.z, d = distance[i] = Math.hypot(dx, c.y - 1, dz);
      if (!people.visible[i] || d > REACH) continue;
      ball.center.set(route.x[i], 1, route.z[i]); ball.radius = 1 + MARGIN;
      if (frustum.intersectsSphere(ball)) order.push(i);
    }
    if (order.length > BODIES) { order.sort((a, b) => distance[a] - distance[b]); order.length = BODIES; }
    for (const i of order) seen[i] = 1;
    for (let i = 0; i < N; i++) if (row[i] >= 0 && !seen[i]) { free.push(row[i]); row[i] = -1; }
  };

  // A change of posture cross-fades over half a second instead of cutting.
  const posture = (i, name, dt, from = now[i] ? 0 : cast[i].clock) => {
    if (now[i] !== name) {
      if (now[i]) { before[i] = now[i]; beforeAt[i] = nowAt[i]; fade[i] = 0; }
      nowAt[i] = from; now[i] = name;
    }
    nowAt[i] += dt; beforeAt[i] += dt; fade[i] = Math.min(1, fade[i] + dt / .55);
  };
  const readPosture = (i, into, scratch) => { sample(clips[now[i]], nowAt[i], into); if (fade[i] < 1) mix(into, sample(clips[before[i]], beforeAt[i], scratch), 1 - smooth(fade[i])); };
  const layer = (i, name, mask, weight) => mix(pose, sample(clips[part(i, name)], clock[i], other), weight, mask);

  let time = 0, frame = 0;
  const speaker = (act) => Math.floor(time / (7 + String(act.group).length % 3) + act.size * .37) % act.size;
  const scenePosture = (i, act) => { // of someone who stands or sits for a while
    if (act.type === 'talk') return act.role === speaker(act) ? part(i, 'talk') : part(i, Math.floor(time / 8) % 5 === 3 ? 'laugh' : 'listen');
    if (act.type === 'photo') return clock[i] % 15 < 8.4 && shelter[i] < .1 ? part(i, 'photo') : part(i, 'wait'); // nobody takes pictures from under an umbrella
    if (act.type === 'sit') return part(i, 'sit');
    return PARTS[cast[i].family].wait[Math.floor(clock[i] / 24 + cast[i].seed * 3) % 3];
  };

  // What a person turns their head to: whoever speaks in their group, the bus when it interests them, now and then a neighbour or a landmark.
  const headOf = (j) => ({ x: people.route.x[j], y: y[j] + (acts[j]?.type === 'sit' ? 1.15 : 1.55), z: people.route.z[j] });
  const glance = (i, act, bus, dt) => {
    const t = (clock[i] + cast[i].seed * 90) % (9 + i % 7);
    let target = null;
    if (act?.group !== undefined) { const g = groups.get(act.group), s = speaker(act), j = g[act.role === s ? (s + 1 + Math.floor(clock[i] / 4) % (g.length - 1 || 1)) % g.length : s]; if (j !== undefined && j !== i) target = headOf(j); }
    else if (!act && people.behavior?.[i].busInterest) target = bus;
    if (!target && t < 2.6 && act?.type !== 'photo') {
      let near = 40;
      if (i % 3 === 0) target = bus;
      else if (i % 3 === 1) { near = 6; for (const j of order) { const d = Math.hypot(x[j] - x[i], z[j] - z[i]); if (j !== i && d < near && d > .5) { near = d; target = headOf(j); } } }
      else for (const p of landmarks) { const d = Math.hypot(p.x - x[i], p.z - z[i]); if (d < near) { near = d; target = p; } }
    }
    let wantYaw = 0, wantPitch = 0;
    if (target) {
      const dx = target.x - x[i], dz = target.z - z[i], d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - yaw[i]);
      if (d < 55 && Math.abs(a) < 1.9) { wantYaw = clamp(a, -1.05, 1.05) * (act?.group !== undefined ? .7 : 1); wantPitch = clamp(-Math.atan2((target.y ?? 1.8) - y[i] - (act?.type === 'sit' ? 1.15 : 1.55), d) * .7, -.45, .2); }
    }
    lookYaw[i] += (wantYaw - lookYaw[i]) * ease(4, dt); lookPitch[i] += (wantPitch - lookPitch[i]) * ease(4, dt);
  };

  // A planted shoe stays where it landed. If the body turns or settles until the leg would twist, the foot takes a small step.
  const plant = (i, body, k, planted, still, size, s, c, dt) => {
    const f = foot[k], p = 3 * (k ? B.foot_r : B.foot_l), wx = x[i] + (worldP[p] * c + worldP[p + 2] * s) * size, wz = z[i] + (worldP[p + 2] * c - worldP[p] * s) * size;
    let raise = 0;
    if (f.step[i] >= 0) {
      f.step[i] += dt / .36;
      const t = Math.min(1, f.step[i]), e = 1 - smooth(t);
      f.x[i] = f.fromX[i] * e; f.z[i] = f.fromZ[i] * e; raise = Math.sin(Math.PI * t) * .05;
      if (t >= 1) { f.step[i] = -1; f.held[i] = 0; }
    } else if (planted) {
      if (!f.held[i]) { f.ax[i] = wx + f.x[i]; f.az[i] = wz + f.z[i]; f.held[i] = 1; }
      f.x[i] = f.ax[i] - wx; f.z[i] = f.az[i] - wz;
      if (Math.hypot(f.x[i], f.z[i]) > (still ? .1 : .2) * size && foot[1 - k].step[i] < 0) {
        if (still) { f.step[i] = 0; f.fromX[i] = f.x[i]; f.fromZ[i] = f.z[i]; } else f.held[i] = 0;
      }
    } else f.held[i] = 0;
    if (!f.held[i] && f.step[i] < 0) { const e = 1 - ease(12, dt); f.x[i] *= e; f.z[i] *= e; }
    const ox = f.x[i] / size, oz = f.z[i] / size;
    if (Math.abs(ox) + Math.abs(oz) + raise > .002) reachFoot(body, k, ox * c - oz * s, raise, oz * c + ox * s);
  };

  const blots = (n, i, k, size, s, c) => { // one soft shadow per shoe
    const a = 3 * (k ? B.foot_r : B.foot_l), t = 3 * (k ? B.toe_r : B.toe_l), o = 16 * n;
    const mx = (worldP[a] * .45 + worldP[t] * .55) * size, mz = (worldP[a + 2] * .45 + worldP[t + 2] * .55) * size, height = Math.min(worldP[t + 1], worldP[a + 1] - .08) * size + lift[i];
    const dx = worldP[t] - worldP[a], dz = worldP[t + 2] - worldP[a + 2], l = Math.hypot(dx, dz) || 1, wx = (dx * c + dz * s) / l, wz = (dz * c - dx * s) / l;
    blot.fill(0, o, o + 16);
    blot[o] = wz * .3; blot[o + 2] = -wx * .3; blot[o + 8] = wx * .52; blot[o + 10] = wz * .52; blot[o + 5] = Math.max(0, 1 - Math.max(0, height) / .12);
    blot[o + 12] = x[i] + mx * c + mz * s; blot[o + 13] = y[i] + .012; blot[o + 14] = z[i] + mz * c - mx * s; blot[o + 15] = 1;
  };

  // Things in the hands. s, k: sine and cosine of the heading.
  const toCity = (out, i, px, py, pz, c, s, k) => { out[0] = x[i] + (px * k + pz * s) * c.width; out[1] = y[i] + lift[i] + py * c.height; out[2] = z[i] + (pz * k - px * s) * c.width; };
  const hold = (i, bone, reach, c, s, k) => { // the palm: `reach` metres past the wrist, along the hand's own x axis
    const q = 4 * bone, p = 3 * bone, qx = worldQ[q], qy = worldQ[q + 1], qz = worldQ[q + 2], qw = worldQ[q + 3];
    toCity(palm, i, worldP[p] + reach * (1 - 2 * (qy * qy + qz * qz)), worldP[p + 1] + reach * 2 * (qx * qy + qz * qw), worldP[p + 2] + reach * 2 * (qx * qz - qy * qw), c, s, k);
  };
  const carry = (i, c, thing, s, k) => {
    toCity(head, i, worldP[3 * B.head], worldP[3 * B.head + 1] + .12, worldP[3 * B.head + 2], c, s, k);
    if (thing && distance[i] < CLOSE) {
      hold(i, B.hand_r, thing === 'text' ? .1 : .08, c, s, k);
      const [px, py, pz] = palm, dx = head[0] - px, dy = head[1] - py, dz = head[2] - pz;
      if (thing === 'text') props.add('phone', px, py + .035, pz, -dx * .5 + s * .2, 1, -dz * .5 + k * .2, dx, dy, dz); // screen to the face
      else if (thing === 'call') props.add('phone', px, py, pz, -s * .5, 1, -k * .5, dx, 0, dz);
      else if (thing === 'photo') { // between both hands, on its side, once they are up at the face; in the right hand on the way there and back
        hold(i, B.hand_l, .08, c, s, k);
        const up = Math.min(py, palm[1]) > head[1] - .42;
        if (up) props.add('phone', (px + palm[0]) / 2, (py + palm[1]) / 2 + .02, (pz + palm[2]) / 2, k, 0, -s, -s, 0, -k); else props.add('phone', px, py, pz, 0, 1, 0, s, 0, k);
      }
      else if (thing === 'cup') props.add('cup', px, py + .02, pz, 0, 1, 0, s, 0, k);
      else props.add('bag', px, py, pz, -sway[i] * k * 2, 1, sway[i] * s * 2, k, 0, -s, 1, BAGS[Math.floor(c.tone * BAGS.length)]);
    }
    if (shelter[i] > .02) { // the shaft leans from the fist to just over the head
      hold(i, B.hand_l, .075, c, s, k);
      props.add('umbrella', palm[0], palm[1], palm[2], (head[0] - palm[0]) * .55 + s * .05, 1, (head[2] - palm[2]) * .55 + k * .05, s, 0, k, .12 + .88 * smooth(shelter[i]), UMBRELLAS[Math.floor(c.tone * 7919 % 1 * UMBRELLAS.length)]);
    }
  };

  const update = (f) => {
    const dt = reducedMotion ? 0 : f.dt, route = people.renderRoute ?? people.route, tall = viewHeight() / (2 * Math.tan(f.camera.fov * Math.PI / 360)), rain = f.rain ?? 0;
    frame++; time += dt;
    choose(f.camera, route);
    crowd.begin(); props.begin();
    let n = 0;
    for (const i of order) {
      const c = cast[i], act = acts[i], body = bodies[i], fresh = row[i] < 0, px = route.x[i], pz = route.z[i];
      if (fresh) row[i] = free.pop();
      const dx = px - x[i], dz = pz - z[i], moved = Math.hypot(dx, dz), jump = fresh || moved > 2;
      const going = act ? 0 : jump || dt === 0 ? plan[i].look.speed * (people.walkPace?.[i] ?? 1) : moved / dt;
      speed[i] = jump ? going : speed[i] + (going - speed[i]) * ease(9, dt);
      const heading = !act && !jump && dt > 0 && going > .1 ? Math.atan2(dx, dz) : Math.atan2(route.fx[i], route.fz[i]);
      let turned = 0;
      if (jump) { yaw[i] = heading; for (const k of foot) { k.held[i] = 0; k.x[i] = k.z[i] = 0; k.step[i] = -1; } lookYaw[i] = lookPitch[i] = sway[i] = 0; now[i] = before[i] = null; fade[i] = 1; }
      else { turned = clamp(wrap(heading - yaw[i]) * ease(7, dt), -2.6 * dt, 2.6 * dt); yaw[i] += turned; }
      x[i] = px; z[i] = pz; y[i] = groundOf(i, px, pz); lift[i] = 0; clock[i] += dt;
      const open = (c.umbrella || act?.type === 'sit') && rain > .12 + .45 * c.seed ? 1 : 0; // a drizzle opens a few umbrellas, real rain all of them; anyone sitting out in it has one
      shelter[i] = jump ? open : shelter[i] + clamp(open - shelter[i], -dt * .9, dt * .9);

      const at = row[i] * W, o = at + AT, s = Math.sin(yaw[i]), k = Math.cos(yaw[i]), ratio = speed[i] / pace[i], want = act ? 0 : clamp((ratio - .16) / .34, 0, 1);
      crowd.add(c.model, pack.people[c.model].height * c.height * tall / distance[i] >= NEAR_MESH ? 0 : 1, row[i]);
      walk[i] = jump ? want : walk[i] + (want - walk[i]) * ease(7, dt);
      if (walk[i] > .998) walk[i] = 1; else if (walk[i] < .002) walk[i] = 0;
      if (walk[i] > 0) phase[i] = (phase[i] + dt * clamp(ratio, .5, 1.5) / clips[c.walk].seconds) % 1; // the clip runs at the speed of the ground, so planted shoes do not slide
      if (!fresh && distance[i] > CLOSE && shelter[i] < .02 && (frame + i) & 1) { D[o] = px; D[o + 1] = y[i]; D[o + 2] = pz; D[o + 3] = yaw[i]; continue; }

      // 1. The whole body: the walk, a posture, or the change between them.
      if (walk[i] < 1) posture(i, act ? scenePosture(i, act) : c.idle, dt, act?.type === 'photo' ? clock[i] % 15 : undefined);
      if (walk[i] > 0) { sample(clips[c.walk], phase[i] * clips[c.walk].seconds, pose); if (walk[i] < 1) { readPosture(i, other, spare); mix(pose, other, 1 - walk[i]); } }
      else readPosture(i, pose, other);
      // 2. The arms: a wave, a conversation held sitting down, and whatever they carry. Every layer comes and goes by degrees: one that switches throws the hand across in a single frame.
      const seated = act?.type === 'sit', speaks = act?.group !== undefined && act.role === speaker(act);
      const thing = act ? (act.type === 'photo' ? (shelter[i] < .1 ? 'photo' : null) : act.text ? 'text' : act.cup ? 'cup' : null) : c.carry === 'text' && shelter[i] > .5 ? null : c.carry;
      const stow = !act && c.carry === 'text' ? 1 - smooth(Math.min(1, 2 * shelter[i])) : 1; // the phone goes away while the umbrella opens
      const attending = !act && people.behavior?.[i].busPhase === 'attend', hello = clips[part(i, 'wave')]; // children wave at the bus, and a few adults, once it is close and in front of them
      const keen = attending && !thing && c.seed < (c.child ? .7 : .12) && f.bus && Math.hypot(f.bus.x - px, f.bus.z - pz) < 16 && Math.abs(wrap(Math.atan2(f.bus.x - px, f.bus.z - pz) - yaw[i])) < 1.2;
      gesture[i] = jump ? 0 : waveClock(gesture[i], attending, keen, dt, hello.seconds);
      if (gesture[i] > WAVE_AFTER) mix(pose, sample(hello, gesture[i] - WAVE_AFTER, other), waveWeight(gesture[i], hello.seconds), WAVING);
      if (seated && act.group !== undefined) {
        voice[i] = jump ? +speaks : clamp(voice[i] + (speaks ? dt : -dt) / .6, 0, 1);
        layer(i, 'listen', TALKING, .25 * smooth(1 - voice[i])); layer(i, 'talk', TALKING, .85 * smooth(voice[i]));
      }
      if (thing && thing !== 'photo') { layer(i, thing, ARM_R, thing === 'bag' ? .7 : stow); if (thing === 'text') layer(i, thing, HEAD, .85 * stow); }
      if (shelter[i] > 0) layer(i, 'umbrella', ARM_L, smooth(shelter[i]));
      const closed = thing === 'bag' ? 1.1 : thing === 'cup' ? .75 : thing ? .5 * stow : 0;
      fist[i] = jump ? closed : fist[i] + (closed - fist[i]) * ease(8, dt);
      grip[0] = 1.05 * shelter[i]; grip[1] = fist[i];
      // 3. The head, and a lean into turns.
      glance(i, act, f.bus, dt);
      sway[i] += ((dt > 0 ? clamp(-turned / dt * speed[i] * .05, -.07, .07) : 0) - sway[i]) * ease(5, dt);
      const heed = thing === 'text' ? 1 - .75 * stow : act?.type === 'photo' ? .25 : 1;
      extra.yaw = lookYaw[i] * heed; extra.pitch = lookPitch[i] * heed; extra.sway = sway[i];
      forward(body, pose, extra);
      // 4. The feet: on the ground, wherever the body went.
      if (seated) { // hips onto the seat, soles down to the floor
        lift[i] = act.seat + (HIP_ABOVE_SEAT - worldP[1]) * c.height;
        for (let leg = 0; leg < 2; leg++) reachFoot(body, leg, 0, -lift[i] / c.height, 0);
        const gx = -worldP[0] * c.width, gz = (-worldP[2] - .04) * c.width;
        x[i] += gx * k + gz * s; z[i] += gz * k - gx * s;
      } else if (distance[i] < CLOSE && dt > 0) for (let leg = 0; leg < 2; leg++) plant(i, body, leg, !!(pose.feet >> leg & 1), walk[i] < .5, c.width, s, k, dt);
      skin(body, grip, D, at);
      D[o] = x[i]; D[o + 1] = y[i] + lift[i]; D[o + 2] = z[i]; D[o + 3] = yaw[i]; D[o + 4] = c.width; D[o + 5] = c.height; D[o + 6] = c.model; D[o + 7] = c.seed;
      if (fresh) D.set(c.dyes, o + 8);
      if (distance[i] < CLOSE) { blots(n++, i, 0, c.width, s, k); blots(n++, i, 1, c.width, s, k); }
      if (thing || shelter[i] > .02) carry(i, c, thing, s, k);
      x[i] = px; z[i] = pz; // the route's own point, for the next frame's speed
    }
    crowd.end(); props.end();
    contact.count = n; contact.instanceMatrix.needsUpdate = true;
  };

  if (new URLSearchParams(location.search).get('qa') === '1') globalThis.__npcDiagnostics = { // QA scripts: who is where, and what they are doing
    crowd, props, cast, pack, acts, events: () => [],
    snapshot: () => plan.map(({ path }, id) => ({ id, behavior: people.behavior ? { mode: people.behavior[id].mode, group: people.behavior[id].group, busPhase: people.behavior[id].busPhase } : null, act: acts[id], carry: cast[id].carry, position: { x: x[id], y: y[id], z: z[id] },
      path: { name: path.name || 'sidewalk-lane', type: path.type }, distanceMeters: distance[id], visibility: { inCameraFrustum: !!seen[id], rendered: row[id] >= 0 }, renderRepresentation: row[id] >= 0 ? 'npc3d-full' : 'hidden', poolSlot: row[id] >= 0 ? row[id] : null,
      motion: { speed: speed[id], walk: walk[id], phase: phase[id], yaw: yaw[id], posture: now[id], wave: gesture[id] } })),
  };
  return {
    update, pack, map,
    dispose() {
      if (globalThis.__npcDiagnostics?.crowd === crowd) delete globalThis.__npcDiagnostics;
      scene.remove(crowd.group, props.group, contact); crowd.dispose(); props.dispose(); contact.geometry.dispose(); contact.material.dispose(); contact.dispose();
    },
  };
}
