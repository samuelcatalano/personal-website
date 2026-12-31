# Aircraft of the flyover

## Desktop: British Airways A350-1000, in code (2026-12-31)

`js/world/airliner.js` is the shape and `js/world/airliner-livery.js` the paint, both in metres of the real aircraft: `s` aft of the nose, `y` to the right, `h` over the axis of the fuselage. `?fx=-plane` shows the A330 below.

How it was measured, on the photographs listed in `ASSET_SOURCES.md`:

- **Side:** the Tokyo photograph is nearly a true elevation. Scaled by the length Airbus gives, 73.78 m, its body is 6.07 m high, close to the published width of 5.96 m. Outline, doors, windows, blue line, ribbon, fin and engine were read off a metre grid over it.
- **Plan:** the photograph from below gives a camera (seven known points, 1.8 px of error). Each pair of left and right points then gives place, span and height: leading edge swept 34.7 degrees, trailing edge breaking at 10.8 m, engines at 10.5 m, tips 3 m above the end of the slats. The bend was taken a little lower than in that climb.
- **Letters and ribbon:** from the close-up of the nose; the letters are our own drawing.

The body is painted flat from each side, as in a side view, so a place read on a photograph is the place to draw. The scene keeps the length of 40 m, so the flight needed no change.

## Phones and fallback: A330

Original geometry, no third-party mesh or texture.

| | |
|---|---|
| Generator | `build_a330.py` (`blender -b --factory-startup -P build_a330.py -- a330-original-poc.glb`) |
| Approved POC (immutable) | `a330-original-poc.glb` |
| Production asset | `assets/vehicles/a330.glb` (rebuilt from `build_a330.py`: POC plus cabin windows as single flat quads lifted 6 cm on a level line, windscreen lowered onto the nose slope) |
| Runtime loader | `js/world/vehicle-assets.js` → `loadVehicleAsset('a330')`; `scene.js` swaps the procedural A330 body for it, keeping `nav`/`strobe`; the procedural model stays if loading fails |
| Axes / origin / scale | three.js forward +X, up +Y, right wing +Z; origin at fuselage centre; 40.1 m long, 38.2 m span, scene units = metres, runtime scale 1 |
| Geometry | 14,608 tris, 8,476 verts, 6 objects (12 glTF primitives), 6 materials, 0 textures, 312 KB |
| Shadows / culling / LOD | no shadow-map casting (ground blob shadow as before); standard frustum culling, bounds verified; no LOD (single instance, visible only around the first UK stop) |

In-scene A/B at the flyover (stop 6.75, procedural vs GLB, 3 runs each, `rendering-budget.md` contract): desktop high calls ~575→~588 (+2.4%), tris 1,058k→1,081k (+2.2%), p95 within run noise (8.8–9.2 ms both); mobile medium calls ~165→~170, tris 244k→256k (+4.8%), p95 9.0–9.1 → 8.9–9.0 ms. Zero console errors.

Known limits: night readability relies on scene ambient (no emissive cabin windows, by design); nav-light positions come from the procedural model (≤0.4 m from the GLB wingtips).
