// Step 2 of the pedestrian pack: the plain arrays of extract.py -> assets/npc/people/people.bin (meshes, bind poses, clips) and
// people.ktx2 (one texture layer per person). Run: node tools/npc/people/pack.mjs [bin|tex]   (needs tools/pipeline: npm install, bin/ktx)
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../../..');
const src = path.join(root, 'assets/models/source/rocketbox/extract'), out = path.join(root, 'assets/npc/people');
const require = createRequire(path.join(root, 'tools/pipeline/package.json'));
const { MeshoptEncoder, MeshoptSimplifier } = require('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
mkdirSync(out, { recursive: true });
const cast = JSON.parse(readFileSync(path.join(here, 'cast.json'))), skeleton = JSON.parse(readFileSync(path.join(src, 'skeleton.json')));
const bytes = (name) => { const b = readFileSync(path.join(src, name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const what = process.argv[2] ?? 'all';

// Texture layer: the clothes and hands on top (BODY x BODY), the head and the hair cards side by side below.
const BODY = 768, HEAD = 384, W = BODY, H = BODY + HEAD;
const place = (kind, u, v) => { // Blender uv (v up) -> layer uv (v down); a texel of margin keeps the regions apart
  const s = kind ? HEAD : BODY, x = kind === 2 ? HEAD : 0, y = kind ? BODY : 0, clamp = (t) => Math.min(s - 1, Math.max(1, t * s));
  return [(x + clamp(u)) / W, (y + clamp(1 - v)) / H];
};
const SCALE = 16000; // position units per metre
const extracted = (name) => JSON.parse(readFileSync(path.join(src, `person_${name}.json`)));
const read = (file, size, alpha) => { // linear-light resize; TGA in, RGBA bytes out
  const args = [file, ...(alpha ? [] : ['-alpha', 'off']), '-colorspace', 'RGB', '-filter', 'Lanczos', '-resize', `${size}x${size}!`, '-colorspace', 'sRGB', '-depth', '8', ...(alpha ? [] : ['-alpha', 'on']), 'RGBA:-'];
  return new Uint8Array(execFileSync('magick', args, { maxBuffer: 1 << 28 }));
};
const toLinear = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const lab = (r, g, b) => {
  const R = toLinear[r], G = toLinear[g], B = toLinear[b], f = (t) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((.4124 * R + .3576 * G + .1805 * B) / .9505), y = f(.2126 * R + .7152 * G + .0722 * B), z = f((.0193 * R + .1192 * G + .9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const apart = (p, q) => Math.hypot(.3 * (p[0] - q[0]), p[1] - q[1], p[2] - q[2]); // folds change lightness, a different cloth changes hue
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const joint = Object.fromEntries(skeleton.bones.map((n, i) => [n, i]));
const isTop = new Set(['spine1', 'spine2', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'upperarm_base_l', 'upperarm_base_r'].map((n) => joint[n]));
const isLeg = new Set(['thigh_l', 'thigh_r', 'thigh_base_l', 'thigh_base_r', 'calf_l', 'calf_r'].map((n) => joint[n]));
const isHand = new Set(skeleton.bones.flatMap((n, i) => /^(hand|finger)/.test(n) ? [i] : [])), isFoot = new Set(['foot_l', 'foot_r', 'toe_l', 'toe_r'].map((n) => joint[n]));

// Which texels are the main cloth of the top (or whole outfit) and of the trousers or skirt. The cloth is the most common colour on that
// part of the body; skin, prints, buttons and shoes differ from it in hue and stay as photographed. Returns the mask, the slot of every
// vertex (0 top, 1 bottom) and the mean linear lightness of each cloth, which the site divides by when it dyes it.
function cloth(entry) {
  const base = `person_${entry.name}`, pos = new Float32Array(bytes(base + '.pos')), uv = new Float32Array(bytes(base + '.uv')), joints = new Uint8Array(bytes(base + '.joints')), kind = new Uint8Array(bytes(base + '.kind')), index = new Uint32Array(bytes(base + '.index'));
  const S = BODY, image = read(extracted(entry.name).maps.body_color, S, false), part = new Uint8Array(S * S); // 1 torso and upper arms, 2 legs, 3 hands, 4 feet, 5 the rest
  const partOf = (v) => { const j = joints[4 * v]; return isTop.has(j) ? 1 : isLeg.has(j) || (isFoot.has(j) && pos[3 * v + 1] > .13) ? 2 : isHand.has(j) ? 3 : isFoot.has(j) ? 4 : 5; }; // a trouser hem hangs on the foot bone but is not shoe
  const cover = (t, paint) => {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    if (kind[a]) return;
    const ax = uv[2 * a] * S, ay = (1 - uv[2 * a + 1]) * S, bx = uv[2 * b] * S, by = (1 - uv[2 * b + 1]) * S, cx = uv[2 * c] * S, cy = (1 - uv[2 * c + 1]) * S, det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-9) return;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(S - 1, Math.ceil(Math.max(ay, by, cy))); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(S - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
      const u = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) / det, v = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) / det;
      if (u >= -.01 && v >= -.01 && u + v <= 1.01) paint(y * S + x);
    }
  };
  for (let t = 0; t < index.length; t += 3) { const votes = [0, 1, 2].map((k) => partOf(index[t + k])), p = votes[0] === votes[1] || votes[0] === votes[2] ? votes[0] : votes[1]; cover(t, (i) => { part[i] = p; }); }
  const L = new Array(S * S); for (let i = 0; i < S * S; i++) L[i] = part[i] ? lab(image[4 * i], image[4 * i + 1], image[4 * i + 2]) : null;
  const common = (want, avoid) => { // the fullest cell of a coarse Lab histogram, refined by the mean around it
    const bins = new Map();
    for (let i = 0; i < S * S; i++) if (part[i] === want && !(avoid && apart(L[i], avoid) < 14)) { const k = `${Math.round(L[i][0] / 14)},${Math.round(L[i][1] / 6)},${Math.round(L[i][2] / 6)}`; const b = bins.get(k) ?? [0, 0, 0, 0]; b[0]++; for (let c = 0; c < 3; c++) b[c + 1] += L[i][c]; bins.set(k, b); }
    const best = [...bins.values()].sort((a, b) => b[0] - a[0])[0]; if (!best) return null;
    let key = best.slice(1).map((v) => v / best[0]);
    for (let pass = 0; pass < 3; pass++) { const sum = [0, 0, 0]; let n = 0; for (let i = 0; i < S * S; i++) if (part[i] === want && apart(L[i], key) < 9) { n++; for (let c = 0; c < 3; c++) sum[c] += L[i][c]; } if (n) key = sum.map((v) => v / n); }
    return key;
  };
  const skin = common(3, null), top = common(1, entry.bareArms === false ? null : skin), bottom = entry.wear.length > 1 ? common(2, skin) : null;
  const mask = new Float32Array(S * S), slot = new Uint8Array(S * S), light = [0, 0], count = [0, 0];
  for (let i = 0; i < S * S; i++) {
    if (!part[i] || part[i] === 4) continue;
    const a = apart(L[i], top), b = bottom ? apart(L[i], bottom) : Infinity, own = part[i] === 2 ? 2 : -2; // ties go to the garment that belongs on this part of the body
    const k = bottom && b - own < a ? 1 : 0, d = k ? b : a;
    slot[i] = k; mask[i] = (1 - smooth(11, 20, d)) * smooth(-2, 5, apart(L[i], skin) - d) * (part[i] === 3 ? smooth(9, 17, apart(L[i], skin)) : 1); // a cuff hangs on the hand bone but is not skin
    if (mask[i] > .8) { light[k] += .2126 * toLinear[image[4 * i]] + .7152 * toLinear[image[4 * i + 1]] + .0722 * toLinear[image[4 * i + 2]]; count[k]++; }
  }
  const votes = new Float32Array(kind.length * 2);
  for (let t = 0; t < index.length; t += 3) { const n = [0, 0]; cover(t, (i) => { n[slot[i]] += mask[i]; }); for (let k = 0; k < 3; k++) for (let c = 0; c < 2; c++) votes[2 * index[t + k] + c] += n[c]; }
  return { image, mask, slots: Uint8Array.from({ length: kind.length }, (_, v) => votes[2 * v + 1] > votes[2 * v] ? 1 : 0), light: light.map((v, k) => count[k] ? v / count[k] : 0), share: count.map((n) => +(n / part.reduce((m, p) => m + (p > 0), 0)).toFixed(2)), keys: { skin, top, bottom } };
}
const FAR_TRIANGLES = 2400; // the far mesh: about two triangles per pixel at the size people have on screen

function person(entry) {
  const base = `person_${entry.name}`, meta = JSON.parse(readFileSync(path.join(src, base + '.json')));
  let pos = new Float32Array(bytes(base + '.pos')), nor = new Float32Array(bytes(base + '.nor')), uv = new Float32Array(bytes(base + '.uv'));
  let joints = new Uint8Array(bytes(base + '.joints')), weights = new Uint8Array(bytes(base + '.weights')), kind = new Uint8Array(bytes(base + '.kind'));
  let index = new Uint32Array(bytes(base + '.index')), garment = cloth(entry), slots = garment.slots;
  // Hair cards are flat strips, and each caught the sun on its own: light and dark stripes. Lit as if they pointed straight out of the head, they read as one head of hair.
  const [hx, hy, hz] = meta.bones[joint.head].p;
  for (let i = 0; i < kind.length; i++) if (kind[i] === 2 && pos[3 * i + 1] > hy - .16) { // fringes on scarves and hems keep their own
    const x = pos[3 * i] - hx, y = pos[3 * i + 1] - hy - .09, z = pos[3 * i + 2] - hz - .01, l = Math.hypot(x, y, z) || 1;
    nor.set([x / l, y / l, z / l], 3 * i);
  }
  const n = kind.length, [remap, used] = MeshoptEncoder.reorderMesh(index, true, true); // vertex cache and fetch order, in place
  const order = (a, k) => { const b = new a.constructor(used * k); for (let i = 0; i < n; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < k; c++) b[remap[i] * k + c] = a[i * k + c]; return b; };
  [pos, nor, uv, joints, weights, kind, slots] = [order(pos, 3), order(nor, 3), order(uv, 2), order(joints, 4), order(weights, 4), order(kind, 1), order(slots, 1)];
  // far mesh: the same vertices, fewer triangles; the hair cards thin out less, they are the silhouette of the head
  const solid = [], cards = [];
  for (let i = 0; i < index.length; i += 3) (kind[index[i]] === 2 ? cards : solid).push(index[i], index[i + 1], index[i + 2]);
  const attr = new Float32Array(used * 5);
  for (let i = 0; i < used; i++) attr.set([nor[3 * i], nor[3 * i + 1], nor[3 * i + 2], uv[2 * i], uv[2 * i + 1]], 5 * i);
  const cut = (list, target) => list.length <= target ? Uint32Array.from(list) : MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(list), pos, 3, attr, 5, [.4, .4, .4, .6, .6], null, target - target % 3, .06)[0];
  const farCards = cut(cards, Math.max(600, cards.length * .5 | 0)), farSolid = cut(solid, FAR_TRIANGLES * 3 - farCards.length);
  const far = new Uint32Array(farSolid.length + farCards.length);
  far.set(farSolid); far.set(farCards, farSolid.length);
  const p = new Int16Array(used * 4), q = new Int8Array(used * 4), t = new Uint16Array(used * 2);
  for (let i = 0; i < used; i++) {
    for (let c = 0; c < 3; c++) { p[4 * i + c] = Math.round(pos[3 * i + c] * SCALE); q[4 * i + c] = Math.round(nor[3 * i + c] * 127); }
    p[4 * i + 3] = kind[i] + 4 * slots[i];
    const [x, y] = place(kind[i], uv[2 * i], uv[2 * i + 1]);
    t[2 * i] = Math.round(x * 65535); t[2 * i + 1] = Math.round(y * 65535);
  }
  return { meta, garment, vertices: used, streams: { position: [p, 8], normal: [q, 4], uv: [t, 4], joints: [joints, 4], weights: [weights, 4] }, lods: [index, far] };
}

const parts = [];
let offset = 0;
const put = (data) => { const at = offset; parts.push(data); offset += data.length; const pad = (4 - offset % 4) % 4; if (pad) { parts.push(new Uint8Array(pad)); offset += pad; } return [at, data.length]; };
const raw = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

if (what === 'bin' || what === 'all') {
  const header = { licence: readFileSync(path.join(out, 'LICENSE.txt'), 'utf8'), scale: SCALE, bones: skeleton.bones, parents: skeleton.parents, tracks: skeleton.tracks, people: [], clips: [] };
  for (const entry of cast.people) {
    const { meta, garment, vertices, streams, lods } = person(entry), item = { name: entry.name, kind: entry.kind, wear: entry.wear, light: garment.light.map((v) => +v.toFixed(5)), city: entry.city ?? [1, 1, 1], height: +meta.height.toFixed(4), hip: +meta.hip.toFixed(4), vertices, streams: {}, lods: [] };
    item.bind = meta.bones.flatMap(({ q, p }) => [...q, ...p]).map((v) => +v.toFixed(6));
    for (const [name, [data, stride]] of Object.entries(streams)) item.streams[name] = [...put(MeshoptEncoder.encodeGltfBuffer(raw(data), vertices, stride, 'ATTRIBUTES', 0)), stride];
    for (const lod of lods) item.lods.push([...put(MeshoptEncoder.encodeGltfBuffer(raw(Uint16Array.from(lod)), lod.length, 2, 'TRIANGLES', 0)), lod.length]);
    header.people.push(item);
    console.log(entry.name, 'v', vertices, 'tris', lods.map((l) => l.length / 3).join(' / '), 'cloth', garment.share.join(' '), 'light', item.light.join(' '));
  }
  for (const entry of cast.clips) {
    const base = `clip_${entry.name}`, m = JSON.parse(readFileSync(path.join(src, base + '.json'))), stride = skeleton.tracks * 8;
    const com = new Int16Array(bytes(base + '.com')), com4 = new Int16Array(m.frames * 4);
    for (let f = 0; f < m.frames; f++) com4.set(com.subarray(3 * f, 3 * f + 3), 4 * f);
    const feet = new Uint8Array(bytes(base + '.feet'));
    for (let f = 0; f < m.frames; f++) com4[4 * f + 3] = feet[f];
    header.clips.push({ name: entry.name, frames: m.frames, fps: m.fps, loop: m.loop, speed: +m.speed.toFixed(4), leg: +m.leg.toFixed(4),
      rot: put(MeshoptEncoder.encodeGltfBuffer(new Uint8Array(bytes(base + '.rot')), m.frames, stride, 'ATTRIBUTES', 0)), com: put(MeshoptEncoder.encodeGltfBuffer(raw(com4), m.frames, 8, 'ATTRIBUTES', 0)) });
  }
  const json = Buffer.from(JSON.stringify(header)), pad = Buffer.alloc((4 - json.length % 4) % 4, 32), head = Buffer.alloc(8);
  head.write('CRWD', 0); head.writeUInt32LE(json.length + pad.length, 4);
  writeFileSync(path.join(out, 'people.bin'), Buffer.concat([head, json, pad, ...parts]));
  console.log('people.bin', statSync(path.join(out, 'people.bin')).size, 'clips', header.clips.length);
}

const tmp = path.join(src, 'tex'), LEVELS = 9;
function layerFiles(entry, layer) {
  const { maps } = extracted(entry.name), garment = cloth(entry);
  let image = new Float32Array(W * H * 4), w = W, h = H; // linear colour; alpha is the cloth mask above and the cut-out of the hair cards below right
  const paste = (data, size, x0, y0, alpha) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x), o = 4 * ((y0 + y) * W + x0 + x);
      for (let c = 0; c < 3; c++) image[o + c] = toLinear[data[i + c]];
      image[o + 3] = alpha(y * size + x, data[i + 3]);
    }
  };
  paste(garment.image, BODY, 0, 0, (i) => garment.mask[i]);
  paste(read(maps.head_color, HEAD, false), HEAD, 0, BODY, () => 0);
  if (maps.opacity_color) paste(read(maps.opacity_color, HEAD, true), HEAD, HEAD, BODY, (_i, a) => a / 255);
  const isHair = (x, y, iw, ih) => y >= Math.floor(ih * BODY / H) && x >= iw >> 1;
  const covered = (scale) => { let hit = 0, all = 0; for (let y = Math.floor(h * BODY / H); y < h; y++) for (let x = w >> 1; x < w; x++) { all++; if (image[4 * (y * w + x) + 3] * scale > .5) hit++; } return hit / all; };
  const levels = [], target = covered(1);
  for (let level = 0; level < LEVELS; level++) {
    let scale = 1; // keep the share of hair that passes the cut-out constant down the mips, or the hair thins with distance
    if (level && target) { let lo = .25, hi = 8; for (let k = 0; k < 14; k++) { scale = (lo + hi) / 2; if (covered(scale) < target) lo = scale; else hi = scale; } }
    levels.push({ image, w, h, scale });
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), next = new Float32Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { // box filter; hair colour is weighted by alpha
      const o = 4 * (y * nw + x), hair = isHair(x, y, nw, nh); let sum = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const i = 4 * (Math.min(h - 1, 2 * y + dy) * w + Math.min(w - 1, 2 * x + dx)), k = hair ? image[i + 3] + 1e-4 : 1; sum += k;
        for (let c = 0; c < 3; c++) next[o + c] += image[i + c] * k; next[o + 3] += image[i + 3] / 4;
      }
      for (let c = 0; c < 3; c++) next[o + c] /= sum;
    }
    image = next; w = nw; h = nh;
  }
  for (let level = LEVELS - 2; level >= 0; level--) { // clear texels take the colour of the hair around them, coarse to fine: no dark or green fringe
    const a = levels[level], b = levels[level + 1];
    for (let y = Math.floor(a.h * BODY / H); y < a.h; y++) for (let x = a.w >> 1; x < a.w; x++) {
      const i = 4 * (y * a.w + x), j = 4 * (Math.min(b.h - 1, y >> 1) * b.w + Math.min(b.w - 1, x >> 1)), k = Math.min(1, a.image[i + 3] * 4);
      for (let c = 0; c < 3; c++) a.image[i + c] = a.image[i + c] * k + b.image[j + c] * (1 - k);
    }
  }
  levels.forEach(({ image: img, w: iw, h: ih, scale }, level) => {
    const data = new Uint8Array(iw * ih * 4);
    for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) {
      const i = 4 * (y * iw + x);
      for (let c = 0; c < 3; c++) { const v = img[i + c]; data[i + c] = Math.round(255 * Math.min(1, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); }
      data[i + 3] = Math.round(255 * Math.min(1, img[i + 3] * (isHair(x, y, iw, ih) ? scale : 1)));
    }
    writeFileSync(path.join(tmp, `${layer}-${level}.raw`), data);
  });
}

if (what === 'layers') for (const layer of process.argv.slice(3).map(Number)) layerFiles(cast.people[layer], layer);
if (what === 'tex' || what === 'all') {
  mkdirSync(tmp, { recursive: true });
  const jobs = 6, all = cast.people.map((_, i) => i);
  await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise((done, fail) => spawn(process.execPath, [fileURLToPath(import.meta.url), 'layers', ...all.filter((i) => i % jobs === j)], { stdio: 'inherit' }).on('exit', (code) => code ? fail(new Error('layers failed')) : done()))));
  const files = Array.from({ length: LEVELS }, (_, level) => all.map((layer) => path.join(tmp, `${layer}-${level}.raw`)));
  execFileSync(path.join(root, 'tools/pipeline/bin/ktx'), ['create', '--raw', '--format', 'R8G8B8A8_SRGB', '--width', W, '--height', H, '--layers', all.length, '--levels', LEVELS, '--encode', 'basis-lz', '--clevel', process.env.CLEVEL ?? '1', '--qlevel', process.env.QLEVEL ?? '200', ...files.flat(), path.join(out, 'people.ktx2')].map(String), { stdio: 'inherit' });
  rmSync(tmp, { recursive: true });
  console.log('people.ktx2', statSync(path.join(out, 'people.ktx2')).size);
}
