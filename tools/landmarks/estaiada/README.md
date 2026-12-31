# Ponte Estaiada, São Paulo

**Desktop** (`js/world/estaiada.js`, 2026-12-31): the tower measured on photographs supplied by the owner, built in code. **Phones** keep `createEstaiada` in `js/world/landmark-geometry.js`; `?fx=-estaiada` shows it on desktop, for comparison.

There is no model file: every face of the tower is flat, so the geometry is a few hundred triangles made at start-up, and the concrete and the light are drawn in the shader. The map did not change: same place, same carriageway (`estaiadaRoute`), same height of 46 m.

## Measuring

`measure.py` solves the cameras of six photographs and the shape of one leg together, from the pixels marked in the file. The photographs are not in the repository. The only measure given is the published height, 138 m; the base then comes out 76.5 m wide and the top 36.2, against 76 and 35.4 [published](https://en.wikipedia.org/wiki/Oct%C3%A1vio_Frias_de_Oliveira_Bridge). Median error 1.3 px of 1500.

| | Real (m) | In the scene (÷ 3) |
| --- | --- | --- |
| Outer half width: ground, bend, top | 38.2, 6.9, 18.1 | 12.75, 2.31, 6.03 |
| Inner half width: ground, waist, top | 27.8, 1.8, 12.1 | 9.26, 0.59, 4.03 |
| Half depth: ground, bend, top | 6.3, 3.75, 1.8 | 2.11, 1.25, 0.61 |
| Bend and ring | 87.2 and 89.5 | 29.07 and 29.83 |
| Gateway in the foot: height, half width below and above | 9.5, 4.9, 3.0 | 3.17, 1.63, 1.0 |
| One lift of concrete (level joints) | 3.28 | 1.09 |

## What was adapted

- One deck, as before, not two. Its cross-beam sits lower than the real ones, under the slab, and stands back from the legs to clear a planter.
- Stays: 18 in each fan over the river, as in the real bridge; 12 on the side of the avenue, where the ramp is a quarter as long.
- The first planter of the quay moved 1.9 m west (`js/world/city.js`), out of the new left foot.

## How it is drawn

- **Concrete:** joints, rain streaks and patches are computed per pixel in metres, so they stay sharp from near and fade before they can shimmer from far. Streaks run straight down, whatever the lean of the leg.
- **Night:** as in the photograph at night. Cool light on the outer faces, a dimmer spill on the sides, amber between the legs, yellow-green stays. No strips. The brightest point stays under the bloom threshold.
- **Stays and handrail:** each rod is one strip turned to the camera in the vertex shader. A stay is two pixels wide or less, and as a cylinder it broke up into dashes; the strip takes in each pixel the exact share the rod covers. They are drawn after the other blended things (`renderOrder` 1): the glass and the soft shadows of the cars on the ramp stand behind the near stays.

Check: `tests/estaiada.browser.py`.
