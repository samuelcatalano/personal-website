# Samuel, the closing character

Builds `assets/npc/samuel/samuel.glb` from photographs of the owner. The photographs, the scans and everything in between live in a working folder outside this repository, on the owner's machine; the scripts read its path from `SAMUEL_WORK`. Never copy it in here: the photographs are private and the repository is public.

```bash
SAMUEL_WORK=<working folder> PYTHON=<python> tools/npc/samuel/rebuild.sh face cloth file
```

Python needs numpy, scipy, opencv, pillow and mediapipe; `ras.c` is compiled into the working folder on first use. That run takes about a minute and a half and gives the shipped file byte for byte. Stage `body` gathers commands that were run one by one; it has not been run as a whole. Bump `?v=` in `js/world/samuel.js` when the file changes: the service worker keeps the old one under the old address.

| Stage | Scripts, in order | What it does |
| --- | --- | --- |
| scan (once) | `headcut` `calib` `calib2` `stage2` `views` | Cuts the portraits out and finds where each was taken from (the three-quarter ones stand at +35 and -32 degrees, not 45; the front one 12 degrees above level). |
| | Pixal3D's `trellis-cli --views` (body: 4 photos, head: 6) and `--sv-image` (T-pose), seed 42, 1024, then `post-replay --box-uv` | Three local reconstructions. |
| | `toscan` `outer` | Scans in one set of axes, outer skin only. |
| body | `hems` `parts` `align_t` `shirt_t` `donor` `rig` `donorfit` `retopo` `shirt_fit` `head_fit` `head_on` `neck` `arms` `bodycams` `logo` | Shirt, trousers, arms and head apart; a MakeHuman body lends skeleton, weights and hands; the same shirt net is fitted to the arm-down and the T-pose scan. |
| face | `smilephoto` `matte` `facebuild` `radial` `neckloft` `evenneck` `assemble` `jaw` `headpaint` `facepaint` `halo` | The smiling portrait is laid over the calibrated neutral one, the scan takes its smile, and the head becomes one clean net seen from its middle. Throat and collar follow the profile photos, and `evenneck` makes his right side the mirror of his left one. The jaw is brought to the line Samuel drew. Then the portrait is thrown onto the head from its own camera. The loose hairs are a cut-out band; `halo` also makes the solid lock under his right ear. |
| cloth | `clothpaint` (and `unwrap`, only after a change to the nets) | Shirt and trousers from the six standing photos. |
| file | `skinpaint` `facefit` `build` `write_glb` | Neck, arms and hands; blink, smile, brows and open mouth carried over from the MakeHuman face; corrective shapes for the raised sleeve and the bent elbow (`elbow`); the greeting of the earlier character on the new skeleton (`oldclip`, `motion`). |

Helpers: `ras` (software rasteriser), `mesh`, `nricp` (non-rigid fitting), `front` (the portrait's camera), `shade`, `lm` (face marks), `cams`, `overlay`, `look`, `preview`, `glb`, `skinmap`, `headnormal`, `rbhands`, `rbjoints`, `handmap`.

## What to know before changing it

- The face is right because the closing camera stands where the portrait's camera stood. `PORTRAIT` in `js/world/samuel.js` holds that direction and `look()` keeps his head there. Another portrait means another direction.
- The portrait already smiles with closed lips. The face shapes only stir it: at rest they are zero, and more than about .2 of `smile` or .4 of `open` pulls the mouth out of true.
- One photograph paints everything its camera sees. Mixing portraits, or moving them by optical flow, is what spoiled the eyes in the first version.
- Two places do not take the portrait straight, because Samuel asked for them: his left eye is opened a little (`opened` in `facepaint`), and the edge of the beard is led to his jaw line (`LINE` and `BEARD` in `jaw`). Head and neck read the same `meet`, so the beard runs on from one to the other.
- `bridge` in `radial` spans a groove of the scan at his left temple. `LEAN`, `CORNER`, `ROOM` and `LIFT` in `evenneck` hold for the closing: they were tuned in its own pose and camera.
- The light has its own, smoother head (`Gn` in `radial`): one slope from the fringe to the nose, one mass of hair round the ears. Lines and shine that are not in the photograph come from there, not from the paint. Two places are turned by hand in `net`: the root of the nose, and the corner of the jaw under his right ear.
- Loose hairs write no depth, so the haze of the scene washes them out against the night. Hair that must look solid has to be part of the skin mesh, like `lock`.
- The wall behind him shows between his locks. `facepaint` and `halo` take only that grey for wall; looser limits eat the gloss of his hair and blur it.
- `LESS` in `facepaint` is how far the circles under his eyes go towards the tone of the cheek.
- After any change to the shirt's shape run `cloth` too: the seam of the collar is drawn at a fixed distance from its edge, on the borders as `mesh.calm` leaves them.
- Judge him at the closing, 118 pixels tall at 1440x900, before judging him from near.
