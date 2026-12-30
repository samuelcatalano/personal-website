# Big Ben + Palace of Westminster river frontage

Original procedural geometry, painted and baked in Blender, exported as raw glTF. No external meshes or textures.

```bash
blender -b --python tools/landmarks/bigben/build_bigben.py   # about 20 s -> assets/models/source/bigben/bigben.hd.raw.glb (git-ignored)
bash tools/pipeline/landmark.sh "$PWD/assets/models/source/bigben/bigben.hd.raw.glb" "$PWD/assets/processed/landmarks/bigben.hd.glb" 255
```

Then raise the desktop number of `GLB_V` in `js/world/bigben-asset.js`. While testing, open the page in a browser that never registered the site's service worker: it serves the previous model once.

Phones keep `bigben.lod0.glb`, the bake of 2026-11: these scripts no longer make it, do not overwrite it. `bigben.lod1.glb` is unused. `render_views.py` and `renders/` belong to that older model.

## The tower: the owner's photographs — 2026-12-30

The owner sent two photographs of the restored tower ("o Big Ben é assim"). `tower.py` measures it on them, in real metres, and keeps the finial at y = 34 as before:

- Shaft 12.4 m wide, clock stage 13.7, belfry 11.1, eaves 11.6, lantern rail 6.8, spire 5 m at its foot, 95.2 m tall, centre of the dial at 54.9. `H` is 4% wider than life, because the site looks down on the tower. The previous model had the height right and everything from the clock up far too wide.
- Seven bays between corner piers, slits in bays 2, 3, 5 and 6, five tiers, thin bands. Seven open arches between clock and roof, four dormers under three, a flared spire, gilded vanes.
- The carving tools are in `../relief.py`, shared with the Tower Bridge. `carve()` models ONE face in full and photographs it square-on: colour, occlusion, metalness, night light. `light()` is what ships, 3,672 triangles: silhouette and main steps, its four sides wearing that same sheet. That gives 68 texels per scene metre.
- Colours were tuned in the scene, not in Blender: the roof needs a slightly warm grey to look neutral under this light, and the gold a pale yellow.

The clock: `js/world/bigben-dial.js` draws it (opal, Prussian blue rings, bar numerals; ten past ten as before) and hangs the four faces of `landmarks.js` inside the gilded ring once the model has loaded. Sizes there repeat `tower.py`.

## Parliament

- Geometry as approved, except the eastern pavilion: the tower stands where its front half was, only the back half stays.
- `build_bigben.py` unwraps and bakes it into the right half of the atlas; the tower's sheet is the left half. Colour and night light 2048 x 1024, packed ORM (occlusion, roughness, metalness) 1024 x 512. One mesh, one opaque material (`BigBenAtlas`), 7,740 triangles in all.
- Local origin near the western end; Y up, metres; Victoria-style tower at x = 4, Elizabeth Tower at x = 35.15, z = 2; the river side is +z.
- Stone follows the tower's limestone, a little sootier; roofs are the same grey; the glass is a mirror (metalness .8).

`tests/bigben-asset.browser.py` holds the outline to the photographs.
