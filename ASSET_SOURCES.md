# Asset sources

## Reference photographs only — 2027-01-01

MASP, the Gilbert Scott Building, the Palace of Westminster and the five towers of the London skyline were made after the photographs that Wikimedia Commons returns for their names, looked at in the browser. No photograph, texture or model was copied or ships with the site: the work is geometry and shader code (`js/world/landmark-finish.js`, `js/world/plaza-kit.js`) and original Blender models (`assets/processed/landmarks/london/*.glb`, built by `tools/landmarks/london-towers`, whose README lists the measures and where they come from).

## Pedestrians: Microsoft Rocketbox — 2026-12-29

| Asset | Path | Source | Author | Licence | Use |
|---|---|---|---|---|---|
| Rocketbox avatars and motion capture (36 people: 15 women, 17 men, 4 children; 49 clips) | `assets/npc/people/people.bin`, `assets/npc/people/people.ktx2` | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), official repository, `master`, downloaded 2026-12-29 | [Microsoft](https://github.com/microsoft/Microsoft-Rocketbox) | [MIT](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/LICENSE.md), notice shipped in `assets/npc/people/LICENSE.txt` and inside `people.bin` | Desktop pedestrians (`js/world/crowd3d.js`) and the closing character's body language (`js/world/figure-motion.js`) |

The owner approved the download (about 1.9 GB of sources) and the use on 2026-12-29. Licence read in the repository's `LICENSE.md`; its README records the move to MIT in November/December 2020. Sources stay in the git-ignored `assets/models/source/rocketbox/`. Rebuild: `tools/npc/people/fetch.py`, `extract.py`, `pack.mjs`; `cast.json` names every person and clip. Phones, and a visit where the pack cannot load, keep the MakeHuman pack below.

## Lossless vehicle delivery — 2026-11-06

The seven `assets/processed/vehicles/*.full.glb` files are losslessly compressed derivatives of the owner-approved Mini Cooper 2011 and the six regional fleet GLBs credited below. They retain the respective source licences and attribution obligations. The runtime prefers these derivatives and falls back to the original full-quality files on failure; the older simplified assets remain an explicit debug opt-in.

Generated with `tools/pipeline/compress-lossless.mjs` using the existing Meshopt tooling, with no geometry simplification, vertex quantization, normal changes, texture resizing or texture recompression. Round-trip checks verify vertex and image bytes, ordered triangles/winding (allowing cyclic index rotation), transforms, and material/rig metadata. The seven files total 81.33 MiB versus 127.25 MiB for their unchanged source GLBs. This is a delivery change within the owner's performance-fix request, not approval for new external models.

Every non-code asset that ships in this repository. External assets must be CC0/public domain or clearly permissive; ambiguous licence = not used. Since 2026-10-27, Sketchfab and NC/SA-licensed assets are allowed when the owner approves the specific asset; record the licence obligations (attribution, share-alike) in its row.

| Asset | Path | Source | Author | Licence | Use |
|---|---|---|---|---|---|
| Mini Cooper S Hardtop 2011 | `assets/vehicles/mini-cooper-2011.glb` | [Owner-supplied model](https://sketchfab.com/3d-models/mini-cooper-s-hardtop-2011-6db3d61688174cb5b82f0206e20c004f), approved 2026-10-29. Prepared in Blender by `tools/vehicles/mini-cooper-f56/prepare_mini_2011.py`: normalized scale/axes, pearl body/bonnet, red roof/mirrors, twin red bonnet stripes matching the previous Mini, four source-detailed wheel pivots; no decimation. | [Nieve5677](https://sketchfab.com/iori308408) | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/), retain attribution | Replaces the F56 for player and ambient Minis; legacy F56 asset retained unused |
| Park tree atlas (4 painted trees, 2 used) | `assets/trees/park-atlas.png` | Generated in-project 2026-10-19 (prompt in `assets/trees/README.md`) | project | Original, project-owned | Instanced tree billboards |
| Avatar / memoji | `assets/avatar.png`, `assets/memoji-wave.png` | Site owner | Samuel Catalano | Owner's own | UI + in-world figure |
| A330 airliner, phones and fallback; the desktop one is built in code, see below | `assets/vehicles/a330.glb` | Generated in-project by `tools/vehicles/a330/build_a330.py` (Blender, original geometry) | project | Project-owned | Flyover aircraft |
| Double-decker bus (London + Glasgow liveries), phones and fallback; desktop buses are built in code, see below | `assets/vehicles/double-decker-bus.glb` | Original procedural model authored in Blender by `tools/vehicles/double-decker-bus-dd/build_bus_dd.py` (no third-party mesh since the 2026-10-29 rebuild; the earlier Sketchfab "London DD Bus" by jsa201077, CC-BY-4.0, is no longer used). | Original work | No attribution required. |
| Caio Millennium II on Volvo B10M articulated bus (São Paulo livery), phones and fallback; the desktop one is built in code, see below | `assets/vehicles/sao-paulo-bus.glb` | Original model authored procedurally in Blender by `tools/vehicles/caio-millennium-volvo-b10m/build_sao_paulo_bus.py` from reference proportions of the real vehicle (no third-party mesh; replaces the earlier Sketchfab "CAIO MILLENNIUM VOLVO B10M" import by Dayzaplandia, CC-BY-4.0, which is no longer used) | Project (original work) | Original, no attribution required | São Paulo articulated bus hero and ambient visuals |
| Toyota Corolla 2020 | `assets/vehicles/toyota-corolla.glb` | [Toyota Corolla 2020](https://sketchfab.com/3d-models/toyota-corolla-2020-6d7d34ee42734d1ab28a6b1f1c5fc4fc), normalized and material meshes joined by `tools/vehicles/regional-fleet/prepare_source_glb.py` | ItsDiyor | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/); attribution required, modified | BR/UK ambient fleet |
| Volkswagen T-Cross 2021 | `assets/vehicles/vw-t-cross.glb` | [2021 Volkswagen T-Cross 280 TSI](https://sketchfab.com/3d-models/2021-volkswagen-t-cross-280-tsi-e7a833769e774e62a6500c294cb1aea6), normalized and material meshes joined by `tools/vehicles/regional-fleet/prepare_source_glb.py` | Ddiaz Design | [CC-BY-NC-SA-4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); attribution required, derivative remains CC-BY-NC-SA-4.0; modified | BR/UK ambient fleet |
| Nissan Qashqai 2018 | `assets/vehicles/nissan-qashqai.glb` | [2018 Nissan Qashqai](https://sketchfab.com/3d-models/2018-nissan-qashqai-ef3c5a9808b44b44ac600ad4431b8680), normalized and material meshes joined by `tools/vehicles/regional-fleet/prepare_source_glb.py` | Ddiaz Design | [CC-BY-NC-SA-4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); attribution required, derivative remains CC-BY-NC-SA-4.0; modified | UK ambient fleet |
| Honda HR-V e:HEV 2022 | `assets/vehicles/honda-hr-v.glb` | [2022 Honda HR-V e:HEV](https://sketchfab.com/3d-models/2022-honda-hr-v-ehev-e9128a46adc34e5e995ab7e8ad36339c), normalized and material meshes joined in Blender by `tools/vehicles/regional-fleet/prepare_source_glb.py` | [tonielpro520](https://sketchfab.com/tonielpro520) | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/); attribution required, modified | BR/UK ambient fleet |
| Land Rover Range Rover Supercharged 2008 | `assets/vehicles/land-rover-range-rover.glb` | [2008 Land Rover Range Rover Supercharged](https://sketchfab.com/3d-models/2008-land-rover-range-rover-supercharged-43fe3d9855ef409892d976bd8850d819), normalized and material meshes joined in Blender by `tools/vehicles/regional-fleet/prepare_source_glb.py` | [Ddiaz Design](https://sketchfab.com/ddiaz-design) | [CC-BY-NC-SA-4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); attribution required, derivative remains CC-BY-NC-SA-4.0; modified | BR/UK ambient fleet |
| Mercedes-Benz E63 AMG S Wagon 2018 | `assets/vehicles/mercedes-e63-amg-s-wagon.glb` | [2018 Mercedes-Benz E63 AMG S Wagon](https://sketchfab.com/3d-models/2018-mercedes-benz-e63-amg-s-wagon-da7dc289aeee4c8590762a1218b1bc6d), normalized and material meshes joined in Blender by `tools/vehicles/regional-fleet/prepare_source_glb.py` | [SINNIK](https://sketchfab.com/sinnik) | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/); attribution required, modified | BR/UK ambient fleet |
| Mini Cooper (F56) | `assets/vehicles/mini-cooper.glb` | [2014 Mini Cooper S (F56)](https://sketchfab.com/3d-models/2014-mini-cooper-s-f56-bec89391257c426d824a8b0434bbcf6b) on Sketchfab, built by `tools/vehicles/mini-cooper-f56/build_mini_f56.py` (owner-approved 2026-10-27). Modifications: filtered to visible parts without triangle decimation (~127.7k exported triangles), textures removed, re-materialed to the runtime `Car*` roles, bonnet stripes/roof/mirror caps split into `CarRoof`, 96-segment tyres with four shallow circumferential grooves, wheels re-rigged as FL/FR/RL/RR nodes. Source file is gitignored (`assets/models/source/`) (file removed from the repo 2026-10-29; rebuild with the listed script) | [Ddiaz Design](https://sketchfab.com/ddiaz-design) (owner's brother) | [CC-BY-NC-SA-4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); the derivative GLB stays CC-BY-NC-SA-4.0, attribute Ddiaz Design | Player Mini + ambient Minis |
| London Black Cab (LTI TX4) | `assets/vehicles/london-cab.glb` | [LTI TX4 London Taxi](https://sketchfab.com/3d-models/lti-tx4-london-taxi-9e57abf043744b86adbbc96083da637b) on Sketchfab, built by `tools/vehicles/london-cab-tx4/build_cab_tx4.py`. Modifications: decimated from 825k to ~8.2k tris, hidden faces culled, textures removed, re-materialed to the six runtime `Cab*` buckets with vertex colours (lamps white/amber/red, added amber roof-sign slab and radiator backing), tyres and rims rebuilt as revolves, wheels re-rigged as FL/FR/RL/RR nodes. Source file is gitignored (`assets/models/source/`) | [Nieve5677](https://sketchfab.com/iori308408) | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/); attribution required: "LTI TX4 London Taxi" by Nieve5677, modified (decimated, re-materialed, re-rigged) | Four ambient London cabs (replaces the procedural cab in `tools/vehicles/london-cab/`) |
| Duke of Wellington statue | `assets/landmarks/wellington.glb` (phones), `assets/processed/landmarks/wellington.hd.glb` (desktop, 2026-12-30) | Desktop: generated in-project by `tools/landmarks/wellington/build_hd.py` with `statue.py` and `clay.py` (Blender; original geometry, no textures; seven photographs supplied by the owner used for measuring only and not in the repository; external geometry: none). Phones: generated in-project by `tools/landmarks/wellington/build_wellington.py` (Blender, original sculptural geometry, revised 2026-11-14 using [Art UK](https://artuk.org/discover/artworks/equestrian-monument-to-the-duke-of-wellington-254058) and [Exeter Cast in Stone](https://castinstone.exeter.ac.uk/database/s/en/item/3769) photographs as visual references only; no reference pixels or external geometry) | project | Project-owned | Existing Glasgow statue visual; procedural fallback retained |
| Reference photos/sheets | `assets/models/source/ref/*` | Visual reference only, not rendered | — | Reference only; never shipped in-world | Modelling reference |
| Architecture atlas, clock faces, noise, sky discs, plaques, pedestrian atlas | generated at runtime (canvas) | Procedural, in-project code | project | Project code | Materials |
| Intro mouse scroll animation and still | `assets/ui/mouse-scroll.gif`, `assets/ui/mouse-scroll-spritesheet.png` | Created by the owner and supplied in the 2026-11-16 request (owner's statement of origin; blue parts recoloured to black on 2026-11-16 at the owner's request, hand untouched) | Samuel Catalano (owner) | Original do dono (owner's own); no third-party licence | Intro navigation hint; first spritesheet frame for reduced motion |
| Opening film, the career clock | `assets/opening/clock-en.mp4`, `assets/opening/clock-pt.mp4`, and their first frames `assets/opening/clock-en.webp`, `assets/opening/clock-pt.webp` | Rendered out of this site's own city by `tools/opening/clock/render.py`: the live scene rolled round a cylinder, with a dial, rim, lawn and sky modelled in code. The sky is a 360° HDR panorama painted from the site's own cloud noise; no external HDRI, picture or footage. Lettering in Hammersmith One, from `js/content.js`. The city shown includes the vehicle, tree, landmark and pedestrian models credited in this file, under their terms | project | Project-owned, except the credited models it shows | Desktop opening (owner-approved 2026-12-27; São Paulo and the landing rendered again 2026-12-29) |
| The live career clock: sky, city and dial | `assets/opening/world-sky.avif`, `assets/opening/world-city.avif`, `assets/opening/world-dial.avif` | The same rendered world as the film, photographed straight on by `tools/opening/clock/render.py --only world` and cut into three pictures with transparency: the painted 360° sky, the buildings, and the clock with its trees and lamps. No external picture. The city shown includes the vehicle, tree and landmark models credited in this table, under their terms | project | Project-owned, except the credited models it shows | Entrance at 1024 px and wider (owner-approved 2026-12-27) |
| Boarding atlas backdrop | `assets/opening/boarding-atlas.webp`, `assets/opening/boarding-atlas-pt.webp` | A frame of the former map opening (removed 2026-12-27; its sources and bake script are in git history before that date), rendered with localized geographical labels. Elevation from [NOAA ETOPO 2022](https://doi.org/10.25921/fd45-gt74), land cover and vectors from [Natural Earth](https://www.naturalearthdata.com/). Opaque 2880 × 1800 WebP per language | Natural Earth contributors and NOAA NCEI | [Natural Earth public domain](https://www.naturalearthdata.com/about/terms-of-use/), [ETOPO free to use and redistribute](https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s.das) | Full-frame map behind the boarding ticket below 1024 px |

Desktop buses (2026-12-31): original geometry and drawings in code (`js/world/bus-skins.js`). Proportions were measured on Wikimedia Commons photographs, used as reference only; none is shipped: "Viasul - 5 1756 - Flickr - Rafael Delazari" by Rafael Delazari from Belo Horizonte, Brazil (CC BY 2.0), "CAIO Induscar Millennium II MB O500MA - Sambaíba Transportes Urbanos - SP - 2 1551" by LeoMSantos (CC BY-SA 3.0), "2014 Wright New Routemaster - 52811396892" by hugh llewelyn (CC BY-SA 2.0), "(GBR-London) First Bus London LT83 LTZ1083 148 2025-06-14" by S5A-0043 (CC BY 2.0), "London United bus LT123 (LTZ 1123), route 148, 14 August 2014 (2)" by Oast House Archive (CC BY-SA 2.0), "SK68LXE First Glasgow 33216 ADL Enviro400MMC" by km30192002 (CC BY 2.0), "SK68LWW First Glasgow 33208 ADL Enviro400MMC" by km30192002 (CC BY 2.0). No operator's logo, advertisement or real plate is drawn; the roundel was already on the earlier bus.

Desktop airliner (2026-12-31): original geometry, paint and lettering in code (`js/world/airliner.js`, `js/world/airliner-livery.js`), after the British Airways A350-1000. Measured on Wikimedia Commons photographs, used as reference only; none is shipped: "(JPN-Tokyo) British Airways Airbus A350-1041 G-XWBC @ RJTT 2026-06-10" by S5A-0043 (CC BY 4.0), "Plane Eyre" by Cityswift (CC BY 2.0), "G-XWBA 30072019LHR (48431356721)" and "G-XWBA 22082019LHR (48629957566)" by John Taggart (CC BY-SA 2.0), "British Airways Airbus A350-1000 G-XWBK MD1" by Acroterion (CC BY-SA 4.0), "British Airways, G-XWBC, Airbus A350-1041 at LHR 01" by DaHuzyBru (CC BY-SA 4.0), "Helicopter Trip views 24th August 2022 - 15" by Brian Adamson (CC BY 2.0), "G-XWBB(A35K)British Airways" by JCSigma2000 (CC BY-SA 4.0), "G-XWBA A350-1000 British Airways LHR 4.11.20" by Colin Cooke Photo (CC BY-SA 2.0). The name, the ribbon and the flag of the airline are drawn because the owner asked for its aircraft; they are trademarks of British Airways, which has no part in this site. No crest, engine maker's badge or real registration.

Desktop London Eye (2026-12-31): original geometry in code (`js/world/london-eye.js`, cables in `js/world/rods.js`). Measured on Wikimedia Commons photographs, used as reference only; none is shipped: "London Eye at sunset 2013-07-19" by Bob Collowan (CC BY-SA 3.0); "London Eye - panoramio (25)" by TomasEE (CC BY 3.0); "Cable supports for the London Eye" by chris.rycroft (CC BY 2.0); "London Eye Twilight April 2006" by Diliff (CC BY 2.5); "Hub of the London Eye - geograph.org.uk - 8227040" by Dave Croker (CC BY-SA 2.0); "London Eye (6481376815)" by Tony Hisgett from Birmingham, UK (CC BY 2.0); "DSC5965 - Flickr - dconvertini" by dconvertini (CC BY-SA 2.0); "London Eye DSC5626 - Flickr - dconvertini" by dconvertini (CC BY-SA 2.0); "London Eye DSC5624 - Flickr - dconvertini" by dconvertini (CC BY-SA 2.0); "Drive mechanism for the London Eye - geograph.org.uk - 8229865" by Dave Croker (CC BY-SA 2.0); "London Eye - panoramio (57)" by fotogoocom (CC BY 3.0); "DSC5942 - Flickr - dconvertini" by dconvertini (CC BY-SA 2.0); "Empty Capsule (2113102913)" by Ian Muttoo from Mississauga, Canada (CC BY-SA 2.0); "2024--15 September--London Eye Capsule and Palace of Westminster" by LittleRoamingChief (CC BY 2.0). No sponsor's name or colour is drawn.

North Star upgrade (2026-10-21): city architecture and landmarks use procedural geometry built in code from visual references. The regional ambient fleet now uses the attributed Sketchfab models listed above. No external HDRIs were added.

## Regional traffic fleet — 2026-10-26

Six user-supplied Sketchfab models, normalized and batched in Blender by `tools/vehicles/regional-fleet/prepare_source_glb.py`. Supplied geometry and authored materials are retained; models are 155k–497k triangles with 6–31 source materials. Paint materials are tinted to the ambient metallic palette at runtime; wheels are split from source geometry for animation. Per-model attribution, source URLs, dimensions and wheel data are recorded in `tools/vehicles/regional-fleet/models.json`.

| Model | Asset | Region |
|---|---|---|
| Toyota Corolla (E210 sedan) | `assets/vehicles/toyota-corolla.glb` | BR, UK |
| Volkswagen T-Cross | `assets/vehicles/vw-t-cross.glb` | BR, UK |
| Nissan Qashqai (J11 facelift) | `assets/vehicles/nissan-qashqai.glb` | UK |
| Honda HR-V e:HEV | `assets/vehicles/honda-hr-v.glb` | BR, UK |
| Land Rover Range Rover Supercharged | `assets/vehicles/land-rover-range-rover.glb` | BR, UK |
| Mercedes-Benz E63 AMG S Wagon | `assets/vehicles/mercedes-e63-amg-s-wagon.glb` | BR, UK |


## Sky and weather — 2026-10-26

Sun/halo/full-moon maps are original runtime canvas generation in `js/world/sky.js`; clouds, stars, layered rain, puddles and ripple masks are original procedural shaders in `sky.js`, `rain.js`, `wet-surfaces.js` and `water.js`. Project-owned code; no external textures, geometry, HDRIs or reference pixels.

## Big Ben + Palace of Westminster river frontage — 2026-10-29

| Asset | Path | Source | Licence |
| --- | --- | --- | --- |
| Big Ben + Palace of Westminster river frontage | `assets/processed/landmarks/bigben.lod{0,1}.glb` (phones), `bigben.hd.glb` (desktop, 2026-12-30) | Generated in-project by `tools/landmarks/bigben/build_bigben.py` and `tower.py` (Blender; original geometry and baked textures; photos used as visual reference only, for the desktop tower two supplied by the owner on 2026-12-30 and not in the repository; external geometry: none) | Project-owned |
| Catedral da Se (Sao Paulo) | `assets/processed/landmarks/se.lod{0,1}.glb` (phones), `se.hd.glb` (desktop, 2026-12-30) | Generated in-project by `tools/landmarks/se/build_se.py` (Blender; original geometry and baked textures; reference descriptions only; external geometry: none) | Project-owned |

## Tower Bridge — 2026-10-29

| Asset | Path | Source | Licence |
| --- | --- | --- | --- |
| Tower Bridge (London) | `assets/processed/landmarks/towerbridge.lod{0,1}.glb` (phones), `towerbridge.hd.glb` (desktop, 2026-12-30) | Generated in-project by `tools/landmarks/towerbridge/build_towerbridge.py` and, for desktop, `build_hd.py` with `faces.py` (Blender; original geometry and baked textures; photos used as visual reference only, for desktop four supplied by the owner on 2026-12-30 and not in the repository; external geometry: none) | Project-owned |

## MASP — 2026-10-29

| Asset | Path | Source | Licence |
| --- | --- | --- | --- |
| MASP (Sao Paulo) | `assets/processed/landmarks/masp.lod{0,1}.glb` | Generated in-project by `tools/landmarks/masp/build_masp.py` (Blender; original geometry and baked textures; photos used as visual reference only; external geometry: none) | Project-owned |

## Townhouse modular kit — 2026-10-29

| Asset | Path | Source | Licence |
| --- | --- | --- | --- |
| Townhouse facade module library | `assets/processed/buildings/townhouse-kit.glb` | Generated in-project by `tools/buildings/townhouse-kit/build_townhouse_kit.py` (Blender; original authored geometry and simple role materials; no external meshes or textures) | Project-owned |

Rebuild command: `blender -b --factory-startup -P tools/buildings/townhouse-kit/build_townhouse_kit.py`. Module names, counts, geometry, role hierarchy, and valid bounds are asserted by the generator; see `tools/buildings/townhouse-kit/README.md` for the coordinate and anchor contract.

## Shop and midrise modular kits — 2026-10-29

| Asset | Path | Source | Licence |
| --- | --- | --- | --- |
| Shop facade module library | `assets/processed/buildings/shop-kit.glb` | Generated in-project by `tools/buildings/shop-kit/build_shop_kit.py` (Blender; original authored geometry and simple role materials; no external meshes or textures) | Project-owned |
| Office facade module library | `assets/processed/buildings/office-kit.glb` | Generated in-project by `tools/buildings/office-kit/build_office_kit.py` (Blender; original geometry, role materials only) | Project-owned |
| Tower facade module library | `assets/processed/buildings/tower-kit.glb` | Generated in-project by `tools/buildings/tower-kit/build_tower_kit.py` (Blender; original geometry, role materials only) | Project-owned |
| Midrise facade module library | `assets/processed/buildings/midrise-kit.glb` | Generated in-project by `tools/buildings/midrise-kit/build_midrise_kit.py` (Blender; original authored geometry and simple role materials; no external meshes or textures) | Project-owned |

Rebuild commands: `blender -b --factory-startup -P tools/buildings/shop-kit/build_shop_kit.py` and `blender -b --factory-startup -P tools/buildings/midrise-kit/build_midrise_kit.py`.

## NPC POC (North Star, five skinned NPCs) — 2026-10-31

| Asset | Path | Source | Licence |
| --- | --- | --- | --- |
| NPC pack: NPC_A to NPC_E, one shared armature (53 bones), walk clip `NPC_Walk` | `assets/npc/npc_pack.glb` | Generated in-project. Bodies: MPFB 2.0.18 macros (`tools/npc/npc_bodies.py`). Walk: Quaternius UAL1 `Walk_Loop`, retargeted in world space (`tools/npc/npc_retarget.py`, `tools/npc/npc_walk_check.py`). Garments, hair and vertex colours: procedural (`tools/npc/npc_build.py`, `tools/npc/hair_styles.py`, project code). Rebuild with `NPC_OUT=<dir> NPC_UAL=<UAL1_Standard.glb> blender -b --factory-startup -P tools/npc/npc_walk_check.py`, then `-P tools/npc/npc_bodies.py`, then `-P tools/npc/npc_build.py`. | Derived. MPFB base mesh: CC0 1.0 (asset licence, checked 2026-10-31; the MPFB code is GPL-3.0-or-later and is not distributed). UAL1 animation: CC0 1.0 (Quaternius `License.txt` in the pack). |


### NPC textured pack (MakeHuman system assets) — 2026-11-01

| Asset | Path | Source | Licence |
| --- | --- | --- | --- |
| NPC pack v2: 21 people (NPC_A..L, NPC_O..T, plus 3 children NPC_KA/KB/KC on a second child armature `ChildRig` with clips NPC_Walk_C/2_C/3_C, built from MPFB child macros and the same UAL walk and CC0 MakeHuman assets, pack 10.0 MB; O..T reuse bodies of earlier people with other skin, hair and clothes), each a low-poly body proxy (male1591 / female1605) with a skin, a clothes suit, shoes, hair, eyebrows, eyelashes and eyes; one shared armature and the clips NPC_Walk/2/3 | `assets/npc/npc_pack.glb` | MakeHuman system assets pack (`makehuman_system_assets_cc0.zip`, official page https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html, every item listed as CC0; each .mhclo/.mhmat header: "explicitly released as CC0 in september 2020"). Fitted by MPFB 2.0.18 in `tools/npc/npc_mh_build.py`; textures downscaled (skin 1024, others 512, normals 256) and stored as WebP. Bodies, rig and walk clips as in the NPC POC row above. Assets used: skins young/middleage african/asian/caucasian; clothes male_casualsuit01-06, male_worksuit01, female_casualsuit01, shoes01-06; hair short01-04, afro01, long01, ponytail01, braid01, bob02; eyebrow001-012; eyelashes01; eyes low-poly (brown, brownlight, green, blue, bluegreen, lightblue). | CC0 1.0 (checked 2026-11-01 on the official pack page and in the asset files). |

### Owner-reference NPC — 2026-11-04

| Asset | Path | Source | Licence / permission |
| --- | --- | --- | --- |
| Samuel reference character, one skinned LOD, Idle/Walk/Wave | `assets/npc/reference/samuel_hero_lod0.glb` | Five owner-supplied photographs; local AssetFurnace 0.5.4 / Pixal3D single-view reconstruction, original-photo colour projection, owner-directed eye and abdomen corrections. Authoring scripts: `tools/npc/reference_*.py`, `assemble_reference_npc.py`, `fix_reference_eyes.py`, `compress_reference_glb.py`. Private sources/Blender masters under ignored `assets/models/source/realistic-npc-20261104/`. | Owner explicitly requested this likeness and clothing on 2026-11-04. Photos and Beatles shirt artwork are not declared CC0 or relicensed as standalone assets. No source photographs or model weights ship with the site. |
| Reconstruction / matting / enhancement tools | Local authoring only; not distributed | [Pixal3D](https://github.com/TencentARC/Pixal3D/blob/master/LICENSE), local `raven38/pixal3d-sv-q8_0-v1`; bundled [DINOv3 encoder](https://github.com/facebookresearch/dinov3/blob/main/LICENSE.md); [BiRefNet](https://github.com/ZhengPeng7/BiRefNet/blob/main/LICENSE); [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN/blob/master/LICENSE) x4plus | Pixal3D code/flow weights MIT; encoder separately under DINOv3 License (not MIT); BiRefNet MIT; Real-ESRGAN BSD-3-Clause. Owner approved the 63.9 MB Real-ESRGAN download explicitly; images remained local. |
| Reference rig donor and motion | Included as deform bones / retargeted animation in the character GLBs | MPFB 2.0.18 `game_engine` donor used only for weight/rig transfer, not visible likeness. Existing Quaternius Universal Animation Library 1 `Idle_Loop` and `Walk_Loop`, retargeted with the project helper. | MPFB base asset CC0 1.0; MPFB code GPL-3.0-or-later is not distributed. Quaternius UAL1 CC0 1.0, original `License.txt` checked locally. |

**2026-11-06 texture update:** the body sides and the sides/back/top of the head now also take colour from 13 owner-supplied turnaround views (8 body, 6 head; per the owner's note, AI-generated from the front photograph, so likeness in unseen angles is not guaranteed). Reprojected locally by `tools/npc/export_posed_uv.py` + `tools/npc/reproject_views.py`; front of body, back of body and the approved face keep their photo-derived texels. The views stay private (OneDrive folder and ignored scratch); none ship with the site.

Single-view inferred hidden geometry, staging height (1.78 m) and eye colour are documented in [the execution ledger](docs/plans/2026-11-04-realistic-npc.md). The character is an opt-in one-slot pilot (`?referenceNpc=1`), not a crowd-wide replacement.

### Samuel, rebuilt from his photographs — 2026-12-29

| Asset | Path | Source | Licence / permission |
| --- | --- | --- | --- |
| Closing character on desktop: clothes, skin and loose hairs on one skeleton, `Idle` and `Wave` | `assets/npc/samuel/samuel.glb` (3,825,364 bytes) | Eighteen photographs supplied by the owner for this purpose on 2026-12-29. Local Pixal3D reconstructions, original-photo colour. Authoring scripts and steps: `tools/npc/samuel/`. | The owner's own likeness, at his request. No photograph ships or is in the repository; they stay in a folder of the owner's outside it. The Beatles artwork is on the shirt he wears in the photographs; it is not relicensed. |
| Skeleton, skin weights, arms and hands, movements of the face | Included in the file as bones, weights and shapes | MPFB / MakeHuman base body and its facial units | CC0 1.0 |
| Lines and nails of the hands | Included in the skin sheet, recoloured | Skin texture of `Male_Adult_01`, Microsoft Rocketbox | MIT, notice in `assets/npc/samuel/LICENSE.txt` |
| Motion | `Wave` retargeted from the earlier character | The procedural raised-elbow greeting on the CC0 Quaternius idle, recorded above | As recorded above |
| Reconstruction tools | Local authoring only; not distributed | Pixal3D weights already on the machine, single and multi view; MediaPipe face marks | Pixal3D MIT; its DINOv3 encoder under the DINOv3 License; MediaPipe Apache-2.0. Nothing of them ships and nothing was uploaded. |

Phones, `?fx=-samuel` and a visit where this file cannot load keep the earlier character below.

### Authored tree models — 2026-11-03

| Asset | Path | Source | Author | Licence | Use |
|---|---|---|---|---|---|
| Mighty Oak Trees (three tree variants) | Excluded from runtime | [Owner-supplied model](https://sketchfab.com/3d-models/mighty-oak-trees-4f6ab5594a8a415aba3f958682b9ced5), conversion reviewed with `tools/vegetation/build_trees.py` | [Jagobo](https://sketchfab.com/jagobo) | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/), attribution required | Excluded after desktop review: all three converted crowns rendered as sparse, detached foliage fragments |
| Realistic Tree | `assets/processed/vegetation/realistic-tree.glb` | [Owner-supplied model](https://sketchfab.com/3d-models/realistic-tree-d989c0f801d847b9a74992ec4ddcfdfc), prepared and optimized with `tools/vegetation/build_trees.py` and `tools/vegetation/build_trees.sh` | [Daniel](https://sketchfab.com/danielpetrov) | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/), attribution required | Deterministic tree variant with LODs |
| Tree GN | Excluded from runtime | [Owner-supplied model](https://sketchfab.com/3d-models/tree-gn-40da979cb23f492583ec89c4196cff4e), conversion reviewed with `tools/vegetation/build_trees.py` | [TechArtBGN](https://sketchfab.com/TechArtBGN) | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/), attribution required | Excluded after desktop review: its thin foliage still reads as sparse twigs at game scale |

Use of the supplied tree assets was explicitly requested by the owner on 2026-11-03. The runtime uses the full-canopy Realistic Tree with two mesh LODs and one impostor; the supplied Mighty Oak and Tree GN sources remain recorded above but are excluded because their foliage reads as sparse at game scale. KTX2 texture compression and Meshopt geometry compression are applied by the local pipeline. The original source files remain owner-supplied and are not copied into the shipped site.

- `assets/npc/reference/samuel_hero_lod0.glb` is the closing character in `js/world/figure.js`, built from the owner's own reference photos, approved by the owner on 2026-11-04. Its `Wave` clip is procedural (`build_wave` in `tools/npc/reference_rig.py`) on top of the CC0 Quaternius Idle already recorded above.

## Tower Bridge references — 2026-11-07

The Tower Bridge GLBs are procedural. No external 3D model, texture or image ships with them. The references below informed proportions and parts; they are not redistributed.

- Elevation of the Tower Bridge, from R. Routledge, *Discoveries & Inventions of the Nineteenth Century*, 13th ed., 1900: [Wikimedia Commons, File:Tower bridge schm020.png](https://commons.wikimedia.org/wiki/File:Tower_bridge_schm020.png). Licence: public domain (PD-old, scan). Used for the tower and turret silhouette, walkway height, bascule leaves, Gothic lancets and span proportions.
- Official dimensions: [Top facts](https://www.towerbridge.org.uk/stories/top-facts-of-tower-bridge) and [Timeline](https://www.towerbridge.org.uk/stories/timeline-the-construction-of-tower-bridge). Used: crests about 63 m above road, walkways 42–43.5 m above high water, 61 m central span, bascule chambers 27 m high. Figures that conflict between sources (overall width, walkway height) were not used as hard inputs.
- Cross-check of spans: [Structurae, Tower Bridge](https://structurae.net/en/structures/tower-bridge). Not used as model inputs.
- Historical context: [Wikipedia, Tower Bridge](https://en.wikipedia.org/wiki/Tower_Bridge) (construction 1886–1894; Horace Jones and John Wolfe Barry).

Scale decision: the owner, 2026-11-07, kept the frozen envelope, so the bridge is drawn at K = 0.40 of real metres. A real-scale rebuild needs an envelope and sightline review first.

## Mercury Clipper independent asset — 2026-11-09

`assets/uber-boat/exports/uber_boat.glb` and `assets/uber-boat/blender/uber_boat.blend` are original procedural geometry and an originally rasterized 2K livery atlas, created at the owner's explicit request on 2026-11-09. No external 3D model, photograph or downloaded texture is embedded or redistributed. The owner's subsequent request authorized replacing all seven Thames boats with shared instances at uniform 0.40 scene scale, initially preserving their moorings and the river layout. The latest placement correction reduces the runtime fleet to five, only on the Thames, in opposite-facing lanes; Pinheiros and Clyde remain boat-free.

Primary reference sources: [operator fleet](https://www.thamesclippers.com/whats-on-board/fleet), [builder delivery dimensions](https://www.wightshipyard.com/single-post/2017/08/22/wight-shipyard-delivers-iconic-ferries-for-london), [operator Mercury photograph](https://www.thamesclippers.com/media/b3gjs0vs/mx102988.jpg?width=2000&quality=90), and [operator Hunt Mk II floorplan](https://www.thamesclippers.com/media/wm3nr2kw/hunt-mk-ii-floorplan.png). These are references only; their photographs/plans are not relicensed. The nine owner-supplied images were also inspected, with synthetic views subordinate to primary sources. Uber Boat and Thames Clippers branding remain their respective owners' marks and are not declared CC0. Full reference and uncertainty record: [asset reference notes](assets/uber-boat/references/README.md).

## Landmark entrance refinement — 2026-11-12

Owner authorized removing solid black portal backgrounds on Tower Bridge and Catedral da Sé. Existing project-owned authoring sources were refined: Tower Bridge now has continuous open stone carriageway vaults at both existing LODs; Sé LOD0 has a recessed paneled oak door with bronze fittings baked into the same single atlas. No external geometry, imagery, texture, licence or attribution was added.

2026-11-12 city rendering audit: regenerated the project-owned Tower Bridge GLBs after correcting face-orientation hints (direction transform excludes deck translation). Existing source/provenance and materials retained; no external asset added.

## Sound system — 2026-11-13

The original sound system is procedural. Most sounds (rain, wind, thunder, city beds, bus engine, passing cars, horns, boat horn, plane, crowd murmur, footsteps, birds, gulls, crickets, Big Ben and Glasgow bells, UI clicks, camera shutter) are synthesized at runtime with native Web Audio in `js/audio/`. Those synthesized voices require no external attribution. Recorded assets are listed below.

### Cadu announcements in Brazilian Portuguese

- Shipped: `assets/audio/cadu/*.mp3`, mono at 24 kHz and 64 kbps with a −19 LUFS target. Generated offline from the Portuguese copy in `js/content.js` using [Piper Cadu Medium](https://huggingface.co/rhasspy/piper-voices/blob/main/pt/pt_BR/cadu/medium/MODEL_CARD). The model card credits the [OHF Voice Datasets](https://github.com/OHF-Voice/voice-datasets) and the `rdh` base model under CC0.
- To regenerate with the Cadu model and its adjacent configuration file, run `uv run --no-project --with piper-tts==1.9.2 python tools/audio/bake_narration.py /path/to/pt_BR-cadu-medium.onnx`.


### Original botanical vegetation — 2026-11-14

| Asset | Shipped/source | Origin and reference policy | Licence | Use |
| --- | --- | --- | --- | --- |
| Five botanical tree families (oak, plane, birch, spruce-like conifer, ipê), two physical LODs | `assets/processed/vegetation/botanical-trees.glb`; deterministic source `tools/vegetation/build_botanical_trees.py` | Original project geometry, small curved foliage, vertex shading, bark/leaf albedo and bark normal maps. [Inspected photo sources and method](tools/vegetation/BOTANICAL.md). Internet photographs used only for botanical observation; no source pixels, external mesh, scan or model weights incorporated. | Original, project-owned | Active regional vegetation at existing tree placements; supersedes the supplied Realistic Tree renderer |
| Botanical silhouette diagnostic atlas | `assets/processed/vegetation/botanical-impostors.png` | Original albedo-only renders of the above geometry | Original, project-owned | Offline authoring diagnostic / future option; **not loaded by the quality-first production renderer** |
| Turf and low planting | `js/world/plant-mesh.js`, `js/world/textures.js` | Original curved leaf/blade/petal/twig geometry and seeded 512px turf texture generated by project code | Original, project-owned | Existing gardens, lawns, hero plaza, understory and swap planters |

The older supplied CC-BY Realistic Tree files/attribution remain archived above; they are not used by the new botanical runtime. Tree centres, planting locations, crown/height envelopes and circulation remain unchanged. [Delivery, costs and limitations](docs/audits/2026-11-14-botanical-vegetation.md).


## Self-hosted fonts — 2026-11-16

`assets/fonts/inter-latin-var.woff2` (Inter, variable 400-700, latin subset) and `assets/fonts/hammersmith-one-latin.woff2` (Hammersmith One, latin subset). Both SIL Open Font License 1.1, downloaded from Google Fonts' own gstatic files; owner approved on 2026-11-16. They replace the render-blocking Google Fonts stylesheet (plan item C2).

### Wembley crowd ambience — 2026-11-21

- Shipped: `assets/audio/wembley-crowd.mp3` (30-second mono MP3, 32 kHz, 64 kbps).
- Source: **Large crowd applause.wav**, **Bansemer**, Freesound #160493, published 2012-07-04. Real applause/cheering, described by its author as containing no music. This is generic audience sound, not a recording of Wembley.
- Source page: https://freesound.org/people/Bansemer/sounds/160493/
- Download used: public high-quality MP3 preview, https://cdn.freesound.org/previews/160/160493_341440-hq.mp3
- Licence verified 2026-11-21 on the source page: **CC0 1.0**, https://creativecommons.org/publicdomain/zero/1.0/ . Copying, editing and redistribution permitted; attribution not required, retained here for provenance.
- Processing: source seconds 10–42; 160 Hz high-pass and 2800 Hz low-pass; loudness normalization (-18 LUFS target, -2 dBTP ceiling); 2-second tail/head crossfade for a 30-second loop; downmix to mono and MP3 encode. Runtime applies an additional 1800 Hz low-pass and route-proximity gain for an exterior stadium perspective.

### Samuel's wave greeting — 2026-11-21

- Shipped: `assets/audio/samuel-wave.mp3` (4.33068 seconds, mono, 44.1 kHz, 80 kbps, 43,930 bytes).
- Source: `sam_here.m4a`, supplied by Samuel Catalano, who explicitly requested playback with his portfolio NPC's wave. Owner-provided voice recording; no third-party licence is asserted. The source file was preserved.
- Processing: metadata removed; loudness normalization (-16 LUFS target, -2 dBTP ceiling, LRA 9), mono downmix/resample and MP3 encode. No trimming or synthesized speech.
- Runtime: one playback per visible Wave cycle through the existing people bus, with a short attack and departure fade; no overlapping speech. Owner-auditioned playback-gain reductions of 15%, 15%, then 20% (0.75 to 0.6375 to 0.541875 to 0.4335; 42.2% below the initial gain).
- SHA-256: `426b6c7d73ec258ca8fcf049288fc1d85574c7afd3c3eaa06ad5d2c0886f8ad6`.

### Samuel NPC collar and sleeve fit — 2026-11-21

- Updated existing `assets/npc/reference/samuel_hero_lod0.glb` (renamed from `npc_lod0.glb`); derived from the existing owner-reference character, with the same original mesh/texture/motion provenance documented above. Adds 18 helper bones (arm and leg twist, spine midpoints, metacarpals) that `js/world/npc-helper-bones.js` drives at runtime; the original Idle, Walk and Wave channels are kept bit-identical. The `ReferenceRig` calibration extras (`walk_speed_mps`, `height_m`) are copied from the previous file. No external assets added.
- 2026-11-22: head albedo re-baked. The front face and hair that face the camera come from the owner's new front photo (1601x2000), projected with an orthographic camera fitted to the two eye centres; the rest of the head keeps the previous atlas. Saved as JPEG (image/jpeg, the head texture no longer uses EXT_texture_webp). Animation accessors are unchanged; the head texture hash in tests/reference-shirt-fit.test.mjs was updated.
- 2026-11-22: eyes in `ReferenceEyes.001`. The iris colour is baked from the owner's front photo (1601x2000), sampled through the head atlas's orthographic camera (3x3 mean, sRGB to linear) on the eye vertices that face the camera. Beyond about 5.3 mm from the iris centre the colour is a procedural warm sclera (sRGB 206/198/190), with a shadow on the upper lid and darkening toward the corners, blended in over about 1 mm. The eye with x < 0.014 m moves +7.2 mm and the other -4.0 mm, to centre each eyeball on its aperture. Both then move 8 mm back in z (-0.008 m) so each eyeball sits inside its socket, and the white is darkened toward sRGB 96/64/54 within about 1.6 mm of the socket rim (a recipe tested by a Sonnet subagent in a scratch copy). A further pass pulls up to 93 eye vertices back by up to 3.6 mm where they poked past the skin at the outer corner, and moves three Head.001 vertices (4535, 4543, 4544) 6 mm back in z, which removes a pale wedge at the outer corner of the lower lid. Head min/max unchanged. Buffer views 9 and 16 changed in that pass. A later pass widens each socket opening in Head.001 from about 14 x 8 mm to about 25 x 12 mm, centred on the eye meshes, by warping 423 head vertices near the eyes (max 9.3 mm) with a smooth falloff. Topology and index buffer are unchanged. Stored normals on the warped vertices were rotated, not recomputed, so they are approximate. The head texture is stretched at the widened rims, and the rim is faceted (5 to 9 vertices per opening). Buffer views 9 and 10 changed in that pass. A later pass (Opus, 2026-11-22) rebuilt both socket openings as almond rims and retriangulated Head.001 around them (rim 73 to 74 vertices; head 8550 vertices, 12412 triangles), and rebuilt ReferenceEyes.001 as a regular 5080-vertex grid with colours sampled from the owner's front photo, a warm off-white sclera and a brighter iris. A follow-up pass (Opus, 2026-11-22, sha8 25887454) removes the skin shards at the upper outer corner of the character's left eye (x >= .014) by re-ringing the rebuilt skin, pushes the rebuilt inner-skin vertices behind the outer skin so none sits in front of it, and fixes the one inner triangle that faced the wrong way. Head is now 8705 vertices. Known remaining artefacts: faint flat creases under the left eye, and the scan's own older shards elsewhere on the face. Rendering: the eye uses one steady flat tone (figure.js), not the baked eye colours, because high-contrast iris and sclera shimmered at the closing distance. The baked colours stay in the GLB. Built from the head at commit e51415b by a script in the Opus scratch folder. The previous GLB (sha8 9874d3bf) is kept in scratch as samuel_hero_lod0.before-opus.glb. The photo is not shipped.
- Corrected collar, neck-base and sleeve skinning; tucked the neck into the collar by at most 4 mm and smoothed cuff geometry by at most 6.45 mm. UV duplicates share the repair. Refreshed local normals.
- All original animation and embedded texture payloads are byte-identical; 28,149 triangles, 53 joints, three clips, three materials and file length unchanged. The existing runtime shirt material correction is retained.
- Source original SHA-256: `bcd279bec82a781710d6baf64656c253a9e110902441f73710820a6929427e4a`. Updated runtime SHA-256: `07cc2b5a7cc25a1eea6842c3ca310736123c28834f3067defab7cea7491abbe4`.
- Local editable source, original backup and reproducible repair scripts: `assets/models/source/realistic-npc-20261104/shirt-fit-20261121/` (excluded by the existing source-asset gitignore rule). Broader original Blender source preserved.
