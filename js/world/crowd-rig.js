// Skeleton maths for the crowd: plain typed arrays, no three.js, no allocation per frame. One call poses one person.
// Space: metres, y up, the person faces +z, left is +x. A pose is one local quaternion per captured bone plus the hip position.
export const BONES = ['com', 'pelvis', 'spine', 'spine1', 'spine2', 'neck', 'head',
  'clavicle_l', 'upperarm_l', 'forearm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'forearm_r', 'hand_r',
  'thigh_l', 'calf_l', 'foot_l', 'toe_l', 'thigh_r', 'calf_r', 'foot_r', 'toe_r',
  // helpers: driven here, never captured
  'upperarm_base_l', 'upperarm_base_r', 'forearm_roll_l', 'forearm_roll_r', 'thigh_base_l', 'thigh_base_r', 'fingers_l', 'fingertips_l', 'fingers_r', 'fingertips_r'];
export const TRACKS = 23, COUNT = BONES.length, SKINNED = COUNT - 1; // the first bone (hip centre) moves no vertex
// The thighs follow the pelvis and the clavicles follow the chest: the captured motion was made that way (tools/npc/people/extract.py).
export const PARENT = Int8Array.from([-1, 0, 0, 2, 3, 4, 5, 4, 7, 8, 9, 4, 11, 12, 13, 1, 15, 16, 17, 1, 19, 20, 21]);
export const B = Object.freeze(Object.fromEntries(BONES.map((name, i) => [name, i])));
const LEGS = [[B.thigh_l, B.calf_l, B.foot_l, B.toe_l], [B.thigh_r, B.calf_r, B.foot_r, B.toe_r]];

// Upper body for masked blends: the arm chains, or everything above the hips.
export const maskOf = (...names) => { const m = new Float32Array(TRACKS); for (const n of names) m[B[n]] = 1; return m; };
export const ARM_L = maskOf('clavicle_l', 'upperarm_l', 'forearm_l', 'hand_l'), ARM_R = maskOf('clavicle_r', 'upperarm_r', 'forearm_r', 'hand_r');
export const HEAD = maskOf('neck', 'head');

export const createPose = () => ({ q: new Float32Array(TRACKS * 4), com: new Float32Array(3), feet: 0 });

// Reads a clip at `time` seconds into `pose`. Loops wrap; other clips hold their last frame. Neighbouring frames blend linearly.
export function sample(clip, time, pose) {
  const { frames, fps, loop, rot, com, leg } = clip;
  let f = time * fps;
  if (loop) { f %= frames; if (f < 0) f += frames; } else f = Math.max(0, Math.min(frames - 1.0001, f));
  const i = Math.min(frames - 1, Math.floor(f)), j = loop ? (i + 1) % frames : Math.min(frames - 1, i + 1), t = f - i;
  const a = i * TRACKS * 4, b = j * TRACKS * 4, q = pose.q, k = 1 / 32767;
  for (let n = 0; n < TRACKS * 4; n++) q[n] = (rot[a + n] + (rot[b + n] - rot[a + n]) * t) * k;
  for (let n = 0; n < 3; n++) pose.com[n] = (com[i * 4 + n] + (com[j * 4 + n] - com[i * 4 + n]) * t) * 1e-4 / leg; // in leg lengths, so it fits every body
  pose.feet = com[(t < .5 ? i : j) * 4 + 3]; // bit 0: left foot planted, bit 1: right
  return pose;
}

// pose = pose * (1 - w) + other * w, per bone when a mask is given (then the hips stay). Quaternions blend on the short side.
export function mix(pose, other, w, mask = null) {
  if (w <= 0) return pose;
  const a = pose.q, b = other.q;
  for (let i = 0; i < TRACKS; i++) {
    let k = mask ? w * mask[i] : w;
    if (k <= 0) continue;
    const o = 4 * i;
    if (a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3] < 0) k = -k;
    const r = 1 - Math.abs(k);
    a[o] = a[o] * r + b[o] * k; a[o + 1] = a[o + 1] * r + b[o + 1] * k; a[o + 2] = a[o + 2] * r + b[o + 2] * k; a[o + 3] = a[o + 3] * r + b[o + 3] * k;
  }
  if (!mask) {
    for (let n = 0; n < 3; n++) pose.com[n] += (other.com[n] - pose.com[n]) * w;
    if (w > .5) pose.feet = other.feet;
  }
  return pose;
}

const mul = (out, o, ax, ay, az, aw, bx, by, bz, bw) => {
  out[o] = aw * bx + ax * bw + ay * bz - az * by; out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw; out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
};
// out[o..] = v turned by the quaternion at q[i..]
const turn = (out, o, q, i, x, y, z) => {
  const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  out[o] = x + qw * tx + qy * tz - qz * ty; out[o + 1] = y + qw * ty + qz * tx - qx * tz; out[o + 2] = z + qw * tz + qx * ty - qy * tx;
};

// Everything one person's bind pose gives the solver. bind: 33 x (quaternion, position), as packed by tools/npc/people/pack.mjs.
export function createBody(bind) {
  const q = new Float32Array(COUNT * 4), p = new Float32Array(COUNT * 3), offset = new Float32Array(COUNT * 3), rest = new Float32Array(COUNT * 4), tmp = new Float32Array(4);
  for (let i = 0; i < COUNT; i++) { q.set(bind.slice(7 * i, 7 * i + 4), 4 * i); p.set(bind.slice(7 * i + 4, 7 * i + 7), 3 * i); }
  const relative = (i, parent) => { // offset and rotation of a bone in its parent's frame
    tmp[0] = -q[4 * parent]; tmp[1] = -q[4 * parent + 1]; tmp[2] = -q[4 * parent + 2]; tmp[3] = q[4 * parent + 3];
    turn(offset, 3 * i, tmp, 0, p[3 * i] - p[3 * parent], p[3 * i + 1] - p[3 * parent + 1], p[3 * i + 2] - p[3 * parent + 2]);
    mul(rest, 4 * i, tmp[0], tmp[1], tmp[2], tmp[3], q[4 * i], q[4 * i + 1], q[4 * i + 2], q[4 * i + 3]);
  };
  for (let i = 1; i < TRACKS; i++) relative(i, PARENT[i]);
  relative(B.fingers_l, B.hand_l); relative(B.fingertips_l, B.fingers_l); relative(B.fingers_r, B.hand_r); relative(B.fingertips_r, B.fingers_r);
  const length = (a, b) => Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2]);
  return { q, p, offset, rest, hip: p[1], ankle: p[3 * B.foot_l + 1], toe: p[3 * B.toe_l + 1], thigh: length(B.thigh_l, B.calf_l), calf: length(B.calf_l, B.foot_l) };
}

// World (person) space of the last solved body: read it for props and foot contact.
export const worldQ = new Float32Array(COUNT * 4), worldP = new Float32Array(COUNT * 3);
const s4 = new Float32Array(4), s3 = new Float32Array(3), k3 = new Float32Array(3);

// Premultiplies the world rotation of bone i by a small turn: yaw about the vertical, then pitch about the person's right side.
function nudge(i, yaw, pitch, roll) {
  const o = 4 * i;
  if (roll) { const s = Math.sin(roll / 2); mul(worldQ, o, 0, 0, s, Math.cos(roll / 2), worldQ[o], worldQ[o + 1], worldQ[o + 2], worldQ[o + 3]); }
  if (pitch) { const s = Math.sin(pitch / 2); mul(worldQ, o, s, 0, 0, Math.cos(pitch / 2), worldQ[o], worldQ[o + 1], worldQ[o + 2], worldQ[o + 3]); }
  if (yaw) { const s = Math.sin(yaw / 2); mul(worldQ, o, 0, s, 0, Math.cos(yaw / 2), worldQ[o], worldQ[o + 1], worldQ[o + 2], worldQ[o + 3]); }
}

// Turns bone i (world space) so that direction a becomes direction b.
function aim(i, ax, ay, az, bx, by, bz) {
  const la = 1 / Math.hypot(ax, ay, az), lb = 1 / Math.hypot(bx, by, bz);
  ax *= la; ay *= la; az *= la; bx *= lb; by *= lb; bz *= lb;
  let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = 1 + ax * bx + ay * by + az * bz;
  const l = 1 / Math.hypot(x, y, z, w), o = 4 * i;
  x *= l; y *= l; z *= l; w *= l;
  mul(worldQ, o, x, y, z, w, worldQ[o], worldQ[o + 1], worldQ[o + 2], worldQ[o + 3]);
}

// Moves the ankle of leg 0 (left) or 1 (right) by (dx, dy, dz) and bends the knee in its own plane. The shoe keeps its captured angle.
export function reachFoot(body, leg, dx, dy, dz) {
  const [thigh, calf, foot, toe] = LEGS[leg], h = 3 * thigh, k = 3 * calf, a = 3 * foot, P = worldP;
  const upper = body.thigh, lower = body.calf, hx = P[k] - P[h], hy = P[k + 1] - P[h + 1], hz = P[k + 2] - P[h + 2];
  // which way the knee points: off the leg's line as it was, before the foot moves (off the new line a nearly straight leg could flip)
  let tx = P[a] - P[h], ty = P[a + 1] - P[h + 1], tz = P[a + 2] - P[h + 2], along = (hx * tx + hy * ty + hz * tz) / (tx * tx + ty * ty + tz * tz);
  let bx = hx - tx * along, by = hy - ty * along, bz = hz - tz * along;
  if (Math.hypot(bx, by, bz) < 4e-3) { bx = 0; by = 0; bz = 1; } // straight: knees bend forward
  tx += dx; ty += dy; tz += dz;
  const want = Math.hypot(tx, ty, tz), d = Math.max(Math.abs(upper - lower) + .01, Math.min(upper + lower - .0015, want));
  tx /= want; ty /= want; tz /= want;
  along = bx * tx + by * ty + bz * tz;
  bx -= tx * along; by -= ty * along; bz -= tz * along;
  const side = Math.hypot(bx, by, bz) || 1;
  along = (upper * upper - lower * lower + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along)) / side;
  const kx = P[h] + tx * along + bx * out, ky = P[h + 1] + ty * along + by * out, kz = P[h + 2] + tz * along + bz * out;
  const ax = P[h] + tx * d, ay = P[h + 1] + ty * d, az = P[h + 2] + tz * d;
  aim(thigh, P[k] - P[h], P[k + 1] - P[h + 1], P[k + 2] - P[h + 2], kx - P[h], ky - P[h + 1], kz - P[h + 2]);
  aim(calf, P[a] - P[k], P[a + 1] - P[k + 1], P[a + 2] - P[k + 2], ax - kx, ay - ky, az - kz);
  P[3 * toe] += ax - P[a]; P[3 * toe + 1] += ay - P[a + 1]; P[3 * toe + 2] += az - P[a + 2];
  P[k] = kx; P[k + 1] = ky; P[k + 2] = kz; P[a] = ax; P[a + 1] = ay; P[a + 2] = az;
}

// Forward kinematics of the captured bones into worldQ / worldP. extra: { yaw, pitch } look, { lean, sway } body tilt (radians).
export function forward(body, pose, extra) {
  const q = pose.q, scale = body.thigh + body.calf;
  worldP[0] = pose.com[0] * scale; worldP[1] = pose.com[1] * scale; worldP[2] = pose.com[2] * scale;
  for (let i = 0; i < TRACKS; i++) {
    const o = 4 * i, l = 1 / (Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]) || 1);
    const x = q[o] * l, y = q[o + 1] * l, z = q[o + 2] * l, w = q[o + 3] * l, p = PARENT[i];
    if (p < 0) { worldQ[o] = x; worldQ[o + 1] = y; worldQ[o + 2] = z; worldQ[o + 3] = w; continue; }
    const r = 4 * p;
    mul(worldQ, o, worldQ[r], worldQ[r + 1], worldQ[r + 2], worldQ[r + 3], x, y, z, w);
    turn(s3, 0, worldQ, r, body.offset[3 * i], body.offset[3 * i + 1], body.offset[3 * i + 2]);
    worldP[3 * i] = worldP[3 * p] + s3[0]; worldP[3 * i + 1] = worldP[3 * p + 1] + s3[1]; worldP[3 * i + 2] = worldP[3 * p + 2] + s3[2];
    if (extra) { // the look is shared along the spine, so the neck never twists alone; children inherit it
      if (i === B.spine) nudge(i, 0, extra.lean, extra.sway);
      else if (i === B.spine2) nudge(i, extra.yaw * .2, extra.pitch * .15, 0);
      else if (i === B.neck) nudge(i, extra.yaw * .3, extra.pitch * .3, -extra.sway * .6);
      else if (i === B.head) nudge(i, extra.yaw * .5, extra.pitch * .55 - extra.lean * .7, 0);
    }
  }
}

// The part of q (x along the bone) that rolls about the bone itself.
const rollOf = (x, w) => { const l = Math.hypot(x, w); return l < 1e-6 ? 0 : 2 * Math.atan2(x / l, w / l); };
const wrap = (a) => a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;

function helpers(body, grip) {
  const base = (helper, bone) => { // at the shoulder or hip the limb swings without rolling: take its roll back out
    const p = 4 * PARENT[bone], r = 4 * bone, R = body.rest;
    mul(s4, 0, worldQ[p], worldQ[p + 1], worldQ[p + 2], worldQ[p + 3], R[r], R[r + 1], R[r + 2], R[r + 3]);
    const x = -s4[0], y = -s4[1], z = -s4[2], w = s4[3], X = worldQ[r], Y = worldQ[r + 1], Z = worldQ[r + 2], W = worldQ[r + 3];
    const roll = wrap(rollOf(w * X + x * W + y * Z - z * Y, w * W - x * X - y * Y - z * Z)) * -.85, s = Math.sin(roll / 2), c = Math.cos(roll / 2);
    mul(worldQ, 4 * helper, X, Y, Z, W, s, 0, 0, c);
    worldP[3 * helper] = worldP[3 * bone]; worldP[3 * helper + 1] = worldP[3 * bone + 1]; worldP[3 * helper + 2] = worldP[3 * bone + 2];
  };
  const roll = (helper, bone, hand) => { // towards the wrist the forearm rolls with the hand
    const f = 4 * bone, h = 4 * hand, R = body.rest;
    const x = -worldQ[f], y = -worldQ[f + 1], z = -worldQ[f + 2], w = worldQ[f + 3];
    mul(s4, 0, x, y, z, w, worldQ[h], worldQ[h + 1], worldQ[h + 2], worldQ[h + 3]); // hand in the forearm's frame
    const rx = -R[h], ry = -R[h + 1], rz = -R[h + 2], rw = R[h + 3], X = s4[0], Y = s4[1], Z = s4[2], W = s4[3];
    const a = wrap(rollOf(W * rx + X * rw + Y * rz - Z * ry, W * rw - X * rx - Y * ry - Z * rz)) * .9, s = Math.sin(a / 2), c = Math.cos(a / 2);
    mul(worldQ, 4 * helper, worldQ[f], worldQ[f + 1], worldQ[f + 2], worldQ[f + 3], s, 0, 0, c);
    worldP[3 * helper] = worldP[3 * bone]; worldP[3 * helper + 1] = worldP[3 * bone + 1]; worldP[3 * helper + 2] = worldP[3 * bone + 2];
  };
  const curl = (bone, parent, angle) => {
    const p = 4 * parent, o = 4 * bone, R = body.rest, s = Math.sin(angle / 2), c = Math.cos(angle / 2);
    mul(s4, 0, worldQ[p], worldQ[p + 1], worldQ[p + 2], worldQ[p + 3], R[o], R[o + 1], R[o + 2], R[o + 3]);
    mul(worldQ, o, s4[0], s4[1], s4[2], s4[3], 0, 0, s, c); // the finger joints hinge about their own z
    turn(k3, 0, worldQ, p, body.offset[3 * bone], body.offset[3 * bone + 1], body.offset[3 * bone + 2]);
    for (let n = 0; n < 3; n++) worldP[3 * bone + n] = worldP[3 * parent + n] + k3[n];
  };
  base(B.upperarm_base_l, B.upperarm_l); base(B.upperarm_base_r, B.upperarm_r); base(B.thigh_base_l, B.thigh_l); base(B.thigh_base_r, B.thigh_r);
  roll(B.forearm_roll_l, B.forearm_l, B.hand_l); roll(B.forearm_roll_r, B.forearm_r, B.hand_r);
  curl(B.fingers_l, B.hand_l, grip[0]); curl(B.fingertips_l, B.fingers_l, grip[0] * 1.2);
  curl(B.fingers_r, B.hand_r, grip[1]); curl(B.fingertips_r, B.fingers_r, grip[1] * 1.2);
}

// Writes the 32 skinning transforms (rigid: quaternion, translation) of the solved body, eight floats per bone.
export function skin(body, grip, out, at) {
  helpers(body, grip);
  const Q = body.q, P = body.p;
  for (let i = 1; i < COUNT; i++, at += 8) {
    const o = 4 * i, p = 3 * i;
    mul(out, at, worldQ[o], worldQ[o + 1], worldQ[o + 2], worldQ[o + 3], -Q[o], -Q[o + 1], -Q[o + 2], Q[o + 3]);
    turn(s3, 0, out, at, P[p], P[p + 1], P[p + 2]);
    out[at + 4] = worldP[p] - s3[0]; out[at + 5] = worldP[p + 1] - s3[1]; out[at + 6] = worldP[p + 2] - s3[2]; out[at + 7] = 0;
  }
}
