# TRD — London Bus Portfolio

## Stack and runtime

- Static HTML, CSS and native ES modules; no build step or npm.
- Three.js `0.169.0` is pinned in the import map in `index.html`, loaded from jsDelivr only when WebGL is available.
- Inter is loaded from Google Fonts. Big Ben clock faces use canvas textures; branded career plaques were removed by owner request on 2026-11-03. Existing transit and route signage remains unchanged; roadside year/section signs were already removed. Current visual state and final technical gate: [3D city architecture](architecture/3d-city.md).
- GitHub Pages serves the repository root. Site links and assets use relative paths.
- User-facing copy and journey stop data live in `js/content.js` in English and Portuguese.

## File layout

```text
index.html                 document shell, import map, accessible panel/nav skeleton, canvas and scroll track
css/style.css              layout, day/night tokens, responsive panel and WebGL fallback background
js/content.js              sections, stops, localized copy, articles, repos, stack and external links
js/main.js                 panel boot, stop-sized scroll track, WebGL detection, lazy world import and wiring
js/ui.js                   HTML panel rendering, section navigation, language/theme preferences and announcements
js/entrance/               the entrance from 1024 px up, the career clock with the words on its dial. entrance.js: the dialog, its words, gestures and boarding. turning.js: how the clock
                           turns (pure). clock.js: where everything stands, shared with the film. career.js: what is written on the dial. painter.js: the drawing. clock.worker.js: its thread
js/intro.js                the boarding ticket, on phones and tablets only
js/opening.js              the opening film after boarding: preload, playback, fallbacks, and the framing that lets the live city take over
tools/opening/clock/       renders that film, and the three pictures the live clock is drawn from, out of the live city (dev-only): timeline, scene, compositor and the one command that runs them
js/sound.js                intro bell and door hiss: a facade over the audio engine's direct output
js/audio/engine.js         one AudioContext: buses -> outside low-pass -> mix (Sound toggle) -> compressor -> master
js/audio/state.js          pure mix: scene facts in, voice gains / cutoffs / event rates out (node-tested)
js/audio/index.js          sound driver, lazy-loaded on first use: a 10 Hz tick that moves the voices to the state
js/audio/voices/{beds,shots,stadium,samuel}.js continuous voices, one-shots, Wembley crowd loop and Samuel greeting
js/scroll.js               scroll progress, nearest stop, stop navigation positions and passive scroll listener
js/world/scene.js          renderer, route, scene assembly, camera framing, animation, resize and lifecycle
js/world/layout.js         route point spacing, landmark anchors, camera lifts, furniture anchors and seeded RNG
js/world/camera.js         shot definitions, eased shot blending, spring, approach
js/world/city-looks.js     per-city look tables (light, sun elevation, fog, exposure, grade, shadow camera, low-shot DOF gate); mood.js blends them
js/world/voxel.js          group box data into InstancedMesh batches by material/color
js/world/city.js           road, paving, Thames banks, street furniture, houses/trees and generation orchestration
js/world/blocks.js         procedural city blocks, skyline and protected building regions
js/world/real-city.js      data-driven procedural city buildings, batched by shared geometry/material
js/world/backdrop.js       deterministic distant neighborhoods, hills and extended ground behind all landmarks
js/world/parks.js          park and plaza geometry, landscaping and sign-clearance rules
js/world/landmarks.js      London landmarks, Heathrow plane, Glasgow and São Paulo builder orchestration
js/world/glasgow.js        George Square, City Chambers and Duke of Wellington statue with traffic cone
js/world/saopaulo.js       São Paulo landmarks and Brazil-era skyline
js/world/{bus,figure}.js   vehicles and closing figure
js/world/{people,crowd}.js deterministic pedestrian plan and movement, drawn or not
js/world/crowd-*.js, crowd3d.js desktop pedestrians: -scenes (who sits, waits, talks), -life (who each person is), -rig (skeleton maths, no three.js), -pack (file reader), -mesh and -props (drawing), crowd3d (runs them)
js/world/npc3d.js, npc-*.js the earlier skinned walkers: phones, `?fx=-people`, and the fallback when the desktop pack cannot load
js/world/figure.js, figure-motion.js the closing character, and captured body language laid over his own clips
tools/landmarks/relief.py   carving tools shared by the Big Ben and the Tower Bridge: walls modelled in full, photographed square-on, worn by a light model
tools/landmarks/wellington/ measure.py: real positions from ordinary photographs; clay.py: sculpting kit for organic shapes; both reusable for another monument
js/world/bigben-dial.js  desktop clock faces of the Big Ben: drawing, size and place (the plain dial of landmarks.js stays for phones and the fallback)
js/world/london-towers.js  The skyline of the way back to London on desktop: five models from tools/landmarks/london-towers, their sites, and the lots kept low in front of them
js/world/landmark-finish.js What the landmarks gained on desktop without a new model: MASP's concrete, the University's lit windows, the roofline of Westminster
js/world/plaza-kit.js      Planted beds, café parasols and market stalls of the plazas on desktop
js/world/riverside-museum.js Riverside Museum on desktop: frame, recess, zinc and the hall drawn behind opaque glass, all in code (phones keep createRiverside and riverside.lod0.glb)
js/world/bus-shell.js      A bus body as one skin: outline, loft, wheels and parts; maps a measured picture onto the unrolled wall
js/world/bus-skins.js      The three desktop buses in metres: New Routemaster, Enviro400, articulated Caio (phones keep the GLBs)
js/world/bus-hull.js       Paint and glass of those buses in one material
js/world/london-eye.js     Desktop London Eye: truss, level capsules, hub, legs, stays, boarding deck (phones keep london-eye.lod0.glb)
js/world/rods.js           Cables and thin bars as strips that keep their exact width (London Eye, Ponte Estaiada)
js/world/airliner.js       Desktop aircraft of the flyover: a British Airways A350-1000 in metres (phones keep a330.glb)
js/world/airliner-livery.js  Its paint, lettering and material
js/world/estaiada.js       Ponte Estaiada on desktop: tower, deck, stays, concrete and night light, all in code (phones keep createEstaiada in landmark-geometry.js); measures: tools/landmarks/estaiada
js/world/stadium-crowd.js, stadium-walk.js the people in Wembley's concourses on desktop: the street's own people, drawn from the visitor's camera into a picture that the glass shows; -walk (who walks where) is pure data
js/world/stadium-facade.js Wembley on desktop: concourses behind the glass, lit plinth, ticker (text from content.js through world.setStadium)
js/world/samuel.js         his body on desktop: materials, twist of the arms, sleeve, elbow and face shapes, the look; phones keep reference-npc.js
js/world/{phone,houses}.js phone boxes and house geometry helpers
js/world/{sky,water,ambient,beams,textures,palette,post}.js environment, lighting effects, materials and postprocessing
tests/*.test.mjs           node:test checks for content, route/camera logic and procedural geometry
tests/*.browser.py         browser checks for scene, landmarks, vehicles, people, fallback and visual regressions
```

## Data and interfaces

- `stops` is the ordered route and panel index. Each item has `id`, `section`, `year`, and `country`; journey stops also have a `brand` monogram/color for the accessible HTML panel. The 11 branded 3D career plaques no longer render; their former anchors remain placement clearances without replacement objects. Stops do not carry a `t`: route progress is derived from array position. Localized panel copy is in `i18n[lang].sections` and `i18n[lang].stops`.
- `sectionStart(section)` returns the first stop index for a section. `SECTIONS` defines the section order used by navigation and content tests.
- `scroll.js` exports `progressFromScroll(scrollY, scrollHeight, viewport)`, `nearestStop(progress, count)`, `routeT(progress, count)`, `scrollYForStop(index, count, scrollHeight, viewport)` and `watchScroll(callback)`. The callback receives progress only.
- `initUI({ onGoto, onTheme })` renders the current panel and returns `{ theme, setActive(index) }`. Language and theme preferences use guarded `localStorage` access. Keyboard `j`/`k`, buttons and section links navigate by stop index.
- Sound uses native Web Audio without dependencies: synthesized voices plus a local CC0 Wembley crowd loop (source and edits in `ASSET_SOURCES.md`) and is on by default. The `[data-sound]` button toggles it; the choice is stored as `localStorage.sound` (`on`/`off`, guarded), and a saved `off` wins over the default. The audio starts on the first click or key press of the visit, since browsers block audio before a gesture. `setEnabled(v)` (engine) fades the mix; `createSound({ stops, marks, progress, night, world })` (driver) returns `{ tick(), shutter(), state, live }`. The driver only reads: scroll progress, the theme, its own `createMood(stops)` instance and the world's `flash` getter (thunder) and `samuelGreeting` cue (spoken wave). `audioState(input)` in `js/audio/state.js` is the single place levels are set; `VOICE_CAP` bounds one-shot voices per family. The intro's `ding()`/`hiss()` bypass the toggle and the compressor, as before.
- `createWorld(canvas, stops, { reducedMotion, onProgress })` asynchronously returns `{ setProgress(p), jump(p), setTheme(name), film(state), dispose() }`. `film('covered' | 'landing' | null)` puts the camera in the opening film's framing while the film covers the city, and eases it back beside the panel. `onProgress` receives current animated progress. `dispose()` cancels the frame, removes resize/visibility listeners, disconnects the resize observer and disposes the renderer.

## Scene and rendering

`main.js` computes route-point distance and sets the scroll track to `100vh + (route length / STOP_SPACING) * 100vh`; it paints the panel immediately, probes `webgl2`, then dynamically imports `world/scene.js`. A failed probe or world import adds `no-webgl`; the canvas is hidden and the CSS gradient remains behind the usable HTML panel. The fallback does not draw a static skyline.

`scene.js` builds a Catmull–Rom route from one world point per stop and assembles the city, landmarks, vehicles, people, water, sky and closing figure. Existing lot descriptors remain source of truth. The approved five archetypes use deterministic recipes, shared atlas/materials and chunk-local mass/trim/glass merging; compatible citywide rollout is complete. Supported townhouse geometry uses cached LOD0/1 and AABB hysteresis. Standard culling remains per pass. See [current architecture](architecture/3d-city.md) and [final observed budgets](architecture/rendering-budget.md) for counts, controls, preserved lots and release status; the old16-batch pilot is no longer the production path. Landmark modernization is dedicated geometry sharing existing surfaces; map topology, route and approved lot envelopes remain preserved.

The rear infill street stays behind z=-100 and clears the university, museum backdrop and countryside hills. `backdrop.js` generates staggered neighborhood rows behind z=-110, with simpler muted blocks farther away, green transitions around the countryside, and ground extending beyond the fog horizon. Its separate instanced group casts no shadows; tests cap it below 2,500 boxes. Fog fades from 240 to 900 m by day and 180 to 680 m by night, scaled by the regional mood. Raised scenery follows documented landmark and route clearances. Urban paving fills distant blocks while countryside bands remain green.

The scroll target is smoothed with a spring and the bus follows the resulting route parameter. Camera shots vary by content section; `blendShots` eases framing between adjacent stops, while `FRAME_LIFT` gives selected journey stops extra headroom. Desktop and mobile use different framing to account for the panel. Resize handling updates DPR (capped at 1.5 desktop and 1 mobile), viewport, shadow-map enablement and camera view offset. The renderer configures a 2048² directional shadow map and disables shadow rendering on mobile.

Postprocessing uses a render pass, bloom and output pass. Desktop starts at the high tier with GTAO and sun rays; viewports up to 767 px start at medium, without those heavier passes. The tier is set at load and never downgrades at runtime (owner rule: no FPS fallback). Reduced motion keeps the high tier and stops animation, not AO.

## Extending the route: Glasgow example

Add a stop to `content.js` in chronological order, with matching English and Portuguese panel copy, and add its stop-specific geometry through a landmark builder. Route points, scroll mapping, panel indices and camera interpolation derive from `stops.length`, so the extra stop extends the route and page track without per-stop `t` values. Stop landmarks are anchored by ID through `LANDMARKS` and `stopIndex`, rather than hard-coded route coordinates.

Glasgow follows the London OLM stop and precedes Tribal. `LANDMARKS.glasgow` anchors George Square at that route point; its builder receives the point and places the square/civic frontage on the far side of the road. `city.js` suppresses far-side houses whose footprints intersect the square's x/z bounds, while `blocks.js` includes its clearance rectangle among protected regions. Existing stop furniture is derived from the curve, and parks/plazas are checked against pedestrian loops and their clearances. This keeps the new landmark footprint free as the route is regenerated.

The camera continues to use the same section shots and smooth blend at the new stop. Glasgow has no special `FRAME_LIFT`, so it uses the normal follow framing. Geometry joins the existing color batches where possible; adding a stop does not add a new render pass. Keep the landmark modest and preserve instancing/clearance checks so route growth does not needlessly increase draw calls or crowd the camera.

`building-kit.js` integrates the approved archetype builders, exact controls and compatible citywide chunks. Deterministic vertex data provides variation without per-building materials. Legacy renderer paths remain for genuine special lots and baseline tests; they are not disposable benchmark instrumentation. There are no new external assets. Existing road/path clearances remain; ambient traffic maps elapsed time through refined route-distance marks so speed stays consistent across short and long segments.

The city includes road and sidewalk surfaces, plaza details, landmarks, bridge/water, vehicles and streetscape geometry. Their dated implementation and validation records live in the architecture and rendering-budget documents. The bus and people intentionally remain stylized.

## Motion and accessibility behavior

- With `prefers-reduced-motion`, route progress snaps to the nearest stop, ambient time and pedestrian movement are paused. The HTML panel and its navigation remain available.
- The city opens for every visitor: neither a motion setting nor a weak device skips it (owner rule, 2026-12-15). A lost GPU context hides it only until the browser gives the context back.
- WebGL is on in the shipped site. The code keeps a fallback for tests and for failed world loading: the panel stays usable over a CSS gradient background, and sound plays only the city bed and the weather (no vehicles, plane, crowd or bells).
- Samuel's T-shirt material evens out incompatible baked exposure across the Body atlas islands. The correction is gated by rest-pose shirt height and dark texels, preserving the white print and skin colours; the existing normal map still supplies cloth folds. It adds no maps, geometry, materials or draw calls. The reference GLB also includes an offline collar/sleeve skinning repair and bounded cuff/neck fit corrections, preserving the original clips, textures and triangle count. `tests/npc-shirt.browser.py` probes the real shader with known cloth, print and skin colours.
- Samuel greeting: `figure.userData.greeting` publishes `{ sequence, visible, elapsed }`, exposed by the world’s `samuelGreeting` getter. A camera-frustum encounter within 60 horizontal metres restarts the Wave action; its actual mixer loop emits each later cue (currently every 7.5 seconds). The 10 Hz driver plays the owner-provided 4.33-second local recording once per fresh cue through `bus.people`, consuming muted, loading or older-than-0.2-second cues without catch-up. Departure fades speech over 80 ms; re-entry starts a new greeting. Reduced motion keeps the raised-hand pose and greets once per entry. Failed loading remains silent.
- Samuel on desktop (`js/world/samuel.js`): the clips move the bones and everything that follows is worked out from them each frame: four twist helpers, a shape for the raised sleeve (from the arm's angle), one for the bent elbow, blink, smile and brows, and a mouth that follows the loudness of the recorded greeting. The mixer only rewrites bones its clip moves, so each frame starts from what the clip last said before weight, breath and the look are laid over it. `look()` ends the look on the head, so the visitor stands where the portrait's camera stood. `figure.userData.onScreen` tells the film pass where he is, and the colour fringe leaves him out. If the file cannot load, the earlier character stands in.
- Sound is not motion: it stays available with `prefers-reduced-motion`. The audio context is suspended while the tab is hidden and while sound is off; any audio failure is silence, never a console error.
- The canvas is `aria-hidden`; content, links, controls and announcements are HTML. The panel is the source of truth; the 3D world is decorative.
- Mobile CSS turns the panel into a bottom sheet; the scene reframes its camera around the visible viewport region.

## Testing

- `node --test tests/` checks localized content integrity, route and camera math, palette, landmark geometry, pedestrian plans, park clearance and Glasgow footprint clearance.
- `tests/*.browser.py` exercise real WebGL rendering and browser behavior, including fallback, world assembly, camera, vehicles, people and visual regressions.
- `tests/building-kit.browser.py` checks five procedural archetypes, lot bounds and instancing; `tests/real-city.browser.py` checks ordinary plot integration, shared batches, road/path continuity and Tower Bridge clearance; `tests/citywide.browser.py` covers the production rollout and controls; `tests/vehicles.browser.py` checks consistent distance-mapped traffic speed.
- `tests/audio-state.test.mjs` checks the pure mix (gain bounds, region crossfade, day/night, tunnel, voice caps, thunder delay, door and bell cues). `tests/audio.browser.py` renders two reference scenes through the real graph on an `OfflineAudioContext` (not silent, peak below -1 dBFS), drives the Sound button with a real click, and rides the whole route to hear every family.
- The manual verification matrix is in `CLAUDE.md`: desktop, day/night, EN/PT, WebGL disabled, reduced motion, no console errors and Lighthouse accessibility at least 95.

## Privacy

The contact UI exposes email, LinkedIn and GitHub only. Do not publish a home address or phone number. The current repository policy in `CLAUDE.md` says any shipped CV must be redacted or omitted.

Public-space pedestrians (desktop: assets/npc/people/; phones: assets/npc/npc_pack.glb) follow bidirectional rectangular walks: 600 original pedestrians plus 400 spread over 17 additional corridors at Sé, MASP, the Thames, George Square and Wembley. Per-person insets, starting positions and speeds vary; raised paving sets the foot height. Population stays the same day and night; reduced motion pauses walking.

Tree rendering and placement have evolved since the historical inventory. Consult the owning tree modules and dated validation records before relying on old counts or asset details.
