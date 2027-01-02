// The real skyline of London over the roofs of the way back (desktop, stops 13 to 18): BT Tower, 30 St Mary Axe, the Leadenhall Building, the Shard and
// 20 Fenchurch Street, modelled in Blender from published measures and photographs (tools/landmarks/london-towers). One scale for the five, and the
// order London has from Parliament Hill, looking south as this camera does: the Gherkin, Leadenhall, 20 Fenchurch Street, the Shard far behind them, the
// BT Tower nearer and to the west, Wembley beyond it. Only the gaps are wider than in life. ?fx=-towers brings back the five generic towers.
import * as THREE from 'three';
import { loadGlb } from './glb-loader.js';
import { REALISM } from './textures.js';
import { fxOn } from './fx.js';

export const TOWERS = REALISM && fxOn('towers');
const V = 2, SCALE = 0.23; // bump V when the GLBs are rebuilt; the camera sees some 75 m up at the back, which is what sets the scale
const SITES = { gherkin: [591, -187, 0.3], leadenhall: [632, -206, 2.33], fenchurch: [674, -227, 1.02], shard: [700, -454, 0.5], bt: [815, -138, 0] }; // x, z, turn: four in frame from stop 13 to 18, none covering another (stop 14 looks down, and they run out of the top)
// Five generic towers of 47 to 58 m stood here, between the road and the skyline: the lots keep their footprint and take mansion blocks. The sixth, a block
// of 30 m, hid 20 Fenchurch Street at stop 18 but for its roof, and the two read as one building.
const LOW = new Set(['block-612--80', 'block-674--80', 'block-690--80', 'block-704--80', 'block-721--93', 'wembley-side--48--68']);
export const openTheView = (plots) => (TOWERS ? plots.map((p) => (LOW.has(p.id) ? { ...p, kind: 'midrise', height: 17.5 } : p)) : plots);

export async function loadLondonTowers({ isDisposed, track, env }) {
  const group = new THREE.Group(); group.name = 'london-towers';
  await Promise.all(Object.entries(SITES).map(async ([name, [x, z, turn]]) => {
    const root = await loadGlb(new URL(`../../assets/processed/landmarks/london/${name}.glb?v=${V}`, import.meta.url).href).catch(() => null); // without it that site stays empty: nothing else depends on it
    if (!root || isDisposed()) return;
    root.name = 'london-' + name; root.position.set(x, 0, z); root.rotation.y = turn; root.scale.setScalar(SCALE);
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material; for (const t of [m.map, m.emissiveMap, m.roughnessMap]) if (t) t.anisotropy = 8;
      m.emissive.set(0); Object.assign(m.userData, { glow: true, glowColor: new THREE.Color(1, 1, 1), glowK: 1.15 }); track(m); // the emissive picture holds the lit rooms, the screen and the red lamps
      env.register(m, { k: 0.9 });
    });
    group.add(root);
  }));
  return isDisposed() ? null : group;
}
