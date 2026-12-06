// Texture inventory for the AI-upscaling plan (docs/plans/2026-12-05-ai-texture-upscale-plan.md). Dev tool: never deployed.
// node tools/pipeline/texture-inventory.mjs <a.glb> [b.glb ...]   (paths relative to the repo root or absolute)
// One row per embedded texture: size, bytes, material slots, filter, unique-colour count (palette atlases have few) and a flag
// for textures AI upscaling would damage (tiny, nearest-filtered, palette). GPU bytes assume RGBA8 + mips for PNG/JPEG/WebP and
// ~1 byte/px + mips for KTX2 (transcoded to BC7/ASTC); both are estimates.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const SLOTS = ['baseColorTexture', 'normalTexture', 'metallicRoughnessTexture', 'emissiveTexture', 'occlusionTexture'];
const rows = [];
for (const arg of process.argv.slice(2)) {
  const file = resolve(ROOT, arg), doc = await io.read(file), root = doc.getRoot();
  const slots = new Map(), nearest = new Set();
  for (const m of root.listMaterials()) for (const s of SLOTS) {
    const get = `get${s[0].toUpperCase()}${s.slice(1)}`, info = `${get}Info`, t = m[get]?.();
    if (!t) continue;
    (slots.get(t) ?? slots.set(t, new Set()).get(t)).add(s.replace('Texture', ''));
    if (m[info]?.()?.getMagFilter() === 9728) nearest.add(t); // NEAREST
  }
  for (const t of root.listTextures()) {
    const img = t.getImage(), mime = t.getMimeType(), [w, h] = t.getSize() ?? [0, 0];
    let colours = null;
    if (img && mime !== 'image/ktx2') {
      const { data, info } = await sharp(Buffer.from(img)).resize(Math.min(w, 256), null, { kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const seen = new Set(); for (let i = 0; i < data.length; i += info.channels) seen.add(data.readUInt32LE(i)); colours = seen.size;
    }
    const gpu = Math.round(w * h * (mime === 'image/ktx2' ? 1 : 4) * 4 / 3);
    const risk = [w * h <= 64 * 64 && 'tiny', nearest.has(t) && 'nearest', colours !== null && colours <= 64 && 'palette'].filter(Boolean).join('+') || '-';
    rows.push({ glb: arg.replace(/^.*assets\//, ''), glbKiB: Math.round(statSync(file).size / 1024), tex: t.getName() || t.getURI() || '(unnamed)', mime: mime.replace('image/', ''), size: `${w}x${h}`, kib: Math.round((img?.byteLength ?? 0) / 1024), gpuKiB: Math.round(gpu / 1024), slots: [...(slots.get(t) ?? [])].join('/') || '?', colours: colours ?? '-', risk });
  }
  if (!root.listTextures().length) rows.push({ glb: arg.replace(/^.*assets\//, ''), glbKiB: Math.round(statSync(file).size / 1024), tex: '(no textures)' });
}
console.log(JSON.stringify(rows));
