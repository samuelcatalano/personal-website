# Twenty visual points — handoff, 2027-01-01

Status: done on `feat/site-gamefication`, committed on 2027-01-02 at the owner's request. The owner kept everything except three things, redone the same day: Copan is back as it was, MASP kept its concrete and lost the reflection in its glass, and the five towers were built again in Blender, to one scale and apart from one another (shown to him in pictures; he asked for the commit and said nothing about them). He asked for all twenty points of a list made from the screens of the same day, with references from the internet for the four landmarks, and for short tests.

## What changed

| Point | Where |
|---|---|
| 1 Hipped roofs: tile rows on all four faces | `building-finish.js` |
| 2 Broken white dashes of moonlight on sills and rails | `building-slice-materials.js` |
| 3 Glass casts a shadow (it drew a grid of sun through the towers) | `castShadow` in the `*-slice.js` modules, `city-rollout.js`, `building-finish.js`, `hero-integration.js` |
| 4 Panel: "Mais" cut in Portuguese, title ghosting under the hint, half a dot, moves out of line | `style.css`, `ui.js` |
| 5 Black disc round a low moon | `skyline.js` |
| 6 Rain in São Paulo: soft shadows, no burnt puddle | `mood.js`, `wet-surfaces.js` |
| 7, 8 Parasols, stalls, beds | `plaza-kit.js` (new), `parks.js`, `plant-mesh.js` |
| 9 Lawns | `hero-realm.js`, `glasgow.js` |
| 10 Tunnel mouths | `tunnelGlow` in `route-tunnel.js`, `swap-tunnel.js` |
| 12 to 14 MASP's concrete, University, Parliament | `landmark-finish.js` (new) |
| 15 A house for each city | `cityHouse` in `city-rollout.js`, `building-slice.js`, `lot-tint.js`, `facade-articulation.js` |
| 16 The skyline at stops 13 to 18, `?fx=-towers` | `tools/landmarks/london-towers` (new), `london-towers.js` (new), `real-city.js`, `backdrop.js`, `tools/opening/clock/clock.js` |
| 17, 18 Rooms, far rows, horizon | `building-room.js`, `backdrop.js`, `voxel.js`, `skyline.js` |
| 19 The screen's own resolution, `?native=0` for the old cap | `scene.js` |
| 20 Big Ben on London time | `bigben-dial.js` |

The opening film and the pictures of the entrance were rendered again, since the first scene and the cities round the clock changed. Two patches in `tools/opening/clock/render.py` had been out of date since 388f48a.

The skyline, second version:

- Six lots between the road and the towers came down to 17.5 m (`LOW` in `london-towers.js`). Footprints are as they were.
- On desktop the boxes that hinted at the Shard and the Gherkin on the horizon (`backdrop.js`) are gone: London has one of each now.
- The clock shows the same five, brought forward and at 0.19 (`SKYLINE` in `clock.js`). A tower of São Paulo (`hero-west-tower`, x -412) used to come round the wheel and stand among them: what lies beyond the left end of the career is no longer drawn there. The film leaves it out only while London is on top (`cut` in `draw`): São Paulo needs it on the way down. After a change to what the ring draws, lay frames 180 to 210 beside the old film, the pictures of the entrance do not show it.

## Owner's decisions this touches

He kept them with the rest (2027-01-01).

- Solid shadows darken the plazas by day, a look he had approved.
- The corner stones he approved on 2027-01-01 are gone from the houses of São Paulo and Glasgow.
- Native resolution costs frame rate (see `rendering-budget.md`).

## Checked

Node suite. Stills in headless Chrome at 1440x900: most stops by day, night at 4, 9 and 12, rain at 1, the panel in Portuguese. `parks.test.mjs` follows the new street furniture; the box list of `urban-infill.test.mjs` was pinned again, its lots and trees hash as before.

## Open

- Not checked: movement and flicker, browser suites, Safari, Firefox, mobile (paused; it shares the house geometry).
- The lattice of the Wembley arch is still rough from stop 18.
- After any change to the building modules run `node tools/build-cell-worker.mjs`.
