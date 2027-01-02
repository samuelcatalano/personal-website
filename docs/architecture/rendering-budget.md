# Rendering budget

## Twenty visual points and native resolution — 2027-01-01

Headless Chrome without a frame cap, M3 Max, 1440x900 at ratio 2, clear weather, one run of 3 s per case, so approximate. Not measured: weaker machines, Safari, Firefox.

- **The new geometry and shaders are within the noise:** at the old cap of 1.5 London (stop 9.5) ran at 54.7 fps before and 54.2 after, Glasgow (stop 12) at 52 and 52.7. That includes glass in the shadow pass (about 104,000 triangles), the beds, the far windows and the five towers.
- **Native resolution is the default now, at the owner's request:** 42.1 fps in London and 40.7 in Glasgow, about 5 ms a frame more. `?native=0` brings the old cap back.
- **The five towers, rebuilt in Blender the same day:** 31,274 triangles and 2.9 MB in five files, one draw each, no shadows cast. They load after the city and nothing waits for them. Against the five generic towers they replaced (`?fx=-towers`): 23.5 ms a frame and 23.2 at stop 16, 23.3 and 22.9 at stop 18 (M3 Max, headless and uncapped, 1440x900 at 2x, one run each).
- **Switches:** `?fx=-towers` for the skyline of London. The rest has none.

## Smoothness and flicker — 2026-12-31

Headless Chrome, M3 Max, 1440x900 at ratio 2, clear weather, against the previous commit. Not measured: weaker machines, Safari, Firefox.

- **Why the ride stalled:** Chrome passes vertex data to the GPU through a 16 MB buffer that holds the last four frames. A detailed city block has up to 28 MB and went whole on its first draw, so the page stood still for 30 to 90 ms. There was no wait while four frames in a row stayed under 13 MB.
- **What changed:** geometry goes ahead of its first draw at 2 MB a frame on average (`stepUploads`, `scene.js`). Blocks are built and sent in the order they will be seen, from the motion of the camera (`city-rollout.js`). Most in four frames: 10 to 12 MB, was 22.7 (`tests/geometry-upload.browser.py`).
- **Whole trip in 17 s:** by day 11 frames over 34 ms before, none now (one in an earlier run), and the longest went from 83 to 33 ms; at night none over 34 now. **London, stops 8 to 11 in 8 s**, two alternating runs each: longest 83 to 34 ms, rate unchanged within the noise (44 and 40 fps before, 47 and 40 now). **São Paulo** holds 60 fps.
- **Detail is not traded for it:** no block in view within 111 m is on its simple set, before or after, and the changes of detail are the same 35, all at 109 to 111 m. After a jump from the menu the detail is complete in 1.0 to 1.8 s, was 1.7 to 2.1. Right after loading, the first view has all its detail after 1.5 s, was 2.4 to 2.7: a city block passes ahead of the rest of the queue, or it would take 4 s.
- **Shadow programs:** `compileAsync` leaves them out, and five were linked on the way (Samuel's took 120 to 200 ms on a first visit). `linkShadows` links them behind the loading screen: none on the way now, same loading time.
- **Pedestrians:** 1.99 to 1.35 ms a frame. The memory of open ground gave the same answer as the exact check in 3.9 million real questions.
- **Memory:** GPU buffers stay level over two round trips, at 784 MB against 727.
- **Flicker:** the camera stays and only its near plane moves a little, so every pixel that changes belongs to surfaces fighting for depth. Colour change added up over 20 stops: 12.07 to 0.81 million by day, 6.62 to 0.51 at night, and to 0.31 once the lamp light was raised above the pavements (2027-01-01). The piers and bands of the offices were 83% of it by day.
- **Measured and dropped:** sharing vertices through an index (0.1 to 0.4 ms of 27), skipping the matrices of still objects (0.2 ms for the whole scene), culling what is off screen (0.9 of 10.5 million triangles).
- **What limits the rate now:** the GPU, about 19 ms in London; the page's own work is about 9.5 ms.

## London Eye on desktop — 2026-12-31

Built in code; phones keep `london-eye.lod0.glb`. A/B switch: `?fx=-eye`.

- **Geometry:** about 65,200 triangles in six draws, 50,560 of them the 32 instanced capsules; the earlier wheel had 3,576, also in six. No textures. It takes about 8 ms to build.
- **Frame:** one stop before the Eye, 14.7 ms with it and 14.5 without; the earlier wheel 14.1 and 14.1. Median of five alternating runs in one tab, headless, 1440x900 at ratio 1, clear day, M3 Max. Not measured: weaker machines, Safari, Firefox.
- **Shimmer** (`look-probe.py MODE=flicker ONLY=ldn_eye`, a new framing; the wheel never stops): d2 over the view of the wheel by day 5.94 against 6.08 at ratio 1; at night 5.09 against 4.64 at ratio 1 and 3.26 against 3.00 at ratio 2. By part: the ring of the truss shimmers more than the plain hoops did, 34% by day and 51 to 57% at night, still less than the lit windows beside it; the cables shimmer less, 21% by day. Bars, lamps and cables are strips (`rods.js`): with solid lamps the night gave 5.72. Measured with the wheel still and the camera sliding, not by watching it turn.

## Airliner — 2026-12-31

Desktop only, built in code; phones keep `a330.glb`. A/B switch: `?fx=-plane`.

- **Geometry:** 28,656 triangles in one mesh, one material and one draw; the A330 had 14,608 in 12 draws.
- **Video memory:** one sheet of 4096 x 1472 and a half-size mask, about 40 MB with mips. The A330 had no textures. Both are on the GPU before the aircraft is first seen, with its program linked.
- **Download:** about 14 KB of modules, compressed, instead of 311 KB. It takes about 30 ms to build, once.
- **Frame:** at the close pass (stop 6.45), 12.7 ms with it and 12.6 without, median of five alternating runs in one tab, headless, 1440x900 at ratio 1, clear day, M3 Max: within the noise. Not measured: rain, weaker machines, Safari, Firefox.

## Buses — 2026-12-31

Desktop only, built in code; phones keep the GLBs. A/B switch: `?fx=-buses`.

- **Geometry:** London 10,760 triangles and Glasgow 10,692 against 14,307; Caio 12,660 against 25,306. Hero meshes 19 and 20 against 31, because paint and glass are one mesh with one drawing.
- **Video memory:** one drawing (about 3000 x 760, the Caio's about 3700 x 580) and one half-size mask per bus, about 45 MB for the three with mips. The earlier buses had no textures.
- **Download:** about 16 KB of modules, compressed, instead of 1.14 MB of models. Each bus takes 10 to 14 ms to build.
- **Frame:** median 23.0 against 23.2 ms and p95 26.4 against 25.9 between stops 9 and 10, uncapped, headless, 1440x900 at ratio 2, clear weather, M3 Max, one run of 4.5 s each: within the noise. Not measured: rain, weaker machines, Safari, Firefox.
- **Ambient double-deckers** carry both cities' bodies and show one; the hidden one is not drawn.

## Tower Bridge — 2026-12-30

Desktop only, approved by the owner on the same day. 10,730 triangles against 14,440, two draw calls against five, 905 KB against 925. It now has an atlas (2048 x 1024 for colour and night light, half that for ORM, about 6 MB of video memory with mips) where the old one had vertex colours only. Composed frame with the bridge in view (between stops 10 and 11, same method as below, two runs each, before the last colour change): 26.2 and 25.8 ms against 25.9 and 26.5 for the previous commit, so no difference. Stepping the camera by 6 cm, with the whole bridge in the frame, showed no surfaces fighting for depth. The tracery of the windows and the balconies shimmers about as much as the window frames of the buildings around it; the hangers of the chains did more and were made thicker.

## Sky, river, roofs and landmarks — 2026-12-30

Approved by the owner on the same day, the Big Ben after it was redone from two photographs of his. Desktop only, except the roof slabs. A/B switches: `?fx=-deck` (closed sky), `-smear` (river and puddles), `-stadium` (Wembley), `-chambers` (City Chambers).

- **Closed sky (`sky.js`):** under cloud, drizzle or rain the farthest buildings were lighter than the sky behind them (stop 9 in the rain: 135 of 255 against 107). The fog fades them to the horizon colour, while the deck in front of the dome showed a darker one. The deck now pales towards the skyline into that same horizon colour and gets relief from two slow scales of the cloud noise. Off while `uDeck` is 0, so clear skies do not change. How often visitors see each sky (200,000 draws): Glasgow never clear, London clear in 10.5% of visits, São Paulo in 75%.
- **Cloud edges (`sky.js`):** one stride of the march was thicker than a cloud edge, so the fixed start jitter decided what a pixel hit and printed a dot screen. 48 strides through clear air, thirds of a stride inside a cloud.
- **Roofs and walls (`building-atlas.js`, `building-slice-materials.js`):** reduced samples at a tile's edge read the tile beside it in the atlas: pale trim and red brick, a grid of dots on every roof. Each surface is now a layer of a texture array. The canvas atlas stays as the material's `map` and is not uploaded.
- **Roof slabs (`backdrop.js`):** 88 slabs, plant rooms and masts of the middle rows and the west cap covered the whole lot although only part of the building reached that height. Shared geometry, so phones get this one too.
- **River and puddles (`ssr.js`):** the ray leaves an almost calm surface, the half-size result is smeared upright (30 taps, water pixels only) and shaken by ripples at full size. Pixels on a hard edge at stop 7: 52% before, about 21% after.
- **Landmarks:** Wembley is shader only (`stadium-facade.js`), no geometry and no extra draw. Sé went from 4,718 to 10,956 triangles and from 589 to 997 KB, Westminster went from 11,588 to 7,740 and from 739 to 902 KB (its atlas is 2048 x 1024 for colour and night light, half that for ORM, about 6 MB of video memory with mips against 4); both are new files (`*.hd.glb`), phones still load `*.lod0.glb`. City Chambers gained columns and statues in its two existing meshes.

Composed frame with a synchronous readback, M3 Max, headless, 1440x900 at ratio 1.5, clear weather, one run each, median of 40: stop 9 21.9 against 21.5 ms, stop 19 16.4 against 14.8. The stadium and the river take about 0.2 and 0.3 ms of the last one; the rest was not split. Desktop downloads about 0.56 MB more. Not measured: rain, weaker machines, Safari, Firefox.

## Samuel from his photographs — 2026-12-29

Desktop only; phones keep the earlier character. A/B switch: `?fx=-samuel`.

- **File:** 3.83 MB against 5.48 MB. Three draw calls, 57 bones, 49,768 points, 92,176 triangles (28,149 before); two 2048 sheets each for cloth and skin, one 1024 cut-out for the loose hairs, all WebP. Face and corrective shapes are stored sparse, which saved 2.4 MB when it was introduced.
- **Frame:** 12.6 ms against 12.4 ms on average and 28.5 against 27.3 ms at p95, 240 frames at the closing, uncapped, headless, 1440x900 at ratio 1.5, clear weather, M3 Max, one run each. An earlier run of the same day gave 14.2 against 14.4 ms, so the difference is within the noise.
- **Colour fringe:** at 0.0007 it still parted red from blue by about 1.4 device pixels where he stands, on a face some 30 pixels wide. The film pass now leaves an ellipse round him free of it.

## Pedestrians on captured motion — 2026-12-29

Approved by the owner. Desktop only; phones keep `npc3d.js`. A/B switches: `?fx=-people` (the earlier walkers), `-scenes` (nobody sits, waits or talks), `-samuelmotion` (the closing character as before).

- **People and motion:** 36 people and 49 clips from Microsoft Rocketbox (MIT, `ASSET_SOURCES.md`). Clips play on the skeleton they were captured for, so nothing is retargeted. The files hang the thighs from the spine and the clavicles from the neck; the motion was made with the thighs on the pelvis and the clavicles on the chest, and only those parents keep every bone length constant.
- **Drawing:** one instanced mesh per person model and detail level, all with one material and one shadow material. Poses are solved in typed arrays (`crowd-rig.js`: 33 bones, six of them spread the roll of arms and thighs, four close the hands) and reach the shader in one texture, a row per body. Everybody on screen has the full rig, a cast shadow and a shadow under each shoe; before, 24 of 200 had posture, 8 had planted feet and 16 cast a shadow.
- **Detail levels:** the full mesh (6,400 to 9,800 triangles) from 80 pixels of height, 2,400 triangles below it, about two per pixel.
- **Clothes:** photographs in one ETC1S texture array, 768 x 1152 per person, about 42 MB of GPU memory (calculated). Alpha marks the main cloth, which the shader dyes by lightness; prints and buttons keep their colour.
- **Skin:** the photographs were painted for lighting without gamma, so in linear light faces came out orange: red over blue is 4.3 in the median face, and 2.4 and 2.95 in the light and dark skin patches of a ColorChecker. The shader takes everything but cloth 30% towards grey, which gives 2.6 and 2.94. The light thrown back by the paving falls to 45% for somebody in the shade.
- **Pace:** 1.3 times the earlier speed on desktop (0.94 to 1.07 m/s for adults). The simulator had no overlap and the same 0.62 m minimum gap at 1.0, 1.3 and 1.5, but at 1.5 people stood still half as often again.
- **Download:** 9.5 MB against 10.3 MB.

Measured on an M3 Max, headless, uncapped, 1440x900, ratio 1.5, clear weather, one run each, average over 6 s: stop 9 took 16.6 ms a frame against 20.3 ms, stop 12 took 32.3 against 34.7. Script time of `u:actors` 3.7 and 3.6 ms against 5.0 and 5.3; draw calls 1,108 and 1,654 against 1,196 and 1,828, with 226 more people in the city. Time to a ready city 7.7 s against 7.8. Those times are from before the last edits to skin colour and arm layers and were not taken again. In the live city (`tests/crowd3d.browser.py`, five runs) the planted shoe moves at 0.07 to 0.10 m/s in the median and 0.40 to 0.57 at the 90th percentile, against about 1 m/s of walking. No limb snaps: the fastest bone, a toe leaving the ground, turned at 1,284 degrees a second; before arm layers faded, a seated talker's hand jumped 142 degrees in one frame. Not measured: other machines, Safari, Firefox.

The sunrise hour of the opening film was rendered again the same day: São Paulo on the wheel and the way down to the street show these pedestrians and the grown trees described below. The other four hours, and the three pictures of the live clock, still show the city of 2026-12-27, before its trees grew.

## Scale, night light and sky — 2026-12-29

Approved by the owner. Desktop only; phones are unchanged. No new asset, module or pass. Each part has an A/B switch: `?fx=-trees`, `-lamplight`, `-ghosts`, `-raymask`, `-quay`, `-fringe`, `-framing`, `-keylight`.

- **Trees (`growTrees` in `trees.js`):** trees beyond the road grow to at most 9 m (they were 3 to 5 m). The near side stays small so no crown covers the bus, and so does the ground before Sé, MASP, Copan, City Chambers, the Wellington statue and Wembley. The street planner still reads the original placements. Trees within 62 m of stop 0 also stay small, because the opening film ends on that picture; to grow them, render the film again (`tools/opening/clock/render.py`, the two steps for one hour).
- **Lamplight (`lamp-field.js`):** warm and strongest near the lantern, on facades, vehicle paint and crowns. The night fill came down from 0.74 to 0.63. Zero while the lights are off.
- **Sky (`skyline.js`):** by day the far towers are drawn before the clouds with a minimum blend, so clouds pass in front of them. Night keeps the solid masses, which fade in as they take over.
- **Sun rays (`post.js`):** only sky pixels emit. Stop 5 keeps its rays (5.8% to 5.7% of pixels); at stop 9 they came only from bright surfaces and are gone.
- **Closing character:** 2 m closer to the bus, whole in frame at the six window sizes tested, with a night key and rim light in his own materials.

Frame time on an M3 Max, headless, uncapped, 1440×900, ratio 1.5: Glasgow (stop 12) 22.7 to 23.8 ms against 22.5 to 23.4 before; night street (stop 15) about 13.9 against 13.5. Not checked: flicker in motion.

(Superseded on 2027-01-01: native is the default.) `?native=1` drew at the screen's own resolution and was off: Glasgow goes from 23.7 to 30.4 ms, because the Riverside Museum's transmissive glass draws the opaque city twice. Without that second pass native costs 20.3 ms.

Tried and rejected by the owner the same day: seats, passengers and handrails inside the double-decker at night.

## Entrance: the live career clock — 2026-12-27

At 1024 px and wider the entrance is drawn live from three AVIF pictures, 0.84 MB together (sky 0.08, city 0.48, dial 0.29). It runs in a worker with its own canvas, because building the city holds the page still for seconds. On an M3 Max in headless Chrome at 1440×900 and double density, one cold and one warm run: the page stood still for up to 3.6 s at a time while the clock drew 626 and 613 frames in 10.7 and 10.4 s, with two or three frames over 34 ms and a worst pause of 150 ms. Its first picture came after 0.47 s cold and 0.16 s warm; before it, the words already stand on a dial drawn in CSS. The city could be boarded after 7.5 and 7.8 s before this change and 7.6 and 7.8 s after it. It is put away, worker, textures and canvas, when the city takes over; until then the finished city rests behind it.

The site's real loading percentage stands at 0 for about five seconds and then runs to 100 in two, so the clock keeps its own pace: the time this device took last time, 7.3 s on a first visit, slowing down when the city takes longer. It reaches the current year only when the city is ready. Not measured: weaker machines, slow connections, Safari.

## Opening film — 2026-12-27

At 1024 px and wider the opening is a film, 2160×1350 at 30 frames per second in H.264: 12.2 MB per language, one of them per visit, against about 2.1 MB of map files before. It is requested once the city can be boarded, so it does not delay the entrance. Its first second is the live clock's own picture.

While the film covers the city, the live scene stops drawing. In one headless run on an M3 Max it finished its near blocks in the first second, drew nothing until 7.5 s, then ran again for a second before anyone saw it; 254 film frames were shown and none dropped. The last frame of the film and the live picture had the same mean colour within 1 of 255 in three still areas, at 1440×900. Windows of 1920×1080 and 2560×1080 also line up; cast shadows sit slightly differently there, because the live sun follows the shape of the window. Not measured: weaker machines, slow connections, Safari.

## Night light pass — 2026-12-27

Three changes follow the street and window lights and are off while the lights are off: bloom rises to strength 0.24 and radius 0.5 (`post.js`), the night grade gains split toning (`NIGHT_GRADE.cool/hot`), and the lot envelopes in the river's planar mirror gain lit windows (`water.js`, same single draw). No new pass, target or texture. Day captures at stops 0 and 9 match the previous commit (mean difference 0.0 of 255); Glasgow's dusk changes slightly because its lights are partly on. Frame time was not measured for the final version.

Tried and removed the same day: ray-marched sun shafts from the shadow map (20 steps at half resolution, about 2.7 ms in the composer at stop 9 with synchronous readback) and daytime split toning. They cost contrast in the approved day light and the shafts read only in the opening shot.

## Paving PBR set — 2026-12-27

Pavements and plazas (`P.pave`, `P.paverWarm`) read slope, roughness and albedo from one RGBA texture array: three regional layers, 1024 px over 14.4 m, about 17 MB of texture memory with mipmaps (calculated, not measured). `paving-pixels.js` generates the pixels in `paving.worker.js`, beside the facade atlas, so nothing is downloaded and the scene does not wait longer (340 ms against 1,387 ms for the atlas in one run). Sampling is in world space, so stacked coplanar boxes agree. Desktop only; asphalt is unchanged. `uPavingPbr` 0 restores the previous paving.

At stop 9, uncapped at 1440x900, median frame time was 20.0–22.6 ms on and 20.1–23.6 ms off: no detected cost. A 3 mm camera shift showed no added shimmer, but that check ran before the joints were strengthened and was not repeated. Rain was not checked.

## Everyday rain cost — 2026-11-16

Rain retains one draw and its 1,080/450/210 ribbon tier maxima. Four nearby kerb segments add bounded arithmetic to exposed wet-ground shaders; impacts reuse existing surfaces. No new texture, render pass or dependency. Browser shader/HDR checks pass; no full-scene frame-time or physical-VRAM measurement was made. [Implementation, validation and limits](../plans/2026-11-16-discreet-rain.md).

## No runtime quality downgrade — 2026-11-16

The adaptive high-to-medium tier switch was removed by owner decision, so desktop always renders the high tier: AO, sun rays, depth texture and 4x MSAA. Reduced motion no longer selects medium. Mobile (below 768 px) still starts on medium and is tracked as open item A14 in the [design frontend graphics plan](../plans/2026-11-16-design-frontend-graphics-plan.md). No new render passes, lights or textures were added in the 2026-11-16 rounds. Frame time was not measured for these changes, so no performance claim is made.

## Procedural urban connectivity — 2026-11-15

New road surfaces share two materials from the existing texture pipeline, merge by 160m spatial chunk and receive shadows without casting them. Static spatial hashing bounds collision queries; generation runs once. The QA-only network-off control isolates the new surfaces for matched Desktop route measurements. Final surfaces use 22 meshes, 2 materials, 6,972 triangles and 0.465MiB geometry buffers. Repeated ABBA samples show median 25.3–26.1ms ON versus 26.6–26.8ms OFF, with overlapping p95 ranges; this is no detected regression, not a speedup claim. [Counts, measured timings and measurement limits](../audits/2026-11-15-urban-road-network.md).

## Eastern stadium infill — 2026-11-14

93 additional lots grow the isolated procedural infill fixture from 626 to 719 plots, 153 to 176 chunks, 3,769,786 to 4,279,102 accumulated near triangles and 106.83 to 120.37 MiB of initial far-attribute arrays. Two shared materials and existing quality/LOD settings remain. These are fixture costs, not physical VRAM or an FPS result. [Scope and validation](../audits/2026-11-14-stadium-east-infill.md).

## Owner-cropped edge/gap completion — 2026-11-14

147 further lots grow the isolated procedural infill fixture from 479 to 626 plots, 127 to 153 chunks, 2,973,400 to 3,769,786 accumulated near triangles and 85.51 to 106.83 MiB of initial far-attribute arrays. Two shared materials remain; no visual-quality setting or LOD threshold changes. These are fixture resource counts, not a timing or physical-VRAM result. [Scope and checks](../audits/2026-11-14-cropped-gaps-completion.md).

## Four-region density expansion — 2026-11-14

379 owner-authorized plots are appended without reducing visual settings or changing LOD thresholds. The isolated procedural infill fixture grows from 100 to 479 lots, 38 to 127 chunks, 593,322 to 2,973,400 accumulated near triangles and 17.41 to 85.51 MiB of initial far-attribute arrays; two shared materials remain. These are fixture geometry/CPU-array costs, not full-frame draws, physical VRAM or a timing benchmark; authored kits differ. [Scope and validation](../audits/2026-11-14-neighbourhood-completion.md).

## Botanical vegetation quality cost — 2026-11-14

Quality-first owner authorization replaces the905,592-byte single4,200/1,100-triangle tree with a19,683,804-byte original five-family GLB (311,328/176,654 total unique prototype triangles). Physical LOD1 remains at far range; the1,238,105-byte silhouette atlas is not fetched. Existing planting fixture retains10,157 grass clumps, now2,925,216 triangles; hero planting/realm has203,076 triangles/five draws/four existing maps. A shared512px turf map is added. No FPS/physical-VRAM/performance-GO claim; optimization is the next phase. [Exact costs, validation and limits](../audits/2026-11-14-botanical-vegetation.md).

## People in Wembley's concourses — 2026-12-31

336 people walk round the stadium; those the visitor can see are drawn, about 185 at the last stop. They are the street's bodies at the far detail level, from the buffers already on the graphics card: nothing new to download. They are drawn apart into a picture of 3456 x 810 at a 2160 x 1350 canvas (about 22 MB with its depth, calculated), only while the stadium is on the screen (stops 17.5 to 19).

Free-running site, headless, uncapped, 1440x900 at ratio 1.5, M3 Max, on and off in alternate windows of 1.7 s on the same page: 10.9 against 10.6 ms a frame at stop 19, 11.7 against 11.6 at 18.6. That was with some 150 drawn, before the bends at both ends were filled. Start-up time and the worst frames as the stadium comes into view did not change (two runs each, with 264 people).

A trap for the next measurement: reading a pixel back after every frame showed 2.7 ms at stop 19, a fixed step that no part of the work explained. The free-running count does not have it.

## Riverside Museum on desktop — 2026-12-31

The museum was the most expensive object of Glasgow: its glass used physical transmission, and the renderer drew the opaque city twice. The new one is 822 triangles in 2 meshes with an opaque pane (earlier: 3,977 in 6 meshes, and a 185 KB download that desktop no longer makes). Whole frame at 1440×900, DPR 2, switched on and off on the same page:

| Stop | Earlier: with / without | New: with / without |
| --- | --- | --- |
| 11 | 34.7 / 25.1 ms | 26.3 / 25.8 ms |
| 12 | 33.2 / 24.1 ms | 25.2 / 25.0 ms |

Pixels that jump back and forth when the camera moves a quarter of a pixel, at DPR 1: 0.11% of the crop around the museum against 0.09%.

## Ponte Estaiada on desktop — 2026-12-31

3,754 triangles in 2 meshes and 2 materials (earlier bridge: 4,228 in 4), no textures and no file to download. Switched on and off on the same page between stops 5 and 6, 1440×900 at DPR 2: 21.7 ms with it, 21.6 without; the earlier bridge 21.7 and 21.5. Pixels that jump back and forth in the crop around the bridge at DPR 1: 0.28% against 0.47% before when the camera moves a quarter of a pixel at a time (the edges are cleaner), but 7.8% against 4.7% when it moves a whole pixel (there are twice as many lines to move). The stays are blended strips; as cylinders the same fans gave 0.49% and 7.7%.

## Duke of Wellington on desktop — 2026-12-30

61,764 triangles in 3 meshes, no textures, 479 KB (the statue it replaces on desktop: 90,838 and 1,636 KB; phones keep that one). Positions at 14 bits, normals at 10, colours at 8, then Meshopt. Switched on and off on the same page at stop 12, 1440×900 at DPR 2, two runs each: 34.0 and 34.3 ms with it, 34.3 and 34.4 without; the earlier statue 32.8 and 33.5 with, 32.7 and 33.5 without. Both are below the noise of the timer. Pixels that blink under a slow camera step: 0.83% of the crop around the statue against 0.51%, measured before the last change of shine and of the head.

## Wellington quality and lossless delivery — 2026-11-14

The authorized sculpt grows from 14,680 to 90,838 triangles, retaining three meshes/materials and no textures. Lossless delivery reduces the new 2,780,048-byte authored GLB to 1,636,452 bytes (−41.14% versus the new raw source; the old delivered asset was 415,008 bytes). A five-family facade fixture adds 140 triangles / 23,520 attribute bytes solely to the townhouse, keeping three calls per building. One ready-world matrix check reduces 16,526 → 3,593 multiplications with exact matrices. Fixed-high route timings do **not** establish an FPS gain: median 17.5 → 18.6 ms, p95 33.3 → 33.4 ms in one local pair. [Evidence and measurement limits](../audits/2026-11-14-wellington-facades-performance.md).

## Property character — 2026-11-14

Normalized Uint16×4 identity adds 8 bytes per ordinary vertex without new textures, materials, lights or passes. A matched five-family fixture measures 63,202 → 63,554 triangles (+0.56%) and 9,200,088 → 10,777,608 attribute bytes (+17.15%), retaining three draw calls per fixture. These are geometry/buffer costs, not physical VRAM or a full-city frame-time result; short isolated timings were near timer resolution. [Method, scope and validation](../audits/2026-11-14-building-character.md).

## Desktop edge finish — 2026-11-14

Desktop medium now retains 4× MSAA (previously 2×); high stays at 4× and small-viewport medium remains unchanged. Ordinary subpixel masonry variation fades without new passes, textures or geometry. A short same-scene compositor-only comparison at 1440×900/DPR 1 measured 4.2 → 8.3ms median, with identical 504 calls / 4,830,854 submitted triangles. Added multisample storage/bandwidth is accepted for this selected visual finish; physical GPU memory and full-frame performance remain unmeasured. [Method, scoped checks and limitations](../audits/2026-11-14-desktop-controls-reading-finish.md).

## Surveyed urban infill — 2026-11-12

The 27 new ordinary lots increase the actual-route rollout from 194 to 200 cells / 582 to 600 stable meshes and initial unique buffers from 110.83 to 115.03 MiB (+4.20 MiB). Shared resources remain two materials/four maps; nearest-cell construction, hysteresis and eviction remain. Tower Bridge normal correction retains 14,072/4,000 triangles and adds 4,032 combined GLB bytes. One local diagnostic A/B showed no obvious slowdown, but adaptive tiers and a single pair prevent an attributable performance claim. [Methods, passing guards and limits](../audits/2026-11-12-city-density-rendering.md).

## Bridge finish and landmark portals — 2026-11-12

Each existing river bridge grows from 5,816 to 7,540 unique triangles, retaining seven meshes, existing material buckets and 32 shared existing lamps across both crossings. The unchanged no-river underpass fixture guard passes at 2,936 triangles. Tower Bridge/Sé regenerated GLBs add 9,004 bytes total; material/map counts and render passes remain fixed. This is measured geometry/payload cost, not an FPS or physical-VRAM claim. [Comparison, checks and limits](../audits/2026-11-12-bridges-landmark-portals.md).

## Bounded architecture delivery — 2026-11-12

The new performance pass supersedes eager citywide construction costs below: a matched 691-lot fixture drops initial unique attribute buffers from 861.51 to 110.83 MiB; 25 prepared near cells bring that sample to 174.77 MiB. Full near quality and texture resolution remain. Three local cold-cache runs reduce median scene readiness 6.684 → 3.427 s and first frame 7.329 → 4.131 s. These are CPU/loading and bounded-buffer measurements, not physical VRAM or a universal FPS guarantee. [Method, raw evidence and inherited citywide envelope failure](../audits/2026-11-12-styled-realism-performance.md).


## Ordinary building quality-first pass — 2026-11-12

Owner explicitly prioritised quality/design and removed performance ceilings as blockers for this scoped ordinary-building pass. The ordinary metric atlas is 1024px; old 512px maps remain shared by preserved landmarks/public realm. Calculated architecture-atlas payload including mipmaps rises from about 4.33 MiB to 21.67 MiB (ordinary 17.33 + preserved 4.33); this is not physical GPU-memory measurement. Route snapshots of cached rollout geometry record roughly 1.04–1.26 GiB depending on lazy-loaded cells; those include active and inactive buffers, not frame submissions or all scene memory. The scoped rollout still uses 687 lots in 194 chunks / 582 meshes and two active materials in the sampled runtime. Existing day/night environment maps are reused without new captures or render targets. These costs are documented rather than used to lower the selected visual finish. [Audit and exact limits](../audits/2026-11-12-ordinary-building-realism.md).

## Weather refinement — 2026-11-12

One generated shared 512×256 R8 shelter field adds **128 KiB** of texture payload, without mipmaps or downloads. Rain, wet materials and water share that texture and uniform references; scene teardown owns its disposal. Height values use 0.5 m steps; horizontal resolution depends on the existing city envelope. Rain retains its single batch and high/medium/low ceilings of 1080/450/210 ribbons. Cloud counts, lights, scene geometry and render passes remain unchanged. Existing key orientation now follows the framed astro azimuth, which can change shadow-caster workload.

Functional and resource checks passed locally. Short route samples showed a potential slowdown, but the baseline recorded a hidden-tab interval and the pair had different shadow workloads. These samples cannot establish an isolated shader cost or a performance GO; see the [audit](../audits/2026-11-12-weather-art-direction.md) for raw numbers and limits. Physical mobile performance and GPU memory remain unmeasured.

## Editorial polish — 2026-11-12

Desktop medium retains 2× MSAA on the existing composer targets; high remains at 4× and mobile medium at zero. No render pass, light, texture or scene geometry was added. Multisample storage/bandwidth increases on desktop medium; physical VRAM was not measured. Skyline haze and a restrained existing grade provide depth without another pass. [Audit and short local comparisons](../audits/2026-11-12-editorial-city-polish.md) record the scoped evidence and its limits; no global performance or production-readiness GO is established.

## Startup loading — 2026-11-06

Scoped startup measurements and fixes are recorded in [the startup audit](../audits/startup-performance-2026-11-06.md): local cold-cache median 11.202 s → 2.493 s, with source-quality rendering preserved. Full-quality vehicle compression reduces the observed GLB payload from 147.15 MiB to 101.24 MiB; NPCs and startup landmarks take priority over bulk fleet downloads. These are startup/delivery measurements, not replacement steady-state FPS or GPU-memory budgets.

Measurements in this document are dated snapshots, not global performance guarantees. The 2026-10-21 North Star record reports the coplanar-face check at 0 pairs; the earlier 327-fixture/191-live-pair failure below is historical and superseded by that later record. This document does not establish a current production-readiness verdict or fresh benchmark. Follow AGENTS.md validation levels.

## 2026-10-23 scope update

The user reopened the Glasgow/country and distant-horizon art for an urban replacement: remove turbine and rural-field scenery, use varied residential buildings and midrise flats with bounded gardens, and keep the existing map, roads, routes, landmarks and roof forms. The former citywide aggregate triangle ceiling is removed; report measured triangle counts as workload evidence, not a pass/fail gate. Per-building geometry limits, shared-resource/batching rules, culling, and memory budgets remain applicable. No performance or release GO is implied before scoped browser measurements.

## River water — 2026-11-07

`js/world/water.js` (pure helpers and tests in `js/world/water-math.js` and `tests/water.test.mjs`) uses a mirrored camera with an oblique near plane at the waterline. It renders into a `HalfFloat` target before the composer while the river strip within 420 m is in the frustum. Water and sky objects are hidden and the shadow map is not refreshed during that pass. The shader draws its own sky where the target's alpha is 0.

- By default, the mirrored camera renders river landmarks, boats and a single instanced mesh of bank-side lot envelopes. Those envelopes use the city's existing lot dimensions and appear only in the reflection. `?reflect=0` disables the pass. `?reflect=1` renders the whole city on `high`.
- Both tiers keep planar reflections, detail normals, glint, foam and depth. The target uses half the drawing-buffer dimensions on `high` and a quarter on `medium`, which keeps the reflection visible after an adaptive drop and on mobile.
- Memory: the target is allocated lazily at the first in-view high-tier frame: at 1728x963 CSS, DPR 1.5 it is 1296x722 RGBA16F (7.1 MiB) + 24-bit depth (~3.6 MiB). The detail map is one shared 128x128 RGBA8 `DataTexture` with mipmaps (~85 KiB), generated at startup in a few ms; no downloads.

Initial measurement before the bank envelopes and `medium` support (`tools/perf/route-profile.py` with the tier pinned to `high` through `?qa`, real Chrome, real GPU, 1728x963 DPR 1.5, `weather=clear`, one run each). Frame times are vsync-quantised to 8.3 ms steps:

| Segment | Config | Frames | Median ms | p95 ms | Calls med/p95 | Tris med/p95 (M) |
|---|---|---:|---:|---:|---|---|
| 8.5-11.5 | `reflect=0` | 965 | 25.0 | 33.4 | 1749/2322 | 11.28/19.91 |
| 8.5-11.5 | `reflect=1` (whole city) | 702 | 33.4 | 42.3 | 3123/4380 | 24.47/36.14 |
| 3-6 (SP) | `reflect=0` | 998 | 25.0 | 32.7 | 1645/1756 | 10.92/12.10 |
| 3-6 (SP) | default (`landmarks`) | 1037 | 25.0 | 33.3 | 1704/1783 | 11.37/12.18 |

- Whole-city reflection costs +8.4 ms median / +8.9 ms p95 and nearly doubles calls and triangles: over the +1.5 ms / +3 ms budget, so it ships **off** behind `?reflect=1`.
- Landmark reflection: SP +0 ms median, +0.6 ms p95, +59 median calls (within budget). At stop 10 (London, Parliament/Big Ben/Eye/Tower Bridge in view) a `renderer.info` count in the Browser pane gave +17 draw calls and +16k triangles per frame; the pinned-tier London frame-time run for the default could not be completed (the Chrome session became unreachable), so the London default frame time is unmeasured.
- Unpinned runs before the change (same machine, default config): 8.5-11.5 median 24.1 / p95 33.3 ms, 1475 calls; 3-6 median 24.9 / p95 25.9 ms, 1509 calls. Not comparable with the pinned table (the governor may have dropped to `medium` mid-run).
- Not measured: mobile frame time, VRAM by a GPU tool (sizes above are calculated), startup delta (no assets added).

Follow-up after keeping the reflection on `medium`: Chrome at 1200×690, DPR 1, clear weather, route 8.5–11.5, two 10 s runs per configuration with the tier fixed. Both default and `reflect=0` measured 16.7 ms median and 25.1–25.2 ms p95. Chrome's private sessions also verified the reflection at stop 7 on desktop across a tier drop and at 375 px with mobile emulation.

## Shared resources and scaling

- Townhouse family: **2 shared materials**, **4 shared maps**, approximately **4.33 MiB** of texture payload including mipmaps. Reuse the same resources across buildings/chunks; variation does not add materials/maps.
- Per spatial chunk: maximum **3 active architecture renderables**: mass, trim, glass.
- Render cost should grow primarily with **visible chunks / geometry**, not individual building count. Triangles still grow with modeled geometry; batching does not make extra houses free.
- Reuse geometry/materials, merge compatible static geometry locally, retain spatial culling, and avoid per-window meshes/draw calls or per-building dynamic lights.
- LOD1 must significantly reduce geometry while retaining silhouette, roof, facade rhythm, doors/windows, glass and material identity. The nine-house benchmark required >=40% reduction.

## Approved evidence

| Benchmark | Active renderables | Materials/maps | Submissions |
|---|---:|---:|---|
| 3 houses / 1 chunk | 3 | 2 / 4 | Same as single polished slice: 8 desktop high, 3 mobile medium |
| 9 houses / 2 new chunks | 6 | 2 / 4 | Up to16 desktop high; 6 mobile medium with both chunks visible |

Nine-house geometry: **LOD0 6,572 triangles**, **LOD1 3,226**, **50.91% reduction**, no new lights. Twelve cached geometries (two levels × three buckets × two chunks), six active meshes. Original three-house control remains separate and shares the materials/maps.

Measured desktop high submissions attributable to the nine lots:

| Camera sees | Color | Normal/GTAO | Shadow/frame |
|---|---:|---:|---:|
| A+B | 6 | 6 | 4 |
| A only | 3 | 3 | 4 |
| B only | 3 | 3 | 4 |
| Neither | 0 | 0 | 4 |

Shadow rendering retained two mass submissions per pertinent execution, up to four/frame in the observed high pipeline. Off-camera casters can remain relevant to the light. Mobile medium measured six color submissions, no normal/GTAO or shadow submissions. Counts depend on tier, frustum and pipeline executions; do not assume a universal multiplier.

## Local benchmark ceilings

For the nine new houses only: LOD0 <=6,700 triangles; LOD1 <=3,500 and >=40% reduction; resident geometry payload <=1.5 MiB CPU and <=1.5 MiB GPU; transient construction CPU <=6 MiB; zero additional materials, maps, lights or shadow maps.

Observed resident attribute payload: **1,410,912 bytes (1.346 MiB)** for both LODs. Observed construction peak after scratch reuse: **4.75 MiB** incremental heap plus backing storage at CDP checkpoints. This is sampled construction memory, not continuous allocation tracing or whole-process RSS. GPU payload is calculated buffer data, not measured physical VRAM. The experiment's guarded scratch capacity is 4096 vertices/bucket; revisit only if new recipes are authorized.

## Measurement contract when a milestone needs comparison

A = approved baseline; B = explicitly scoped change. Same shot/camera, scene seed, theme, resolution, DPR and tier; never count adaptive tier downgrade as a gain.

- Desktop: 1440×900, DPR1.5, high; mobile emulated: 375×812, DPR1, medium.
- Day/night; warmup2s, sample10s, three repeats per scenario. Report median, p95 and run variation; preserve outliers.
- Approved local p95 regression ceilings: +1ms desktop, +2ms emulated mobile. They are comparison limits, not global FPS guarantees.
- Measure initialization/prewarm separately. For LOD changes, record a moving trajectory across both hysteresis thresholds, actual swaps, intervals, culling passes and geometry identity.

Final nine-house series met all paired p95 limits: maximum +0.1ms desktop, +0.2ms emulated mobile. Initial contact outliers were retained, followed by an explicit confirming series (maximum +0.3ms). Do not erase unfavorable runs or confuse off-camera shots with all-chunks-visible measurement.

Detailed raw evidence remains in the local artifact folder named townhouse-nine-benchmark-2026-10-20; its RESULTADO.md documents captures, source snapshots, instrumentation, construction and limitations. That machine-local artifact is supporting evidence, not a runtime dependency or prerequisite for reading these rules.

## Compatible citywide milestone — 2026-10-21

New ordinary architecture:113 cells,339 active mesh objects,393,088 LOD0 triangles; cached LOD payload72.89MiB. Six decorative Paulista envelopes add4 cells,12 meshes,14,896 triangles and2.05MiB. Combined new groups:117 cells,351 renderables,407,984 LOD0 triangles, approximately74.93MiB resident attribute payload. GPU payload depends on which cached levels have been uploaded; these are calculated buffers, not physical VRAM measurements. Texture payload stays shared at4.33MiB,2 materials/4 maps, zero new lights.

Milestone tests:99 Node tests plus16 architecture browser suites/contracts. One measurement per desktop/mobile day/night scenario:2s warmup,10s sample, same normal hero shot, fixed high/medium tiers and existing1440×900 DPR1.5 /375×812 DPR1 settings. Chrome headless, ANGLE Metal Apple M3 Max; emulated mobile is not physical mobile hardware.

| Scenario | Median ms | p95 ms | Full-pipeline calls | Submitted triangles/frame |
|---|---:|---:|---:|---:|
| Desktop high day |9.3|16.0|501–544|1,008,297–1,009,869|
| Desktop high night |9.6|13.2|542–593|1,007,847–1,009,459|
| Mobile medium day |8.3|10.1|182–192|265,520–265,904|
| Mobile medium night |8.3|12.2|243–259|265,838–266,238|

Whole-scene resident objects:845 renderables,156 unique materials,25 referenced textures (includes landmarks, vehicles, public realm, particles and post-independent scene content). Do not confuse these counts with the new architecture's2 materials/4 maps, or submitted multi-pass triangles with unique LOD0 triangles.

Baseline median16.6–16.7ms / p9517.5–17.7ms, zero console errors; final also zero errors. Browser scheduling cadence changed from approximately60Hz to approximately120Hz between series despite the same host/GPU/settings: report the raw samples, do not claim a measured2× rendering speedup or a calibrated paired p95 improvement. Counts show higher submissions but lower submitted geometry. Local performance GO reflects the observed final workload, not a guarantee on other hardware.

Raw measurements, coverage, preservation audit and six captures are in the local `citywide-rollout-2026-10-21` artifact folder. No repeated A/B series, Lighthouse or additional polish was performed.

## Diversity/completion measurement — 2026-10-21

New citywide groups now contain148 occupied cells,444 active architecture meshes,530,826 unique LOD0 triangles and94.07MiB cached geometry attribute payload. These include the decorative groups; approved controls are additional. The81 newly completed lots add27 ordinary occupied cells. Architectural resources remain2 shared materials/4 maps/~4.33MiB; no new lights. Whole-scene counts are922 renderables,149 materials,25 referenced textures,570 geometries; those include legacy landmarks/public realm/vehicles.

One day sample per scenario,2s warmup+10s sampling, fixed tiers, no adaptive downgrade. Verified dedicated Chrome155 headless/ANGLE Metal Apple M3 Max. Desktop1440×900 DPR1.5 high: median16.7ms, p9520.1ms,491–535 full-pipeline calls,855,789–857,373 submitted triangles. Emulated mobile375×812 DPR1 medium: median16.7ms, p9518.0ms,175–186 calls,229,966–230,362 triangles. Zero console errors. These are frame intervals including browser scheduling, not GPU timings or physical-phone results.

The prior series used a different scheduling cadence; no calibrated paired p95 improvement/regression is claimed. PERFORMANCE GO is local/provisional for this observed workload, not a calibrated regression certificate. No broad benchmark or repeated A/B was run.

Backdrop:2,129→2,303 instanced boxes (25,548→27,636 unique box triangles),21→14 existing palette colors. Added silhouette segments replace141 window boxes; the result trades a small amount of cheap geometry for better distant massing without new palette materials. Public realm still uses existing box/material batches and existing placements.

Focused validation:15 Node tests,8 related browser contracts (citywide, diversity, five archetype builders, public walks), plus byte fingerprints of66 baseline mesh buffers/transforms/shadow flags unchanged. No map/layout/renderer/lighting source files changed in this pass. Raw metrics/captures and preservation audit: local artifact folder `citywide-diversity-2026-10-21`.

## Hero facade diversity — 2026-10-21

Nine local shops/frontages:12 renderables unchanged across four existing batches;8,874 unique triangles (before10,906,−18.63%),2 shared materials/4 maps. Desktop high observed local submissions/frame:12 color +12 normal/GTAO +8 shadow =32. No new resources/lights or renderer change.

Desktop1440×900 DPR1.5 high/day,2s warmup+10s sample: initial median19.1ms/p9528.2ms exceeded the20.1ms prior reference and triggered investigation. Confirmation with one active task scene and verified GTAO high: median16.7ms/p9518.3ms, zero console errors; whole-scene calls461–523, submitted triangles848,613–850,941. Initial outlier retained; no speedup claim. An investigative BEFORE perf run reported high but had no GTAO pass (initialized at narrow viewport); it is invalid as a matched performance baseline and excluded from comparisons. Final BEFORE screenshot was recaptured with desktop size set before navigation and normal-pass execution verified.

Four related browser contracts plus syntax/diff checks passed. Exact camera and476 unrelated architectural mesh fingerprints match. Evidence/raw initial and confirmation runs: local `hero-facade-diversity-2026-10-21` artifact folder. PERFORMANCE GO local/provisional; not a broad benchmark or physical-device certification.

## Final art pass — 2026-10-21

Architecture buffers (488 meshes), transforms and shadow flags match the BEFORE fingerprints; all building/recipe/chunk/LOD source files remain unchanged. Vegetation163 trees +110 low shrub instances uses2 batches, one additional material, no new textures. Hero realm remains3 meshes/2 shared materials/4 maps,4,688 unique triangles. No new lights/shadow maps; rounded clouds reuse the previous cloud draw structure. Whole-scene count in the final desktop sample:925 renderables,150 materials,25 textures,571 geometries; random cloud counts prevent interpreting whole-scene object deltas as architecture changes.

Desktop high1440×900 DPR1.5 day: confirmed median16.7ms/p9518.7ms,492–534 calls,863,077–864,741 submitted triangles. Mobile emulated medium375×812 DPR1 day: median16.7ms/p9518.6ms,174–185 calls,235,370–235,818 triangles. Each sample uses2s warmup+10s sampling, fixed tiers, dedicated Chrome155 Headless/ANGLE Metal Apple M3 Max; zero console errors.

Initial desktop p9525.4ms triggered investigation: a desktop-initialized high BEFORE gave31.9ms and a subsequent AFTER confirmation18.7ms. All raw samples are retained. Scheduling/load variation is material; no calibrated speedup or stable regression delta is claimed against the operational18.3ms reference. PERFORMANCE GO local/provisional. No wide matrix or dozens of repetitions.

14 related Node tests,4 focused browser contracts, source syntax and git diff --check passed. Circulation tests cover15,650 tree/path probes and9,782 public-space collision probes. Vegetation resource disposal is idempotent and wired into world teardown; that teardown-only addition followed sampling and does not change rendering. Raw evidence and four BEFORE/AFTER camera pairs: local `final-city-art-pass-2026-10-21` folder.

## Material/landmark finish — 2026-10-21

Same2 shared architectural materials/4 generated maps/~4.33MiB, same opaque water plane/2 triangles, unchanged landmark instancing/matrices/material identities. No new materials/textures/lights/render passes. Reflection is analytic GLSL shared by architecture/landmark glass; landmark roughness/metalness/edge tuning uses bounded masks in existing block materials.488 architectural mesh fingerprints match BEFORE; building geometry/recipes/chunks/LOD/layout sources unchanged.

One day sample each,2s warmup+10s sample, fixed tiers, dedicated Chrome155 Headless/ANGLE Metal Apple M3 Max:

| Scenario | Median ms | p95 ms | Full-pipeline calls | Submitted triangles/frame |
|---|---:|---:|---:|---:|
| Desktop high1440×900 DPR1.5 |16.6|18.5|470–507|862,181–863,525|
| Emulated mobile medium375×812 DPR1 |16.7|18.5|170–174|235,114–235,334|

Whole-scene sample:930 renderables (random cloud count varies),150 materials,25 textures,571 geometries. Zero console errors; actual glass and landmark night uniforms reach1. Operational references18.7/18.6ms are not calibrated paired baselines; no speedup claimed. PERFORMANCE GO local/provisional, FINAL VISUAL NO-GO due remaining legacy landmark silhouettes.

Three focused Node tests (Wembley/Glasgow landmark contracts),four browser contracts (material-polish/building-slice/citywide/landmarks), day/night uniform check, syntax and git diff --check passed. Three same-camera BEFORE/AFTER pairs and raw evidence: local `final-material-landmark-polish-2026-10-21` folder. No broad benchmark.


## Historical final milestone snapshot — 2026-10-21

At this historical snapshot: visual system approved/frozen; **PERFORMANCE: GO local, FUNCTIONAL: NO-GO, PRODUCTION-READY: NO** because `zfight.browser.py` failed. The later North Star snapshot below supersedes its coplanar-face result. No automatic optimization or geometry correction was performed in this milestone.

One day sample per device in the same normal main shot;2s warmup,10s sampling, tier locked only in temporary validation snapshots. Dedicated Chrome155 Headless, ANGLE Metal/AppleM3Max. Desktop1440×900 DPR1.5/high (2160×1350 buffer); mobile emulated375×812 DPR1/medium (375×812 buffer). No CPU throttling or physical-phone measurement. No anomalous sample required an additional performance confirmation.

| Scenario | Median ms | p95 ms | Full-pipeline calls/frame | Submitted triangles/frame | Resident renderables | Unique materials | Referenced textures |
|---|---:|---:|---:|---:|---:|---:|---:|
| Desktop high day |16.7|17.7|493–536|857,365–858,989|932|148|25|
| Emulated mobile medium day |16.7|17.6|168–180|234,554–235,066|929|148|25|

Both scenes contain294 InstancedMeshes and580 resident geometry objects. Renderables count resident scene objects, not only visible submissions. Random clouds/animated content explain some inter-run object/call variation. These are frame intervals including browser scheduling, not isolated GPU timings or a calibrated A/B speedup. Zero console errors observed. The prior18.3ms desktop value remains an operational reference only.

Architectural resources remain2 materials/4 maps/~4.33MiB; scene totals above include vehicles, landscape, landmarks and pedestrians. Citywide groups:148 cells/444 meshes,530,826 unique LOD0 triangles/~94.07MiB cached attribute payload; all architecture including controls/special groups has488 mesh objects. Townhouse LOD and culling evidence above remains valid; the final suite reran its deterministic contracts, not an extensive moving-camera performance series.

Modernized landmarks: Wembley3 meshes/5,812 unique triangles/8 high submissions; Big Ben-Parliament plus clocks4 meshes/2,496 triangles/10 submissions; MASP3 meshes/552 triangles/8 submissions. Existing pipeline counts include color/normal/shadow; no new materials/maps/lights/passes.

Checks recorded at this historical snapshot: 101/101 Node tests; 31/32 browser suites. The legacy z-fighting scan initially timed out; a sorted X-interval candidate sweep retained every original face predicate and reported 327 fixture pairs. A separate live-scene probe reported 191 pairs in production box batches, including parks.js soil/rim faces. These results were superseded by the later North Star check, which reported 0 pairs. Syntax: 54 ES modules/32 Python suites; git diff --check clean. Fallback/EN-PT/navigation/reduced-motion/resize contracts passed. Five visual smoke captures showed no new regression; the later North Star work rebuilt the London Eye as a continuous wheel. Lighthouse and physical-mobile validation were not run in this historical milestone.

Evidence: machine-local artifact folder `city-final-milestone-freeze-2026-10-21` contains raw samples, suite results, coplanar diagnostic, source-preservation audit and exactly five smoke captures. Validation hooks and adaptive-tier lock exist only in the temporary snapshot, not shipped source. No commit/deploy.

## North Star full-scene upgrade validation — 2026-10-21

New resources: one display-space grade ShaderPass after OutputPass (both tiers; full-screen, no texture fetch beyond the frame); one road-marking mesh (vertex colours, 1 material); vehicle family shared per type (sedan/hatch/SUV/cab/van ≤ 3k tris each, Mini 4.5k, bus 4.2k); landmark creators reuse the shared atlas mass/trim/glass buckets (Eye 3.9k, Estaiada 0.7k, Sé 4.7k, Tower Bridge 5.7k, Heathrow 0.9k, plane 2.3k, Copan 4.0k, Riverside 0.6k, University 4.0k, City Chambers 6.9k, Wellington 1.3k tris). No new textures, lights, shadow maps or cubemaps.

One sample per device, 2 s warmup + 10 s, same hero shot, Chrome (ANGLE Metal, Apple M3 Max), cache disabled: desktop 1440×900 DPR 1.5 median 8.3 ms / p95 9.3 ms; emulated mobile 375×812 DPR 1 median 8.3 ms / p95 9.3 ms (both at the 120 Hz scheduling cap). Zero console errors. Frame intervals include browser scheduling; not a calibrated A/B or physical-device result. Draw calls/triangles not re-instrumented in this pass.

Gates: 101/101 Node, 32/32 browser suites including the strict coplanar guard (0 pairs). PERFORMANCE GO local; physical mobile still unvalidated.

## Vehicles/night baseline — 2026-10-21 (official for the vehicles/Heathrow/night-lighting plan)

Captured before phase 1 at commit 0e5531b. Contract above: desktop 1440×900 DPR 1.5 high, emulated mobile 375×812 DPR 1 medium, 2 s warmup + 10 s sample, cache disabled, day, Chrome (ANGLE Metal, Apple M3 Max). Draw calls and submitted triangles are counted per frame by wrapping WebGL2 `draw*` calls in the test page only (all passes: shadow, normal/GTAO, colour, post). Calls/tris shown as median per frame (min–max). Heap = `performance.memory.usedJSHeapSize`; `renderer.info.memory` is not reachable without shipped instrumentation.

| Scenario | Repeats | Median ms | p95 ms | Calls/frame | Submitted tris/frame | JS heap MiB |
|---|---:|---:|---:|---:|---:|---:|
| Desktop high, hero shot | 3 | 8.3 / 8.3 / 8.3 | 9.0 / 8.9 / 8.8 | 430 / 438 / 433 (429–458) | 863.1k / 863.6k / 863.3k | 226–231 |
| Mobile medium, hero shot | 3 | 8.3 / 8.3 / 8.3 | 9.2 / 9.2 / 9.1 | 168 / 175 / 169 (166–183) | 238.7k / 239.1k / 238.7k | 185–206 |
| Supplementary: desktop, London stop 10, day | 1 | 8.3 | 8.7 | 761 | 1,006.5k | 244 |
| Supplementary: mobile, London stop 10, day | 1 | 8.3 | 9.1 | 183 | 222.5k | 183 |
| Supplementary: desktop, London stop 10, night | 1 | 8.3 | 8.6 | 849 | 1,006.6k | 243 |
| Supplementary: mobile, London stop 10, night | 1 | 8.3 | 9.1 | 267 | 222.4k | 216 |

Frame intervals sit at the 120 Hz scheduling cap, so frame-time ceilings are only meaningful if work grows past it. Ceilings for this plan: calls ≤ +5%, submitted tris ≤ +5%, desktop p95 ≤ +1 ms, mobile p95 ≤ +2 ms (vs hero baseline; the London rows are tracked as supplementary evidence). Zero console errors.

## Vehicles/Heathrow/night-lighting final — 2026-10-21

Same harness as the baseline above (HEAD e053b4b + near-side frontage fix). Hero shot is the official comparison.

| Scenario | Repeats | Median ms | p95 ms | Calls/frame | Submitted tris/frame | vs baseline |
|---|---:|---:|---:|---:|---:|---|
| Desktop high, hero | 3 | 8.3 | 9.5 / 9.3 / 10.0 | 438 / 432 / 422 | 866.6k / 866.2k / 865.5k | calls −0.5%, tris +0.4%, p95 +0.7 ms ✅ |
| Mobile medium, hero | 3 | 8.3 | 9.7 / 10.1 / 10.0 | 164 / 163 / 174 | 238.7k / 238.7k / 239.4k | calls −1.4%, tris +0.1%, p95 +0.8 ms ✅ |
| Supplementary desktop, stop 10 day | 1 | 8.3 | 9.4 | 670 | 1,061–1,065k | calls −12%, tris **+5.4–5.8%** |
| Supplementary mobile, stop 10 day | 1 | 8.3 | 9.9 | 171 | 244.0k | calls −7%, tris **+9.8%** |
| Supplementary desktop, stop 10 night | 1 | 8.3 | 9.5 | 748 | 1,064k | calls −12%, tris +5.7% |
| Supplementary mobile, stop 10 night | 1 | 8.3 | 9.8 | 234 | 244.5k | calls −12%, tris +9.9% |

Bisection by commit at stop 10 (desktop/mobile tris): baseline 1,006.7k/222.2k → lighting 1,011.6k/225.1k → Heathrow removal + riverside fill 1,054.2k/240.6k → vehicle models 1,055.3k/244.0k → A330 + traffic 1,068.8k/244.6k. The London-stop triangle growth comes mainly from the requested rebuild of the old airport site (new buildings also render in the shadow pass); trimming traffic did not change it measurably. Zero console errors; 33/33 browser suites, 106/106 Node tests. Frame intervals stay at the 120 Hz cap.

## City density / environment pass — 2026-10-23

Changes: 21 own-RNG plots filling the band behind Parliament/Big Ben (Big Ben sky window kept ≤ 24 m within ±14 m), behind Tower Bridge and a London back row; denser mid-band backdrop (2,303 → 2,812 instanced boxes); more tower/office/midrise crown, spandrel, reveal and glass-tint variety; facade material fix (no baked window glare band, metre-scale plaster/brick variation, stronger bump, ground grime, uniform per-pane night windows); 3D low-poly tree family (3 types, spatially chunked + frustum-culled instancing); instanced K6 telephone kiosks facing the road. Existing 500 plot descriptors unchanged.

A/B vs HEAD (3 runs each, same harness):

| Scene | Desktop calls | Desktop tris | Desktop p95 | Mobile calls | Mobile tris | Mobile p95 |
|---|---|---|---|---|---|---|
| Hero | ~485 → ~508 (+5%) | 919.6k → 1,049.5k (+14%) | 9.3–9.7 → 9.3–9.7 ms | ~183 → ~196 | 259.7k → 292.1k (+12%) | 9.6–9.8 → 9.7–9.9 ms |
| London stop 10 | ~699 → ~750 (+7%) | 1,132.4k → 1,407.2k (+24%) | 9.1–9.6 → 8.5–8.7 ms | ~194 → ~195 | 266.7k → 327.4k (+23%) | 9.5–10.0 → 9.7–9.9 ms |
| Stack 13.5 | ~622 → ~690 (+11%) | 1,028.4k → 1,242.0k (+21%) | 9.2–9.6 → 8.4–9.6 ms | ~190 → ~201 | 269.5k → 313.5k (+16%) | 9.8–10.0 → 9.6–10.0 ms |

Medians stay at 8.3 ms (120 Hz cap); p95 within ±1 ms desktop / ±2 ms mobile. Most of the triangle growth is the 3D trees across colour/normal/shadow passes (chunking cut it from +50 % to +24 % at stop 10). 102/102 Node tests, 34/34 browser suites, zero console errors.

## Scene polish pass — 2026-10-23

Legacy lots → rollout recipes, gap-fill lots (+106), roof/palette variety, instanced lamp posts, clustered tree crowns, lens-glow headlamps. A/B against 173a2f9 (perf3, REPS 2, desktop 1440×900 DPR 1.5 / mobile 375×812):

| View | Calls (base → new) | Tris (base → new) | Frame median / p95 |
|---|---|---|---|
| São Paulo 1.5 desktop | ~620 → ~640 | 1.18 M → 1.35 M | 8.3 / 8.7–9.0 ms (both) |
| London 13.2 desktop | ~680 → ~675 | 1.23 M → 1.59 M | 8.3 / 8.7–9.2 ms (both) |
| London 13.2 mobile | ~197 → ~198 | 313 k → 383 k | 8.3 / 9.0–9.2 ms (both) |

Frame time sits at the 120 Hz cap on this machine, so the triangle increase is not yet visible in timing; heap +30–40 MiB. Tree triangles stay under the 250 k test budget (235 k).

## Townhouse modular kit pilot — 2026-10-29

Desktop visual comparison: pre-integration commit `fe6b720da45189a2faffa3d658aadc82f33ac98e` versus raw-kit integration commit `7c715258c5fd9b59576cf900478a43ea65ca6ff7`. The fixed desktop comparison scene uses the same 1440×900 renderer, camera and lot descriptors. Full-scene desktop captures were also taken at stop 5/day and stop 11/night. LOD states were explicitly selected through the pilot update hook.

| Pilot state | Baseline draws | Current draws | Baseline triangles | Current triangles |
|---|---:|---:|---:|---:|
| Nine lots, LOD0 | 6 | 6 | 6,572 | 104,270 |
| Nine lots, LOD1 | 6 | 6 | 3,226 | 3,226 |
| Three-lot control | 3 | 3 | 2,334 | 2,334 |

The nine-lot pilot occupies two spatial chunks, each with three active renderables; the control occupies one chunk with the same three buckets. Per chunk, current pilot draw calls are 3 versus 3 for the control (0% change; within the 10% gate). Triangle counts are workload measurements only. Counts are unique geometry triangles in the isolated one-pass desktop comparison, not whole-scene multipass submissions or frame-time evidence.

`node tools/pipeline/check.mjs` reports the raw kit at 1,812,724 bytes (1.73 MiB), 24,780 triangles, 3 source materials and no textures. The runtime townhouse family still uses 2 shared materials and 4 generated maps (~4.33 MiB).

Visual review found readable raised window/door details at LOD0, intact roof silhouette and facade rhythm, grounded bounds, and no visible z-fighting in the fixed day/night captures. LOD1 retains the procedural facade and roof rhythm at 3,226 triangles. The three-lot control geometry and counts are unchanged.

The required lossless optimizer produced a 688,108-byte candidate with the same 24,780 source triangles. It pruned `TEXCOORD_0`/UV because the source GLB does not reference UVs in its materials. The site merges loaded module geometry with procedural geometry that has UV attributes; the optimized candidate therefore fails pilot adoption and leaves the procedural fallback visible. It is not visually or functionally equivalent and was discarded. The raw GLB remains shipped. The current optimizer CLI has no keep-UV option; its `smooth` mode also changes normals and is not an equivalent preservation path.

Evidence screenshots and the discarded candidate are in machine-local `/private/tmp/townhouse-evidence/`; full-scene baseline screenshots are in `/private/tmp/townhouse-baseline-capture/`. Browser checks passed for building-slice, building-kit, citywide and zfight; Node tests passed 116/116. The citywide browser check needed a 30-second browser-harness IPC timeout because the default 5-second IPC timed out twice; the test itself passed unchanged. No mobile, Lighthouse, physical-device, deployment, or full-pipeline performance benchmark was run. Further townhouse rollout remains approval-gated.

## Route profile 2026-10-29 (kits, processed GLBs)

`tools/perf/route-profile.py`: scripted scroll (600 steps / 25 s) with an in-page rAF recorder; draw calls and triangles come from a `WebGL2RenderingContext` draw hook (all passes incl. shadows; the scene graph is not reachable without code changes, so draw calls stand in for visible meshes). Headless Chrome, SwiftShader software GL, 1728x963 @2x, vsync-capped at 60 Hz, 3 runs per config (alternating order), medians. **Absolute ms are not representative of real GPUs and the 16.7 ms cap hides frame cost; only A/B ratios and spikes are meaningful.** The hook misses multi-draw calls, so calls/tris are workload indicators only.

| Segment / config | median | p95 | p99 | max ms | calls med/p95 | tris med/p95 (M) | long tasks | peak heap MB |
|---|---:|---:|---:|---:|---|---|---|---:|
| 8.5-11.5 BASE (`kit=off&kits=0&glb=raw&landmarks=procedural`) | 16.7 | 16.8 | 16.8 | 33.3 | 1130/1461 | 14.43/18.74 | 0 | 492 |
| 8.5-11.5 DEFAULT | 16.7 | 16.8 | 16.8 | 16.8 | 1127/1461 | 9.75/11.59 | 0 | 659 |
| 8.5-11.5 DEFAULT `kits=0` | 16.7 | 16.8 | 16.8 | 16.8 | 1127/1461 | 9.76/11.57 | 0 | 538 |
| 8.5-11.5 DEFAULT `kit=off` | 16.7 | 16.7 | 16.8 | 16.8 | 1127/1460 | 9.66/11.55 | 0 | 564 |
| 0-3 BASE | 16.7 | 16.7 | 16.8 | 66.6 | 884/1095 | 11.14/13.40 | 1 (72 ms) | 487 |
| 0-3 DEFAULT | 16.7 | 16.7 | 16.8 | 66.6 | 883/1105 | 7.77/9.29 | 1 (71 ms) | 558 |

Findings:
- No frame-time regression within the +1 ms desktop p95 limit (p95 delta 0.0-0.1 ms), subject to the software-GL cap caveat.
- DEFAULT submits ~32% fewer triangles than BASE (processed GLBs/authored landmarks vs raw); draw calls are equal. Neither townhouse kit LOD0 nor `kits=0` changed calls or triangles on this route (the kit shows only in peak heap: DEFAULT 659 MB vs 538-564 MB with a kit disabled, about +100 MB). `kits=0` (read in `js/world/facade-kit.js`, disables the shop/midrise kits) likewise left calls/tris unchanged on this route.
- Pops are identical in every config, so they are not kit-related: segment 0-3 at 0.18 (+209 calls, in every config, plus one 66 ms long task and max frame at scene start, likely first-use shader/texture upload), 1.55 (-79), and 8.5-11.5 at 9.03 (+80) and 11.47 (+81). Causes were not confirmed: screenshots at the pop positions were skipped (cost), so attributing them to tree LOD / vehicle respawn / chunk culling is a hypothesis.
- Not measured: real GPU, mobile, LOD-threshold before/after screenshots.

Recommended follow-ups (not implemented): 1) the +100 MB heap with kits on is the real cost: dispose kit source geometry after merge or build fewer cells; 2) find what changes at 0.18 / 9.03 / 11.47 (log chunk visibility / LOD switches there) and stage it over several frames; 3) warm shaders/textures before the first scroll (compile async) to remove the 66-72 ms start hitch.

## Final-wave route profile 2026-10-29 (all kits + landmark env + depth AO)

`tools/perf/route-profile.py`, software GL, desktop viewport, `weather=clear`, 15 s scripted scroll. Draw calls and triangles come from the WebGL hook (all passes, including shadows), so they are comparable only with each other.

| Segment | Config | Frames | Median ms | p95 ms | Calls (median) | Triangles (median) |
|---|---|---|---|---|---|---|
| 8.5 to 11.5 | kits off | 1026 | 15.1 | 20.5 | 1066 | 9.13M |
| 8.5 to 11.5 | all kits (default) | 1027 | 14.9 | 20.6 | 1064 | 9.13M |
| 3 to 6 (SP) | default, 2 runs | 964 / 962 | 15.2 / 15.5 | 20.9 / 20.6 | 1177 / 1181 | 10.60M / 10.61M |
| 3 to 6 (SP) | `ao=0` | 1061 | 16.0 | 18.0 | 1175 | 10.59M |

- All four kits cost no measurable calls or frame time on the London to Glasgow segment (calls 1064 vs 1066, p95 20.6 vs 20.5 ms).
- Depth AO adds 0 to 6 draw calls and no median frame time; p95 is about 2 to 3 ms higher in one clean `ao=0` pair (20.7 vs 18.0), so it is not proven to meet the +1 ms desktop limit on software GL. The pass can be turned off with `?ao=0`; confirm on real GPU before treating it as GO.
- Runs that stall (about 94 frames, p99 above 40 s) happen about one in four on a freshly opened tab; discard them and repeat.
- Heap peaks 485 to 570 MB with all kits (was 472 to 517 MB without), consistent with the earlier kit note of about +100 MB.

## Tree and planting refresh — 2026-10-31

Focused desktop/browser validation after the vegetation update:

- `tests/trees.browser.py`: 322 trees across 33 chunks, five crown families, 190,828 LOD0 canopy triangles across instances, and 15,650 route/path samples. Existing three-LOD selection and bounds checks pass.
- `tests/plantings.browser.py`: the city box path contains 577 low-plant records in three shared instanced batches (552 park records plus 25 country-garden additions forwarded through the city builder); its ordinary box path remains at 52 batches / 32,663 box instances. No per-instance geometry or material is created. Hero-realm merged planting is separate from these counts.
- One consolidated clear-weather desktop capture covers stops 5, 9.5, 10, and 11 in day and night. Visual review found distinct crowns and legible planting; the sampled landmark silhouettes remain unobstructed. Evidence: [desktop contact sheet](../evidence/vegetation-visual-upgrade/desktop-contact-sheet.jpg).

No matched before/after renderer profile was collected, so draw-call delta, GPU/frame-time impact, and memory delta are unknown. Counts above are focused structural checks, not whole-scene totals or a performance guarantee. The captures were taken with pre-existing architecture edits also present in the working tree, so they are visual evidence of the integrated desktop state, not an isolated vegetation A/B.

## Real grass blades — 2026-11-03

`tests/plantings.browser.py` builds the city box path with tree placements and reports 16,531 deterministic grass tufts (20 triangles each; 330,620 triangles total), sharing one geometry/material in one additional instanced batch. Existing flowers, shrubs, and hedges remain three separate shared batches. Grass placement uses inset low green ground boxes and skips intersections with box geometry, plant bounds, tree footprints, separately-rendered building plots, streetlamp bases, and phone-box footprints; the grass batch has cast/receive shadows disabled. The test reports the source-path sample only; landmark-added trees and final visible/frustum counts may differ at runtime.

One desktop capture pass covers stops 5, 9.5, and 11 in day/night at `/tmp/codex-vegetation-grass-verified/`. Visual review found blade tufts visible on lawns and roadside green strips, while paved paths and sampled landmark silhouettes remain clear. `tests/plantings.browser.py` passed. This is a structural count, not an isolated before/after GPU benchmark: frame time, physical-GPU cost, and total-scene memory were not measured. Mobile was not checked.

## Architectural infill — 2026-10-31

The 24 urban lots and eight countryside homes increase the citywide browser measurement from the prior documented 628 lots / 183 chunks / 549 architecture renderables / 781,928 submitted triangles / 142.35 MiB to 660 / 185 / 555 / 830,256 / 161.15 MiB. Delta: +32 lots, +2 chunks, +6 renderables, +48,328 triangles (+6.2%) and +18.80 MiB geometry attributes (+13.2%). The result stays below the existing 180 MiB geometry check and keeps two shared architecture materials / four maps. This is a structural comparison, not a paired frame-time benchmark; frame time and physical-GPU performance were not measured. Desktop citywide and family browser checks passed; the 14-view day/night route capture is in `/tmp/architecture-density-final/` with a four-view Glasgow recheck in `/tmp/architecture-density-glasgow-final/`. Mobile and rain were not checked.

## Authored tree models — 2026-11-03

Three owner-supplied CC-BY 4.0 tree GLBs were reviewed; only Realistic Tree is used at runtime because the other two still read as sparse foliage at game scale. Blender prepares one reusable variant with 4,200-triangle LOD0 and 1,100-triangle LOD1, plus one 128px impostor. The optimized output totals 1,243,626 bytes from a 6,831,012-byte source (81.8% smaller). Browser structural validation confirms 200 fixture placements keep their coordinates and chunking, select only the retained variant, and transition LODs.

The 200-placement fixture represents up to 840,000 LOD0 triangles if every fixture instance were submitted at once; runtime LOD selection, frustum/chunk culling, and instancing affect actual submitted work. One six-view desktop capture pass covers São Paulo, London, and Glasgow by day and night at `/tmp/tree-single-model-final/grid.png`. `tests/final-art.browser.py`, `tests/trees.browser.py` (procedural fallback), and `tests/plantings.browser.py` passed. No matched before/after renderer profile was collected, so draw-call/frame-time and GPU-memory deltas are unknown. These are asset and browser-structure measurements, not a performance guarantee. Mobile was not checked.

## Facade weathering pass (2026-11-07)

Shader-only change in `js/world/building-slice-materials.js` (`metricAtlas`, program key `metric-atlas-v8`); no new geometry, draw calls, textures or modules. Architecture material (walls: plaster/brick/trim/stone; roofs and doors untouched): base grime and desaturation over 0-2.6 m, damp green tint below 0.7 m, soot on upward-facing ledges, vertical streaks under each ~3 m storey line (faded by `fwidth` before they can alias), per-building value/hue shift from smooth world-space value noise (~13 m period, deterministic, LOD/batch-proof), and a close-range stucco grain normal (fades out by `FACADE_DETAIL_NEAR`). Glass: per-building reflectivity (x0.8-1.2) and night lit-window variety (~14% dark, ~16% dimmed, warm/amber/cool/rose tones). Wet surfaces keep their own darkening; compiles with `weather=rain` (no console errors). Knobs: `FACADE_GRIME` (1.0), `FACADE_VARIATION` (0.07), `FACADE_DETAIL_NEAR` (14 m). Atlas anisotropy was already 16 (clamped by the driver).

Measurement (`route-profile.py`, 8.5-11.5, `?qa` with the tier pinned to `high` by a scratch copy that no-ops `__qaPost.setTier`, real Chrome, one run each): before 50.1 ms median / 74.1 p95 (1600 calls median, run disturbed: 176 long tasks, 1.1 GB heap at start); after 25.0 / 58.8 (1781 calls). The before run is not a valid baseline, so the A/B is **inconclusive**; the shader adds a few ALU ops and two value-noise lookups per wall fragment and no passes. The draw-call difference is run noise (no meshes added).

City finish follow-up (`metric-atlas-v9`) uses the existing normal map for stronger masonry joints and finer plaster relief. It reuses the runoff field for irregular damp marks and lower roughness where the wall is damp. The lot ID drives wall brightness, and the existing glass palette has less saturated blue, teal and bronze. The four atlas maps and two city materials remain shared. Procedural landmarks use one cached architecture material on the same maps to preserve their previous finish.

Local Chrome A/B for the follow-up used 1280×760 at DPR 1, clear weather, `medium` tier and the route from 8.5 to 11.5. Two eight-second runs per variant alternated order. Both variants measured 25.0 ms median. The original measured 33.4–34.2 ms p95 and the follow-up 33.4–33.9 ms. Submitted draw counts differed between runs, so this is a route smoke measurement rather than an isolated estimate of shader cost.

City glass now traces a shallow room behind each supported rectangular pane, with floor, ceiling, walls and seeded curtains or blinds. The existing opaque glass bucket stores eight bytes per vertex for local pane coordinates, a stable seed and aspect ratio. Nonrectangular faces keep the existing glass. The effect fades from 42 to 76 m and earlier when the pane covers only a few pixels. The city reuses the existing maps, light state and meshes. [Interior Mapping, van Dongen, 2008](https://www.proun-game.com/Oogst3D/CODING/InteriorMapping/InteriorMapping.pdf)

At London stop 9.5, Chrome counted 193 city glass meshes before and after. About 90% of their active vertices had valid room coordinates, with 0.98 MiB of room data across resident geometry and LODs. One eight-second A/B run per variant at 1280×760 DPR 1 and `medium` on route 8.5–11.5 measured 25.0 ms median and 34.1 ms p95 in both variants. This is a local route sample; the submitted draw counts differed between runs.

## Ordinary facade realism — 2026-11-11

Matched descriptor/resource comparison against HEAD `698bd51`: initial procedural resident geometry is **189.174 → 185.719 MiB**, with **892,282 → 870,418** active triangles. After awaiting all 317 facade-kit lots in 140 chunks and settling lazy townhouse kits/LOD at camera `[115,30,60]`, resident geometry is **384.104 → 380.113 MiB**, active geometry **138.636 → 136.590 MiB**, and active triangles **926,524 → 911,196**. Both have 698 rollout lots, 194 chunks, 582 renderables, two shared materials and four maps. Attribute payloads include retained LODs and room coordinates; they are calculated geometry bytes, not physical VRAM measurements. No frame-time/performance GO is inferred.

The existing 180 MiB initial payload guard and envelope check already fail on baseline; the latter finds 2,610 out-of-envelope vertices in both variants. Guards remain unchanged. The focused standalone townhouse still satisfies its original 1,132-triangle ceiling at **1,116 triangles** (LOD1: 586). See [audit and raw measurements](../audits/2026-11-11-facade-realism.md) for loaded/procedural distinctions, browser checks and inherited fixture drift.

## Facade articulation (2026-11-17)

`js/world/facade-articulation.js`, called from `finishArchitecture`: crowning cornice (bed + corona) on rollout midrise and legacy masonry, tower aluminium fins on mullion joints and stone floor plates in spandrel gaps, at every LOD; dentils, quoins (exposed corners only) and banded ground-floor rustication at LOD0 only. Pieces reuse the bevelled construction profile, fit the per-face lot margin and never cover glazing (`tests/facade-articulation.browser.py`). Same-load A/B of `createCityBuildings`: far LOD 1,434,530 → 1,573,410 triangles (+9.7%), 247.9 → 271.8 MiB attributes; all city meshes 1,647,866 → 1,879,650 triangles. Near-LOD quoins, dentils and rustication use a plain 12-triangle box with a 2.5–3 cm bed joint instead of the 28-triangle bevel: with the bevel, `tests/architecture-idle.browser.py` reached idle 1.05 s after a reduced-motion jump (HEAD 0.52 s, budget 1 s); with boxes 0.51 s. Near trim vertices per lot vs HEAD: midrise 74,694 → 98,802, townhouse 16,836 → 24,900. Ceiling: far pieces (cornice, tower fins/plates) still use the bevelled template; plain boxes there are the upgrade path if the far budget matters. Since 2027-01-01 the quoins alternate 60 and 30 cm (an even 45 beside a pier) and are cut beside windows: 154,346 → 159,095 stones over every near block, 57,000 triangles more in the whole city.

## Seven rendering techniques (2026-12-27)

The owner asked for normal, alpha and shadow maps, image-based light, GPU particles, clear coat and HDR glow. All seven already existed in part, so only the gaps were filled. Desktop only (`REALISM`). Each part has an A/B switch: `?fx=-ashlar`, `-leaves`, `-shadow`, `-liveenv`, `-smoke`, `-coat`, `-hdr`.

- **Image-based light (`landmark-env.js`):** one live sky map replaces the fixed day and night pair. PMREM filtering is linear, so six ingredients (zenith, horizon, ground, sun glow, walls, windows) are filtered once at startup into two maps, and one 768×1024 draw mixes them when the sky colours change. No map swap, no PMREM at runtime. The strength is locked to the approved day and night levels; only the hue follows the journey.
- **Clear coat (`lacquer.js`):** hero buses and Mini, phone boxes, pillar boxes; ordinary traffic keeps a coat of 0.4 (2026-10-30 decision). The coat undoes the map's beige muting in its shader and ignores the sun's disc, because the map does not know about shadows.
- **Shadow map:** 3072 px (was 2048), 5.2 cm a texel; street props now cast. Calculated memory for the live map and its static cache: about 64 → 144 MiB. 4096 looked little better for 256 MiB.
- **GPU particles (`particles.js`, replaces `vehicle-fx.js`):** steam and spray are written once at birth and moved by a closed formula in the vertex shader; a frame uploads only the particles born in it. Chimney smoke (every second British kit-house chimney) and fountain drops loop with no upload. One draw, about 6,600 discs.
- **Normal map:** squares, quays, steps and planters use the paving set, plus a new coursed-stone layer for their upright faces and the University of Glasgow (+5.3 MiB with mipmaps). Asphalt untouched.
- **Alpha map (`leaf-litter.js`):** fallen leaves under every tree, one instanced draw, two 512 px canvases. A patch shrinks at the kerb: no leaves on the carriageway.
- **HDR glow:** lamps, Belisha globes and headlights are several times brighter than white, only while the lights are on. Bloom's threshold gets a soft knee and the sun rays fade out with the lights on.

Measured on an M3 Max in a separate headless Chrome, parked at stop 8, 1440×900 at DPR 2, `96ee96e` against this change: scene pass 8.7–9.1 → 8.9–9.3 ms, whole frame 41–43 ms in both (the timers overlap), 46–51 → 45–50 fps, about 9 more draw calls, triangles unchanged. Average colour of the clear day stills within 2/255 of the previous commit at stops 0, 5, 8 and 12; that number hides local changes, which are intended: reflections, slabs, leaves and shadows look different by day. Flicker probe (`look-probe.py`, d2): Glasgow street 3.92 on, 4.05 off; lacquered bus and phone box 1.80 on, 1.72 off.

In Glasgow's dusk the street lights are already 75% on, so its sun rays are 75% weaker than before.

Measuring note: 13 to 15 s into a headless run every pass, even a plain copy, takes four times longer. It happens on `96ee96e` too, so it is not this change; probably the GPU's power state, not confirmed. Compare only inside the first 9 s.
