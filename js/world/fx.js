// A/B kill switches for the 2026-12 look features, for measurement and diagnosis: ?fx=-specaa,-bevel turns those features off.
// Read once at load, so a feature is either compiled in or not: nothing changes defines or programs at runtime.
const off = new Set((typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('fx') ?? '')
  .split(',').filter((s) => s.startsWith('-')).map((s) => s.slice(1)));
export const fxOn = (name) => !off.has(name);
export const DESKTOP = !globalThis.matchMedia || globalThis.matchMedia('(min-width: 768px)').matches; // REALISM of textures.js, for the layout modules that run without three.js
