# AI texture upscaling (offline, build time): plan

Status: **upscale step not recommended for the seven fleet candidates** (measured 2026-12-06, see "Measured: do the candidates need it?"; the candidate, budget, script and approval sections below are kept as the record from before that measurement). PLAN ONLY. Nothing is upscaled, downloaded or written into a GLB. Phase 2 of the 2026-12-05 graphics request. Phase 1 (`js/world/neural-look.js`) is the runtime part.

## Rules that apply

- `docs/art/asset-quality-spec.md`: no 4K textures; power-of-two; mipmaps on; anisotropy at most 8. No new texture unless a measured surface shows pixelation at its normal shot.
- `docs/art-direction.md`: source-faithful vehicles keep their authored material groups and textures. Vegetation crowns and impostors are procedural and do not need upscaling.
- Originals are never overwritten. Upscaled copies go next to them under a new name, and a loader switch is a separate, owner-approved change.
- Never apply in bulk. The owner sees the budget, the candidates and a 2–3 texture before/after first.
- A new tool or model weight needs the owner's approval of file, source, size and licence (weights are licensed separately from code). Record any used asset or tool in `ASSET_SOURCES.md`.

## What the default load path actually fetches

Measured in Chrome at 1440×900 on `?qa&nosw&weather=clear`, scrolling through every stop and reading `performance.getEntriesByType('resource')`: see the "Fetched" table below. Vehicles load `assets/processed/vehicles/<id>.full.glb` (Meshopt only, source image bytes unchanged) by default for the Mini and the six fleet cars; `?glb=processed` is opt-in and the raw `assets/vehicles/*.glb` files are fallbacks only. The bus, São Paulo bus, cab and A330 load raw from `assets/vehicles/`.

Fetched (36 GLBs, 128.0 MiB on disk; no standalone texture images besides the UI avatar/icons):

- `assets/landmarks/wellington.glb`
- `assets/npc/npc_pack.glb`
- `assets/npc/reference/samuel_hero_lod0.glb`
- `assets/processed/buildings/midrise-kit.glb`
- `assets/processed/buildings/office-kit.glb`
- `assets/processed/buildings/shop-kit.glb`
- `assets/processed/buildings/tower-kit.glb`
- `assets/processed/buildings/townhouse-kit.glb`
- `assets/processed/landmarks/bigben.lod0.glb`
- `assets/processed/landmarks/copan.lod0.glb`
- `assets/processed/landmarks/copan.lod1.glb`
- `assets/processed/landmarks/london-eye.lod0.glb`
- `assets/processed/landmarks/london-eye.lod1.glb`
- `assets/processed/landmarks/masp.lod0.glb`
- `assets/processed/landmarks/riverside.lod0.glb`
- `assets/processed/landmarks/riverside.lod1.glb`
- `assets/processed/landmarks/se.lod0.glb`
- `assets/processed/landmarks/towerbridge.lod0.glb`
- `assets/processed/landmarks/towerbridge.lod1.glb`
- `assets/processed/landmarks/university.lod0.glb`
- `assets/processed/landmarks/university.lod1.glb`
- `assets/processed/landmarks/wembley.lod0.glb`
- `assets/processed/landmarks/wembley.lod1.glb`
- `assets/processed/vegetation/botanical-trees.glb`
- `assets/processed/vehicles/honda-hr-v.full.glb`
- `assets/processed/vehicles/land-rover-range-rover.full.glb`
- `assets/processed/vehicles/mercedes-e63-amg-s-wagon.full.glb`
- `assets/processed/vehicles/mini-cooper-2011.full.glb`
- `assets/processed/vehicles/nissan-qashqai.full.glb`
- `assets/processed/vehicles/toyota-corolla.full.glb`
- `assets/processed/vehicles/vw-t-cross.full.glb`
- `assets/uber-boat/exports/uber_boat.glb`
- `assets/vehicles/a330.glb`
- `assets/vehicles/double-decker-bus.glb`
- `assets/vehicles/london-cab.glb`
- `assets/vehicles/sao-paulo-bus.glb`

Not fetched by default: `assets/vehicles/{toyota-corolla,vw-t-cross,nissan-qashqai,honda-hr-v,land-rover-range-rover,mercedes-e63-amg-s-wagon,mini-cooper-2011}.glb` (raw fallbacks), the `processed/vehicles/*.glb` and `mini-cooper-2011.lod0/lod1` (opt-in `?glb=processed`), `bigben/masp/se .lod1` and `realistic-tree.glb` (not requested during the stop-by-stop scroll).

## Texture inventory (embedded images per GLB)

From `node tools/pipeline/texture-inventory.mjs <glb...>` (run from `tools/pipeline`). GPU MiB is an estimate: RGBA8 + mips for PNG/JPEG/WebP, about 1 byte/px + mips for KTX2.

| GLB (default path) | GLB KiB | Textures | Image KiB | GPU MiB (est.) | Sizes | Risk flags |
|---|---:|---:|---:|---:|---|---|
| `npc/npc_pack.glb` | 10012 | 60 | 1698 | 120.0 | 12× 1024x1024 webp, 8× 256x256 webp, 40× 512x512 webp | - |
| `npc/reference/samuel_hero_lod0.glb` | 5349 | 3 | 3565 | 64.0 | 2× 2048x2048 webp, 1× 2048x2048 jpeg | - |
| `processed/landmarks/bigben.lod0.glb` | 721 | 3 | 460 | 4.0 | 3× 1024x1024 ktx2 | - |
| `processed/landmarks/copan.lod0.glb` | 432 | 1 | 4 | 0.4 | 1× 384x192 png | 1× nearest+palette |
| `processed/landmarks/copan.lod1.glb` | 167 | 1 | 4 | 0.4 | 1× 384x192 png | 1× nearest+palette |
| `processed/landmarks/masp.lod0.glb` | 328 | 3 | 287 | 4.0 | 3× 1024x1024 ktx2 | - |
| `processed/landmarks/se.lod0.glb` | 576 | 3 | 452 | 4.0 | 3× 1024x1024 ktx2 | - |
| `processed/vegetation/botanical-trees.glb` | 19222 | 3 | 3227 | 12.0 | 1× 512x512 png, 2× 1024x1024 png | - |
| `processed/vehicles/honda-hr-v.full.glb` | 32774 | 3 | 447 | 13.3 | 2× 1024x1024 jpeg, 1× 1024x512 jpeg | 1× palette |
| `processed/vehicles/land-rover-range-rover.full.glb` | 6858 | 9 | 2341 | 21.4 | 3× 1024x1024 png, 4× 512x512 png, 1× 64x64 png, 1× 128x64 png | 1× tiny |
| `processed/vehicles/nissan-qashqai.full.glb` | 4429 | 9 | 977 | 22.0 | 1× 512x512 png, 1× 1024x1024 png, 2× 1024x1024 jpeg, 3× 512x512 jpeg, 2× 256x256 png | - |
| `processed/vehicles/toyota-corolla.full.glb` | 9595 | 11 | 2525 | 56.0 | 3× 1024x1024 jpeg, 7× 1024x1024 png, 1× 1024x512 png | 2× palette |
| `processed/vehicles/vw-t-cross.full.glb` | 5859 | 10 | 1791 | 53.3 | 10× 1024x1024 jpeg | - |
| `uber-boat/exports/uber_boat.glb` | 2423 | 1 | 223 | 21.3 | 1× 2048x2048 png | - |
| **Total (textured, default path)** | | **120** | **18001** | **396.1** | | |

GLBs with no embedded textures (vertex/material colour only; nothing to upscale): building kits, London Eye, Tower Bridge, Riverside, University, Wembley, Wellington, A330, double-decker bus, São Paulo bus, London cab, Mini, Mercedes E63.

## Textures AI upscaling would damage (exclude)

- `copan.lod0/lod1` 384×192 PNG: nearest-filtered palette atlas (few unique colours). Upscaling invents gradients between palette cells and breaks the flat-colour lookup.
- Tiny textures (≤ 64×64, e.g. the Range Rover 64×64 and 128×64 maps): solid fills or masks; no detail to restore.
- Palette-like maps flagged on the Corolla and HR-V (≤ 64 unique colours): colour-ID or flat masks.
- Normal maps, metallic-roughness and occlusion maps: general SR models are trained on photos; they bend normal vectors and shift roughness values. Only colour (baseColor/emissive) maps are candidates.
- KTX2 (ETC1S) landmark textures (Big Ben, MASP, Edifício Sé, realistic-tree): the shipped bytes are already lossy Basis; upscaling them amplifies block artefacts. Upscale only from the lossless source in `assets/models/source/` (if present) and re-encode with `tools/pipeline/landmark.sh`.
- Vegetation leaf atlases with alpha cut-outs (`botanical-trees`): SR blurs the alpha edge; only consider the RGB with the original alpha upscaled by nearest/Lanczos and re-thresholded.

## Who gains most

> Superseded for the seven 512² fleet textures by the 2026-12-06 measurement below: no download is requested.

Gain is judged by screen size at the normal shot, not by texture size. The camera sits high above the city, so most cars are 40–120 px tall at 1440×900, where a 1024² body texture is already above one texel per pixel. Likely order, to be confirmed by measuring texel density at the capture stops before any upscale:

1. NPC body/clothing atlas (`npc_pack.glb`, 512² WebP diffuse ×40): close-up only at the closing shot; characters are judged at the closing view (about 104 px tall at 1440×900), not in close-up. Likely low gain.
2. `samuel_hero_lod0.glb` (2048² ×3) and `uber_boat.glb` 2048² PNG: already 2048²; the spec forbids 4K, so no upscale. Restoration (denoise/deblock) at the same size is the only option.
3. Fleet car base colour maps at 512² (Qashqai JPEG 512² ×3, Range Rover PNG 512² ×4; slots checked: all baseColor, one Range Rover map is also emissive) → 1024². The Qashqai's 512²/256² PNGs are metallicRoughness/occlusion and are excluded: the only ones where a 2× stays within the "no 4K" rule and leaves room.
4. KTX2 landmark LOD1 512² (MASP, Sé) → 1024² from source: only if a stop capture shows pixelation.

Expected result: few or no textures meet the spec's "measured pixelation at the normal shot" bar. The first step is that measurement, not the upscale.

## Size budget (to show the owner before any run)

> Superseded for the seven 512² fleet textures by the 2026-12-06 measurement below: no download is requested.

For a 2× upscale (4× pixels) of a colour map:

- Download (estimate, not measured): JPEG/WebP grows about 2.5–3.5× (PNG about 3–4×).
  - Qashqai, three 512² base-colour JPEGs, 68 KiB today → about +0.1–0.2 MiB.
  - Range Rover, four 512² base-colour PNGs, 552 KiB today → about +1.1–1.6 MiB.
  - All seven candidates: about +1.2–1.8 MiB download and +28 MiB GPU.
- GPU: 512² RGBA8 + mips = 1.33 MiB → 1024² = 5.33 MiB, +4 MiB per texture per loaded model (once per model; instances share).
- Ceiling for the first trial: at most 3 textures, at most +2 MiB download and +16 MiB GPU, reported per texture.

## Proposed script (not written yet)

`tools/pipeline/upscale-textures.mjs` (Node, dev-only, reuses the pinned `@gltf-transform/core`, `meshoptimizer` and `sharp` already in `tools/pipeline/node_modules`):

1. `--list <glb>`: print the inventory rows (same as `texture-inventory.mjs`) with an index per texture.
2. `--extract <glb> <index...> <dir>`: write the chosen images as PNG to a scratch folder (never into `assets/`).
3. External step: run the SR binary on that folder (see "Needs approval"), for example `realesrgan-ncnn-vulkan -i in -o out -n realesrgan-x4plus -s 2`, or the `-anime` model for flat-shaded art.
4. `--inject <glb> <dir> <out.glb>`: replace only those images, keep the original MIME (re-encode JPEG q90 / WebP q90 / PNG), resize to the nearest power of two ≤ 2048, keep samplers and texture transforms, Meshopt-compress the same way as `compress-lossless.mjs`, and write a NEW file (`<id>.full.sr.glb`). Originals untouched.
5. `--compare <glb> <index> <dir>`: write a side-by-side PNG: original, Lanczos 2× (sharp), SR 2×. Lanczos is the baseline the AI result must beat.

Then a browser capture at the relevant stop with the loader pointed at the `.sr.glb` copy through a QA-only override, before/after at 1440×900.

## Needs approval (nothing is installed)

> Superseded for the seven 512² fleet textures by the 2026-12-06 measurement below: no download is requested.

No AI super-resolution tool or weights are present on this machine (no `realesrgan-ncnn-vulkan`, `upscayl-bin`, Python torch/basicsr, or chaiNNer). The minimum set for the 2–3 texture trial:

| File | Source | Size | Licence |
|---|---|---|---|
| `realesrgan-ncnn-vulkan-20220424-macos.zip` (ncnn-vulkan binary plus bundled ncnn model files; the exact model list inside the zip is UNVERIFIED until the zip is inspected after approval) | https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-macos.zip (release v0.2.5.0) | 51,817,124 bytes (GitHub API, 2026-12-05) | Code: BSD-3-Clause (GitHub licence API for xinntao/Real-ESRGAN). ncnn runtime: BSD-3-Clause. Weights: UNVERIFIED. The release notes and README state no separate licence for the model files; whether BSD-3 covers them, and the terms of the training datasets (the Real-ESRGAN paper uses DIV2K, Flickr2K and OutdoorSceneTraining), are open questions for the owner. |

Alternative with a clearer weights licence: none confirmed. Do not use models trained on unclear datasets without the owner's decision.

The before/after test on 2–3 textures waits for this approval.

## Steps after approval

1. Measure texel density at stops 5, 9.5 and 12 for the candidate models; drop candidates already above one texel per pixel.
2. Run the trial on at most 3 colour maps; show original / Lanczos / SR crops and the per-texture budget.
3. Owner picks; only then write `.sr.glb` copies, add a loader switch, record in `ASSET_SOURCES.md`, and run `node tools/pipeline/check.mjs`.

## Measured: do the candidates need it?

Measured 2026-12-06 with nothing downloaded or installed and no AI upscaler run. **Result: no. Drop the AI upscale step for all seven 512² fleet candidates; do not ask for the Real-ESRGAN download for them.** This completes step 1 of "Steps after approval" for these seven textures only.

### Method

- One loaded page in the local Chrome, `?qa&nosw&weather=clear`, service worker bypassed. Viewport 1440×900 at device scale 1.5, drawing buffer 2160×1350. The desktop renderer caps the pixel ratio at 1.5 (`js/world/scene.js`), so a 2× display at this window size should render the same buffer (read from source; not measured at DPR 2). All pixel figures below are buffer pixels (CSS px = value ÷ 1.5).
- Day sweep: every quarter stop from 0 to 19 plus the page bottom (78 positions). Each measurement is one synchronous evaluation, so moving traffic cannot change between variants. Film grain seed fixed to 0.
- Variants per texture, swapped on the shared texture: the original through a 512 canvas, half (256, `imageSmoothingQuality='high'`), positive control (64, 1/8). The diff covers the whole frame, so every instance of the car counts.
- Direct doubling probe: a 1024 copy with ±32 per-texel checkerboard in mip level 0, against the same pyramid without it. It changes a pixel only where the GPU would sample the new level of a doubled texture.
- Texel density: a separate pass per texture computes texels per screen pixel from UV derivatives (live filters: trilinear, anisotropy 1), and a colour-coded 1024 mip pyramid shows which levels the GPU samples. Transparent geometry is hidden in this pass, so footprints are upper bounds.
- Second run, 9 positions (1, 3.25, 4.5, 5, 7, 9.5, 11, 11.25, 12), day and night: solid magenta (proves the swap reaches the screen), an 8×8 control, and two non-AI 2× stand-ins with normal GPU mips (hard-edged nearest 2×; smooth 2× with a strong unsharp mask). A/B/control repeated at night at 3.25, 5 and 7.
- Noise floor: two renders of the original differed in 0 pixels at all 78 positions; restoring the original gave 0 again. The canvas round trip changed nothing except the Range Rover `Image_5` (at most 1 level, premultiplied alpha). No console errors.

### Car size on screen

| Car | Positions visible | Median height | Tallest view | Stop 5 / 9.5 / 12 (tallest instance) |
|---|---|---:|---|---|
| Nissan Qashqai | 40 of 78 (5.0 to 17.0) | 58 px | 105×179 px at 7.0, parked, 49 m | 77 / 37 / 43 px |
| Range Rover | 53 of 78 (1.0 to 15.5) | 65 px | 124×193 px at 1.0, moving, 59 m | 62 / 44 / 51 px |

None of the seven candidates is a body texture: they are small parts, wheels, interior and underbody.

### Texel density

| Texture | Material (what it paints) | Positions / largest footprint | Texels per screen px: median at largest footprint / lowest 1st percentile anywhere | Pixels that would sample a 2× level |
|---|---|---|---|---|
| Qashqai `Image_2` | `qMaterial__2255` (156 triangles) | 39 / 69 px | 70 / 37 | none |
| Qashqai `Image_5` | `qnissan1` | 38 / 20 px | 92 / 22 | none |
| Qashqai `Image_7` | `wluntai_x1` (wheels) | 39 / 563 px | 20 / 6.0 | none |
| Range Rover `Image_4` | `INT_Leather/Metal/Mot/Plast`, emissive of `INT_Transp` | 53 / 3294 px | 0.07 / 0 | 94 % of its pixels |
| Range Rover `Image_5` | `INT_Transp` | 46 / 31 px | 76 / 26 | none |
| Range Rover `Image_8` | `material_21` (wheels) | 47 / 899 px | 58 / 7.9 | none |
| Range Rover `Image_3` | `under` (underbody) | 6 / 12 px | 15 / 0.5 | 7 of 19 px summed over the sweep |

The low `Image_4` density does **not** mean an under-resolved picture: the interior is swatch-mapped. Read from the GLB with `@gltf-transform` over its 41,393 `INT_*` triangles on this map: the median triangle covers 0.0005 texel² (largest UV extent 0.09 texels), 76 % of the interior surface area spans less than one texel per triangle, and on 98 % of the area the texels around the triangle vary by at most 8 levels. Each face reads a flat colour, so a larger map has no more detail to show; the hard-edged 2× below (at most 1 level) agrees.

### Frame differences, day sweep

Pixels changed by more than 2 / more than 5 levels (of 255) and the largest change, in a 2.9 million pixel frame. Each figure is the worst over the 78 positions.

| Texture | Half (256) | Control (64) | ±32 checker in a 1024 level 0 | Reading |
|---|---|---|---|---|
| Qashqai `Image_2` | 1 / 0, max 3 | 22 / 9, max 10 | 0 pixels changed | no gain |
| Qashqai `Image_5` | 0 / 0, max 1 | 7 / 0, max 4 | 0 pixels changed | no gain (weak control) |
| Qashqai `Image_7` | 0 / 0, max 1 | 0 / 0, max 1 | 0 pixels changed | **control failed**: A/B inconclusive; decided by the probe |
| Range Rover `Image_4` | 16 / 2, max 8 | 1178 / 674, max 48 | 694 / 242, max 18 | magnified, but see below |
| Range Rover `Image_5` | 10 / 1, max 8 | 44 / 14, max 26 | 0 pixels changed | no gain |
| Range Rover `Image_8` | 2 / 0, max 5 | 177 / 10, max 18 | 0 pixels changed | no gain |
| Range Rover `Image_3` | 0 / 0, max 0 | 0 / 0, max 1 | max 1 | **control failed**: A/B inconclusive; at most 12 px on screen |

At night (3 positions) halving changed at most 17 pixels by more than 2 levels (max 5, `Image_4`); the other textures stayed within 1 level.

### Second run: stronger controls and 2× stand-ins

Pixels changed by more than 2 levels / largest change, worst of 9 positions.

| Texture | Magenta, largest change (day) | 8×8, day | Hard 2×, day | Sharpened 2×, day | Sharpened 2×, night |
|---|---:|---|---|---|---|
| Qashqai `Image_2` | 161 | 34 / 21 | 0 / 1 | 4 / 3 | 1 / 3 |
| Qashqai `Image_5` | 205 | 19 / 13 | 0 / 1 | 0 / 1 | 0 / 1 |
| Qashqai `Image_7` | 201 | 4 / 3 | 0 / 1 | 0 / 1 | 0 / 1 |
| Range Rover `Image_4` | 225 | 1914 / 91 | 0 / 1 | 40 / 9 | 55 / 13 |
| Range Rover `Image_5` | 115 | 57 / 7 | 0 / 1 | 0 / 2 | 0 / 1 |
| Range Rover `Image_8` | 172 | 1107 / 120 | 0 / 1 | 7 / 5 | 1 / 3 |
| Range Rover `Image_3` | 38 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

- Qashqai wheels (`Image_7`): magenta repaints the wheels clearly, yet even an 8×8 copy moves the frame by at most 3 levels. At these shots the texture contributes little more than an average dark colour.
- Range Rover interior (`Image_4`) is the only texture that is magnified. Halving it, and a hard-edged 2×, leave the frame practically unchanged, which indicates the magnified pixels read flat swatches. The 64 control is plainly visible (the sunroof turns pale), so the test is sensitive there. A deliberately over-sharpened 2× reaches 9 levels by day and 13 by night on a few dozen pixels behind tinted glass. That is not a reason for a 1024² map (+4 MiB GPU).
- Crops of original / half / control and the diffs ×10, inspected for five textures (not Range Rover `Image_5` or `Image_3`, which had no crop), showed no difference visible to the eye between original and half.

### Limits

- No AI upscaler was run. The case rests on mip sampling (five textures never sample a doubled level) and on non-AI stand-ins for the interior. A model that invented new strong detail inside flat swatches is bounded only by the checker column.
- One machine, one browser, one window size, clear weather, English, scroll positions only (photo mode, intro stills and rain not covered). Night covers a few positions, not the sweep.
- Moving traffic was sampled where it happened to be during one pass; parked cars are deterministic.
- A larger window renders more pixels (not measured). At 2560×1440 the cars would be roughly 1.6× taller, which by calculation leaves the five minified textures above one texel per pixel.
- The half copy uses Chrome's canvas filter, not Lanczos.
- NPC, hero, boat and KTX2 candidates were not measured.

Evidence (temporary, session scratchpad, not committed): `/private/tmp/claude-503/s/067499913682/scratchpad/tex/` holds the scripts (`probe.js`, `sweep.py`, `extra.py`, `analyze.py`), results (`sweep.json`, `extra.json`, `crops.json`) and crops (`crop-*.png`, `crop2-*.png`).

## Appendix: every embedded texture on the default path

| GLB | Texture | Format | Size | Image KiB | GPU KiB (est.) | Slot | Risk |
|---|---|---|---|---:|---:|---|---|
| `npc/npc_pack.glb` | afro_diffuse | webp | 512x512 | 118 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | short01_diffuse | webp | 512x512 | 95 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | old_lightskinned_male_diffuse | webp | 1024x1024 | 76 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | ponytail01_diffuse | webp | 512x512 | 75 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow009 | webp | 512x512 | 71 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | short04_diffuse | webp | 512x512 | 51 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | bob02_diffuse | webp | 512x512 | 48 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | young_lightskinned_female_diffuse | webp | 1024x1024 | 46 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow012 | webp | 512x512 | 43 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | middleage_lightskinned_male_diffuse | webp | 1024x1024 | 40 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow008 | webp | 512x512 | 39 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | young_lightskinned_male_diffuse | webp | 1024x1024 | 38 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | plain_male_casualsuit02 | webp | 512x512 | 37 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | young_lightskinned_female_diffuse3 | webp | 1024x1024 | 36 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | young_lightskinned_female_diffuse2 | webp | 1024x1024 | 36 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | young_lightskinned_male_diffuse2 | webp | 1024x1024 | 35 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | young_lightskinned_male_diffuse3 | webp | 1024x1024 | 35 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | plain_male_casualsuit04 | webp | 512x512 | 34 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow002 | webp | 512x512 | 34 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | male_casualsuit03_diffuse | webp | 512x512 | 33 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow003 | webp | 512x512 | 32 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | shoes06_diffuse | webp | 512x512 | 32 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow004 | webp | 512x512 | 32 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | long01_diffuse | webp | 512x512 | 31 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow010 | webp | 512x512 | 31 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow001 | webp | 512x512 | 31 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | short03_diffuse | webp | 512x512 | 29 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | plain_male_casualsuit06 | webp | 512x512 | 28 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow005 | webp | 512x512 | 27 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | short02_diffuse | webp | 512x512 | 26 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | young_darkskinned_male_diffuse | webp | 1024x1024 | 25 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | middleage_darkskinned_male_diffuse | webp | 1024x1024 | 25 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow011 | webp | 512x512 | 23 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | shoes05_diffuse | webp | 512x512 | 22 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | young_darkskinned_female_diffuse | webp | 1024x1024 | 22 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | shoes02_diffuse | webp | 512x512 | 22 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | shoes01_diffuse | webp | 512x512 | 21 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | middleage_darkskinned_female_diffuse | webp | 1024x1024 | 20 | 5461 | baseColor | - |
| `npc/npc_pack.glb` | male_worksuit01_diffuse | webp | 512x512 | 19 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | male_casualsuit03_normal | webp | 256x256 | 17 | 341 | normal | - |
| `npc/npc_pack.glb` | male_casualsuit05_diffuse | webp | 512x512 | 16 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | lightblue_eye | webp | 512x512 | 13 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | shoes04_diffuse | webp | 512x512 | 12 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | bluegreen_eye | webp | 512x512 | 12 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | braid01_diffuse | webp | 512x512 | 12 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | brownlight_eye | webp | 512x512 | 11 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow007 | webp | 512x512 | 11 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | blue_eye | webp | 512x512 | 10 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | grey_eye | webp | 512x512 | 10 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | green_eye | webp | 512x512 | 9 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | eyebrow006 | webp | 512x512 | 9 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | brown_eye | webp | 512x512 | 7 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | shoes01_normal | webp | 256x256 | 6 | 341 | normal | - |
| `npc/npc_pack.glb` | shoes04_normal | webp | 256x256 | 6 | 341 | normal | - |
| `npc/npc_pack.glb` | shoes03_diffuse | webp | 512x512 | 5 | 1365 | baseColor | - |
| `npc/npc_pack.glb` | male_worksuit01_normal | webp | 256x256 | 4 | 341 | normal | - |
| `npc/npc_pack.glb` | male_casualsuit06_normal | webp | 256x256 | 3 | 341 | normal | - |
| `npc/npc_pack.glb` | male_casualsuit05_normal | webp | 256x256 | 3 | 341 | normal | - |
| `npc/npc_pack.glb` | male_casualsuit02_normal | webp | 256x256 | 2 | 341 | normal | - |
| `npc/npc_pack.glb` | male_casualsuit04_normal | webp | 256x256 | 2 | 341 | normal | - |
| `npc/reference/samuel_hero_lod0.glb` | Body_normal | webp | 2048x2048 | 2586 | 21845 | normal | - |
| `npc/reference/samuel_hero_lod0.glb` | Head_albedo | jpeg | 2048x2048 | 642 | 21845 | baseColor | - |
| `npc/reference/samuel_hero_lod0.glb` | Body_albedo | webp | 2048x2048 | 337 | 21845 | baseColor | - |
| `processed/landmarks/bigben.lod0.glb` | lod0_orm | ktx2 | 1024x1024 | 191 | 1365 | metallicRoughness/occlusion | - |
| `processed/landmarks/bigben.lod0.glb` | lod0_albedo | ktx2 | 1024x1024 | 146 | 1365 | baseColor | - |
| `processed/landmarks/bigben.lod0.glb` | lod0_emissive | ktx2 | 1024x1024 | 123 | 1365 | emissive | - |
| `processed/landmarks/copan.lod0.glb` | Copan_Lit_Windows | png | 384x192 | 4 | 384 | emissive | nearest+palette |
| `processed/landmarks/copan.lod1.glb` | Copan_Lit_Windows | png | 384x192 | 4 | 384 | emissive | nearest+palette |
| `processed/landmarks/masp.lod0.glb` | lod0_orm | ktx2 | 1024x1024 | 154 | 1365 | metallicRoughness/occlusion | - |
| `processed/landmarks/masp.lod0.glb` | lod0_albedo | ktx2 | 1024x1024 | 111 | 1365 | baseColor | - |
| `processed/landmarks/masp.lod0.glb` | lod0_emissive | ktx2 | 1024x1024 | 22 | 1365 | emissive | - |
| `processed/landmarks/se.lod0.glb` | lod0_orm | ktx2 | 1024x1024 | 186 | 1365 | metallicRoughness/occlusion | - |
| `processed/landmarks/se.lod0.glb` | lod0_albedo | ktx2 | 1024x1024 | 147 | 1365 | baseColor | - |
| `processed/landmarks/se.lod0.glb` | lod0_emissive | ktx2 | 1024x1024 | 119 | 1365 | emissive | - |
| `processed/vegetation/botanical-trees.glb` | botanical-bark-albedo | png | 1024x1024 | 1387 | 5461 | baseColor | - |
| `processed/vegetation/botanical-trees.glb` | botanical-leaf-albedo | png | 1024x1024 | 1086 | 5461 | baseColor | - |
| `processed/vegetation/botanical-trees.glb` | botanical-bark-normal | png | 512x512 | 754 | 1365 | normal | - |
| `processed/vehicles/honda-hr-v.full.glb` | Image_0 | jpeg | 1024x1024 | 369 | 5461 | baseColor | - |
| `processed/vehicles/honda-hr-v.full.glb` | Image_1 | jpeg | 1024x1024 | 45 | 5461 | baseColor | palette |
| `processed/vehicles/honda-hr-v.full.glb` | Image_2 | jpeg | 1024x512 | 33 | 2731 | baseColor | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_2 | png | 1024x1024 | 719 | 5461 | baseColor | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_1 | png | 1024x1024 | 636 | 5461 | baseColor | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_0 | png | 1024x1024 | 425 | 5461 | baseColor | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_5 | png | 512x512 | 226 | 1365 | baseColor | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_4 | png | 512x512 | 176 | 1365 | baseColor/emissive | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_8 | png | 512x512 | 112 | 1365 | baseColor | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_3 | png | 512x512 | 38 | 1365 | baseColor | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_6 | png | 128x64 | 5 | 43 | baseColor | - |
| `processed/vehicles/land-rover-range-rover.full.glb` | Image_7 | png | 64x64 | 4 | 21 | normal | tiny |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_0 | jpeg | 1024x1024 | 350 | 5461 | baseColor | - |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_6 | png | 1024x1024 | 313 | 5461 | metallicRoughness/occlusion | - |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_1 | png | 512x512 | 110 | 1365 | metallicRoughness/occlusion | - |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_4 | jpeg | 1024x1024 | 95 | 5461 | baseColor | - |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_7 | jpeg | 512x512 | 35 | 1365 | baseColor | - |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_5 | jpeg | 512x512 | 23 | 1365 | baseColor | - |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_3 | png | 256x256 | 21 | 341 | metallicRoughness/occlusion | - |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_8 | png | 256x256 | 20 | 341 | metallicRoughness/occlusion | - |
| `processed/vehicles/nissan-qashqai.full.glb` | Image_2 | jpeg | 512x512 | 10 | 1365 | baseColor | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_1 | png | 1024x1024 | 945 | 5461 | metallicRoughness/occlusion | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_4 | png | 1024x1024 | 589 | 5461 | metallicRoughness/occlusion | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_7 | png | 1024x1024 | 397 | 5461 | metallicRoughness/occlusion | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_9 | png | 1024x1024 | 174 | 5461 | metallicRoughness/occlusion | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_0 | png | 1024x1024 | 142 | 5461 | baseColor | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_5 | jpeg | 1024x1024 | 96 | 5461 | normal | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_10 | png | 1024x512 | 60 | 2731 | baseColor | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_2 | jpeg | 1024x1024 | 59 | 5461 | normal | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_3 | png | 1024x1024 | 39 | 5461 | baseColor | - |
| `processed/vehicles/toyota-corolla.full.glb` | Image_8 | jpeg | 1024x1024 | 17 | 5461 | normal | palette |
| `processed/vehicles/toyota-corolla.full.glb` | Image_6 | png | 1024x1024 | 7 | 5461 | baseColor | palette |
| `processed/vehicles/vw-t-cross.full.glb` | Image_2 | jpeg | 1024x1024 | 375 | 5461 | baseColor/emissive | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_4 | jpeg | 1024x1024 | 346 | 5461 | normal | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_6 | jpeg | 1024x1024 | 265 | 5461 | baseColor | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_8 | jpeg | 1024x1024 | 212 | 5461 | baseColor | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_3 | jpeg | 1024x1024 | 141 | 5461 | baseColor | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_9 | jpeg | 1024x1024 | 108 | 5461 | baseColor | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_1 | jpeg | 1024x1024 | 104 | 5461 | baseColor | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_5 | jpeg | 1024x1024 | 103 | 5461 | baseColor | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_0 | jpeg | 1024x1024 | 70 | 5461 | baseColor | - |
| `processed/vehicles/vw-t-cross.full.glb` | Image_7 | jpeg | 1024x1024 | 67 | 5461 | baseColor | - |
| `uber-boat/exports/uber_boat.glb` | mercury_atlas | png | 2048x2048 | 223 | 21845 | baseColor | - |
