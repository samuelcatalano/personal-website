# Duke of Wellington from the owner's photographs — handoff, 2026-12-30

Status: approved by the owner on 2026-12-31 ("Aprovo"), on `feat/site-gamefication`, not merged. He first saw it while it was being built: "ta tudo ótimo, exceto a cabeça do duke". The head, the neck and the shoulders were then redone, and that is the version he approved.

## What changed

- `tools/landmarks/wellington/measure.py`, `clay.py`, `statue.py`, `build_hd.py` (new): the desktop statue, `assets/processed/landmarks/wellington.hd.glb`. How and why: the README beside them.
- `js/world/wellington-asset.js`: desktop loads the new file, registers the bronze with the sky reflection and keeps vertex colours in range; phones keep `assets/landmarks/wellington.glb`. `scene.js` passes the reflection.
- `tests/wellington.browser.py`: opens its own page; checks the proportions of the photographs, the four hooves, the turned head, the width of the Duke's head, the reflection and the colour range. The earlier checks fixed a small cone and the old height.

## Owner's decisions to keep

- The photographs decide the statue. They are not in the repository.
- The head must have the proportions of a man.

## Checked

Node suite (509), `npm run build`; browser suites `wellington`, `landmarks`, `landmark-assets`, `startup-smoke`, `landmark-startup`; stills from the photographs' viewpoints and from stops 11.6 to 12.2 in drizzle, clear weather and at night, without console errors; frame cost by switching it on and off; a slow camera step for flicker.

## Open

- Not seen in continuous motion. Not checked: Safari, Firefox, weaker machines, mobile (paused).
- The earlier statue, still on phones, can show the coloured flash described in the README (seen once, on desktop, at stop 11.6). Left alone because mobile is paused.
- The opening film was recorded with the earlier statue, if Glasgow shows in it; not recorded again.
