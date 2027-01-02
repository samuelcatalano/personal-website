# London towers

BT Tower, 30 St Mary Axe, the Leadenhall Building, the Shard and 20 Fenchurch Street, for the skyline of the way back (`js/world/london-towers.js`). Original geometry and painted atlases: no photograph, texture or model of anybody else is in them.

```bash
T=<work folder>
for n in bt gherkin leadenhall shard fenchurch; do blender -b --python-exit-code 1 --python tools/landmarks/london-towers/build.py -- $T --only $n --preview & done; wait
for n in bt gherkin leadenhall shard fenchurch; do tools/pipeline/landmark.sh $T/$n.raw.glb $PWD/assets/processed/landmarks/london/$n.glb 255; done   # then bump V in london-towers.js
```

`--preview` renders each tower by day and by night: lay them beside photographs before exporting.

## Measures

Modelled in real metres, front towards -Y. The site shows the five at one scale (0.23, and 0.19 on the clock of the entrance): the first attempt gave each tower the height of its lot, so the BT Tower stood taller than the Gherkin, and the owner refused it as out of proportion.

| Tower | Measures used | Source |
|---|---|---|
| BT Tower | 189 m with its aerial, 177 m without; 19.8 m at the widest; some 35 m of open galleries | [Wikipedia](https://en.wikipedia.org/wiki/BT_Tower), [Historic England](https://historicengland.org.uk/listing/the-list/list-entry/1350342), [The Register](https://www.theregister.com/2013/05/21/geeks_guide_bt_tower/) |
| 30 St Mary Axe | 179.8 m; 56.15 m across at level 17; 18 bays, light wells turning 5 degrees a floor | [New Steel Construction](https://www.newsteelconstruction.com/wp/new-building-for-swiss-re/) |
| Leadenhall Building | 224.5 m; mega-frame of 28 m modules, seven floors each; services in a separate north core | [RSHP](https://rshp.com/projects/office/the-leadenhall-building/), [SteelConstruction.info](https://www.steelconstruction.info/The_Leadenhall_Building,_London) |
| The Shard | 309.6 m; 95 floors, the last 23 open steelwork; about 67 m at the foot | [CTBUH](https://www.skyscrapercenter.com/building/the-shard/451), [Designing Buildings](https://www.designingbuildings.co.uk/wiki/The_Shard) |
| 20 Fenchurch Street | 160.1 m, 36 floors; floors of 1,300 m2 at the foot and some 2,600 m2 at the top | [CTBUH](https://www.skyscrapercenter.com/building/20-fenchurch-street/3350), [Buildington](https://www.buildington.co.uk/london-ec3/20-fenchurch-street/20-fenchurch-street/id/486) |

Read off photographs on Wikimedia Commons, not published: the outline of the Gherkin at 18 heights, the taper of the Shard (66 m at the foot, 26 m at 232 m), the lean of Leadenhall's front (35 m, about 10 degrees), the depth and the arch of 20 Fenchurch Street, the bands of the BT Tower's head.

## Where they stand

The bus runs west and the camera looks south, so the skyline follows the one seen from Parliament Hill, in the north. Bearings worked out from the coordinates on Wikipedia:

| From Parliament Hill | Bearing | Distance | On the site |
|---|---|---|---|
| 30 St Mary Axe | 132.5 | 7.5 km | first, stops 13 to 17 |
| Leadenhall Building | 133.6 | 7.4 km | stops 13 to 18, its slope to the right |
| 20 Fenchurch Street | 135.6 | 7.5 km | stops 13 to 18 |
| The Shard | 140.5 | 8.0 km | furthest, stops 13 to 18 |
| BT Tower | 161.3 | 4.5 km | nearest, beside Wembley at stop 18 |
| Wembley Stadium | 266.8 | 8.3 km | west of them all |

At stop 14 the camera looks down and all of them run out of the top of the picture. The order and the depths are real. The gaps are not: in life the three of the City stand within four degrees, and the owner asked for them apart. The clock of the entrance and the film keep the same order (`SKYLINE` in `tools/opening/clock/clock.js`).

## Detail

Floors, panes, diagonals, fins and lit rooms are painted with numpy into one 1024 x 2048 atlas per tower (colour, roughness and metalness, night light). They are a pixel or two wide where the site shows them, so they have to fade with mipmaps; as geometry they would shimmer. What breaks the outline is geometry: galleries, dishes and mast, the ladder of K-braces, the blades of the Shard, the white edge and the arch of the garden.
