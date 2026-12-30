# Tower Bridge

## Desktop model: the owner's photographs — 2026-12-30

```bash
blender -b --python tools/landmarks/towerbridge/build_hd.py   # about 30 s -> assets/models/source/towerbridge/towerbridge.hd.raw.glb (git-ignored)
bash tools/pipeline/landmark.sh "$PWD/assets/models/source/towerbridge/towerbridge.hd.raw.glb" "$PWD/assets/processed/landmarks/towerbridge.hd.glb" 255
```

Then raise the desktop number of `GLB_V` in `js/world/towerbridge-asset.js`. Phones keep `towerbridge.lod0.glb`; everything below this section is about that model and `build_towerbridge.py`.

The owner sent four photographs. `faces.py` measures the bridge on them, in real metres with the road at 0; the scale (`K` 0.40), the place and the height of the crown (65.2 m) are the ones the site already had.

- **What was wrong before:** turrets as tall as the main roof (57.6 m, not 63), walkways too high (32.1, not 38), shore gateways like towers (22 m, not 31), piers like boxes, no gables, orange stone.
- **Method** (`../relief.py`, shared with the Big Ben): each wall is carved in full, windows, balconies, tracery, battlements, and photographed square-on into one atlas; `build_hd.py` dresses a light model with it, 10,730 triangles. Two draw calls: the atlas and the city's own asphalt.
- **Night:** lamps stand on the piers, the friezes, the balconies and behind the parapets, and Cycles bakes the light they throw on the stone. Chains, deck and walkways carry white lines, the passages blue ribs, after the fourth photograph.
- **Not as in London:** the side spans are 23 m instead of 82, because the site's river is narrow, so the chains hang steeper. The piers are 42 m long instead of 56, because they stand on the quays. A rail closes each shore gateway, where the approach road would go on.
- **Roofs stay green**, the owner's wish of 2026-11-14, but greyer: his exact swatch then (`#64a28c`) gave way to the tone of the photographs, which he approved. To go back: `slate` and `seam` in `faces.py`.
- Not modelled: the lifted bascules and the ship of the first photograph, the glass pavilion on the pier.

`tests/towerbridge-asset.browser.py` holds the outline to the photographs.

# The earlier model (phones)

## Passage floor — 2026-11-13

The road now runs through both main-tower passages and through the shore-abutment passages: the carriageway is the passage floor at y = 0 (the side span now runs to the far abutment face). The pier top sits 0.3 m under the road (it had been the pale floor showing through each arch), and the road-level sill of each portal is no longer emitted (it z-fought with the carriageway). Export: LOD0 **14,440 triangles / 946,248 bytes**, LOD1 **4,064 triangles / 295,644 bytes**. The side-span road stops 0.05 m inside the far abutment face, so its end does not z-fight the stone. Runtime cache version 15.

## Carriageway portals — 2026-11-12

Both main towers and both shore towers now have open stone barrel-vault passages. Front and back half-vaults meet at each tower centre; the road openings stay actual holes at both LODs. This replaces the flat dark backing panels without adding materials or textures. Current export: LOD0 **14,072 triangles / 919,556 bytes**, LOD1 **4,000 triangles / 296,696 bytes**, four material primitives each. Bounds, road height, spans, piers, lights and foam anchors remain fixed. Runtime cache version 12. Older figures below describe preceding model snapshots.


Procedural Blender build; no external meshes, textures or baked lighting.

```bash
blender -b --python tools/landmarks/towerbridge/build_towerbridge.py
blender -b --python tools/landmarks/towerbridge/render_views.py [-- night]
```

The builder writes `assets/processed/landmarks/towerbridge.lod{0,1}.glb` directly. Each LOD is one mesh with one primitive per material:

- `TowerBridgeAtlas`: vertex-colour PBR for the steel (teal), slate and green-grey copper roofs, trim, and the deck.
- `TowerBridgeLights`: windows, walkway glazing, lamp heads, gilt tips, and light strips (roof, under the walkway, footway and carriageway edges, parapet outline). Glows at night.
- `TowerBridgeFloodLow`: piers and tower stone below 15 m above road, floodlit at night.
- `TowerBridgeFloodHigh`: upper tower stone, floodlit more weakly.

The stone is warm beige (day) and the steel is teal-blue, taken from the reference photographs. The loader marks the three light materials with `glow`; `sky.update` drives their emissive by night. The old procedural light strips and wash sit on the old geometry, so they are hidden while the GLB is active.

Scale: the bridge is authored in real metres (road level = 0) from the 1900 elevation and the official dimensions (towers about 63 m above road, walkways about 38 m above road, 61 m central span). `V()` applies one factor, K = 0.40, so every part keeps the same proportions. The result fits the frozen envelope of `createTowerBridge`: origin at the river centreline, x across the carriageway, z along the crossing, Y up. Towers stand at z = ±14.6, the carriageway top is at y = 5.2, and the walkway floor is at y ≈ 20.4.

Bounds: x ±3.92, z ±17.36, y −0.8..30.68. The loader's envelope is x ±4.1, z ±17.6, y −1..35.3. Approach spans beyond the envelope are not modelled, so the suspension cables are not in the GLB and are not lit at night.

Features: four corner turrets with pinnacles per tower, a pitched roof, Gothic lancets, a carriageway portal on the road faces, two glazed blue walkways, and two bascule leaves with a centre seam, hinge shafts, footways, rails and lamps (LOD0 only).

Validated export: LOD0 14,144 triangles / 925,316 bytes; LOD1 3,792 triangles / 287,964 bytes; 4 primitives per LOD (one per material), so 4 draw calls. Modelled from the owner's reference photographs: round corner turrets with banded stone spires and crosses, three-light mullioned windows with sills and hoods, balconies, round portals with archivolts, tall roofs in the same stone as the towers (owner request) with gilt cresting and dormers, stepped battered piers, side spans with teal/white lattice chains and hangers, shore abutment towers, a mid-span crest pavilion and two flags (a Union Jack built on the official 60x30 grid from clipped coloured polygons, and St George's cross). The owner released the old frozen envelope on 2026-11-07, so the extent is now x +-4.95, z +-29.4, top ~31.3 (scene metres), and the budgets are 16,000 / 6,000 triangles. The builder reimports both files and checks bounds, budgets, finite unit normals, colour variation, indices and that no texture is embedded.

The browser test checks that both LODs load, that the atlas is opaque vertex-colour PBR without maps, that the light and floodlit materials glow without maps, the envelope, the triangle budgets, the LOD swap, and that the procedural fallback stays untouched when the GLB fails.

References and sources are recorded in `ASSET_SOURCES.md`.

2026-11-12 rendering audit: polygon normal hints now rotate axes without the point translation at `DECK_TOP`. A six-face unit-box self-check runs before each export; portal crown normals are checked after GLB loading. Shape, counts and material buckets remain fixed.


## Owner colour correction — 2026-11-14

Supersedes the earlier stone-coloured main roofs: both tall main-tower roofs and the shore-tower hip roofs now use the owner-provided green swatch: central median sRGB `#64a28c` (100, 162, 140), superseding the initial estimate from the Sé palette. The builder cancels the existing bridge material tint so the resulting base colour matches this swatch before scene lighting/tone mapping. Gold, stone spires, dormers and masonry remain unchanged. No external reference/asset was needed: the requested colour reference already exists in the Sé source.

`TowerBridgeRoad` is a fifth primitive that the loader replaces with the same `blockMaterial(P.road)` used by ordinary roads: shared noise texture, roughness, metalness, and day/night shader. It is excluded from the landmark metal/environment override. Both LODs share that material; the procedural fallback also reuses a cached ordinary-road material and the Sé fallback's roof tint. Cache version is 18.

Triangles/bounds are unchanged: LOD0 14,440 / 947,136 bytes; LOD1 4,064 / 296,564 bytes. Five draw calls instead of four per visible authored LOD; the two GLBs add 1,808 bytes combined. No new texture or render pass. Both Blender export/reimport checks, scoped browser model/colour/LOD/fallback checks and the 264 Node tests passed. Isolated desktop day/night renders confirmed matching adjacent road material and green roofs without GL/shader errors; no full-city performance or mobile rerun for this colour-only adjustment.


### Full-site colour validation

Browser-harness inspection of the existing localhost tab found both `?v=18` models already loaded and effective roof base colour `#64a28c`: the reported mismatch was not stale GLBs. The full-world upgrade forced `metal: 1` on the shared roof/architecture atlas, unlike the isolated colour fixture. It now preserves the authored 0.08 metalness for that atlas while retaining environment maps and the existing gilt/light treatment; the asphalt remains excluded. A regression applies the environment-registration step before asserting that the authored atlas finish survives. Full-scene/compositor A/B confirms the lighter green response with the same geometry, lighting and camera. No new primitive, texture or pass for this fix.

[Full-world/compositor green comparison](../../../docs/evidence/towerbridge-colors/runtime-green-comparison.jpg). A normal reload of the existing localhost tab, with service worker and cache active, confirmed `v=18` GLBs and `envMetal=0.0799999982` on both atlases. Scoped browser checks and all 264 Node tests passed after the correction.
