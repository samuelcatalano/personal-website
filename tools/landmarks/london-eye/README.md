# London Eye

## Desktop: in code, from photographs (2026-12-31)

`js/world/london-eye.js`; `?fx=-eye` shows the wheel below. One metre there is 3.9 of the real ones. The photographs are listed in `ASSET_SOURCES.md`.

- **Radii:** the 32 capsules of the face-on photograph are the ruler: chords between neighbours give 1,622 px for their centres, 1,546 for the near rail and 1,376 for the inner tube. Two ellipses fitted to the river photograph agree (tube 0.91 of the rail). With the capsules where they already were: 16.5, 15.4 and 14.05, and the same outline, 17.03 m.
- **Width:** 8.5 real metres from rail to rail, from the river photograph and from the one across the hub.
- **Truss:** 64 cable lugs on the inner tube; from each, two bars to each rail, half a step either way; a tie and a cross between the rails in every bay.
- **Cables:** 64 spokes, to one flange and the other in turn, and 16 that cross in pairs along the turn.
- **Hub, arm, legs:** drum 9 m long and 3.7 across; arm 12 m; the legs are thickest half way. Their feet stay where the earlier ones were, so the lean is the one that fits them, not a measured one.
- **Shortened:** the stays land in the lawn 11.7 m behind the wheel. The real ones go further, where the plaza is here.

## Phones and fallback: source asset

Run from the repository root with `blender -b --python tools/landmarks/london-eye/build_london_eye.py`. The script reproducibly writes this directory's `london-eye.blend` and the two `assets/processed/landmarks/london-eye.lod*.glb` files, then imports each GLB back into Blender and checks node names, orientation, bounds, capsule count, materials, triangle count and geometry validity.

The GLBs preserve the runtime pivot contract: `eye-wheel` is centered at its origin in the XY plane, with its axle along +Z; `eye-frame` is separate and rests at local Y=0, with its bearing at Y=18. The radius is 16 game units and the wheel keeps 32 capsules. The local dimensions adapt the [official 120 m diameter / 135 m height reference](https://www.londoneye.com/about-us/history/) to the established scene envelope; geometry is original and procedural.

Each LOD uses six mesh nodes and only `Mass`, `Trim` and `Glass`. No textures, baked lighting, external assets or animation are included. The Blender file stores both LOD collections with suffixes; each GLB exports the required unsuffixed names.

Blender 5.2.3 validation: LOD0 3,576 triangles / 81,828 bytes; LOD1 2,308 triangles / 55,076 bytes. Both imports preserve 32 capsules and six draw calls, with finite normals, zero degenerate or duplicate triangles, and no textures or animation.
