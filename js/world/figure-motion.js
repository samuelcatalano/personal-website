// Body language for the closing character. His own clips stay as they are: the raised arm, the stance and the timing the greeting's voice
// follows. Captured motion from the pedestrians' pack is laid over them as differences: how far each part of the actor is from where he
// stands on average. So he breathes, shifts his weight and moves with his wave, in his own posture, and his shoes stay where they are.
import * as THREE from 'three';
import { B, createPose, forward, sample, worldP, worldQ } from './crowd-rig.js';

const IDLE = 'm_idle_neutral_03', WAVE = 'm_wave_01', WAVE_ENDS = 3.9; // seconds of his 7.5 s clip in which the hand goes up, waves and comes down
// [his bone, the actor's bone, share of the idle, share of the wave]. The waving arm keeps the gesture made for him.
const PARTS = [['pelvis', 'pelvis', 1, .8], ['spine_01', 'spine', 1, .8], ['spine_02', 'spine1', 1, .8], ['spine_03', 'spine2', 1, .8], ['neck_01', 'neck', .8, .5], ['head', 'head', .55, .4],
  ['clavicle_l', 'clavicle_l', 1, .8], ['upperarm_l', 'upperarm_l', 1.25, 1], ['lowerarm_l', 'forearm_l', 1.25, 1], ['hand_l', 'hand_l', 1.25, 1], ['clavicle_r', 'clavicle_r', 1, .8], ['upperarm_r', 'upperarm_r', 1, 0], ['lowerarm_r', 'forearm_r', 1, 0], ['hand_r', 'hand_r', 1, 0]];
const HIPS = 1.15; // share of the actor's hip travel
const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

export function createFigureMotion(root, pack) {
  const actor = pack?.people.find((p) => p.kind === 'man')?.body, idle = pack?.clips[IDLE], wave = pack?.clips[WAVE];
  const bones = [], index = new Map();
  root.traverse((o) => { if (o.isBone) { index.set(o, bones.length); bones.push(o); } }); // parents come first
  const named = (name) => index.get(root.getObjectByName(name)), parts = PARTS.map(([his, theirs, i, w]) => ({ at: named(his), from: 4 * B[theirs], i, w }));
  const legs = ['l', 'r'].map((s) => ['thigh_', 'calf_', 'foot_'].map((n) => named(n + s))), pelvis = named('pelvis');
  if (!actor || !idle || !wave || parts.some((p) => p.at === undefined) || legs.flat().includes(undefined)) return null;

  const pose = createPose(), Q = () => new THREE.Quaternion(), V = () => new THREE.Vector3();
  // where the actor stands on average, and at the start of the wave
  const rest = parts.map(Q), start = parts.map(Q), hips = V(), hipsStart = V(), q = Q(), v = V();
  let n = 0;
  for (let t = 0; t < idle.seconds; t += .25, n++) {
    sample(idle, t, pose); forward(actor, pose, null); hips.add(v.fromArray(worldP, 0));
    parts.forEach((p, k) => { q.fromArray(worldQ, p.from); if (n === 0) rest[k].set(0, 0, 0, 0); const s = q.dot(rest[k]) < 0 ? -1 : 1; rest[k].set(rest[k].x + q.x * s, rest[k].y + q.y * s, rest[k].z + q.z * s, rest[k].w + q.w * s); });
  }
  hips.divideScalar(n); rest.forEach((r) => r.normalize().invert());
  sample(wave, 0, pose); forward(actor, pose, null); hipsStart.fromArray(worldP, 0); parts.forEach((p, k) => start[k].fromArray(worldQ, p.from).invert());

  root.updateMatrixWorld(true);
  // everything in the character's own space: the root's scale, place and heading are taken out
  const frame = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(bones[0].parent.matrixWorld), frameQ = Q().setFromRotationMatrix(frame), frameP = V().setFromMatrixPosition(frame);
  const parent = bones.map((b) => index.get(b.parent) ?? -1), was = bones.map(Q), wasP = bones.map(V), is = bones.map(Q), isP = bones.map(V), change = parts.map(Q), swing = Q(), none = Q(), shift = V(), t0 = V(), t1 = V(), knee = V(), toe = V();
  const place = (outQ, outP) => bones.forEach((b, k) => { const p = parent[k], pq = p < 0 ? frameQ : outQ[p], pp = p < 0 ? frameP : outP[p]; outQ[k].multiplyQuaternions(pq, b.quaternion); outP[k].copy(b.position).applyQuaternion(pq).add(pp); });
  place(was, wasP);
  const length = (a, b) => wasP[a].distanceTo(wasP[b]), size = legs.map(([a, b, c]) => [length(a, b), length(b, c)]), tall = (size[0][0] + size[0][1]) / (actor.thigh + actor.calf);
  const byBone = new Map(parts.map((p, k) => [p.at, k]));
  const turnTo = (k, world) => { const p = parent[k]; bones[k].quaternion.copy(p < 0 ? frameQ : is[p]).invert().multiply(world); is[k].copy(world); };

  return {
    // clock: seconds, runs on; waved: seconds into his own 7.5 s clip. Call after the mixer, before the look and the helper bones.
    apply(clock, waved) {
      sample(idle, clock, pose); forward(actor, pose, null);
      shift.fromArray(worldP, 0).sub(hips);
      parts.forEach((p, k) => change[k].copy(none).slerp(q.fromArray(worldQ, p.from).multiply(rest[k]), Math.min(1, p.i)));
      const now = waved / WAVE_ENDS;
      if (now < 1) { // the rest of the body answers the arm; both ends ease to nothing
        const k = smooth(now * 6) * smooth((1 - now) * 5);
        sample(wave, now * wave.seconds, pose); forward(actor, pose, null);
        shift.addScaledVector(v.fromArray(worldP, 0).sub(hipsStart), k);
        parts.forEach((p, j) => { if (p.w) change[j].premultiply(swing.copy(none).slerp(q.fromArray(worldQ, p.from).multiply(start[j]), p.w * k)); });
      }
      place(was, wasP);
      bones.forEach((b, k) => { // parents first, so each part turns from where the one before it went
        const p = parent[k], pq = p < 0 ? frameQ : is[p], pp = p < 0 ? frameP : isP[p], part = byBone.get(k);
        if (k === pelvis) { v.copy(wasP[k]).addScaledVector(shift, HIPS * tall); v.sub(pp).applyQuaternion(q.copy(pq).invert()); b.position.copy(v); }
        isP[k].copy(b.position).applyQuaternion(pq).add(pp);
        if (part === undefined) is[k].multiplyQuaternions(pq, b.quaternion); else turnTo(k, q.multiplyQuaternions(change[part], was[k]));
      });
      legs.forEach(([hip, shin, foot], side) => { // the hips moved: bend each knee so the shoe is back on its spot, at its own angle
        const [upper, lower] = size[side], H = isP[hip], A = wasP[foot];
        t0.copy(wasP[shin]).sub(wasP[hip]); toe.copy(A).sub(wasP[hip]).normalize(); t0.addScaledVector(toe, -t0.dot(toe)); // which way the knee points
        if (t0.lengthSq() < 1e-6) t0.set(0, 0, 1);
        toe.copy(A).sub(H); const far = toe.length(), d = Math.min(upper + lower - .001, far); toe.divideScalar(far);
        t0.addScaledVector(toe, -t0.dot(toe)).normalize();
        const along = (upper * upper - lower * lower + d * d) / (2 * d);
        knee.copy(H).addScaledVector(toe, along).addScaledVector(t0, Math.sqrt(Math.max(0, upper * upper - along * along)));
        q.setFromUnitVectors(t0.copy(wasP[shin]).sub(wasP[hip]).normalize(), t1.copy(knee).sub(H).normalize()).multiply(was[hip]); turnTo(hip, q);
        q.setFromUnitVectors(t0.copy(A).sub(wasP[shin]).normalize(), t1.copy(H).addScaledVector(toe, d).sub(knee).normalize()).multiply(was[shin]); turnTo(shin, q);
        turnTo(foot, was[foot]);
      });
    },
  };
}
