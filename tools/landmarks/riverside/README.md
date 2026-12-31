# Riverside Museum, Glasgow

**Desktop** (`js/world/riverside-museum.js`, 2026-12-31): the front of the owner's photographs, built in code. **Phones** keep the earlier model ([below](#phones-the-earlier-model)); `?fx=-riverside` shows it on desktop, for comparison.

## Desktop

One folded line, drawn out from the river to the back: 822 triangles, no textures, no file to download. The lot did not change (36 m of front, 17 m deep), so nobody and nothing around it moved. The spike came down from 18.7 to 14.1 m: that is its height in the photographs for a front of 36 m, and the other gables hardly changed.

`measure.py` holds the pixels marked on two of the photographs, which are not in the repository, and prints the lines used in the code. Photograph 1 is square to the city front; photograph 6 gives the depth of the recess, with a median error of 1.9 px of 1024.

**Which front.** The visitor looks from the river, where the real building shows roughly the mirror image: spike to the left, no post. The first version was that one. The owner asked for the front everybody knows, spike to the right and a post beside it (2026-12-31), so the scene shows the city front towards the river.

| Part | How |
| --- | --- |
| Frame | pale, one plane with two openings, corners rounded with the radius read from the photograph |
| Recess | 3.6 m deep, gloss black; near the glass it takes the light of the hall |
| Roof and sides | zinc strips that run up the slope, 0.7 m wide, with staggered joints; no two sheets reflect quite alike. The sides were glass before |
| Glass and hall | an opaque pane whose shader follows the ray of the eye into the folded hall: lime walls and roof, strips of light in the valleys, the wall of cars, cars and trams on the floor |

**Why the pane is opaque.** The earlier glass used physical transmission, for which the renderer draws the whole city a second time: 9 ms a frame at the Glasgow stops. Do not bring `transmission` back; `tests/riverside.browser.py` refuses it.

The exhibits are silhouettes meant for the visitor's camera, 150 m away. From the street they look simple.

## Phones: the earlier model

Run `blender -b --python tools/landmarks/riverside/build_riverside.py` to regenerate the `.blend` and both processed GLBs. The source reproduces the 13-point folded roof as original low-poly geometry, with warm silver zinc panels, a deep graphite fascia, a regular orthogonal mullion grid, V-bracing behind the glazing, framed end walls and a continuous plinth. The runtime scales the model uniformly by 1.125 around its existing anchor (36 × 16.875 × 18.3375 m). `LOD1` is hidden in the saved Blender scene; both levels keep the same local envelope.

Each GLB has one mesh/material per bucket named `Mass`, `Trim` and `Glass`, and exports no lights or textures. `Glass` uses blue-tinted physical transmission (0.8), IOR 1.52 and roughness 0.08; the runtime environment intensity is 1.2. The temporary studio preview goes to `/tmp/riverside-lod0-preview.png`.

Visual cues: [Glasgow Life](https://www.glasgowlife.org.uk/museums/venues/riverside-museum/about-riverside), [BAM case study](https://www.bam.co.uk/case-studies/riverside-museum-glasgow) and the user's five supplied day/night façade references. Night lighting is a subdued yellow-green interior wash with restrained cool roof-edge strips. No source meshes, photos or textures are used.
