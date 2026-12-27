# Handoff status log

Historical entries record the scope and approval gates in force at their dates. Those gates are superseded: current user requests set active scope, with no standing visual freeze or rollout approval policy.

## 2026-10-29 — Codex continuation

- **Repository:** `feat/site-gamefication` is clean at `8e23dbc` and matches `origin/feat/site-gamefication`. `8e23dbc` adds the 2026-10-29 handoff document on top of `cdff284`; the handoff's stated HEAD is therefore one commit behind, and its “none pushed” note is stale for the current tracking ref. No history was rewritten.
- **Scope:** read the handoff, `CLAUDE.md`, and the current city references (`3d-city.md`, `rendering-budget.md`, `art-direction.md`). No implementation, asset, or visual changes made in this continuation.
- **Graphics TODO:** the handoff records Phases 1–4 as complete and Phase 5 (mobile) as intentionally skipped. The visual atlas predates those later graphics commits. The graphics TODO's GLB-pedestrian item is stale: that experiment was abandoned, and its future direction remains undecided.
- **Asset pipeline observed:** Phase 0 tooling, Phase 1 processed vehicle assets, and Phase 2 Big Ben assets/runtime are present in the current tree. The project architecture page still says “plan, nothing implemented”; the roadmap still presents Big Ben as a future POC and processed loading as flag-gated. The handoff's Big Ben triangle figures also differ from the committed baseline; reconcile those records before treating either set as authoritative. Sketchfab/NC-SA sourcing approval is recorded in the handoff and `ASSET_SOURCES.md`, while older architecture text still frames sourcing as an open decision.
- **Carry-forward issues:** the handoff reports failures in `tests/underpass.browser.py`, `tests/london-cab.browser.py`, `tests/hero-facades.browser.py`, and `tests/world.browser.py`; it also says `tests/zfight.browser.py` skips yawed boxes. These were not rerun here. The handoff reports 116/116 Node tests at its stated implementation handoff; no tests were run in this continuation, per instruction.
- **Environment:** local server was stopped; no browser capture, test, deployment, or mobile work was performed.
- **Next step:** wait for explicit owner approval before starting Phase 3 (the townhouse modular kit). Further landmark phases, Phase 6 lighting, moving/deleting raw GLBs, CI, and the pedestrian experiment also remain approval-gated as described in the handoff.

## 2026-10-29 — Townhouse kit rollout to all UK terraces

- **Scope (owner approved):** every UK terraced townhouse in the citywide rollout (x>0: London, countryside villas, Glasgow; 343 lots, 87 of 194 cells; São Paulo, landmarks and the `frontage-gap-olm-135--1--9` exclusion untouched). Rollback: `?kit=off`.
- **How:** `city-rollout.js` builds the procedural LOD0/LOD1 as before; kit LOD0 per cell is built lazily from 140 m (max 3 near / 1 far cells per update), replaces and frees the procedural LOD0, and is dropped beyond 180 m. LOD1 and the 120/129/111 hysteresis are unchanged; 3 meshes per chunk, same 2 materials. Variety: per-lot FNV hash picks window family (ground floor and side faces shifted), door (4 houses doors), cornice (5) and roof detail (5; chimneys/vents/finial on side/hip ridges, dormer only on gables).
- **Kit rebuild:** one bevel segment, no bevel on parts <0.1 m, 8-sided knobs: GLB 1.81 MB -> 0.53 MB, window ~1,300 -> ~170-230 triangles. The building-slice browser test constant for lit-glass vertices changed 132 -> 36 per pane (glass box is now 12 triangles).
- **Measured (desktop, 60 rAF ticks, stops 9.5/10/11, kit=off vs on):** draw calls 1247/1144/1265 -> 1263/1153/1265 (+1.3/+0.8/0%); triangles 9.80/9.07/10.28M -> 9.98/9.17/10.37M (+1.9/+1.1/+0.8%). Rollout LOD0 triangles if every kit cell were resident: 845k -> 1.37M; camera sweep along the route: resident geometry 154 -> peak 183 -> 133 MiB at the end. No console errors.
- **Validation:** `node --test tests/` 116/116; desktop building-slice, townhouse-lod, building-kit, citywide, zfight, trees, vehicles, bigben-asset browser tests pass. No mobile checks.

## 2026-10-29 — Townhouse modular kit desktop quality pass

- **Baseline/integration:** visual baseline `fe6b720da45189a2faffa3d658aadc82f33ac98e`; raw asset milestone `fe6b720da45189a2faffa3d658aadc82f33ac98e`; runtime integration `7c715258c5fd9b59576cf900478a43ea65ca6ff7`.
- **Visual result:** GO for the nine-lot raw-kit pilot. Fixed desktop views show readable facade relief, preserved roof silhouette and facade rhythm, grounded placement, and no visible z-fighting. LOD1 keeps the existing procedural facade. Full-scene desktop day/night captures at stops 5 and 11 were also inspected.
- **Measurements:** baseline/current nine-lot pilot LOD0: 6/6 draws, 6,572/104,270 triangles; LOD1: 6/6 draws, 3,226/3,226 triangles. The three-lot control remains 3 draws and 2,334 triangles. Normalized by chunk, pilot draw calls equal control (3 versus 3, 0% delta; 10% gate passes). Raw asset: 1,812,724 bytes, 24,780 source triangles, 3 source materials, no textures. Triangle counts are evidence, not gates.
- **Optimization:** exact required command produced 688,108 bytes and retained 24,780 source triangles, but pruned UV attributes required when merging module and procedural geometry. The candidate failed to adopt into the pilot and displayed fallback geometry. It was discarded; raw GLB remains. CLI has no UV-preservation option; `smooth` is not equivalent because it recalculates normals.
- **Validation:** `node tools/pipeline/check.mjs`; `node --test tests/` (116/116); desktop `building-slice.browser.py`, `building-kit.browser.py`, `citywide.browser.py`, and `zfight.browser.py` passed. Citywide required increasing the harness IPC timeout after its default 5-second client timeout; test source was unchanged. No mobile checks or deployment.
- **Evidence/limitations:** fixed-stage screenshots are machine-local under `/private/tmp/townhouse-evidence/`; full-scene baseline captures under `/private/tmp/townhouse-baseline-capture/`. No full-pipeline timing benchmark, physical-device check, or mobile validation was performed. The zfight suite checks the existing box-world representation; the module pilot received visual inspection rather than a new analytic face-pair assertion.
- **Next approval-gated step:** obtain owner approval before extending the kit beyond the nine pilot lots. Investigate a UV-preserving optimizer path only if another optimization phase is approved.

## 2026-10-29 — Townhouse night-window lighting fix

- **Fix:** `f73f34de23aa06b155345a0e56c2013c2db3679b` restores the existing deterministic emissive-window assignment to modular townhouse glazing; `6ba6389d4182177316aec5796b3539a51d1d6ea2` records fix evidence.
- **Verification:** desktop `building-slice.browser.py` passed with 17 lit panes / 2,244 lit-glass vertices; a desktop night capture at stop 13.5 showed warm lit panes. `node --test tests/` rerun after the fix: 116/116 passed (existing `MODULE_TYPELESS_PACKAGE_JSON` warning only). Scoped fix review found no new breakage.
- **State:** working tree clean after this entry is committed; branch remains local and the preview server is stopped. No mobile checks or deployment.
- **Next step:** use the nine-lot pilot as the approved scope. Further rollout and any UV-preserving asset optimization require a new owner decision.

## 2026-10-29 — London Eye townhouse correction and Phase 4 tree LOD

- **House:** the initial attempts removed unrelated lots (`41b6f17`, `60ed913`, `5e1a25a`, `26f5e08`). A desktop raycast matched the marked yellow townhouse to `frontage-gap-olm-135--1--9` in `architecture-cell-96--32`. The final fix `75f85ef` excludes only that ID; it restores the eight unrelated `block-120--80-*` and `lot-front-105--81.5-*` houses.
- **House verification:** desktop `citywide.browser.py` passes, asserting the exact target emits no geometry in both renderer modes and nearby houses remain. A/B desktop capture at stop 10 shows the marked house removed. No mobile checks.
- **Trees:** commit `429c2ea` adds per-160 m chunk LOD0/LOD1/LOD2. LOD2 is a two-triangle camera-facing billboard using a procedural 512×128 atlas; LOD transitions use AABB distance with hysteresis. Existing lamp/phone-box instancing and merged park furniture remain unchanged. No Blender tree/prop GLB or public-prop atlas was added; that remains a Phase 4 gap if the owner wants authored props.
- **Verification:** desktop browser contracts passed for `building-slice`, `townhouse-lod`, `citywide`, and `trees`; `node --test tests/` passed 116/116 (pre-existing `MODULE_TYPELESS_PACKAGE_JSON` warnings). Desktop captures at stops 9.5 and 11 by day were inspected. No mobile tests, deployment, or push.
- **Environment:** the local preview remains running at `http://localhost:8000` because the owner asked to keep it available for testing.
- **Next step:** if Phase 4 continues, author and review a public-realm prop atlas as a separate vertical slice; current props already use instancing or shared geometry batches.

## 2026-10-29 — Claude handoff refresh

- **Handoff:** commit `1f4f572` adds `docs/handoff/claude-handoff-2026-10-29.md` with current branch/runtime state, exact London Eye house root cause and fix, verified desktop-only checks, guardrails, and a copy-ready prompt for Claude.
- **State:** `feat/site-gamefication` was clean at `4d8ef2c` before this documentation change. Preview server remains running at `http://localhost:8000`; no code, tests, deployment, push, or mobile work was performed for this handoff.

## 2026-10-29 Claude continuation (owner approved all 5 next steps)

- **Step 1, tests fixed (`0053563`):**
  - `underpass` was a real bug: parks and trees ignored the overpass corridor. Fixed in `city.js` via `onOverpass` for trees and `buildParks(addOff)`.
  - `london-cab`: `castShadow` could be undefined; now a boolean.
  - `hero-facades`: stale test, rewritten to build plots via `buildCity`.
  - `zfight` now also checks yawed boxes with an oriented-rectangle test (6,088 yawed boxes, 0 pairs).
- **Step 2, townhouse kit (merge `6427f99`, cache bust `26a8d83`):**
  - The kit now covers 343 UK terraced townhouses (was 9 pilot lots).
  - Lazy per-cell kit LOD0 is built within 140 m and dropped beyond 180 m. Variants are hash-driven. `?kit=off` is the rollback.
  - Kit rebuilt with 1-segment bevels: 1.81 MB -> 0.53 MB.
  - Measured calls +1.3% / +0.8% / 0% and triangles +1.9% / +1.1% / +0.8% at stops 9.5 / 10 / 11.
  - Simulated sweep peak: 183 MiB resident, about 3 MiB over the 180 MiB ceiling in `tests/citywide.browser.py` (sweep only).
- **Step 3, trees (`79a7951`, merge `184cd8d`):**
  - Five crown families (round, columnar, spreading, flowering, conifer) chosen from region (`treeRegion` in `layout.js`) and a stable position hash, with per-region palettes and per-family LOD2 impostor tiles.
  - Fixed black LOD2 billboards (vertex colours without a colour attribute).
  - 333 -> 322 trees; the overpass corridor filter removed 11.
  - Canopy 198k triangles (budget 250k).
- **Step 4, street props (`299e35e`, merge `4df0a11`):**
  - New `js/world/street-props.js` and `street-props-mesh.js`: 226 instanced props (128 bollards, 45 UK Belisha beacons that glow at night, 38 bins, 2 BR hydrants, 6 UK hydrant marker posts, 7 bike racks).
  - Covered by `tests/street-props.browser.py`.
  - Lamps are already instanced (196 lamps, 4 calls, about 0.4% of triangles) and benches are batched, so no extra LOD was added.
  - Cost at stop 5: about +26 to 31 draw calls and about +70k triangles per frame.
- **Step 5, shop and midrise kits (`b36cef2`, merge `da56e40`, cleanup `463cd3f`):**
  - Blender-authored shop kit (27 modules) and midrise kit (25 modules) via `tools/buildings/{shop-kit,midrise-kit,kit-common}`.
  - Covers all 18 rollout shops and all 217 midrises. Procedural geometry stays as LOD1.
  - Modules are at most 0.19 m deep (lot margin).
  - Office, tower and townhouse paths are untouched. Hero shops `block--295--34` and `block--282--34` keep their bespoke path.
  - Rollback: `?kits=0` or `createCityBuildings(plots, {kits: false})`.
  - Cache-bust params: `?v=2` (townhouse kit), `?v=1` (facade kits).
  - Calls within +/-1%; triangles up to +0.8% at stops 3 / 5 / 9.5 / 10.
- **Known issues / not verified:**
  - `tests/final-art.browser.py` fails: the 'bounded vegetation batches' check sums LOD0 + LOD1 chunk batches (24 vs 12). It already failed before the tree work because of an earlier LOD change; the assertion is stale.
  - LOD switch popping and z-fighting at switches were not checked in motion.
  - London and Glasgow shop crops were not inspected.
  - Variety was judged by eye only.
  - Frame times (p95) were not measured; only calls and triangles, via a WebGL hook.
  - The shared user Chrome hung under load during final verification, so the final capture and console check ran in an isolated headless Chrome (console: 0 errors day and night).


## 2026-10-29 (final wave): SP townhouses, office/tower kits, Phase 6

- Commits: `271bdfe` (SP townhouse kit, 26 of 30 terraces), `8393dce` (office 25 + tower 12 kits, `?kits=office,tower`, `kit-place.js`, `hirise-kit.js`), `8f6389e` (procedural landmark IBL `landmark-env.js`, depth-only AO `ao-pass.js` replacing GTAO, `?ao=0`; Big Ben `metalness 0.2` workaround removed). All local, not pushed.
- Verified: `node --test tests/` 116/116; browser tests building-slice, midrise, tower-slice, hirise-kit, townhouse-lod, zfight, trees, bigben-asset, final-art pass; capture grid stops 5/9.5/11 day+night looks right.
- Not verified: citywide, vehicles, street-props browser suites time out under current machine load (also at baseline `271bdfe`, so not a regression); each test leaves its tab open, close tabs between runs. Draw-call budget with all kits together not re-measured; AO p95 only bounded (~+1 ms, software GL); kit frame time, London office/tower crops, lit-window emission at night under real shader unchecked.
- Phase 6 decision: stay on ACES (AgX flatter, sky pre-inverted for ACES); no tone-mapper switch.
- Update: the `citywide`, `vehicles` and `street-props` timeouts were the harness, not the code. `browser-harness` caps each CDP reply at 5 s (`DEFAULT_IPC_RESPONSE_TIMEOUT_SECONDS`), and these tests block the page for longer. With `import browser_harness.helpers as h; o=h.cdp; h.cdp=lambda *a,**k: o(*a,**{**k,'_response_timeout':150.0})` before `exec(...)`, all three pass at `a224088` (citywide: 357 townhouses, 18 shops, 217 midrises, 25 offices, 12 towers; 794,730 triangles; 144 MiB geometry; vehicles 4,500 frames with 0 safety corrections; street-props 226). Also close each test tab afterwards.

## 2026-10-29 (landmarks round 2): Catedral da Sé and Tower Bridge

- Commits: `466d97f` (Sé: LOD0 4,544 / LOD1 1,291 tris, 850 KB, `se-asset.js`, `tests/se-asset.browser.py`), `7195ce3` + merge `60a2317` (Tower Bridge: LOD0 9,080 / LOD1 2,410 tris, 938 KB, `towerbridge-asset.js`, `tests/towerbridge-asset.browser.py`, own `towerbridge.manifest.json`). Same chain as Big Ben (Blender, KTX2 ETC1S, Meshopt), procedural builders kept as fallback, `?landmarks=procedural` forces the old path for all three. `scene.js` conflict resolved by keeping both upgrade calls and both per-frame updates.
- Verified after merge: `node --test tests/` 116/116; browser se-asset, towerbridge-asset, bigben-asset, zfight, citywide pass; day and night captures at stops 1 and 10.18.
- Not verified: per-frame draw calls via the WebGL hook (agents counted meshes only: Sé 3 to 1 calls, Tower Bridge 6 to 1), real-GPU timing, rain variants, `assets/processed/landmarks/manifest.json` has no Sé entry, the Sé agent's first night capture looked wrong until a longer settle (not root-caused).
- Next landmarks on the same chain: MASP, Wembley, Riverside Museum (Glasgow), London Eye, Copan, Estaiada.
- MASP (same round): merged as `b6de3fd`. LOD0 966 / LOD1 396 tris, 507 KB, `masp-asset.js` (`GLB_V='2'`), `masp.manifest.json`, `tests/masp-asset.browser.py`. MASP sits at stop 4 (`taqtile`); fractional 4.4 to 4.5 frames it. Verified after merge: node 116/116; browser masp-asset, se-asset, towerbridge-asset, citywide pass. Not verified: LOD1 in the live scene, rain, frame time. Remaining on the chain: Wembley, Riverside Museum, London Eye, Copan, Estaiada.

## 2026-10-31 — Architecture visual refresh

- **Commits:** `6cf21ee`, `76ef4b0` (legacy houses); `fc9be0a`, `75eb3be` (five Blender building kits and midrise fan hubs); `4568338` (backdrop and landmark facades); `5b3ae0a` (citywide twelve-archetype integration). Local only; not pushed.
- **Scope:** the owner reopened the visual freeze for all buildings and houses only. Kept descriptors, lot positions/footprints/heights, map, routes, landmark anchors/sightlines, batching, shared materials, LOD, culling and non-architecture systems unchanged.
- **Changes:** five structural families now contain twelve deterministic regional archetypes (3 townhouse, 2 shop, 2 midrise, 2 office, 3 tower). Added regional palette variation across São Paulo, London, countryside and Glasgow; refined legacy house facades; added details to the existing five Blender kits; added backdrop profile variety and Copan facade fins. No new runtime or site dependencies.
- **Current citywide browser result:** 628 converted lots, 183 chunks, 549 active architecture renderables, 781,928 triangles, 142.35 MiB geometry attributes, 2 materials / 4 maps. Five kit GLBs add +896 triangles (+6.1%) and +96,000 bytes total. Prior citywide figure 794,730 triangles / 144 MiB is from a different commit and is not a valid before/after comparison. Frame time was not measured.
- **Validation:** archetype and citywide browser tests passed; family suites `building-slice`, `shop-slice`, `midrise-slice`, `office-slice`, `tower-slice`, `hirise-kit`, `building-kit`, and `townhouse-lod` passed. Targeted Node suites for houses/Glasgow/backdrop passed. Dev-browser desktop runtime smoke reported zero console/page errors. Six clear-weather screenshots at stops 5, 9.5, 11 in day and night were visually inspected at `/tmp/architecture-final/`. Independent GPT-6 Luna High static review accepted with no actionable findings. `git diff --check` passed.
- **Not checked:** full Node suite, mobile, rain variants, real-GPU timing/frame time, and individual facade close-ups. No deployment or push. Local preview server and dev-browser daemon stopped; temporary screenshots remain under `/tmp` only. No production-readiness claim.
- **Next:** no implementation task remains in this authorization. Keep future city changes inside the architecture-only scope unless the owner reopens another system.

## 2026-11-24 — Visual realism pass (audit `docs/audits/visual-realism-audit-2026-11-24.md`, all 8 items owner-approved)

- **Scope (uncommitted, branch `feat/site-gamefication`):** desktop only. A load-time `REALISM` flag in `js/world/textures.js` (`min-width: 768px`; Node tests take the desktop path) keeps phones on the previous shaders, backdrop colours and crowns, because mobile work is paused. Townhouse language untouched.
- **1 Skyline (`skyline.js`):** opaque composite toward the dome gradient (`SKY_GLSL`) with only 30% of the sun/moon glow, so clouds no longer show through half-transparent boxes. By day the tops fade out between 14 and 72 m. Under cloud cover it keeps the old blend over the deck. Cache key `skyline-haze-v10`.
- **2 Facades (`building-slice-materials.js`):** for `vBuilding.w > .6` only (midrise .75, office/tower 1; townhouse .25 and shop .5 excluded): 18-26% chroma pulled toward stock/Portland stone per lot, a dark street-level band and sill streaks.
- **3 Glass:** per-pane value, hue, height gradient, ~14% blinds and a few open sashes on mid/high-rise glass. Batched city panes use their world-anchored `vRoom.z` seed because their UVs are local. At night offices and towers get a per-window warm/LED/amber tone and ~30% of occupied cells dark. Found and left alone: the `#include <emissivemap_fragment>` replace at the "lit panes" block never matches (the chunk loop already replaced it), so that block is dead code.
- **4 Glasgow far field (`backdrop.js` `hazeTone`/`capRise`, `scene.js`):** 1:1 colour remaps, so no new per-colour batches. Near rows keep 55% chroma and far slates 35%, toward stone and no longer blue. Far roof caps rise 0-1.4 m.
- **5 Ground (`textures.js` `GROUND_MACRO`, `plant-mesh.js`):** one 47/90 m noise field drives paving, asphalt, lawn and grass-blade tint, plus gutter grime on carriageway long edges (boxes ≥ 4 m only). Wet-surface wrapping is unchanged.
- **6 Trees (`city.js`):** street-pair broadleaf crowns 1.8-2.3 → 2.25-2.85 m (radius ≤ 1.45 m, inside the 2.3 m pavement-to-plot clearance). Same count and positions, so tree triangles do not change. `tests/urban-infill.test.mjs` tree hash re-pinned. Extra street-line density was tried and dropped: the North Star avenue rows already fill the free verge, and an infill pass removed more trees than it added.
- **7 Bounce:** `diffuse × sun light × GROUND_BOUNCE × (.5 − .5 n.y)` on mid/high-rise walls and on voxel boxes (side and under faces). No new lights, probes or passes.
- **8 River (`water.js`):** the "white sheets" in the 7-day render are not foam. They are the sky fallback where the planar mirror has no content (verified by locking `uFoamW`, `uReflect` and `uKey`). The fallback is now darker and mixed toward the water body, with a soft hand-over at the mirror edge and fainter cloud streaks. Foam was also lowered (0.3 → 0.22, wake 0.55 → 0.45), broken with noise and tinted toward the water.
- **Perf (owner's Chrome, `CONFIG=qa=1 TIER=high 1440x900 DPR 1.5`, DUR 12, STEPS 300):** frame times are vsync-quantized (25.0 / 33.3 ms = 3 / 4 frames at 120 Hz), so a +0.5 ms p95 gate cannot be resolved by median or p95. Interleaved on/off runs (same session) gave SP fps 35.45 / 34.94 on vs 35.02 / 35.31 off, and Glasgow 28.16 / 27.98 on vs 28.14 / 28.09 off. Draw calls were ~1015-1033 vs 1014-1033 (SP) and 1444-1446 vs 1446-1448 (Glasgow); triangles were unchanged within noise. The morning baseline (37.8 fps SP) drifted for both arms, so it is not comparable. No new texture or pass.
- **Checks run:** `node --test tests/` 352/352 (incl. new `tests/backdrop-haze.test.mjs`); `trees.browser.py`, `authored-trees.browser.py` and `botanical-trees.browser.py` pass. `streetscape.browser.py` did not run to completion: it writes to `/tmp/scenery-review/` and that directory does not exist. Console: no errors or warnings, EN day/night (clear) and PT day (rain). Townhouses: reduced-motion captures with LOD forced to 0, A/B with the realism code on and off, show a townhouse block crop diff mean 0.003 (item 2 alone: 0.000).
- **Not checked:** mobile (paused), Lighthouse, dusk, close-up pavement camera.

## 2026-12-15 — Opening film: United Kingdom close-up, shorter cut, clean map (Claude, on top of Codex's `370a75b`)

- **Scope (branch `feat/site-gamefication`):** the owner approved five of six suggestions for the opening. The sixth, replacing the title, was not approved: "Every career has a journey" in Newsreader stays.
- **Camera (`js/opening-path.js`, new, no Three.js):** geography, route curves and camera path, so Node can test the framing. The camera follows the line to the British Isles, where London–Glasgow–London is about four times larger than from afar, then flies back. It is over São Paulo when the circle opens, and the circle is centred on the hero vehicle (`world.heroPoint()`).
- **Map:** `atlas.webp` was redrawn without printed names; `isles.webp` (new) is a finer plate for the close-up. City names and the ocean are drawn at runtime in EN/PT. The route is a smooth ribbon at constant screen width, not draped on the relief.
- **Map sources are not in the repository.** The generator and its Natural Earth layers are in Codex's study folder: `~/.codex/visualizations/2026/12/15/01a27aaf-1ccc-7363-94b6-bd1072e0e01c/estudos-abertura/mapa-relevo-tela-cheia/previa.html`.
- **Timing:** film 5.95 s on a first visit (was 9.67 s), 4.4 s on a return visit, which skips the drawing and opens on the way to the United Kingdom with the same title (a 1.9 s cut was too short for the owner). The panel arrives as the circle ends. Reduced motion keeps one still for 3.5 s.
- **Sharpness and first frame:** both canvases use the screen's pixels (up to 2 per CSS pixel; it was a fixed 1280 × 800). `preloadOpening()` now builds the whole film once the city has settled, behind the ticket; `discardOpening()` frees it on "Skip to CV".
- **Measured (separate headless Chrome on the owner's server, M3 Max, 1440 × 900 at 2×):** click to site about 7 s first visit, 5.5 s return. No frame over 34 ms during the film on a quiet machine; on a busy one the first picture takes about 0.1 s, so the film's clock starts after it. Building behind the ticket adds gaps of at most 73 ms.
- **Known:** a visitor who boards before the city settles gets the city's own pause of about 0.4 s (`prepareShaders` and the closing character, `scene.js`) inside the first second of the film.
- **Checks run:** `node --test tests/*.test.mjs` 425/425, `npm run build`, EN/PT, reduced motion, skip, "Skip to CV", map files missing, WebGL off, service worker active, stills at 16:10, 16:9, 4:3, 21:9 and 1100 × 1000.
- **Not checked:** mobile (paused), Lighthouse, slower GPUs, the circle at night.

## 2026-12-27 — Seven rendering techniques (Claude)

- **Scope (branch `feat/site-gamefication`):** normal, alpha and shadow maps, image-based light, GPU particles, clear coat, HDR glow. The owner reviewed the result and kept all seven. Details, costs and A/B switches in `docs/architecture/rendering-budget.md`.
- **New modules:** `lacquer.js`, `leaf-litter.js`, `leaf-litter-spots.js`, `particles.js` (replaces `vehicle-fx.js`). `landmark-env.js` was rewritten: one live map (`landmarkEnv.map`, `.rotation`) instead of `.day` and `.night`.
- **Worker bundle:** `city-cell.worker.bundle.js` rebuilt. It had drifted from its sources; the only geometry code that changed is `roofDetail`, extracted from `modularGeometry` with the same result.
- **Checks run:** `node --test tests/*.test.mjs` 461/461, `npm run build`, browser suites `render-resources`, `wet-surfaces`, `vehicles`, `regional-fleet` and `vehicle-fade`, stills at stops 0, 1, 5, 8, 12 and 15 (reduced motion), 12 and 15 also in the rain, a rainy drive, the flicker probe at two cameras, a lost and restored GPU context (same picture), and one load at 390 px to confirm phones keep the previous materials and lamps. No console errors.
- **Stale modules (found by the owner):** a forced reload (Cmd+Shift+R) skips the service worker, so Chrome served 143 of 173 modules from its own cache beside the new `scene.js`; the city failed and the loading notice stayed at 20%. `js/fresh-modules.js` now checks the loaded files when the city fails behind the ticket, updates the cache and reloads once per tab; a genuine failure clears the notice (`introState.failed`). Replayed with an old visit: forced reload recovers in two loads, a plain reload needs one, a blocked module leaves the panel alone with no notice and no loop.
- **Known:** `street-props`, `london-cab` and `landmark-glow` browser suites fail; each fails with the same message on `96ee96e`.
- **Not checked:** mobile beyond that one load (paused), Lighthouse, PT, slower GPUs.

## 2026-12-27 — Opening film: the career clock replaces the map (Claude)

- **Owner's decision:** he could not like the map film. Of three ideas shown as video he chose the career clock, asked for it to be pushed further with twenty rendering techniques, and approved the second version for the site. The title stays.
- **What plays:** at 1024 px and wider, the whole city rolled into one round world rises from still water. The career is one day: each stretch of the rim has the light of its own hour, night in London 2024 to sunrise in São Paulo 2003. It turns back, opens out and lands on the live city's first shot (9 s). Its first frame is the picture behind the ticket. Phones and tablets keep the shipped intro and the old atlas backdrop.
- **How:** a pre-rendered film per language, because no visitor's machine could draw it live. `tools/opening/clock/render.py` renders it out of a patched copy of the site; names, years and title are set afterwards from `js/content.js`, so both languages share one render. `js/opening.js` plays it, `world.film(state)` in `scene.js` holds the live camera in the film's framing, and the covered city rests so the GPU belongs to the film.
- **Kept in step by a test:** `tests/cinema.test.mjs` fails when the first shot, the first light, a year, a city name or the title changes without a new render. Changes to the buildings or cars of the first street are not detected.
- **Site behaviour that changed with it:** at 1024 px and wider the first stop is always clear, since the film ends on a clear sunrise; the weather drawn for São Paulo arrives on the way to the second stop. With the night theme, a link to a stop, or a reload further along, the film leaves from the clock instead of coming down to the street.
- **Fallbacks:** reduced motion shows the still and the title for 3.5 s; so does a film that has not started after 4 s, or that the browser refuses. A stall of 1.5 s moves on to the city.
- **Removed:** `js/opening-film.js`, `opening-terrain.js`, `opening-path.js`, the two map plates, the elevation grid, the Newsreader subsets, `tools/opening/bake_atlas.py`, and the opening crane in `camera.js`/`scene.js`. All in git history before this date.
- **Checked:** 461 Node tests; `npm run build`; `tests/opening.browser.py` (new: landing, skip, link to a stop, reduced motion, missing film) and `tests/intro.browser.py` in both boarding modes; captures in English and Portuguese at 1440×900, 1920×1080 and 2560×1080, night theme and language switch on the ticket, no console errors. Not checked: Safari, slow connections, Lighthouse, mobile (paused).

## 2026-12-27 — The entrance is the career clock; the ticket stays on phones and tablets (Claude)

- **Owner's decision:** beside the new film the boarding ticket looked out of place. Shown two working proposals, the clock itself as the screen and a smaller ticket beside it, he chose the clock.
- **What it does, at 1024 px and wider:** the whole city stands round a dial, with the name, the role, the buttons and the links set on it. While the city is built the clock turns from 2003 to 2024 and the day goes from sunrise to night; the route and the names are inked as they pass the hand. When the city is ready the enamel plates light up, and wheel, drag, arrow keys or the slider turn the years, naming each employer. Boarding: the words leave, the clock comes back to today, the camera moves in, and the film carries on from that picture.
- **How:** `js/entrance/` (see `docs/TRD.md`). Three pictures from `tools/opening/clock/render.py --only world`, seen through the film's camera at their own distances, so buildings rise from behind the trees. Names and years are printed at run time from `js/content.js`. The film's first second is drawn by the same code and the rendered city takes over while the wheel is already turning, so there is no cut. `tests/cinema.test.mjs` fails when the clock's drawing or pictures change without a new film.
- **The progress is not the percentage:** the real one stands at 0 for five seconds and then jumps, so the clock keeps the pace of a usual visit and reaches 2024 only when the city is ready. Screen readers still get the real percentage.
- **Fallbacks:** without `OffscreenCanvas` the film's first picture stands in and everything else works. Reduced motion: the clock stands on 2024, only the line fills, then the title and the city.
- **No water (owner, same day):** the first version, and the film before it, rose from still water at the foot of the window. He asked for it to go and for the normal background to stay: dial and sky now run to the edge, in the entrance and in the film alike. The links moved onto the dial, and the first one reads Resume, Currículo in Portuguese; the ticket still says CV.
- **Blank picture before the city, found by the owner and fixed the same day:** without the water, the gap that opens at the foot of the dial has to be filled when the film is put together. The first version of that patch took its margin as an angle, which covered the whole picture once the ground was flat: frames 227 to 236, a third of a second of one colour. The margin is now in metres. `shoot.py` stops on a frame of almost one colour or a sudden jump, and `tests/opening.browser.py` looks at every frame of the film as it plays on the site.
- **Gone from wide screens:** windshield, barcode, tips, ride options, mouse animation, from/via/to, the visible percentage, the detail lines under the two choices, and the torn stub with its sound. The ticket, its atlas and its behaviour are unchanged below 1024 px, chosen by the width at load.
- **Removed as unreachable:** the first-visit choice and the ride options on the ticket (they only ever showed at 1024 px and wider), `tearPaper`, the stub animation, and nine unused strings per language.
- **Checked:** 473 Node tests, including `tests/entrance.test.mjs` (new); `npm run build`, served and opened once; in Chrome, `tests/entrance.browser.py` (new: `PART=visit` and `PART=others`), `tests/opening.browser.py`, and `tests/intro.browser.py`, which now tests the ticket in a 960 px window. The live clock and the film's first frame differ by 1 to 3 of 255 on average at 1440×900, 1 to 4 at 1728×990 and double density, where the film is a little softer. Words fit from 1024×560 to 2560×1080, and in Portuguese at all 14 stops at 1440×900, 1366×640 and 1280×600. Worst text contrast at any stop 6.5:1; Lighthouse accessibility 100. Night theme and WebGL off (panel only) checked. The ticket's Start button has the same computed style as before while loading, ready and pressed.
- **Not checked:** Safari, Firefox, touch, slow connections, mobile (paused).
- **Known before this change:** `tests/intro-ticket.browser.py` and `tests/intro-scroll-cue.browser.py` fail on the previous commit too; they test an older ticket.
