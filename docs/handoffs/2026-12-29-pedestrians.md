# Pedestrians on captured motion — handoff, 2026-12-29

Status: approved by the owner on 2026-12-29 and tested on `feat/site-gamefication`. Desktop only.

The owner asked for a significant improvement of the NPCs, above all the rigging, and approved two things: downloading Microsoft Rocketbox (MIT), and changing only the motion of the closing character, not his face, hair, clothes or body.

## What changed

- 36 photographed people and 49 captured clips replace the 21 MakeHuman people and the single walk everybody shared. Numbers are in `docs/architecture/rendering-budget.md`, the look in `docs/art-direction.md`, licences in `ASSET_SOURCES.md`.
- `js/world/crowd3d.js` runs the crowd; the file list is in `docs/TRD.md`. `people.js` gained two options, `pace` and `extras`; with their defaults it behaves as before.
- Every arm layer (wave, seated talk, phone, umbrella) comes and goes by degrees. A wave at the bus is a one-shot in `crowd-life.js`: once begun it is finished, also while walking on.
- `js/world/figure-motion.js` lays captured weight shifts and breathing over the closing character's own clips.
- The opening film shows them too. Only its sunrise hour was rendered again (`render.py --only layers --hours sunrise`, then `--only film`), so the rest of the wheel and the entrance pictures are the ones the owner approved on 2026-12-27. `render.py` keeps everybody in view while the city is rolled up; otherwise they would appear half way down, at 260 m. The film is asked for with `?v=5`; its first pictures did not change by a byte and stay at `?v=4`.
- Phones still load `npc_pack.glb` and `npc3d.js`, which are unchanged. Desktop falls back to them when the new pack cannot load.

## Switches

`?fx=-people`, `?fx=-scenes`, `?fx=-samuelmotion`. `?weather=rain` shows the umbrellas.

## Rebuild

`tools/npc/people/fetch.py`, then `extract.py -- clips`, `extract.py -- people`, then `pack.mjs`. `cast.json` holds the people, clips, garments and how often each city draws a person. Bump `?v=` in `js/boot-assets.js` after a rebuild.

## Open

- Trees within 62 m of stop 0 are still kept small (`scene.js`, `growTrees`), because the film ends on that street. To grow them, change that line and render the sunrise hour again. The layers of the other hours are not in git: without them, render all five.
- `tests/samuel-greeting.browser.py`, `crowd-avoidance`, `npc-jump` and `underpass` fail with the same messages on the committed version (`0af3aa0`), so they are older than this work. Not investigated.
- Not measured: Safari, Firefox, weaker machines. Frame times were not taken again after the last edits to skin colour and arm layers.
- The bearded man in the check shirt (`Delivery_Male_01`) has soot painted on his face in the source texture. Too small on screen to notice.
