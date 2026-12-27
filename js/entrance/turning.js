// How the clock turns. It keeps its own pace while the city is built, runs on to the current job when the city is ready, and then follows the visitor's hand.
// Time is given, never read: the worker and the tests play the same clock.
import { LEN, REST, X0 } from './clock.js';

// Share of the way from the first job to the current one after `u` usual loading times: steady, then slower and slower, never there.
// Not the real percentage: that stands at 0 for five seconds while the page is busy and then runs to 100 in two (measured 2026-12-27).
export const pace = (u) => { const even = u < .12 ? (u * u) / .24 : u - .06; return even < .78 ? even : .78 + .16 * (1 - Math.exp((.78 - even) / .16)); };
const near = (to, from) => to + Math.round((from - to) / LEN) * LEN; // the same place, by the shorter way round
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createTurning({ places, expected, still = false }) { // places: x of every stop. expected: ms a visit usually takes to load. still: no motion
  let mode = 'loading', x = still ? REST : places[0], speed = 0, goal = REST, inked = 0, run = null, began, last, held = false, out = 0;
  const closest = (from) => places.reduce((best, p, i) => (Math.abs(near(p, from) - from) < Math.abs(near(places[best], from) - from) ? i : best), 0);
  const start = (to, ms) => { run = { from: x, to, speed: speed / 1000, ms: still ? 1 : ms }; };
  const take = () => { if (mode === 'arriving') { mode = 'free'; goal = REST; run = null; } return mode === 'free'; }; // the hand wins over the clock's own run
  return {
    ready() { if (mode !== 'loading') return; mode = 'arriving'; start(REST, clamp(((REST - x) / (REST - places[0])) * expected * .85, 700, 2100)); },
    step(n) { if (!take()) return; const i = closest(goal), j = i + n, count = places.length, k = ((j % count) + count) % count; goal = near(places[i], goal) + places[k] - places[i] + Math.floor(j / count) * LEN; },
    go(i) { if (take()) goal = near(places[i], x); },
    grab() { held = take(); },
    drag(dx) { if (held) { x += dx; goal = x; } },
    drop() { if (!held) return; held = false; const to = x + clamp(speed * .12, -90, 90); goal = near(places[closest(to)], to); },
    leave() { if (mode === 'leaving' || mode === 'gone') return; const to = near(REST, x); mode = 'leaving'; held = false; start(to, clamp(Math.abs(to - x) * 2.4, 740, 1000)); },
    at(now) {
      began ??= now; const dt = clamp((now - (last ?? now)) / 1000, 0, .05), before = x; last = now;
      const u = (now - began) / expected, way = places[0] + (REST - places[0]) * pace(u);
      if (mode === 'loading') { if (!still) x = way; inked = way - X0; }
      else if (run) { // one smooth curve: it starts at the speed the clock already has and ends at none
        run.began ??= now; const s = clamp((now - run.began) / run.ms, 0, 1), k = 1 - s;
        x = run.from * (1 + 2 * s) * k * k + run.to * s * s * (3 - 2 * s) + run.speed * run.ms * s * k * k;
        if (mode === 'arriving') inked = Math.max(inked, x - X0 + (LEN - REST + X0) * Math.max(0, s - .55) / .45); else out = s * s * (3 - 2 * s);
        if (s === 1) { x = goal = run.to; speed = 0; run = null; mode = mode === 'arriving' ? 'free' : 'gone'; }
      } else if (mode === 'free' && !held) {
        if (still || (Math.abs(goal - x) < .01 && Math.abs(speed) < .01)) { x = goal; speed = 0; }
        else { speed += (121 * (goal - x) - 22 * speed) * dt; x += speed * dt; } // a spring with no swing
      }
      if (mode === 'loading' || run || held) speed = dt ? (x - before) / dt : speed;
      if (mode !== 'loading' && mode !== 'arriving') inked = still || LEN - inked < 1 ? LEN : inked + (LEN - inked) * (1 - Math.exp(-dt / .11));
      return { x, inked, out, mode, index: closest(x) };
    },
  };
}

// A gesture moves one stop however small it is, and one more for every 100 px pushed on. The inertia of a trackpad, always fading, does not count.
export function createPull() {
  let time = -Infinity, way = 0, size = 0, sum = 0, fading = false;
  return (dy, now) => {
    const pushed = Math.abs(dy), to = Math.sign(dy), was = size; if (!to) return 0;
    const fresh = now - time > 200 || to !== way; time = now; size = pushed;
    if (fresh) { way = to; sum = 0; fading = false; return to; }
    if (pushed < was) fading = true; else if (pushed > was * 1.1 + 1) fading = false; // a tail of equal small steps is still inertia
    if (fading || (sum += pushed) < 100) return 0;
    sum = Math.min(99, sum - 100); return to;
  };
}
