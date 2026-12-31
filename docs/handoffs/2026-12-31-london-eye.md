# London Eye from photographs: handoff, 2026-12-31

Status: approved by the owner on 2026-12-31 ("Aprovo"), on `feat/site-gamefication`, not merged. He asked for a better London Eye, structure and looks only: size, place and movement were right.

## What changed

- `js/world/london-eye.js` (new): the desktop wheel. How it was measured: `tools/landmarks/london-eye/README.md`. `landmarks.js` picks it on desktop; phones and `?fx=-eye` keep the earlier one.
- `js/world/rods.js` (new): the cable strips of the Ponte Estaiada, moved out of `estaiada.js` and made to work on something that turns. The bridge looks the same (0.06% of its pixels differ by day, cars) and its test passes.
- `js/world/scene.js`: levels the capsules after each turn; a landmark can say where nobody walks (`userData.solids`), and the walkers go round the legs, the deck and the block of the stays.
- `tests/london-eye.browser.py` (new); `tests/landmark-glow.browser.py` describes the wheel of phones, so it asks for `?fx=-eye`; `tools/qa/framings.json` has a view of the wheel for the shimmer probe.

## Fixed on the way

The earlier base was a white slab 80 cm high across the promenade: people walked through it up to their knees, and a bin and a bollard stood inside it. Now there are two shoes on flush paving.

## Worth knowing

- `eyeframe-geometry` keeps the box of the earlier frame and the stays and the deck live in `eye-stays`: the crowd gathers in front of the box of every group named `-geometry`.
- The evening sun stands behind the wheel. A strip turns towards the sun by default, as the bridge needs; here `BACKLIT` keeps the cables on their shaded side, or they came out orange.
- The panel's highlight is amber in `emissive`; the steel shader lets it through apart from the white light of the night.
- Anything lit and thinner than a pixel belongs in `rods.js`. Lamps as blocks and a white edge on the rail were what shimmered most.

## Checked

Node suite (523) and a Vite build. Browser, in a 1440 px window: `london-eye`, `estaiada`, `riverside`, `landmarks`, `landmark-assets`, `landmark-startup`, `landmark-glow`, `startup-smoke`, `river-reflection`. Stops 8.5, 10 and 10.3 by day and at night, 9.4 by day with the highlight from the panel, no console errors; rain at 9 by day, before the last tuning of the cables. Frame cost and shimmer in `rendering-budget.md`.

## Open

- At night the lit truss shimmers more than the earlier plain hoops: half as much again in the ring itself, 9% over the whole view. Measured by sliding the camera; nobody has watched it turn yet.
- The opening film and the live clock still show the earlier wheel, very small. They were not rendered again.
- `tests/crowd-avoidance.browser.py` fails in Glasgow (two walkers overlap at x 530), with the same numbers and the earlier wheel.
- Not checked: Safari, Firefox, weaker machines, rain at night, mobile (paused).
