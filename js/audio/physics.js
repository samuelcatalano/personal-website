// The sound's physics and score as plain numbers: drivetrains, Doppler, change ringing, sirens, speech rhythm and the
// leitmotif. No Web Audio here: tests/audio-physics.test.mjs runs it in node, the voices in ./voices turn it into sound.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Drivetrains. fire = combustion pulses per second (rpm / 60 × cylinders / 2 for a four-stroke): the engine's fundamental.
// down × the widest ratio step stays under upLo, so a gear change never lands where it would change back (no hunting).
export const MINI = { name: 'mini', cyl: 4, r: 0.29, final: 3.9, ratios: [3.3, 2.1, 1.45, 1.1, 0.88], idle: 850, upLo: 2600, upHi: 5600, down: 1500, red: 6800, top: 45 };
export const BUS = { name: 'bus', cyl: 6, r: 0.5, final: 5.4, ratios: [3.5, 1.95, 1.35, 1.0, 0.76], idle: 600, upLo: 1500, upHi: 2100, down: 800, red: 2400, top: 30 };
// speed m/s, accel m/s², gear the one engaged last time. Harder acceleration holds each gear longer, as a driver would.
export function drivetrain(spec, speed, accel = 0, gear = 0) {
  const v = clamp(speed, 0, spec.top), load = v < 0.3 ? 0.1 : clamp(0.4 + accel / 3, 0.15, 1);
  const rpmAt = (g) => (v / (2 * Math.PI * spec.r)) * 60 * spec.ratios[g] * spec.final, up = spec.upLo + (spec.upHi - spec.upLo) * load;
  let g = clamp(gear | 0, 0, spec.ratios.length - 1);
  while (g < spec.ratios.length - 1 && rpmAt(g) > up) g++;
  while (g > 0 && rpmAt(g) < spec.down) g--;
  const rpm = clamp(rpmAt(g), spec.idle, spec.red);
  return { rpm, gear: g, load, fire: (rpm / 60) * (spec.cyl / 2) };
}

// Pitch factor heard from a source at `src` moving with `vel` (m/s), by a still listener at `lis`.
export function doppler(src, vel, lis, c = 343) {
  const d = lis.map((v, i) => v - src[i]), len = Math.hypot(...d) || 1;
  const toward = (vel[0] * d[0] + vel[1] * d[1] + vel[2] * d[2]) / len;
  return c / (c - clamp(toward, -0.5 * c, 0.5 * c));
}

// English change ringing: the plain hunt on n bells, rounds to rounds (2n changes; neighbours swap, alternately from the
// first and the second place).
export function plainHunt(n) {
  let row = Array.from({ length: n }, (_, i) => i + 1);
  const rows = [row];
  for (let k = 0; k < 2 * n; k++) {
    row = [...row];
    for (let i = k % 2; i + 1 < n; i += 2) [row[i], row[i + 1]] = [row[i + 1], row[i]];
    rows.push(row);
  }
  return rows;
}

// Siren pitch (Hz) t seconds in: the British two-tone, or the Brazilian wail that rises and falls.
export const siren = (kind, t) => (kind === 'uk' ? (t % 1.3 < 0.65 ? 940 : 760) : 600 + 800 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 2.4)));

// Indistinct speech: a phrase of syllables, each a vowel's two formants on a falling pitch line. Portuguese is syllable-timed
// and quick; English stress-timed, with longer stressed syllables. f0: the talker's voice (Hz).
const VOWELS = { pt: [[750, 1250], [480, 1850], [300, 2250], [480, 880], [330, 800], [600, 1750], [600, 950]], en: [[500, 1500], [500, 1500], [750, 1250], [300, 2250], [600, 1750], [480, 880], [330, 800]] };
export function phrase(lang, rand, f0) {
  const n = 4 + Math.floor(rand() * 9), out = [];
  let t = 0;
  for (let k = 0; k < n; k++) {
    const stressed = lang === 'en' && rand() < 0.35, dur = lang === 'pt' ? 0.13 + 0.07 * rand() : stressed ? 0.24 + 0.08 * rand() : 0.15 + 0.07 * rand();
    const [f1, f2] = VOWELS[lang][Math.floor(rand() * VOWELS[lang].length)];
    out.push({ t, dur, f1, f2, f0: f0 * (1.1 - (0.25 * k) / n) * (1 + 0.08 * (rand() - 0.5)) * (stressed ? 1.08 : 1), v: stressed ? 1 : 0.7 + 0.2 * rand() });
    t += dur + 0.015 + (rand() < 0.15 ? 0.08 : 0); // now and then a short break between words
  }
  return out;
}

// The leitmotif: one 16-bar tune in D (A section, then B) at 100 bpm that the whole journey shares. São Paulo plays it as
// bossa nova, London on electric piano, Glasgow in D Dorian (toMode). melody: [bar, beat, midi, beats].
export const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);
const DORIAN = { 6: -1, 1: -1, 3: -1, 8: -1 }; // F# > F, C# > C, D# > D, G# > G
export const toMode = (m) => m + (DORIAN[((m % 12) + 12) % 12] ?? 0);
export const SCORE = {
  bpm: 100, bars: 16,
  melody: [
    [0, 0, 66, 1], [0, 1, 69, 1.5], [0, 2.5, 71, 0.5], [0, 3, 69, 1], [1, 0, 66, 1], [1, 1, 64, 1], [1, 2, 62, 2],
    [2, 0, 67, 1], [2, 1, 71, 1.5], [2, 2.5, 73, 0.5], [2, 3, 71, 1], [3, 0, 67, 1], [3, 1, 66, 1], [3, 2, 64, 2],
    [4, 0, 69, 1], [4, 1, 73, 1.5], [4, 2.5, 74, 0.5], [4, 3, 73, 1], [5, 0, 71, 1], [5, 1, 69, 1], [5, 2, 75, 2],
    [6, 0, 71, 1], [6, 1, 67, 1], [6, 2, 69, 1], [6, 3, 73, 1], [7, 0, 74, 4],
    [8, 0, 71, 2], [8, 2, 74, 2], [9, 0, 74, 2], [9, 2, 70, 2], [10, 0, 69, 3], [10, 3, 68, 1], [11, 0, 69, 1], [11, 1, 71, 1], [11, 2, 72, 2],
    [12, 0, 71, 3], [12, 3, 67, 1], [13, 0, 69, 2], [13, 2, 73, 2], [14, 0, 74, 1], [14, 1, 73, 1], [14, 2, 71, 1], [14, 3, 69, 1], [15, 0, 69, 4],
  ],
  // [bar, beat, bass root, voicing]: Dmaj9 Em9 A13 F#m9 B13 ... Gmaj9 Gm6 B7b9 A7sus
  changes: [
    [0, 0, 38, [54, 57, 61, 64]], [2, 0, 40, [55, 59, 62, 66]], [3, 0, 45, [55, 59, 61, 66]], [4, 0, 42, [57, 61, 64, 68]], [5, 0, 47, [57, 61, 63, 68]],
    [6, 0, 40, [55, 59, 62, 66]], [6, 2, 45, [55, 59, 61, 66]], [7, 0, 38, [54, 57, 61, 64]],
    [8, 0, 43, [54, 57, 59, 62]], [9, 0, 43, [55, 58, 62, 64]], [10, 0, 42, [57, 61, 64, 68]], [11, 0, 47, [57, 60, 63, 66]],
    [12, 0, 40, [55, 59, 62, 66]], [13, 0, 45, [55, 59, 61, 66]], [14, 0, 38, [54, 57, 61, 64]], [15, 0, 45, [55, 59, 62, 64]],
  ],
};
const changeAt = (bar, beat) => { const at = (bar % SCORE.bars) * 4 + beat; return SCORE.changes.filter(([b, k]) => b * 4 + k <= at).at(-1); };
export const CHORD_AT = (region, bar, beat) => { const notes = changeAt(bar, beat)[3]; return region === 'gla' ? notes.map(toMode) : notes; };
export const ROOT_AT = (region, bar, beat) => { const r = changeAt(bar, beat)[2]; return region === 'gla' ? toMode(r) : r; };
