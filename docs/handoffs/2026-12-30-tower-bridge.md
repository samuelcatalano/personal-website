# Tower Bridge from the owner's photographs — handoff, 2026-12-30

Status: approved by the owner on 2026-12-30 ("Aprovo"), committed on `feat/site-gamefication`, not merged. He asked for it right after approving the Big Ben ("Ficou excelente"), with four photographs.

## What changed

- `tools/landmarks/towerbridge/faces.py` and `build_hd.py` (new): the desktop bridge, `assets/processed/landmarks/towerbridge.hd.glb`. How and why: the README beside them.
- `tools/landmarks/relief.py` (new): the carving tools, moved out of the Big Ben's `tower.py`. The Big Ben's raw model came out byte for byte the same.
- `js/world/towerbridge-asset.js`: desktop loads the new file; phones keep `towerbridge.lod0.glb?v=18`.
- `js/world/water-math.js`, `scene.js`: the foam follows the longer piers (`towerPierBounds(x, z, 'hd')`).

## Owner's decisions to keep

- The photographs decide the bridge. They are not in the repository.
- Green roofs (2026-11-14), now in the muted tone of the photographs, which he approved instead of his exact swatch.

## Checked

Node suite, `npm run build`; browser suites `towerbridge-asset` (now the outline of the photographs), `towerbridge-foam`, `landmark-portals`, `landmarks`, `landmark-assets`, `startup-smoke`, `landmark-startup`, `river-reflection`; stills between stops 10 and 11 in clear weather, drizzle and at night, and from the river bank, without console errors; a slow camera step for flicker; frame cost against the previous commit; walkers around the bridge for 24 seconds (30 people near it, none inside a pier or a gateway).

## Open

- Not seen in continuous motion. Not checked: Safari, Firefox, weaker machines, mobile (paused).
- An oak stands under the near side span (2.8 m east of its centre line) and grows through the road; it hides the foot of the chain in the main view. It was there before and was not part of the request.
- The walkers' mask does not know the piers; no path crosses them today.
