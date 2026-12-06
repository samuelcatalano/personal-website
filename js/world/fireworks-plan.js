// The fireworks show over Wembley as plain numbers, so Node tests can check it without three.js (fireworks.js draws it).
export const PALETTE = [[0.1, 0.85, 0.3], [1, 0.1, 0.08], [1, 0.66, 0.08], [1, 0.95, 0.86]]; // Brazil green, route red, LED amber, white (deep: tone mapping pales them)
export const MAX_BURSTS = 12; // shader uniform slots
export const SHOW = 8; // seconds: no burst starts later than this
export const RISE = 0.9; // seconds a rocket climbs before its burst

// The show's rhythm: one entry per burst, at most MAX_BURSTS, sorted by t.
//   t:     seconds after the start, 0..SHOW (the rocket leaves RISE seconds earlier, so the first t should be >= RISE)
//   x:     -1..1 across the stadium (left to right on screen)
//   y:     0..1 up the height band above the arch
//   color: index into PALETTE
// rand() returns 0..1 (Math.random at runtime, a seeded one in tests).
// Three acts: the career's colours one at a time (Brazil green, route red, LED amber) from alternating sides, a looser
// middle, then a white-and-amber finale bunched near the end. The first sparks are still in the air when the return
// ticket's thumbnail is taken (1.8 s after arrival).
export function burstPlan(rand = Math.random) {
  const j = (k) => (rand() - 0.5) * k, plan = []; // jitter of total width k
  for (const [t, x, color] of [[1, -0.6, 0], [2.1, 0.6, 1], [3.2, 0, 2]]) plan.push({ t: t + j(0.2), x: x + j(0.2), y: 0.35 + rand() * 0.3, color });
  for (let i = 0; i < 3; i++) plan.push({ t: 4.3 + i * 0.6 + j(0.2), x: j(1.6), y: 0.2 + rand() * 0.6, color: Math.floor(rand() * 3) });
  for (let i = 0; i < 4; i++) plan.push({ t: 6.9 + i * 0.3 + j(0.1), x: (i % 2 ? 1 : -1) * (0.2 + rand() * 0.7), y: 0.5 + rand() * 0.5, color: i % 2 ? 3 : 2 });
  return plan.sort((a, b) => a.t - b.t);
}
