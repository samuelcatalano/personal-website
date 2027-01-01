# 3D city architecture

This file records dated implementation decisions and validation. Its historical freeze, rollout, and approval language does not impose current policy. The current user request sets active scope; no standing visual freeze or rollout approval gate applies.

## Traffic and geometry streaming — 2026-12-31

Two rules of the runtime, each with a browser test:

- No vehicle appears, vanishes or changes its body in the frame. The change happens off screen or under one of the three covered passages returned by `regionPassages` (`layout.js`): the São Paulo to London tunnel and the arch at each end of Scotland. There is no fade. `tests/traffic-appearance.browser.py`.
- On desktop, geometry reaches the GPU ahead of its first draw, about 2 MB a frame (`scene.js`), city blocks first. `city-rollout.js` builds and sends the block that will be seen first, then the nearest, and a block in view keeps its simple set until the detailed one is complete on the GPU. Distances and hysteresis below are unchanged. `tests/geometry-upload.browser.py`.

[Changes, validation and limits](../handoffs/2026-12-31-bug-hunt.md).

## Everyday rain refinement — 2026-11-16

Owner-authorized rain refinements reuse existing rain, wet-ground and river shaders. A shared deterministic gust coordinates drops and water; the main route supplies sampled kerbs for bounded nearest-four pooling. Shelter, clear/dry state, disposal and reduced motion remain. No map, camera, content, dependency or pass changes. [Implementation, validation and limits](../plans/2026-11-16-discreet-rain.md).

## Procedural urban connectivity — 2026-11-15

A pure footprint-aware planner now supplies shared local streets, sidewalks and street-rooted property paths across all four regions. Existing transit geometry remains the backbone; source lot offsets apply before descriptor collection and rendering. Static collision masks, anchored raster union and chunked two-material surfaces keep planning out of the frame loop. The owner authorized the necessary local pocket reorganization while preserving every building identity, dimensions, landmarks and routes. [Implementation, exact moves and validation](../audits/2026-11-15-urban-road-network.md).

## Owner-selected eastern stadium pocket — 2026-11-14

93 appended low-rise plots complete the newly selected area beside Wembley, preserving its footprint/setback, gardens, paths and previous descriptors. Existing regional recipes, materials, batching, quality settings and production camera remain. [Scope, stadium clearance and checks](../audits/2026-11-14-stadium-east-infill.md).

## Owner-cropped remaining edges and bridge pockets — 2026-11-14

147 appended low-rise plots fill the newly owner-selected west/east edges and the two post-bridge pockets. Only the fourteen named inner-pocket lots reopen the old oversized bridge reserve; the actual oriented embankment plus 2 m side/3 m end clearance remains. Previous descriptors, planting, routes, landmarks and the production camera remain. [Exact scope, preservation checks and costs](../audits/2026-11-14-cropped-gaps-completion.md).

## Four-region neighbourhood completion — 2026-11-14

Owner approved the aerial-survey gaps across São Paulo, London, Glasgow flanks and the final/return region. 379 appended real-coordinate lots reuse the existing regional recipes and batching. Existing plots, planting, routes, public spaces, landmarks and camera remain; 41 larger volumes are restricted to the two far foreground rows. [Scope, preservation checks, measured geometry cost and validation](../audits/2026-11-14-neighbourhood-completion.md).

## Owner-marked Glasgow infill — 2026-11-14

Seven appended lots occupy the three screenshot-approved pockets: five two-floor terraces and two three/four-floor residential midrises. Existing regional recipes, batching, materials, routes, planting and prior descriptors remain. Only the two university east-flank lots reopen that reserved buffer, retaining an 8 m footprint gap. The owner subsequently authorized twenty more camera-side plots: ten two-floor terraces and ten three-floor midrises in two rows behind the existing foreground neighbourhood. Prior descriptors, vegetation and the production camera stay fixed. A subsequent explicit west/lower outline authorizes 46 additional low-rise plots, completing those strips. Six narrow bridge-side houses reopen only the old oversized reserve and retain over 2 m from the actual embankment; other circulation guards remain. [Scope, tests and desktop day/night evidence](../audits/2026-11-14-glasgow-marked-infill.md).

## Botanical vegetation integration — 2026-11-14

The original two-material botanical GLB supplies five region-selected families via the real treeRegion callback. Existing spatial chunks, masks, shadow proxies, deterministic placement envelopes and fallback/disposal remain. Two physical levels use130/150m hysteresis; there is no active impostor request. Shared plant geometry/material reaches voxel, understory, hero and swap-plaza consumers; hero plants have a dedicated disposable material/draw. Turf-only shader detail preserves roads/paving/base. [Contract, passing checks and limitations](../audits/2026-11-14-botanical-vegetation.md).

## Wellington and facade finish — 2026-11-14

The original three-mesh Wellington uses verified lossless Meshopt delivery and the existing Three.js decoder, cached source ownership and procedural fallback. Entry trim remains in existing architecture buckets; window contact reuses the room shader. The identity scene root no longer recomposes itself and forces frozen descendants; the explicit world-matrix pass and animated-node propagation remain. No plot, route or runtime quality-setting change. [Validation and limits](../audits/2026-11-14-wellington-facades-performance.md).

## Property character — 2026-11-14

Owner authorized all seven proposed building/house refinements. The pre-merge finish carries stable packed lot metadata through ordinary procedural, legacy, kit and near/far paths. Shared materials use it for wear and coherent room/floor occupancy; bounded detail remains inside existing plots and excludes shared walls. No descriptor, map, route, landmark, principal roof, material bucket or renderer change. [Scoped implementation, costs and checks](../audits/2026-11-14-building-character.md).

## Bridge exit streets — 2026-11-13

Owner selected streets curving behind blocks in London/Glasgow, superseding the trial portals, then extended that concept to Estaiada. Shared centerlines drive merged street geometry and traffic. Two London cottages and four São Paulo source centres were repositioned without changing IDs/counts/envelopes/RNG order. Original bridge profiles, Estaiada's 65 deck stations, main route and bus/boat apertures remain. Existing buckets/materials are reused. [Desktop validation, geometry costs and known inherited test mismatch](../audits/2026-11-13-bridge-exit-streets.md).

## Surveyed infill and rendering correctness — 2026-11-12

Owner authorized further realism, density expansion and rendering-bug fixes. `urban-infill.js` appends 27 explicit real-coordinate lots after existing city/parks generation, reusing regional families and shared near/far batches. Previous lot/tree/prop data remain fixed. Shop roof plant now fits its source height, facade grain uses a world frame, and Tower Bridge face hints use a direction transform. The inherited citywide envelope guard now passes. [Design, costs and scoped validation](../audits/2026-11-12-city-density-rendering.md).

## Bridge finish and landmark portals — 2026-11-12

Owner reopened the two existing road bridges plus Tower Bridge/Sé portal backgrounds. Road bridge finish stays merged into existing buckets, preserving decks, apertures, traffic and clearances. Tower Bridge has true through-vaults in both existing LODs; Sé has raised oak door geometry baked into its existing one-material/three-map atlas. No new light, pass, dependency or route. [Scoped delivery and validation](../audits/2026-11-12-bridges-landmark-portals.md).

## Styled realism and bounded delivery — 2026-11-12

Owner selected livelier stylized realism and authorized strong loading/performance work. Ordinary cells now start with shared far buffers and construct full near detail on demand, one nearest cell per update, retaining hysteresis and 180 m eviction. Authored facade kits register lazy factories; reduced motion drains preparation then idles. Atlas preparation and Meshopt decoding use bounded workers with fallback; independent tree/props loading overlaps. [Implementation, measured comparison and remaining limits](../audits/2026-11-12-styled-realism-performance.md).


## Ordinary building finish — 2026-11-12

Owner approved the full architecture-only finish and explicitly made quality/design the priority over geometry, memory and timing ceilings for this pass. Ordinary lot assembly calls `building-finish.js` before tint/chunk merge; procedural and authored-kit rebuilds retain construction profiles. Production legacy fallback parts become owned mass/trim/glass groups with metric attributes and room coordinates; the explicit `rollout:false` diagnostic keeps its original baseline renderer. Public-realm and landmark materials retain their old atlas/shader path. Existing map, descriptors, adjacency, principal roofs and landmark sightlines remain fixed. [Implementation, tests, measured costs and limits](../audits/2026-11-12-ordinary-building-realism.md).

## Current status — 2026-11-09

The North Star work is recorded as complete; its validation reported 0 coplanar-face pairs and rebuilt the London Eye as a continuous wheel. These are scoped historical validation results, not a current production-readiness declaration. Physical mobile validation and fresh release-gate evidence are not established here. The dated sections below preserve their original results and boundaries; read them as snapshots, not current blockers or authorization unless a later entry says otherwise. Current references: [visual atlas](../audits/full-scene-visual-atlas.md), [North Star plan](../plans/north-star-full-scene-upgrade.md), [rendering budget](rendering-budget.md).

**TOWNHOUSE SYSTEM = ARCHITECTURALLY VALIDATED**

## Historical validation snapshot — 2026-10-21

**At this snapshot: VISUAL GO; FUNCTIONAL NO-GO; PRODUCTION-READY NO.** The North Star validation below later superseded the specific coplanar-face failure.

The original 2026-10-21 final-milestone record withheld the requested production-ready declaration because its coplanar-face regression found 327 fixture pairs and 191 live box-batch pairs. The subsequent North Star record reports 0 pairs; retain the original counts as historical evidence only.

The approved scope at that snapshot included townhouse/terrace, shop/mixed low-rise, midrise, office, tower; citywide rollout and deterministic diversity; hero/public realm, vegetation, lighting/atmosphere; shared glass, water; and modernized Wembley, Big Ben/Parliament and MASP. Its restriction on additional visual work, rollout, optimization or new LOD was later revised by dated owner authorizations below. Its statement that the London Eye remained segmented was superseded by the North Star validation.

**2026-10-29 exception:** the owner approved Asset Pipeline Phase 4. Tree LOD0/LOD1/LOD2 is authorized within the existing planting data and 160 m batches; this does not reopen building LODs, map/layout changes or broader city rollout. Runtime details are recorded in [the asset-pipeline architecture](blender-asset-pipeline.md#phase-4-runtime-slice--2026-10-29).

**2026-10-31 exception:** the owner reopened graphical work for all buildings and houses only. This supersedes the visual-work restriction above for architecture; map/layout, roads, routes, landmark positions/sightlines, vehicles, pedestrians, vegetation, props, global lighting, and mobile remain outside this authorization. The completed refresh is documented below.

Production flow and policies below remain authoritative. Dated boundaries and intermediate NO-GO notes are delivery history. See [final measurements and release-gate snapshot](rendering-budget.md#historical-final-milestone-snapshot--2026-10-21) and [art direction](../art-direction.md).

Known limits from that snapshot: physical mobile was not validated; WebGL/browser scheduling, runtime/GPU and random cloud counts affect observed metrics; submitted triangles include multiple passes, not unique geometry. No physical-VRAM or universal-FPS guarantee. Five smoke shots (main/skyline/Wembley/London/MASP) showed no new visual regression. Its segmented-eye and release-blocker statements were superseded by the later North Star record.

## Career-plaque removal — 2026-11-03

The owner authorized removal of all 11 branded career plaques (PUC/AP/IG/TQ/ME/RA/MM/XD/OLM/OLM/TW) from the 3D scene. No replacement objects are authorized yet. The former anchors remain clearance reservations, preserving surrounding placement. Existing transit/route signage and the accessible HTML career panel, including EN/PT details and decorative initials, remain unchanged.

## Runtime and panel reliability — 2026-11-09

Service-worker revalidation now keeps its event alive through cache writes, and cache failures preserve successful network responses. The CV privacy test requires successful `pdftotext` extraction; CI installs Poppler. Landmark environment and postprocessing resources have idempotent disposal wired into scene teardown, and descending GLSL `smoothstep` calls use ascending bounds with an inverted result. The panel adds factual EN/PT repository descriptions and a summary derived from the latest career stop; same-section rebuilds preserve ordinary-link and credits-button focus.

Validation: 215 Node tests passed; desktop-only panel checks passed at 1280px, and a real Three.js resource check rendered both postprocessing tiers without WebGL errors and verified single disposal of environment/render targets. Commands: `browser-harness < tests/panel-focus.browser.py` and `browser-harness < tests/render-resources.browser.py` (desktop preview required). Menu controls, keyboard shortcuts, intro/loading, camera, CSS and HTML were preserved. No mobile viewport/emulation checks, Lighthouse or new performance benchmark were run; this is a scoped verification, not a global release verdict.

## West-side density pilot — 2026-11-09

The owner authorized three low buildings in the opening outlined in green in their screenshot. The initial survey mislocated this opening; the corrected `hero-west-infill-*` centres are (-389, -16), (-371, -12) and (-355, 0), replacing the initial pilot positions. `blocks.js` appends two 3-floor residential midrises and one 2-floor shop, each 10×9 m and below 10 m high. They reuse the existing regional recipes, rejection masks and architecture batching. The other survey candidates are not implemented.

Focused validation after correction: 28 Node tests passed; browser comparison preserved all 713 previous architecture descriptors and 10,685 non-architecture boxes. The isolated pilot has three chunks, nine meshes and 4,936 geometry triangles; these are not full-frame draw-call or performance measurements. Desktop initial-view capture, including the left-half crop matching the supplied screenshot, and JavaScript error monitoring passed. Tree, pedestrian, park and former-plaque clearances were checked. No full product matrix or frame-time benchmark was run.

The owner then authorized more houses and taller buildings in the same opening. Five 2-floor terraces (7×8 m, 6.4 m high) and two office buildings (12×12 m / 44.8 m high and 10×10 m / 32 m high) are appended as `hero-west-house-*` and `hero-west-tower-*`. The taller pair sits behind the low infill, west of landmark sightlines; original pilot positions are unchanged. No new assets, materials or dependencies are introduced.

Expansion validation: all 205 Node tests passed. Browser comparison preserved the previous 716 lot descriptors, 10,685 scene boxes and 320 tree placements; the city now emits 723 architecture descriptors. The seven new lots clear neighboring lots, parks, walking areas, trees and reserved anchors. The isolated expansion measured four chunks, twelve meshes and 8,352 triangles before asynchronous townhouse-kit replacement. Desktop capture of the marked opening and JavaScript error monitoring passed; frame-time benchmarking and the full desktop/mobile product matrix were not run.

## Subtle city interactions — 2026-11-10

The owner authorized water taps and an occasional pedestrian detail. A click/tap on visible river water now creates a fading 2.4-second ripple in the existing shader, with four reusable uniform slots and no additional geometry or draw passes. The shared picker rejects swipes/cancelled touches, uses canvas-relative coordinates and checks visible city geometry for occlusion. Existing landmark/bus clicks remain available; water takes priority over targets behind its surface.

The existing stationary conversation pairs in the São Paulo–London transition plaza occasionally wave to each other. One four-second greeting runs at a time, with 32–44 seconds between starts; no nearby pair means a two-second retry. The standing-pose generator reuses the adult/child rigs and restores the body after clip creation. Pool reassignment cancels the greeting. Walking paths, crowd placement and assets are unchanged. Both additions suppress animation with reduced motion.

Focused validation: 31 related Node tests; `tests/water-interaction.browser.py`, `tests/water-weather.browser.py` and `tests/npc-idle.browser.py` (normal and reduced motion). The browser checks cover tap bounds/expiry, bounded rapid tapping, swipe/cancel rejection, occlusion, bus click preservation, rendered-pixel changes, shader compilation, adult/child poses, grounding and pool reuse. Real CDP mouse and touch events reached the river at desktop and 375×812 emulation. Local captures: `/tmp/subtle-city-interactions/`. No full regression/product matrix, Lighthouse, physical mobile or frame-time benchmark was run.

## NPC motion refinement — 2026-11-10

The owner reopened the existing NPCs for graphical and especially motion refinement. Simulation and animation now agree when stopping near the bus; measured travel steers the body and cadence; low speeds blend into a grounded standing pose; neutral toe rotation comes from the rig's bind matrices. Existing materials gain differentiated roughness/filtering and contact shadows follow person height. Routes, population/pool sizes, GLB, assets and global lighting are preserved. [NPC motion audit](../audits/2026-11-10-npc-motion.md) records the reproduced defects, 216 passing Node tests, adult/child browser checks and isolated CPU/render-count comparison, including the added CPU cost and validation limits.

The owner subsequently authorized all seven proposed behavior refinements: independent gaze, occasional standing/hand movement, supporting turn steps, three upper-body walking profiles, time-based distant animation, anticipated encounters/companion pace and bounded near-camera foot IK. The new [NPC behavior audit](../audits/2026-11-10-npc-behavior.md) owns their interfaces, limits and validation. The former checkpoint's absence of runtime foot IK is superseded only within this bounded near-camera implementation.

## Source of truth and flow

Existing lot descriptors remain the source of truth: ID, kind, position, footprint and maximum height. Preserve generated map data, routes, landmarks, walking paths and logic. Replace the authorized lot's renderer, never layer duplicate buildings onto it.

```text
plot → deterministic recipe → local geometry → spatial chunk
     → mass / trim / glass → merged batches → shared materials/atlas
     → LOD → culling → render
```

- Two structural recipes and three palettes; deterministic window/emissive variation from local stable hashing. Do not consume the city's global RNG.
- Palette and window variation use vertex colors, aSurface and UVs; no per-building material/texture/uniform clones.
- Calculate architectural exposure using real neighbors **before** chunk partitioning. A chunk boundary does not make a party wall exposed.
- Spatial cells are 32×32. Merge local geometry by rendering policy, preserving positions, normals, UVs, aSurface, colors, indices when present, and computed bounds.
- At most three active renderables per chunk: mass, trim, glass. Keep material and texture identities shared across chunks and the control group.

## LOD and culling

LOD0 preserves the approved visual slice. LOD1 simplifies small trim, sills and profiles while preserving mass, silhouette, roof, facade rhythm, door/window placement, glass and material identity.

Each experimental chunk has three stable meshes and cached LOD0/LOD1 geometry. Switch mesh.geometry before any frame render pass; never rebuild/merge on a switch, clone materials, crossfade or render both levels together. Dispose active and inactive geometries on teardown. Shared materials/maps are not owned by an individual chunk.

Distance is camera-to-chunk **AABB**, not center distance:

| State | Rule |
|---|---|
| Initial | <120 → LOD0; >=120 → LOD1 |
| Outward | LOD0 → LOD1 only at >129 |
| Inward | LOD1 → LOD0 only at <111 |
| 111–129 | Preserve current level |

There is no approved LOD2 or visibility cutoff at 240. Keep standard Three.js frustum culling with frustumCulled=true and valid boundingBox/boundingSphere after merge. Active geometry bounds must be correct; the aggregate chunk AABB serves LOD selection. No custom occlusion/streaming system.

Do not set group.visible=false based on the camera frustum: camera, normal/GTAO and shadow rendering have separate visibility requirements. Use the existing normal/GTAO behavior, including opaque glass participation.

| Bucket | castShadow |
|---|---|
| Mass, including principal roof | true |
| Trim | false |
| Glass | false |

## Validated boundary and ownership

- Original control chunk: block-827--54-0/1/2, origin (820,−81), three houses. Its approved visual/geometry/batching behavior remains the control; it was not converted to the new LOD experiment.
- Chunk A: block-679--80-0..4; X [678,710), Z [−96,−64).
- Chunk B: block-712--80-0..3; X [710,742), Z [−96,−64).
- The nine experimental lots are each 6×9, maximum height12. Two new chunks plus the control make three chunks in this local validated area, not a citywide chunk migration.

Relevant modules: js/world/building-slice.js (recipes, geometry, chunks, LOD/disposal), building-slice-materials.js (shared materials/atlas), building-kit.js (allowlists and integration), real-city.js (assembly wrapper), scene.js (update before rendering and teardown). Existing map generators and post.js remain separate.

Historical designs under docs/superpowers/ preserve previous proposals. They are not instructions to repeat discovery, add five archetypes, download assets or expand the current validated implementation.

## Compatible citywide rollout — 2026-10-21

The user explicitly authorized this rollout after the hero region. The earlier dated rollout boundary above remains historical evidence, not a restriction against this authorization. Future redesigns still need scope approval.

`city-rollout.js` classifies existing descriptors; `building-kit.js` preserves all approved allowlists first, then routes compatible ordinary plots through deterministic recipes and 32×32 cells. Each occupied cell merges mass/trim/glass across compatible archetypes into three stable meshes using the same material identities. Bounds may straddle cell edges. Exposure uses the full source neighborhood. No map, route, landmark, lighting or public-realm layout changes.

- Terrace envelopes 4.8–12m wide, 7–12m deep, 6–16m high reuse townhouse geometry with a fitted 2/3/4-floor recipe. Existing benchmark profiles and buffers remain unchanged. Only these townhouse geometries receive the existing LOD0/1 simplification and AABB hysteresis. Other archetypes retain their approved detail at both cached chunk states.
- Shops use the approved commercial builder where its dimensions fit. Residential midrises normally require at least12m height (see the compact completion below); office at least12m; tower-compatible office/midrise envelopes require at least40m and9.8m width/depth. Special residential flats remain on the legacy renderer; never relabel them as shops to obtain coverage.
- Stable hashes vary shared-atlas vertex tints, opening/window states, office/midrise bays and lobby/base height, and tower chamfer/setbacks. No per-building materials/maps or global RNG consumption.
- The six remaining decorative Paulista towers expose their existing column/crown/antenna envelopes through the existing generator callback and use the same chunk pipeline in `landmarks.js`. The approved hero pair stays separate.
- New groups own only their cached geometries and dispose them once. `scene.js` uses the existing architecture update before all passes; no new renderer/LOD framework. No LOD2.

`createCityBuildings(plots, {rollout:false})` retains the baseline renderer for focused control tests. Production defaults to the compatible rollout. Legacy suites explicitly select that baseline; `tests/citywide.browser.py` verifies the production default, bounds, resources, chunks, determinism and approved controls.

Initial rollout coverage:358 newly converted ordinary plots plus6 existing decorative envelopes;35 previous approved buildings unchanged;92 low residential plots retained. The diversity/completion pass below supersedes these coverage totals.

## Diversity/completion pass — 2026-10-21

Historical intermediate result: this pass alone was VISUAL NO-GO. Subsequent Hero Zone diversity, art/material work and landmark modernization received final user visual approval; see the final freeze above.

- Citywide recipes add eight wall tints, six brick tints, roof/glass tints through existing vertex colors. Townhouses vary 2/3 bays where width permits, entry via the existing recipe, roof pitch and bands. Shops vary canopy/base treatment; their existing seeded bays/entries remain. Midrises vary bays, vertical/horizontal emphasis, base height and rooftop equipment; offices vary grid, spandrel proportion, pier treatment and equipment. Original approved allowlists keep their exact buffers.
- Towers use straight, stepped and asymmetric upper sections. A stable spatial ordering chooses a locally underrepresented family within42m; height/footprint remain fixed. No new archetype, materials or textures.
- Of92 previously generic residential lots: **A25** adapt safely to compact midrise recipes; **C56** use the same compact recipe without sills/floor bands at rear positions z<=−100; **B11** retain countryside/Glasgow identity. Compact recipes support6–12m envelopes, human entrances and reduced upper openings. They are residential, not reclassified shops. Exact preserved descriptors are recorded in the task coverage artifact.
- Coverage is now439 ordinary converted lots +6 decorative =445;35 approved controls remain;11 special generic lots remain. Existing data totals491 descriptors including decorative envelopes.
- Backdrop has no lot descriptors. Four inexpensive mass profiles replace repeated boxes/window boxes, using existing muted palette, instanced box buckets and existing fog. No facade modules, new lights or atmosphere changes.
- Existing parks receive stone paths, planter rims, slatted benches and lamp bases/caps at existing positions. Planting, circulation and the approved hero realm remain unchanged.

At this intermediate stage the Hero Zone frontage remained repetitive. The subsequent local facade pass and final user approval supersede that visual blocker; the backdrop remains deliberately inexpensive.

## Local Hero Zone facade diversity — 2026-10-21

The user authorized variation of the nine existing `SHOP_LOT_IDS` / `SHOP_INTEGRATION_IDS` around the initial-camera plaza. This supersedes their frozen-facade status only; no tower/skyline or citywide change. `heroShopRecipe()` in `shop-slice.js` selects four compositions from stable hash + lot position: broad plaster/stone, narrow vertical brick, commercial canopy/stepped parapet, and corner glazing/inset roof pavilion. Upper and storefront bays, central/lateral entries, window proportions, canopy, base/body surfaces and cornices differ geometrically; shared vertex tints complete the palette. All other shop callers retain the prior recipe.

The existing four merged batches stay at12 renderables,2 materials/4 maps. Nine-lot geometry falls10,906→8,874 triangles. Footprint/height ceilings and party-wall exposure remain intact.476 other architectural mesh fingerprints and the exact initial camera match the task baseline. Visual GO subsequently approved by the user; the facade system is now frozen.

## Architecture visual refresh — 2026-10-31

The owner authorized a complete graphical refresh across building and house families, reopening the architecture-only freeze. Existing plot descriptors, footprints, heights, route/layout, batching, shared materials, culling and LOD remain the source of truth. The initial refresh introduced twelve deterministic visual archetypes, selected from the plot ID and region:

- Townhouse/terrace: brick terrace, side-gable terrace, hip-roof terrace.
- Shop/mixed low-rise: high-street shop, wraparound shop.
- Midrise: stone tenement, banded apartment.
- Office: horizontal office, vertical office.
- Tower: straight, stepped, asymmetric.

Regional tinting covers São Paulo, London, countryside and Glasgow. Existing Blender kits gained restrained facade/roof details within their modules and three semantic buckets. The standalone house generator gained recessed openings, brick ground floors, sills and a roof ridge without changing its callers or seeded random sequence. Backdrop profiles and existing building-landmark materials were extended; Copan received eleven facade fins within its existing bounds. No external assets or dependencies were added.

Current desktop citywide measurement (`tests/citywide.browser.py`): 628 converted lots in 183 chunks; 549 active architecture renderables; 781,928 submitted geometry triangles; 142.35 MiB geometry attributes; 2 shared materials and 4 maps. The historical 2026-10-29 measurement was 794,730 triangles / 144 MiB, but it is not a same-commit baseline, so the difference is not attributed to this refresh. The five kit GLBs themselves increased by 896 triangles (+6.1%) and 96,000 bytes, with material/module counts unchanged. Frame time was not measured.

Targeted family tests, citywide bounds/resources/determinism, desktop console smoke and one six-view capture pass at stops 5, 9.5 and 11 (day/night) passed. Captures are machine-local under `/tmp/architecture-final/`. Physical GPU timing, mobile, rain variants, the full regression suite and individual facade close-ups were not checked; no production-readiness claim is implied.

## Architectural variety and infill — 2026-10-31

The catalog now has 24 geometry-backed profiles: the twelve existing styles plus twelve regional compositions. The city gained 24 separated urban lots and eight low rural rear-row homes. Placement uses the existing plot callback, regional rollout and shared mass/trim/glass chunks; the Copan source and geometry were not modified. New urban lot descriptors have unique IDs, deterministic profiles and no descriptor overlap; their positions remain outside the existing landmark, park and pedestrian masks. Selected desktop approach/pass/recede captures for São Paulo, London, Glasgow and Wembley were reviewed in day and night; the landmarks remained readable in those views.

`tests/citywide.browser.py` now reports 660 converted lots, 185 chunks, 555 architecture renderables, 830,256 submitted geometry triangles and 161.15 MiB of geometry attributes (2 shared materials / 4 maps). Against the previous documented sample of 628 lots, 183 chunks, 549 renderables, 781,928 triangles and 142.35 MiB, this is +32 lots, +6 renderables, +48,328 triangles (+6.2%) and +18.80 MiB (+13.2%). The geometry payload remains below the existing 180 MiB check. This is a structural before/after comparison, not a paired frame-time benchmark; frame time was not measured.

Focused Node tests passed 31/31. Desktop browser checks passed for the 24-profile catalog, visual-family diversity, citywide bounds/resources and the city builder; no browser errors were reported. The 14-view day/night route capture is under `/tmp/architecture-density-final/`; a four-view Glasgow recheck after correcting two profile assignments is under `/tmp/architecture-density-glasgow-final/`. Mobile, rain and physical-GPU timing were not checked.


## Final runtime inventory

The counts in this inventory are the 2026-10-21 snapshot. The 2026-10-31 citywide measurement and its live test results above supersede those counts for current rollout coverage.

- Existing descriptors remain source of truth:483 ordinary plots plus8 decorative Paulista envelopes.439 ordinary +6 decorative envelopes use the citywide pipeline;35 previously approved buildings (including the other2 decorative envelopes) remain controls, and11 special generic plots remain deliberately preserved.
- Citywide groups:148 occupied32×32 cells,444 active bucket meshes; all architecture including preserved/control groups totals488 mesh objects. The final validation does not alter any of their buffers, recipes, LOD, shadows or placement.
- Archetype modules remain separate; deterministic recipes/palettes/bay/window states use local hashes. Towers retain straight/stepped/asymmetric families; local Hero shops retain four facade compositions. No material per building.
- Shared architecture:2 materials/4 generated maps (~4.33MiB). Existing LOD0/1 applies to supported townhouse geometry; other archetypes retain their detail in both cached states. No LOD2. Existing AABB thresholds/hysteresis and standard per-pass culling remain unchanged.
- Public realm reuses existing paving, furniture, planting and circulation. Analytic opaque glass and two-triangle animated water reuse existing controls. No SSR, realtime cubemaps, new lights or renderer framework.
- landmark-geometry.js replaces only Wembley/Big Ben-Parliament/MASP with dedicated merged mass/trim/glass groups using the shared atlas. Three buckets each plus the existing clock InstancedMesh; owned geometry is disposed at world teardown. Sao Paulo's optional MASP callback replaces production geometry exactly once while preserving box-only callers.

## Tree and planting refresh — 2026-10-31

The owner reopened visual work for existing vegetation only. Five distinct procedural crown families are used in the existing 160 m tree chunks, with detailed LOD0/LOD1 and a family-matched atlas impostor at LOD2; tree placement, centers, clearance caps, update/disposal behavior, and landmark/path checks are unchanged. Existing park beds now use shared instanced low-poly flowers, shrubs, and hedges. Hero and countryside pocket gardens use the same low-plant geometry inside their existing footprints. `createBoxes`/`buildMeshes` owns park batches; `hero-realm.js` owns its merged inputs. No map, lot, camera, route, landmark, pedestrian, lighting, or mobile behavior was changed by this scope.

The 2026-11-03 grass pass adds real curved blade geometry on existing low `P.patch` and `P.grass` ground surfaces. Tufts are placed deterministically on an inset grid and skip voxel obstacles, low plants, tree footprints, separately-rendered building plots, streetlamp bases, and phone-box footprints. They share one cached geometry/material in one instanced batch and do not cast or receive shadows. Original lawn surfaces, circulation, lot data, and existing tree LODs remain unchanged; nearby and mid-distance trees already use volumetric meshes, while the distant LOD2 impostor remains an intentional optimization.

## Streetscape refinement — 2026-11-10

The owner authorised all seven streetscape suggestions: pavement composition, regional street identity, selected commercial displays, small cafe compositions, surface-edge finish, night hierarchy and coordinated ambient wind. Existing lot/route/camera data and prior NPC refinements are preserved. Pavement detail runs in the existing block material; awning weights survive procedural and authored-kit chunk merges; authored foliage shares the frozen-under-reduced-motion scene clock. Selected storefront light spill uses one instanced draw without extra dynamic lights or passes. See [scope and validation](../audits/2026-11-10-streetscape.md). This is not approval to change the skyline or expand architecture.

## Start plaza — 2026-11-10 owner authorisation

The owner authorised all seven refinements to the pictured initial plaza: soft paving joints, a shaped fountain with shallow animated water and low jets, circular surround, paired seating, low planting, reduced duplicate lamp poles, and stone finish at the existing portal. `HERO_BOUNDS`, all thirteen tree placements, both pedestrian routes and the vehicle ramp/soffit remain unchanged. Four static architecture/water meshes, no new dynamic lights or passes; the private fountain material shares the existing reduced-motion-aware clock. See [scope, evidence and checks](../audits/2026-11-10-hero-plaza.md).

### Initial plaza — second refinement, 2026-11-10

Owner requested a further local polish pass: six passable seating pads with curb notches at the two shaded benches, warmer timber and armrests, a segmented fountain apron, richer existing planters/low planting, and less regular water ripples. Tree/bench/post positions and pedestrian routes stay unchanged. The same four meshes, three materials and four shared textures now contain 11,028 triangles, under the existing 12,000 local ceiling. [Evidence and checks](../audits/2026-11-10-hero-plaza-polish.md).

### Fountain water motion — 2026-11-11

Owner requested more realistic moving water after the plaza passes. `plaza-water.js` now displaces the surface and streams on the GPU, using six impact-wave sources and the existing reduced-motion-aware clock. Angle-dependent analytic reflection, shallow-floor refraction/caustic cues and restrained impact foam replace the normal-only concentric rings. The opaque single water draw remains; no texture asset, dynamic light or render pass is added. Plaza count is 11,772 triangles under the unchanged 12,000 local ceiling. [Motion evidence and checks](../audits/2026-11-11-plaza-water.md).

## Ordinary facade realism — 2026-11-11

The owner reopened all ordinary house/building facades, including townhouses. Exposed townhouse returns/rears and midrise rears gain real openings while touching party walls remain solid. Sashes, lintels, gutters, bounded office/tower relief and restrained commercial trim reuse the existing architecture pipeline. Authored rebuilds now retain room coordinates; legacy and backdrop panes no longer sit behind opaque backing. Redundant coplanar wall subdivisions were removed without changing lots, buckets, LOD or culling. [Scope, implementation and validation](../audits/2026-11-11-facade-realism.md) separates the delivered facade work from inherited citywide validation failures.

## River arch bridge continuity — 2026-11-11

The owner approved keeping both arch-crossing decks at the existing 7.5 m crest through the far river bank. Geometry, cars and projected headlights share `deckHeight`; the far-bank eased exit returns to ground. The arch aperture, anchors and livery-swap logic remain unchanged by this correction. One instanced low-lantern group serves both bridges, with the existing night control and disposal, no new dynamic lights or render pass. [Evidence and validation limits](../audits/2026-11-11-river-bridges.md).

## Bridge finish and eased far-bank exits — 2026-11-11

Owner authorised the complete bridge finish proposal. Masonry detail remains merged into shared material buckets; one instanced additive pool mesh illuminates the level road without new dynamic lights or render passes. `createLampPools` accepts optional per-spot elevation and can exclude the registered ground lamps for bridge-local use. The far-bank exit is 28 m; `RIVER_RUN` continues to drive geometry, clearance and traffic. Arch openings, anchors, route and livery triggers are unchanged. [Validation](../audits/2026-11-11-bridge-finish.md).

## Bridge proportions follow-up — 2026-11-11

Shared parapet dimensions and the ground-level terminal easing live in `underwater-profile.js`; geometry and lamp bases consume them. Slab thickness is 0.65 m, retaining 4.19 m calculated boat headroom. Four-metre shoulders join the existing arch to the retaining walls outside the lower aperture. Regional vertex tints reuse the same material objects. [Validation](../audits/2026-11-11-bridge-finish.md#owner-follow-up-on-proportions-and-integration).
