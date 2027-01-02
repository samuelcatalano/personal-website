import { glasgowSites, rng } from './layout.js';
import { PALETTE as P } from './palette.js';
import { DESKTOP, fxOn } from './fx.js';

// Aerial perspective for far boxes: keep value, scale chroma by k (1 = unchanged, 0 = warm stone grey).
export function hazeTone(hex, k) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), l = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const stone = [l * 1.015, l, l * 0.97]; // London stone, not blue-grey
  return '#' + c.map((v, i) => Math.round(Math.min(255, Math.max(0, stone[i] + (v - stone[i]) * k))).toString(16).padStart(2, '0')).join('');
}
export const NIGHT_PANE = '#9cb4c1'; // far panes with somebody in: by day a pane like the others, at night it glows (scene.js)
const inHand = (a, b, c) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };
// Extra roof-cap height (0-1.4 m) from position, so far rows do not share one flat roofline.
export function capRise(x, z) { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return (s - Math.floor(s)) * 1.4; }

export function buildBackdrop(add, stops, pts, addSky = add) {
  const r = rng(90817), { museum } = glasgowSites(stops, pts);
  let nearBuildings = 0;
  const x0 = pts[0].x - 230, x1 = pts.at(-1).x + 230, rows = [-130, -170, -220, -280, -350, -440];
  const colors = [P.cream, P.stone, P.taupe, P.roof, P.brick, P.redBrown, P.londonStock, P.concreteMid, P.steel, P.londonStock, P.stone];
  const distantColors = [P.londonStock, P.concreteMid, P.taupe, P.cream];
  const museumL = museum.x - museum.w / 2 - 12, museumR = museum.x + museum.w / 2 + 12;
  const facade = (x, y, z, w, h, depth, seed, coverage, wall) => {
    // ponytail: distance bands approximate atmospheric contrast, not true scattering.
    const near = z > -145, far = z < -200;
    const recess = near ? P.ink : far ? wall : P.steel, frame = near ? P.offWhite : wall, window = far ? '#9db7c6' : near ? P.glass : '#86adc6'; // ponytail: mid and far glass are hazed toward grey-blue, not P.glass, so the towers step down in chroma with distance
    const detail = rng(seed), floors = Math.max(1, Math.floor(h / 2.8));
    const face = (span, center, axis, surface, outward) => {
      const bays = Math.max(1, Math.min(5, Math.floor(span / 2.1))), cell = span / bays;
      for (let floor = 0; floor < floors; floor++) for (let bay = 0; bay < bays; bay++) {
        if (detail() > coverage) continue;
        const bw = cell * 0.58, bh = Math.min(1.3, h / floors * 0.48);
        const along = center + (bay + 0.5 - bays / 2) * cell, by = y + (floor + 0.52) * h / floors;
        const pane = (alongPos, yPos, facePos, aw, ah, ad, color) => axis === 'z'
          ? add(alongPos, yPos, facePos, aw, ah, ad, color)
          : add(facePos, yPos, alongPos, ad, ah, aw, color);
        const paneW = bw - 0.12, paneH = bh - 0.12;
        const glass = inHand(along, by, surface) < 0.36 ? NIGHT_PANE : window;
        if (far) { pane(along, by, surface + outward * 0.03, paneW, paneH, 0.05, glass); continue; } // the rails would share the wall's colour out here: one box instead of six pays for the extra windows
        pane(along, by, surface + outward * 0.015, paneW, paneH, 0.04, recess);
        // Four narrow rails frame a recessed pane without covering its face.
        pane(along - paneW / 2 + 0.035, by, surface + outward * 0.075, 0.07, bh, 0.08, frame);
        pane(along + paneW / 2 - 0.035, by, surface + outward * 0.075, 0.07, bh, 0.08, frame);
        pane(along, by - paneH / 2 + 0.035, surface + outward * 0.075, paneW, 0.07, 0.08, frame);
        pane(along, by + paneH / 2 - 0.035, surface + outward * 0.075, paneW, 0.07, 0.08, frame);
        pane(along, by, surface + outward * 0.043, paneW - 0.1, paneH - 0.1, 0.03, glass);
        if(near){
          pane(along,by,surface+outward*.075,.045,paneH,.04,frame);
          pane(along,by+paneH*.5-.04,surface+outward*.09,paneW+.14,.08,.12,frame);
        }
      }
    };
    face(w, x, 'z', z + depth / 2, 1);
    face(depth, z, 'x', x - w / 2, -1);
    face(depth, z, 'x', x + w / 2, 1);
  };
  const body = (x, y, z, w, h, d, color, seed, trim = false, coverage = 0.78) => {
    if (y === 0) add(x, -0.1, z, w, 0.08, d, P.concreteMid);
    add(x, y, z, w, h, d, color);
    facade(x, y, z, w, h, d, seed, coverage, color);
    if (trim) {
      const bandY = y + Math.min(2.85, h * 0.28);
      add(x, bandY, z, w + 0.08, 0.14, d + 0.08, z > -145 ? P.offWhite : color);
      add(x, y + 0.35, z, w + 0.12, 0.18, d + 0.12, z > -145 ? P.roof : color);
    }
  };
  for (let row = 0; row < rows.length; row++) {
    for (let x = x0; x < x1;) {
      const z = rows[row] + (r() - 0.5) * 10, w = 9 + r() * 4, gap = 2 + r() * 2, xc = x + w / 2;
      const museumClear = xc - w / 2 < museumR && xc + w / 2 > museumL;
      const depth = row === 0 ? 8 : 11;
      const rearFill = museumClear && x >= museumL + 1 && x + w <= museumR - 1 && z + depth / 2 + 0.4 <= -122;
      const rowRandom = rearFill ? rng((Math.round(xc * 73) ^ (row * 761) ^ 90820) | 0) : r;
      // Paving also spans empty lots; the main ground skirt ends at z=-100.
      const near = row === 0 ? -100 : (rows[row - 1] + rows[row]) / 2;
      const far = row === rows.length - 1 ? -475 : (rows[row] + rows[row + 1]) / 2;
      add(xc + gap / 2, -0.08, (near + far) / 2, w + gap, 0.08, near - far, P.pave);
      if (!museumClear || rearFill) {
        const floors = rearFill ? row < 2 ? 2 + (rowRandom() * 3 | 0) : 2 + (rowRandom() * 6 | 0) : row < 2 ? 2 + (r() * 3 | 0) : 2 + (r() * 6 | 0);
        const wall = (row < 2 ? colors : distantColors)[(rearFill ? rowRandom() : r()) * (row < 2 ? colors : distantColors).length | 0];
        const roof = row === 0 ? [P.roof, P.brick, P.ink][(rearFill ? rowRandom() : r()) * 3 | 0] : wall, h = floors * 2.8;
        // Five low-cost mass profiles; existing RNG/positions and fog remain the source of depth.
        const family=(Math.abs(Math.round(xc*17))+row)%5;
        let topX=xc,topW=w;
        const coverage = row < 2 ? .78 : row < 4 ? .74 : .6;
        if(family===0)body(xc,0,z,w,h,depth,wall,(Math.round(xc*91)^row*761)|0,row<2,coverage);
        else if(family===1){body(xc,0,z,w,h*.62,depth,wall,(Math.round(xc*91)^row*761)|0,row<2,coverage);topX=xc+w*.12;topW=w*.70;body(topX,h*.62,z,topW,h*.38,depth*.82,wall,(Math.round(xc*97)^row*787)|0,row<2,coverage);}
        else if(family===2){body(xc-w*.25,0,z,w*.5,h*.78,depth,wall,(Math.round(xc*101)^row*809)|0,row<2,coverage);add(xc-w*.25,h*.78,z,w*.5+.1,.25,depth+.2,roof);topX=xc+w*.25;topW=w*.5;body(topX,0,z,topW,h,depth,wall,(Math.round(xc*103)^row*811)|0,row<2,coverage);}
        else if(family===3) {body(xc,0,z,w,h*.85,depth,wall,(Math.round(xc*107)^row*821)|0,row<2,coverage);topW=w*.34;body(xc,h*.85,z,topW,h*.15,depth*.65,roof,(Math.round(xc*109)^row*823)|0,false,coverage);}
        else {topX=xc-w*.21;topW=w*.43;body(xc,0,z,w,h*.78,depth,wall,(Math.round(xc*113)^row*827)|0,row<2,coverage);body(topX,h*.78,z,topW,h*.22,depth*.72,wall,(Math.round(xc*127)^row*829)|0,false,coverage);}
        {const o=z>-145?1:0; add(topX,h,z,topW+.3*o,.35,depth*(family===1?.82:family===3?.65:family===4?.72:1)+.4*o,z>-145?roof:wall);} // ponytail: far caps share the wall colour and have no overhang, so no slab floats over the box
        if (row > 0 && !rearFill) { const k = inHand(xc, z, row); // roofs of the far rows: a stair core, a plant room, a mast
          if (k < .34) add(topX + topW * .18, h + .35, z, topW * .3, 1.5 + k * 3, depth * .3, wall);
          else if (k < .52) { add(topX - topW * .16, h + .35, z - 1, topW * .42, 1.2, depth * .4, wall); add(topX + topW * .24, h + .35, z + 1, topW * .16, 2.3, topW * .16, wall); }
          else if (k > .9) add(topX, h + .35, z, .24, 4 + k * 4, .24, P.steel); }
        if (row === 0 && !rearFill) {
          if(family===0)add(xc, h + 0.35, z, w * 0.62, 0.75, depth * 0.62, roof);
          if (nearBuildings++ % 3 === 0 && family===0) add(xc, h + 1.1, z, w * 0.38, 0.28, depth * 0.45, roof);
          for (let f = 0; f < floors; f += 2) { r(); r(); } // Keep roof variation on its original seeded sequence.

        }
      }
      x += w + gap;
    }
  }
  // West cap: own rng, appended so no existing row shifts. Rows run 160 m past the old west end, so the hero's upper-left shows city, not bare ground.
  // ponytail: plain boxes with the shared facade pass, no massing families; add them if the west end is ever the focal frame.
  const wc = rng(90821);
  for (const [row, z0] of rows.slice(0, 4).entries()) {
    const near = row === 0 ? -100 : (rows[row - 1] + z0) / 2, far = (z0 + rows[row + 1]) / 2;
    add(x0 - 80, -0.08, (near + far) / 2, 160, 0.08, near - far, P.pave);
    for (let x = x0 - 160; x < x0 - 14;) {
      const w = 9 + wc() * 4, gap = 2 + wc() * 2, xc = x + w / 2, z = z0 + (wc() - 0.5) * 10, floors = 2 + (wc() * (row < 2 ? 3 : 6) | 0), h = floors * 2.8;
      const wall = (row < 2 ? colors : distantColors)[wc() * (row < 2 ? colors : distantColors).length | 0];
      const cov = row < 2 ? .78 : .74, seed = (Math.round(xc * 91) ^ row * 761) | 0, kind = wc();
      if (kind < .3) { body(xc, 0, z, w, h * .65, 11, wall, seed, row < 2, cov); body(xc + w * .1, h * .65, z, w * .7, h * .35, 9, wall, seed ^ 7, false, cov); } // setback
      else if (kind < .5) { body(xc - w * .25, 0, z, w * .5, h, 11, wall, seed, row < 2, cov); body(xc + w * .25, 0, z, w * .5, h * .7, 11, wall, seed ^ 9, false, cov); } // twin heights
      else body(xc, 0, z, w, h, 11, wall, seed, row < 2, cov);
      const [tx, tw, td] = kind < .3 ? [xc + w * .1, w * .7, 9] : kind < .5 ? [xc - w * .25, w * .5, 11] : [xc, w, 11]; // the mass that reaches the top carries the slab
      add(tx, h, z, tw + (z > -145 ? .3 : 0), .35, td + (z > -145 ? .4 : 0), row === 0 ? P.roof : wall);
      if (kind > .85 && row > 0) add(xc, h + .35, z, .3, 6 + wc() * 8, .3, P.steel); // mast
      else if (kind > .7) add(xc, h + .35, z - 1, w * .36, 1.4, 4.5, wall); // plant room
      x += w + gap;
    }
  }
  // Mid band between the back-lot infill (z -120) and the far rows: own rng, so every existing row keeps its place.
  // Taller than the rows beside it, with stepped crowns, rooftop plant and the odd mast to break the box skyline.
  const m = rng(90818);
  for (const [mz, lo, hi, pal] of [[-150, 4, 9, colors], [-198, 4, 8, distantColors]]) {
    for (let x = x0; x < x1;) {
      const w = 9 + m() * 5, gap = 2 + m() * 2.5, xc = x + w / 2, z = mz + (m() - 0.5) * 6, depth = 10;
      const skip = xc - w / 2 < museumR && xc + w / 2 > museumL;
      const floors = lo + (m() * (hi - lo + 1) | 0), h = floors * 2.8, wall = pal[m() * pal.length | 0], roof = m() < 0.5 && mz > -145 ? P.roof : wall, // ponytail: mid band (z<=-145) is far, caps match walls
         kind = m(), plant = m(), crown = mz < -190 ? 0 : Math.abs(Math.round(xc * 13) + floors) % 3; // the far band stays a plain mass: its stepped crowns read as pixel blocks through the haze
      if (!skip) {
        if (crown === 0) body(xc, 0, z, w, h, depth, wall, (Math.round(xc * 73) ^ Math.round(mz * 19)) | 0, true, .55);
        else if (crown === 1) { body(xc, 0, z, w, h * 0.72, depth, wall, (Math.round(xc * 73) ^ Math.round(mz * 19)) | 0, true, .55); body(xc + w * 0.1, h * 0.72, z, w * 0.72, h * 0.28, depth * 0.8, wall, (Math.round(xc * 79) ^ Math.round(mz * 23)) | 0, false, .55); }
        else { body(xc - w * 0.2, 0, z, w * 0.6, h, depth, wall, (Math.round(xc * 83) ^ Math.round(mz * 29)) | 0, true, .55); body(xc + w * 0.3 + 0.02, 0, z, w * 0.4 - 0.04, h * 0.66, depth, wall, (Math.round(xc * 89) ^ Math.round(mz * 31)) | 0, false, .55); }
        const [tx, tw, td] = crown === 1 ? [xc + w * 0.1, w * 0.72, depth * 0.8] : crown === 2 ? [xc - w * 0.2, w * 0.6, depth] : [xc, w, depth]; // the mass that reaches the top carries slab, plant room and mast
        add(tx, h, z, tw, 0.35, td, roof);
        if (plant < 0.45) add(tx + (kind - 0.5) * tw * 0.3, h + 0.35, z - 1, tw * 0.36, 1 + plant * 2, td * 0.4, roof);
        if (kind < 0.12 && h > 18) add(tx, h + 0.35, z, 0.3, 4 + kind * 20, 0.3, P.steel);
      }
      x += w + gap;
    }
  }
  // Infill rows between the far rows (own rng, so nothing above moves): no open ground shows between skyline bands.
  const f = rng(90819);
  for (const fz of [-245, -318, -395]) {
    for (let x = x0; x < x1;) {
      const w = 8 + f() * 5, gap = 1.5 + f() * 2, xc = x + w / 2, z = fz + (f() - 0.5) * 8, h = (2 + (f() * 7 | 0)) * 2.8, wall = distantColors[f() * distantColors.length | 0];
      if (!(xc - w / 2 < museumR && xc + w / 2 > museumL)) {
        body(xc, 0, z, w, h, 12, wall, (Math.round(xc * 53) ^ Math.round(fz * 11)) | 0, false, .2);
        add(xc, h, z, w, 0.35, 12, wall);
      }
      x += w + gap;
    }
  }
  // Distant skyline: three silhouette rows behind the far infill, emitted through `addSky` as colour keys 'sky<row>b|t' (darker base, lighter top).
  // skyline.js gives them an unfogged material with authored on-screen colours (fog would wash them to the horizon); the default addSky keeps them in the same list for tests.
  // Silhouettes only, no facades. Per-city profile by x: SP dense towers, London mid-rise + few towers/cranes, Glasgow low with church spires.
  // ponytail: night window dots live in skyline.js (sparse, warm); these rows stay silhouettes, no facades.
  const sk = rng(90823), spN = pts[0].x + 190, gl = glasgowSites(stops, pts).museum.x;
  for (const [ri, [z0, hk]] of [[-490, 1], [-570, 1], [-660, 1]].entries()) {
    const SB = `sky${ri}b`, ST = `sky${ri}t`;
    for (let x = x0 - 220; x < x1 + 120;) {
      const city = x < spN ? 0 : x > gl - 160 && x < gl + 140 ? 2 : 1, q = sk(), w = (city === 0 ? 15 : 11) + sk() * 9, gap = 3 + sk() * 7, xc = x + w / 2, z = z0 + (sk() - .5) * 8, d = 44;
      sk(); const wall = ST;
      let h = city === 0 ? (q < .1 ? 55 + sk() * 25 : 16 + sk() * 30) : city === 1 ? (q < .05 ? 28 + sk() * 10 : 8 + sk() * 14) : 7 + sk() * 9;
      h *= hk * (.8 + .4 * Math.abs(Math.sin(xc * .0613 + ri * 2.1) * Math.cos(xc * .0171 + ri))); // deterministic low-frequency height swell on top of the seeded heights: no flat plateau across a row
      const corridor = xc + w / 2 > museumL && xc - w / 2 < museumR;
      x += w + gap;
      if (corridor && Math.abs(xc - museum.x) > 31) continue;
      if (corridor) h = Math.min(h, 20);
      add(xc, -0.1, z, w, 0.08, d, P.concreteMid);
      addSky(xc, 0, z, w, h * .5, d, SB); addSky(xc, h * .5, z, w, h * .5, d, wall);
      if (corridor) continue;
      if (h > 48 && city === 0) { // tower: stepped crown, tapering cap, mast
        addSky(xc, h, z, w * .5, h * .16, d * .5, wall); // one crown tier plus a mast: the old three-step stair read as pixel blocks at the horizon
        addSky(xc, h * 1.16, z, .8, h * .2, .8, wall);
      } else if (city === 2 && q > .6) { // church / tenement spire
        addSky(xc, h, z, w * .5, 6, w * .5, wall); addSky(xc, h + 6, z, w * .26, 8, w * .26, wall); addSky(xc, h + 14, z, .6, 10, .6, wall);
      } else if (city === 1 && q > .85) { // tower crane: mast, jib, counterweight
        addSky(xc, h, z, .8, 14, .8, wall); addSky(xc + 5, h + 14, z, 20, .7, .7, wall); addSky(xc - 7, h + 13, z, 3, 1.6, 1.6, wall);
      } else if (q > .5) sk(); // setback box dropped (its stair step read as pixel blocks); keep the draw so later boxes stay in place
    }
  }
  // London hints behind the last row (z -720, its own footprint band): stepped boxes stand in for the Shard, the Gherkin and St Paul's (procedural, no new assets).
  // ponytail: stepped boxes, not lathe or cone shapes; the Gherkin's curve is only hinted. Add a lathe if it needs to read as a bulge.
  // Each base gets the same foundation slab the rows use, so the ground test sees it.
  const stackSky = (cx, tiers) => { let y = 0; tiers.forEach(([w, h], i) => { if (i === 0) add(cx, -0.1, -720, w, 0.08, 18, P.concreteMid); addSky(cx, y, -720, w, h, 18, i === tiers.length - 1 ? 'sky0t' : 'sky0b'); y += h; }); };
  if (!(DESKTOP && fxOn('towers'))) { // desktop has the real ones (london-towers.js), and these stacks of boxes stood taller than them on the way back
  stackSky(pts[9].x + 46, [[18, 40], [14, 32], [10, 24], [7, 18], [3, 12]]); // the Shard: tapered spire, stood a little taller so it clears the wheel
  stackSky(pts[9].x - 30, [[10, 8], [15, 9], [17, 10], [15, 9], [10, 8], [6, 6]]); // the Gherkin: bulge
  }
  stackSky(pts[9].x + 124, [[26, 16], [15, 10], [10, 7], [6, 4], [1.6, 4]]); // St Paul's: drum and stepped dome
}
