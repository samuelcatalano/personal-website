import { swapAt, scotRange } from './layout.js';
import { visitWeather } from './weather.js';
import { LOOKS, RAIN_LOOKS, RAIN_DULL } from './city-looks.js';
// Per-region DAY look, authored in city-looks.js. Hex colours become sRGB triplets; triplet grade fields blend like colours.
const HEX = ['zen', 'hor', 'cloud', 'light', 'fill'];
const rgb = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const lin = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, HEX.includes(k) ? rgb(v) : v])); // colours to triplets, everything else as authored
const RP = Object.fromEntries(Object.entries(RAIN_LOOKS).map(([region, palette]) => [region, lin(palette)]));
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const COLS = [...HEX, 'gain', 'lift'], NUM = ['sun', 'hemi', 'shadow', 'sunElev', 'nightElev', 'golden', 'lit', 'dark', 'fogNear', 'fogFar', 'cloudOp', 'clouds', 'rim', 'exposure', 'aerial', 'sat', 'contrast', 'gamma', 'vig', 'grain', 'rain', 'cover', 'wet', 'storm', 'fall', 'wind', 'drops'];
const FIELDS = [...NUM, 'rs', 'rl', 'rg'];
// Factory: ranges are computed once; the returned (t) => mood reuses one output object (no per-frame allocation).
export function createMood(stops, { weather = visitWeather, reducedMotion = false, regionSmoothTime = 3.5, looks = LOOKS } = {}) {
  const P = Object.fromEntries(Object.entries(looks).map(([k, m]) => [k, { golden: 0, lit: 0, dark: 0, nightElev: m.sunElev, ...lin(m), rainy: m.rainy && lin(m.rainy) }]));
  const h = 0.3 / (stops.length - 1), sw = swapAt(stops), [g0, g1] = scotRange(stops); // blend = 0.6 stop wide, centred on each boundary
  const prepare = (base, climate, region) => {
    const amount = Math.max(climate.rain > 0 ? climate.cover : 0, Math.max(0, (climate.cover - .5) / .5)), palette = { ...base }, rainy = base.rainy ?? RP[region]; // a look can bring its own rain palette
    for (const k of COLS) if (rainy[k]) palette[k] = base[k].map((v, i) => v + (rainy[k][i] - v) * amount);
    palette.sun = base.sun + ((rainy.sun ?? base.sun * 0.28) - base.sun) * amount;
    if (region === 'sp') palette.shadow = base.shadow * (1 - 0.62 * amount); // under a closed sky the sun has no edge; London and Glasgow keep the gold and the dusk they were approved with
    palette.hemi = base.hemi + ((rainy.hemi ?? base.hemi + 0.25) - base.hemi) * amount;
    // Mild veil under overcast (art direction 2026-11-16): 0.48 cut the fog distances to ~0.58 at full cover, so far rows merged into one grey band.
    palette.fogNear = base.fogNear * (1 - 0.30 * amount); palette.fogFar = base.fogFar * (1 - 0.30 * amount);
    palette.sat = base.sat - RAIN_DULL.sat * amount; palette.contrast = base.contrast - RAIN_DULL.contrast * amount; // overcast flattens the grade
    palette.cloudOp = base.cloudOp + climate.cover * 0.25;
    for (const k of ['rain', 'cover', 'wet', 'storm', 'fall', 'wind', 'drops']) palette[k] = climate[k];
    return palette;
  };
  const weatherMood = {
    entry: prepare(P.entry, weather.entry ?? weather.sp, 'sp'),
    sp: prepare(P.sp, weather.sp, 'sp'),
    lon: prepare(P.lon, weather.lon, 'lon'),
    back: prepare(P.back ?? P.lon, weather.lon, 'lon'), // the return leg; phones have one London
    gla: prepare(P.gla, weather.gla, 'gla'),
  };
  const out = Object.fromEntries([...COLS.map((k) => [k, [0, 0, 0]]), ...NUM.map((k) => [k, 0]), ['rs', 1], ['rl', 0], ['rg', 0]]);
  const eased = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v]));
  let initialized = false;
  return (t, dt = 0) => {
    const g = ss(g0 - h, g0 + h, t) * (1 - ss(g1 - h, g1 + h, t)), sp = (1 - ss(sw - h, sw + h, t)) * (1 - g), l = 1 - g - sp, lon = t > (g0 + g1) / 2 ? weatherMood.back : weatherMood.lon; // swaps mid-Glasgow, where London's weight is zero
    for (const k of COLS) for (let i = 0; i < 3; i++) out[k][i] = weatherMood.sp[k][i] * sp + lon[k][i] * l + weatherMood.gla[k][i] * g;
    for (const k of NUM) out[k] = weatherMood.sp[k] * sp + lon[k] * l + weatherMood.gla[k] * g;
    out.rs = sp; out.rl = l; out.rg = g; // region weights for the sky's cloud layout
    const entry=1-ss(.5/(stops.length-1),1.5/(stops.length-1),t);
    for(const k of COLS)for(let i=0;i<3;i++)out[k][i]+=(weatherMood.entry[k][i]-out[k][i])*entry;
    for(const k of NUM)out[k]+=(weatherMood.entry[k]-out[k])*entry;
    const snap = !initialized || dt <= 0 || reducedMotion;
    const slow = snap ? 1 : 1 - Math.exp(-Math.min(dt, .1) / 3.5), drops = snap ? 1 : 1 - Math.exp(-Math.min(dt, .1) / 1.5), wind = snap ? 1 : 1 - Math.exp(-Math.min(dt, .1) / 2.5);
    const region = snap || regionSmoothTime <= 0 ? 1 : 1 - Math.exp(-Math.min(dt, .1) / regionSmoothTime);
    for (const k of COLS) for (let i = 0; i < 3; i++) eased[k][i] = slow === 1 ? out[k][i] : eased[k][i] + (out[k][i] - eased[k][i]) * slow; // exact on a snap
    for (const k of FIELDS) {
      const amount = k === 'rs' || k === 'rl' || k === 'rg' ? region : k === 'rain' || k === 'storm' ? drops : k === 'wind' || k === 'fall' ? wind : slow;
      eased[k] = amount === 1 ? out[k] : eased[k] + (out[k] - eased[k]) * amount;
    }
    initialized = true;
    return eased;
  };
}
// Where the scene's night is heading. The night theme always wins; in the day theme the journey decides (a look's `dark`),
// unless the visitor switches from night to day inside a dark stretch: that click holds the day until they leave it.
export function createNightGoal() {
  let theme = null, holdDay = false, dark = 0;
  return {
    setTheme(name) { holdDay = theme === 'night' && name === 'day' && dark > 0.5; theme = name; },
    at(journeyDark) {
      dark = journeyDark;
      if (dark < 0.02) holdDay = false;
      return theme === 'night' ? 1 : holdDay ? 0 : dark;
    },
  };
}
