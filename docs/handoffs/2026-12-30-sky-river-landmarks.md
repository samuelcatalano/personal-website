# Sky, river, roofs and landmarks — handoff, 2026-12-30

Status: approved by the owner and committed on `feat/site-gamefication`, not merged. He picked items 1 to 4 of a list of five and set the fifth aside for now. His verdict the same day: "Quase tudo ficou bom, mas o Big Ben é assim", with two photographs. The Big Ben was redone from them and approved the same day ("Aprovo").

## What changed

1. **Closed sky:** no more pale buildings against a dark sky under cloud, drizzle or rain; the deck has relief. `js/world/sky.js`, `skyline.js`.
2. **Three defects:** floating roof slabs (`backdrop.js`), dots on the roofs (`building-atlas.js`, `building-slice-materials.js`), dotted cloud edges (`sky.js`).
3. **River and puddles:** smeared and rippled reflections. `js/world/ssr.js`.
4. **Landmarks:** Wembley (`js/world/stadium-facade.js`, new), Sé and Westminster (`*.hd.glb`, Blender scripts), City Chambers (`landmark-geometry.js`).
5. **Big Ben again:** `tools/landmarks/bigben/tower.py` (new) measures the tower on the owner's photographs, `js/world/bigben-dial.js` (new) draws the clock. The Parliament only took the new stone and roof colours and lost the front half of its eastern pavilion, where the tower stands. Details in the README beside the scripts.

Numbers are in `docs/architecture/rendering-budget.md`, the look in `docs/art-direction.md`.

## Switches

`?fx=-deck`, `-smear`, `-stadium`, `-chambers`. The defects and the two rebuilt models have none.

## Owner's decisions to keep

- The opening film is not rendered again for this: the roofs of the first street are hardly visible in it.
- The photographs decide the Big Ben. They are not in the repository.
- Set aside: landmarks for stops 13 to 17, lit windows in the middle rows at night, and rooms that do not all hang the same picture.

## Checked

509 Node tests; `npm run build`; browser suites `overcast-sky` and `river-reflection` (new), `se-asset`, `bigben-asset`, `landmark-assets`, `landmarks`, `sky-weather`, `building-atlas-worker`, `ordinary-finish`, `wet-surfaces`, `water-weather`, `startup-smoke`, `landmark-startup`; one still at 17 of the 20 stops and one between stops 10 and 11, without console errors, London and Glasgow in drizzle; Wembley also by day, in Portuguese and with reduced motion (the board stands still on the first phrase); Glasgow also at night.

After the second Big Ben: the Node suite, the build, `bigben-asset` (now also the outline and the dial), `landmark-assets`, `landmarks`, `startup-smoke`, `landmark-startup`, `river-reflection`, `overcast-sky`; stills at stops 8.5, 9, 10 and 10.5 in clear weather, 10 under cloud, 9 and 10 in drizzle and at night, no console errors.

## Open

- `tests/landmark-geometry.browser.py` (Wembley's envelope), `tests/building-slice.browser.py` (texture memory) and `tests/startup-priority.browser.py` (it waits for the old pedestrian file) fail with the same message on the previous commit (`6820564`). Not investigated.
- Seen in stills only, not in motion: the river, the clouds and the halls behind Wembley's glass. São Paulo under a closed sky was not captured.
- Not checked: Safari, Firefox, weaker machines, mobile (paused).
- The rounded patches of light in the river at night are the lit windows of the planar mirror (2026-12-27), not this pass.
