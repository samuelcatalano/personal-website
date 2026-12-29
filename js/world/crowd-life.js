// Who each person is: body, size, clothes and way of walking. Pure data, decided once from the person's number, so the same
// person always looks and moves the same, on every visit and every time they come back into view.
export function random(seed) { // mulberry32
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Street colours by garment; null keeps the cloth as photographed. Repeats weigh the draw.
const _ = null;
export const DYES = {
  tee: ['#dcd8cd', '#3d5688', '#96383d', '#4f7f63', '#c29a45', '#86abd0', '#5a5e66', '#b9684c', '#8f82ad', '#cf9aa5', '#d8bd76', _, _],
  knit: ['#cfc2a6', '#823745', '#435680', '#5f7f66', '#a8754a', '#9aa0a8', '#9b839a', '#5a5e68', '#d3c29a', _],
  leather: ['#4a3b34', '#644331', '#6c3034', '#46505a', '#7c6350', _],
  coat: ['#a5835a', '#40507a', '#5f656c', '#77394a', '#66785e', '#b9ab8f', '#83423b', _],
  dress: ['#6d3144', '#2f4470', '#3f5f52', '#55555e', '#76543f', '#574873', '#84393a', _],
  dark: ['#3c4350', '#48506a', '#544c44', '#6a6e74', '#3a5560', _],
  blouse: ['#94425a', '#578a83', '#b0b0b6', '#b0705f', '#c5b4c5', '#dfd9cc', _],
  suit: ['#38415e', '#555b66', '#6a5a4c', '#454850', '#7a7f88', _],
  tweed: ['#7d7160', '#58637a', '#71624c', _, _],
  vest: ['#8f8c62', '#3f5474', '#84523c', _],
  shirt: ['#e6e4de', '#9dbbdc', '#cdbccd', '#86a08e', '#56699a', '#cc8f86', _],
  track: ['#3360a8', '#4a4e56', '#3f7c5e', '#983639', '#8f959c', '#c29845', _],
  denim: ['#4c6a94', '#3a4c68', '#7f9cc0', _, _],
  hoodie: ['#7c828c', '#3f5280', '#7d5150', '#66806a', '#aaa296', '#a9754a', _],
  plaid: ['#93393a', '#3f6694', '#448058', '#a88842', _],
  jeans: ['#4e6f99', '#3b5276', '#7596ba', '#3a424e', '#82878e', _, _],
  chino: ['#ab9a72', '#66674f', '#87715a', '#525a6a', '#bcae90', _],
  skirt: ['#3f5478', '#474b56', '#8f4c4c', '#9c8a68', _],
};
const channel = (v) => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
// A dye as the shader wants it: linear colour divided by the cloth's own lightness, and 1; or all zero to leave the cloth alone.
export function dyeFor(hex, light) {
  if (!hex || !light) return [0, 0, 0, 0];
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, n >> 8 & 255, n & 255].map((v) => channel(v) / light).concat(1);
}

// The walks that suit each kind of person, with how often they are drawn. Children walk with the adult capture on shorter legs.
export const WALKS = {
  woman: { f_walk_stroll_01: 1, f_walk_slow_01: 1, f_walk_slow_02: 1, f_walk_neutral_03: 1, 'f_walk_self-assured': .8, f_walk_neutral_01: 1, f_walk_neutral_04: 1, f_walk_neutral_02: 1, f_walk_fast_01: .7 },
  man: { m_walk_stroll_02: .7, m_walk_stroll_01: 1, m_walk_slow_01: 1, m_walk_slow_02: 1, m_walk_neutral_01: 1, m_walk_cool_01: .6, m_walk_neutral_02: 1, m_walk_neutral_03: 1, m_walk_fast_01: .7 },
};
export const IDLES = { woman: ['f_idle_neutral_01', 'f_idle_neutral_03', 'f_idle_waiting_01'], man: ['m_idle_neutral_01', 'm_idle_neutral_03', 'm_idle_waiting_01'] };
// What a body can do besides walking: a whole posture, or a layer for one arm on top of whatever the rest is doing.
export const PARTS = {
  woman: { talk: ['f_gestic_talk_neutral_01'], listen: ['f_gestic_listen_neutral_01'], laugh: ['f_gestic_laugh_low'], wait: ['f_idle_waiting_01', 'f_idle_look_around_01', 'f_idle_neutral_03'], photo: ['f_take_picture'],
    sit: ['f_sit_chair_idle_neutral_01', 'f_sit_chair_idle_relaxed_01'], wave: ['f_wave_01'], text: ['f_cell_phone_textmessage'], call: ['m_cell_phone_talk_01'], cup: ['f_drink_idle'], bag: ['f_hold_bag_idle_01'], umbrella: ['f_umbrella_idle_01'] },
  man: { talk: ['m_gestic_talk_neutral_01', 'm_gestic_talk_relaxed_01'], listen: ['m_gestic_listen_neutral_01'], laugh: ['m_gestic_listen_neutral_01'], wait: ['m_idle_waiting_01', 'm_idle_look_around_01', 'm_idle_neutral_03'], photo: ['m_take_picture'],
    sit: ['m_sit_chair_idle_neutral_01', 'm_sit_chair_idle_relaxed_01'], wave: ['m_wave_01'], text: ['m_cell_phone_textmessage'], call: ['m_cell_phone_talk_01'], cup: ['m_drink_idle'], bag: ['f_hold_bag_idle_01'], umbrella: ['m_umbrella_idle_01'] },
};
// What a walking adult has in the right hand: [thing, share]. The rest walk with both arms free. Children carry nothing.
export const CARRY = [['text', .05], ['call', .05], ['bag', .13], ['cup', .05]];
const VOICE = { woman: 'woman', girl: 'woman', man: 'man', boy: 'man' };
export const familyOf = (kind) => VOICE[kind];

// Speed at which a clip's planted foot stands still, for a body with this leg length and width scale (m/s).
export const nativeSpeed = (clip, body, scale) => clip.speed * (body.thigh + body.calf) / clip.leg * scale;

// A wave at the bus. It starts once the bus has held their eye for a moment (`keen`) and then always runs to its end, also for somebody who
// walks on: a wave dropped half way looks like pointing at nothing. One wave for as long as the bus keeps their attention (`attending`).
export const WAVE_AFTER = .8;
export const waveClock = (t, attending, keen, dt, seconds) => t < WAVE_AFTER ? (keen ? t + dt : 0) : t < WAVE_AFTER + seconds ? t + dt : attending ? t : 0;
export const waveWeight = (t, seconds) => { const age = t - WAVE_AFTER, k = Math.max(0, Math.min(1, age / .35, (seconds - age) / .35)); return k * k * (3 - 2 * k); };

const carried = (x) => { for (const [thing, share] of CARRY) if ((x -= share) < 0) return thing; return null; };
export const CITIES = ['sao-paulo', 'london', 'glasgow'];
// cityOf(id): 0 São Paulo, 1 London, 2 Glasgow. Each city draws its people with its own weights: shorts in São Paulo, suits in London, coats in Glasgow.
// placeOf(id): where they start, { x, z }; nobody starts out beside their own double.
const APART = 9;
export function castCrowd(plan, people, clips, cityOf = () => 1, placeOf = null, seed = 83) {
  const byKind = {};
  people.forEach((p, i) => (byKind[p.kind] ??= []).push(i));
  const pool = (kind) => byKind[kind] ?? byKind[familyOf(kind)], started = [];
  return plan.map(({ look }, id) => {
    // the plan makes three in ten people children; there are only four children's bodies, so most of those become adults of the same family
    const r = random(seed * 7919 + id * 104729), child = (look.kind === 'boy' || look.kind === 'girl') && r() < .4, models = pool(child ? look.kind : familyOf(look.kind)), weigh = (m) => people[m].city?.[cityOf(id)] ?? 1, family = familyOf(look.kind);
    const here = placeOf?.(id), taken = new Set(here ? started.filter((o) => Math.hypot(o.x - here.x, o.z - here.z) < APART).map((o) => o.model) : []), choice = models.filter((m) => !taken.has(m)), list = choice.length ? choice : models;
    let left = r() * list.reduce((sum, m) => sum + weigh(m), 0), model = list[0];
    for (const m of list) { model = m; if ((left -= weigh(m)) <= 0) break; }
    if (here) started.push({ x: here.x, z: here.z, model });
    const person = people[model], dye = (k) => { const list = DYES[person.wear?.[k]]; return list ? dyeFor(list[r() * list.length | 0], person.light[k]) : [0, 0, 0, 0]; };
    const scale = child ? .84 + .16 * r() : .96 + .08 * r(), width = scale * (.97 + .07 * r()); // near the size they were modelled at; children between 1.2 and 1.43 m
    // the walk whose own speed is nearest to this person's pace, with some spread so neighbours differ
    let walk = null, best = Infinity;
    for (const [name, weight] of Object.entries(WALKS[family])) {
      const clip = clips[name];
      if (!clip) continue;
      const miss = Math.abs(Math.log(look.speed / nativeSpeed(clip, person.body, width))) + .28 * r() / weight;
      if (miss < best) { best = miss; walk = name; }
    }
    const idles = IDLES[family].filter((name) => clips[name]);
    return { id, model, family, child, height: scale, width, walk, idle: idles[r() * idles.length | 0], phase: r(), clock: r() * 40, seed: r(), dyes: [...dye(0), ...dye(1)],
      carry: child ? null : carried(r()), umbrella: !child && r() < .62, tone: r() };
  });
}
