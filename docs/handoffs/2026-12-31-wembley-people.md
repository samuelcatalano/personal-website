# People walking inside Wembley — handoff, 2026-12-31

Status: approved by the owner on 2026-12-31 ("Aprovo"), on `feat/site-gamefication`, not merged. He asked for walking people in the stadium, "que nem os das ruas", instead of the still figures.

## How it works

- The stadium's wall is opaque and draws its own hall. The people are drawn apart, from the visitor's camera, into a small picture; the pane's shader looks that picture up and lays it over the hall, behind the steel, the screens and the towers. No transparent glass, no second city.
- `js/world/stadium-walk.js` (new, no three.js): who walks where. A place is a function of the time, so nothing runs while the stadium is out of sight and nobody can catch up with the person ahead.
- `js/world/stadium-crowd.js` (new): poses and draws whoever faces the visitor. The picture is cut to the part of the screen the wall takes up and is twice as fine as the screen; the pane averages four taps, which smooths the edges. Floors and an inner wall are drawn for depth only: without the wall, the columns of the far side show through the hall.
- `js/world/stadium-facade.js`: `folk` holds the picture and the way into it. The still figures stay for `?fx=-concourse` and for a visit where the people cannot load.
- `js/world/crowd-mesh.js`: a second crowd shares the buffers of the first. `crowd3d.js` hands out its texture. `scene.js` starts the stadium's crowd after the street's.

## Checked

`tests/stadium-walk.test.mjs` (new): everybody walks, nobody through anybody, clear of glass, wall and columns, heads under the ceilings. `tests/stadium-crowd.browser.py` (new): 28% of the lower floor changes within a second; none of it with reduced motion or with the earlier figures; nothing is drawn at stop 5. Node suite (514), `npm run build`, and the browser suites `crowd3d`, `startup-smoke`, `landmarks`, `landmark-assets`, `river-reflection`, `zfight`, `npc-loading`. A film taken frame by frame, the panel's highlight, cost and start-up (numbers in `rendering-budget.md`).

## Open

- Not checked: Safari, Firefox, weaker machines, mobile (paused; phones do not have these concourses).
- In the bends the outer file walks up to 15% faster than its feet; it does not show at this distance.
- Nobody goes in or out through the doors.
