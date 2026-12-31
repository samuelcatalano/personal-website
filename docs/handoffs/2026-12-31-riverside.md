# Riverside Museum from the owner's photographs — handoff, 2026-12-31

Status: approved by the owner on 2026-12-31, on `feat/site-gamefication`, not merged. He asked to refine what exists, by day and at night, without anything new around it, and sent seven photographs. He saw it while it was being built: "Ficou perfeito, MAS [...] tem que rolar um flip horizontal", with two photographs of the city front. It was flipped, and the post beside the spike came with it. He approved the flipped one the same day ("Aprovo").

## What changed

- `js/world/riverside-museum.js` (new): the desktop museum. How and why: `tools/landmarks/riverside/README.md`. `landmarks.js` picks it on desktop; phones and `?fx=-riverside` keep the earlier one.
- `js/world/scene.js`: a landmark built in code gets the sky reflection through `userData.finish` instead of waiting for a model; the note on `?native=1` says the double drawing is gone.
- `tools/landmarks/riverside/measure.py` (new): the lines of the front, from pixels marked on two photographs.
- `tests/riverside.browser.py` (new): five peaks and four valleys in place and height, recess, zinc sides, lime light under the bloom threshold, same lot, no transmission, spike to the right with the post beside it. It failed on the earlier museum and on a mirrored copy of this one.
- `tests/landmark-glow.browser.py`: only the London Eye is left in it. Its rule that the light of the Riverside is yellow-green had been failing for weeks; the new museum follows it, and the rule moved to the new test.

## Checked

All of it on the flipped front: Node suite (509) and `npm run build`; browser suites `riverside`, `estaiada`, `landmark-glow`, `landmark-assets`, `landmarks`, `landmark-startup`, `startup-smoke`, `river-reflection`, `trees`, `zfight`; stops 10.8 to 12 by day and at night, rain at 11 by day and at night, without console errors; the highlight from the panel; frame cost and flicker (numbers in `rendering-budget.md`).

## Open

- Not checked: Safari, Firefox, weaker machines, mobile (paused). Not watched in continuous motion.
- At night the opening to the right of the post is dark in the owner's photograph; the site keeps it lit like the rest. He was told so before he approved.
- The exhibits are drawn for the visitor's camera; from street level they are plain silhouettes.
