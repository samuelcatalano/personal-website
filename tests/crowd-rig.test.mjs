import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { ARM_R, B, BONES, COUNT, PARENT, SKINNED, TRACKS, createBody, createPose, forward, mix, reachFoot, sample, skin, worldP, worldQ } from '../js/world/crowd-rig.js';
import { parsePack } from '../js/world/crowd-pack.js';

// A stick figure: every bone at rest without rotation, so expectations are easy to write down.
const AT = { com: [0, .9, 0], pelvis: [0, .9, 0], spine: [0, 1, 0], spine1: [0, 1.12, 0], spine2: [0, 1.25, 0], neck: [0, 1.45, 0], head: [0, 1.55, 0],
  clavicle_l: [.05, 1.4, 0], upperarm_l: [.18, 1.4, 0], forearm_l: [.18, 1.12, 0], hand_l: [.18, .86, 0], clavicle_r: [-.05, 1.4, 0], upperarm_r: [-.18, 1.4, 0], forearm_r: [-.18, 1.12, 0], hand_r: [-.18, .86, 0],
  thigh_l: [.09, .9, 0], calf_l: [.09, .5, .01], foot_l: [.09, .1, 0], toe_l: [.09, .02, .12], thigh_r: [-.09, .9, 0], calf_r: [-.09, .5, .01], foot_r: [-.09, .1, 0], toe_r: [-.09, .02, .12],
  upperarm_base_l: [.18, 1.4, 0], upperarm_base_r: [-.18, 1.4, 0], forearm_roll_l: [.18, 1.12, 0], forearm_roll_r: [-.18, 1.12, 0], thigh_base_l: [.09, .9, 0], thigh_base_r: [-.09, .9, 0], fingers_l: [.18, .78, 0], fingertips_l: [.18, .74, 0], fingers_r: [-.18, .78, 0], fingertips_r: [-.18, .74, 0] };
const body = createBody(BONES.flatMap((name) => [0, 0, 0, 1, ...AT[name]])), leg = body.thigh + body.calf;
const still = () => { const p = createPose(); for (let i = 0; i < TRACKS; i++) p.q[4 * i + 3] = 1; p.com[1] = .9 / leg; return p; };
const point = (i) => [...worldP.subarray(3 * i, 3 * i + 3)], gap = (a, b) => Math.hypot(...point(a).map((v, k) => v - point(b)[k]));
const near = (a, b, e = 1e-5, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);

test('every parent comes before its child, thighs hang from the pelvis and clavicles from the chest', () => {
  for (let i = 1; i < TRACKS; i++) assert.ok(PARENT[i] < i);
  assert.equal(PARENT[B.thigh_l], B.pelvis); assert.equal(PARENT[B.thigh_r], B.pelvis);
  assert.equal(PARENT[B.clavicle_l], B.spine2); assert.equal(PARENT[B.clavicle_r], B.spine2);
});

test('a body in its bind pose is not deformed', () => {
  forward(body, still(), null);
  const out = new Float32Array(SKINNED * 8); skin(body, [0, 0], out, 0);
  for (let i = 0; i < SKINNED; i++) for (let k = 0; k < 8; k++) near(out[8 * i + k], k === 3 ? 1 : 0, 1e-5, BONES[i + 1]);
});

test('turning a joint moves its limb and keeps every bone length', () => {
  const pose = still(), a = .8;
  pose.q.set([Math.sin(a / 2), 0, 0, Math.cos(a / 2)], 4 * B.upperarm_l);
  forward(body, pose, null);
  assert.ok(point(B.hand_l)[2] < -.3, 'the arm swings back');
  near(gap(B.upperarm_l, B.forearm_l), .28); near(gap(B.forearm_l, B.hand_l), .26);
  near(point(B.hand_r)[2], 0, 1e-6, 'the other arm stays');
});

test('a foot can be put anywhere in reach: exact, the same bone lengths, the knee still bending forward', () => {
  for (const [dx, dy, dz] of [[0, .15, .1], [.08, .06, -.2], [-.05, .3, .15]]) {
    forward(body, still(), null);
    const before = point(B.foot_l); reachFoot(body, 0, dx, dy, dz);
    const after = point(B.foot_l); near(after[0], before[0] + dx, 1e-4); near(after[1], before[1] + dy, 1e-4); near(after[2], before[2] + dz, 1e-4);
    near(gap(B.thigh_l, B.calf_l), body.thigh, 1e-4); near(gap(B.calf_l, B.foot_l), body.calf, 1e-4);
    const [h, k, f] = [B.thigh_l, B.calf_l, B.foot_l].map(point), t = (k[1] - h[1]) / (f[1] - h[1]);
    assert.ok(k[2] >= h[2] + (f[2] - h[2]) * t - 1e-4, 'the knee is in front of the hip-ankle line');
  }
});

test('a target out of reach straightens the leg instead of stretching it', () => {
  forward(body, still(), null); reachFoot(body, 1, 0, -.5, 0);
  near(gap(B.thigh_r, B.calf_r), body.thigh, 1e-4); near(gap(B.calf_r, B.foot_r), body.calf, 1e-4);
});

test('a layer for one arm leaves the rest of the body alone', () => {
  const pose = still(), arm = still();
  for (let i = 0; i < TRACKS; i++) arm.q.set([Math.sin(.4), 0, 0, Math.cos(.4)], 4 * i);
  mix(pose, arm, 1, ARM_R);
  for (let i = 0; i < TRACKS; i++) near(pose.q[4 * i], ARM_R[i] ? Math.sin(.4) : 0, 1e-6, BONES[i]);
  near(pose.com[1], .9 / leg, 1e-6);
});

test('the hand spreads its roll along the forearm, and the shoulder does not roll with the arm', () => {
  const pose = still(), a = 1.2; // the stick figure's bones have no x along the limb: give the hand a roll about the axis the helpers read
  pose.q.set([Math.sin(a / 2), 0, 0, Math.cos(a / 2)], 4 * B.hand_l); pose.q.set([Math.sin(a / 2), 0, 0, Math.cos(a / 2)], 4 * B.upperarm_r);
  forward(body, pose, null); skin(body, [0, 0], new Float32Array(SKINNED * 8), 0);
  const turned = (i) => 2 * Math.atan2(worldQ[4 * i], worldQ[4 * i + 3]);
  near(turned(B.forearm_roll_l), a * .9, 1e-4); near(turned(B.forearm_l), 0, 1e-5); near(turned(B.upperarm_base_r), a * .15, 1e-4);
});

// ---- the shipped pack
const file = readFileSync(new URL('../assets/npc/people/people.bin', import.meta.url)), buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, new DataView(buffer).getUint32(4, true))));
test('the pack was built for this skeleton', () => {
  assert.deepEqual(header.bones, BONES); assert.deepEqual(header.parents, [...PARENT]); assert.equal(header.tracks, TRACKS);
  assert.ok(header.people.length >= 30); for (const p of header.people) { assert.equal(p.bind.length, COUNT * 7, p.name); assert.equal(p.lods.length, 2, p.name); }
  for (const kind of ['woman', 'man', 'girl', 'boy']) assert.ok(header.people.some((p) => p.kind === kind), kind);
});

let decoder = null;
try { decoder = createRequire(new URL('../tools/pipeline/package.json', import.meta.url))('meshoptimizer').MeshoptDecoder; await decoder.ready; } catch { /* CI has no tools/pipeline install */ }
const shipped = { skip: decoder ? false : 'needs tools/pipeline (npm install)' }, pack = decoder && parsePack(buffer, decoder);

test('shipped meshes: weights add up, joints exist, the far mesh is a subset', shipped, () => {
  for (const p of pack.people) {
    for (let v = 0; v < p.vertices; v++) { let sum = 0; for (let k = 0; k < 4; k++) { sum += p.weights[4 * v + k]; if (p.weights[4 * v + k]) assert.ok(p.joints[4 * v + k] > 0 && p.joints[4 * v + k] < COUNT, p.name); } assert.equal(sum, 255, p.name); }
    assert.ok(p.lods[1].length < p.lods[0].length / 2, p.name); for (const lod of p.lods) for (const v of lod) assert.ok(v < p.vertices, p.name);
  }
});

test('shipped walks: the loop closes, planted shoes stand still at the clip speed, knees never bend backwards', shipped, () => {
  const pose = createPose(), end = createPose(), person = { woman: pack.people.find((p) => p.kind === 'woman').body, man: pack.people.find((p) => p.kind === 'man').body };
  for (const clip of Object.values(pack.clips).filter((c) => c.speed > .1)) {
    const who = clip.name.startsWith('f_') ? person.woman : person.man, speed = clip.speed * (who.thigh + who.calf) / clip.leg, dt = 1 / 60;
    sample(clip, 0, pose); sample(clip, clip.seconds - 1e-4, end);
    for (let i = 0; i < TRACKS * 4; i += 4) { let d = 0; for (let k = 0; k < 4; k++) d += pose.q[i + k] * end.q[i + k]; assert.ok(Math.abs(d) > .995, `${clip.name} jumps at the loop: ${BONES[i / 4]}`); }
    let worst = 0, samples = 0, planted = 0, last = [null, null];
    for (let t = 0; t < clip.seconds; t += dt) {
      sample(clip, t, pose); const feet = pose.feet; forward(who, pose, null);
      for (const [k, h, c, f] of [[0, B.thigh_l, B.calf_l, B.foot_l], [1, B.thigh_r, B.calf_r, B.foot_r]]) {
        const [H, K, A] = [h, c, f].map(point), u = (K[1] - H[1]) / (A[1] - H[1]); samples++;
        assert.ok(K[2] - (H[2] + (A[2] - H[2]) * u) > -.02, `${clip.name}: knee ${k} bends backwards at ${t.toFixed(2)} s`);
        const toe = point(k ? B.toe_r : B.toe_l), on = feet >> k & 1;
        if (on) planted++;
        if (on && last[k]) worst = Math.max(worst, Math.abs((toe[2] - last[k][2]) / dt + speed) * (toe[1] < .03 ? 1 : 0));
        last[k] = on ? toe : null;
      }
    }
    assert.ok(planted / samples > .3 && planted / samples < .75, `${clip.name}: feet planted ${(planted / samples).toFixed(2)} of the time`);
    assert.ok(worst < .75, `${clip.name}: a planted shoe slides at ${worst.toFixed(2)} m/s`);
  }
});

test('shipped sitting postures have the hips at chair height, the standing ones over the feet', shipped, () => {
  const pose = createPose(), body_ = pack.people.find((p) => p.kind === 'woman').body;
  for (const clip of Object.values(pack.clips)) {
    if (clip.speed > .1) continue;
    sample(clip, 1, pose); forward(body_, pose, null); const hip = worldP[1];
    if (/_sit_/.test(clip.name)) assert.ok(hip > .5 && hip < .72, `${clip.name} ${hip}`); else { assert.ok(hip > .8 && hip < 1, `${clip.name} ${hip}`); assert.ok(Math.hypot(worldP[0], worldP[2]) < .2, `${clip.name} stands beside its feet`); }
  }
});
