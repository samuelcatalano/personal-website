// Reads assets/npc/people/people.bin (tools/npc/people/pack.mjs): the people's meshes and bind poses, and the captured clips. No three.js.
import { createBody } from './crowd-rig.js';

const MAGIC = 0x44575243; // "CRWD"
export function parsePack(buffer, decoder) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('Not a crowd pack');
  const size = view.getUint32(4, true), header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size))), data = new Uint8Array(buffer, 8 + size);
  const decode = ([at, length], count, stride, mode) => {
    const out = new Uint8Array(count * stride);
    decoder.decodeGltfBuffer(out, count, stride, data.subarray(at, at + length), mode);
    return out.buffer;
  };
  const people = header.people.map((p) => {
    const stream = (name) => decode(p.streams[name], p.vertices, p.streams[name][2], 'ATTRIBUTES');
    return {
      name: p.name, kind: p.kind, height: p.height, vertices: p.vertices, wear: p.wear, light: p.light, city: p.city, body: createBody(p.bind),
      position: new Int16Array(stream('position')), normal: new Int8Array(stream('normal')), uv: new Uint16Array(stream('uv')),
      joints: new Uint8Array(stream('joints')), weights: new Uint8Array(stream('weights')),
      lods: p.lods.map((lod) => new Uint16Array(decode(lod, lod[2], 2, 'TRIANGLES'))),
    };
  });
  const clips = {};
  for (const c of header.clips) {
    clips[c.name] = { name: c.name, frames: c.frames, fps: c.fps, loop: c.loop, speed: c.speed, leg: c.leg, seconds: c.frames / c.fps,
      rot: new Int16Array(decode(c.rot, c.frames, header.tracks * 8, 'ATTRIBUTES')), com: new Int16Array(decode(c.com, c.frames, 8, 'ATTRIBUTES')) };
  }
  return { people, clips, scale: header.scale, bones: header.bones, parents: header.parents };
}
