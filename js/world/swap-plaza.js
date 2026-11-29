import * as THREE from 'three';
import { i18n } from '../content.js';
import { buildSwapPlazaDetail } from './swap-plaza-detail.js';
// The plaza on the lid of the SP -> London tunnel (swap-tunnel.js): grey York stone flags kerb to kerb, a fingerpost in the middle (São Paulo one way,
// London the other; copy from content.js, redrawn when the language changes) and a street lamp beside it (city.js registers it with street-lamp.js).
// Local frame as swap-tunnel.js: x along the road (+ towards London), z across, y up.
const PX = 64; // canvas pixels per metre
// Paving, painted once into a colour canvas and a matching height canvas (bump). London half (x > 0): York stone flags in courses of 0.6 m, each with its own
// tone, a lit top-left edge, joints and light wear. São Paulo half (x < 0): calçada portuguesa, black basalt and white limestone in waves, set in 7.5 cm cubes
// on a 45 degree grid. A brass line marks the seam at x = 0. Both halves keep the old guide inlays either side of the signpost.
function paving(half, kerb) {
  const W = Math.round(2 * half * PX), H = Math.round(2 * kerb * PX), cv = document.createElement('canvas'), bv = document.createElement('canvas');
  cv.width = bv.width = W; cv.height = bv.height = H;
  const g = cv.getContext('2d'), b = bv.getContext('2d');
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hash = (x, y) => { let n = Math.imul(x + 131, 374761393) ^ Math.imul(y + 719, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return (n >>> 0) / 4294967295; };
  g.fillStyle = '#6f6a60'; g.fillRect(0, 0, W, H); b.fillStyle = '#4a4a4a'; b.fillRect(0, 0, W, H);
  // London: flags
  const tones = [[181, 173, 158], [169, 162, 148], [189, 182, 168], [158, 151, 138], [176, 168, 152]];
  for (let y = 0; y < H; y += 0.6 * PX) for (let x = W / 2 - rnd() * 0.6 * PX; x < W;) {
    const l = (0.6 + rnd() * 0.6) * PX, t = tones[(rnd() * tones.length) | 0], k = 0.93 + rnd() * 0.14, fx = Math.max(x + 2, W / 2), fw = x + l - 2 - fx;
    if (fw > 1) {
      g.fillStyle = `rgb(${t.map(v => Math.round(v * k)).join(',')})`; g.fillRect(fx, y + 2, fw, 0.6 * PX - 4);
      g.fillStyle = 'rgba(255,250,235,.16)'; g.fillRect(fx, y + 2, fw, 1); g.fillRect(fx, y + 2, 1, 0.6 * PX - 4); // lit edge
      g.fillStyle = 'rgba(40,34,26,.20)'; g.fillRect(fx, y + 0.6 * PX - 3, fw, 1); g.fillRect(fx + fw - 1, y + 2, 1, 0.6 * PX - 4); // shaded edge
      const h = Math.round(176 + rnd() * 18); b.fillStyle = `rgb(${h},${h},${h})`; b.fillRect(fx, y + 2, fw, 0.6 * PX - 4);
    }
    x += l;
  }
  for (let i = 0; i < 900; i++) { const x = W / 2 + rnd() * W / 2, y = rnd() * H, r = 0.4 + rnd() * 1.4; g.fillStyle = rnd() < 0.5 ? 'rgba(60,52,40,.10)' : 'rgba(235,228,210,.08)'; g.fillRect(x, y, r, r); } // grit
  for (let i = 0; i < 70; i++) { const x = W / 2 + rnd() * W / 2, y = rnd() * H, r = 6 + rnd() * 18, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(70,60,45,.10)'); gr.addColorStop(1, 'rgba(70,60,45,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } // stains
  g.strokeStyle = 'rgba(50,44,34,.35)'; g.lineWidth = 1; // a few hairline cracks
  for (let i = 0; i < 9; i++) { let x = W / 2 + 20 + rnd() * (W / 2 - 40), y = rnd() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.4) * 9; y += (rnd() - 0.5) * 9; g.lineTo(x, y); } g.stroke(); }
  // São Paulo: calçada portuguesa
  const HW = W >> 1, mosaic = g.createImageData(HW, H), height = b.createImageData(HW, H), md = mosaic.data, hd = height.data;
  const CUBE = 0.075, WAVE = 2.2, BAND = 0.24, AMP = 0.16;
  for (let py = 0; py < H; py++) for (let px = 0; px < HW; px++) {
    const u = px / PX, v = py / PX, wv = v + AMP * Math.sin(2 * Math.PI * u / WAVE) + 0.05 * Math.sin(2 * Math.PI * u / (WAVE * 0.37)), white = Math.floor(wv / BAND) % 2 === 0;
    const cu = (u + v) / (CUBE * Math.SQRT2), cvv = (u - v) / (CUBE * Math.SQRT2), fu = cu - Math.floor(cu), fv = cvv - Math.floor(cvv), edge = Math.min(fu, 1 - fu, fv, 1 - fv);
    const id = hash(Math.floor(cu), Math.floor(cvv)), k = 0.9 + id * 0.2, i = (py * HW + px) * 4;
    let r, gg, bb, h;
    if (edge < 0.085) { r = 128; gg = 122; bb = 108; h = 60; } // mortar
    else if (white) { r = 228 * k; gg = 220 * k; bb = 200 * k; h = 150 + 80 * Math.min(1, edge * 3.2); }
    else { r = 58 * k; gg = 57 * k; bb = 60 * k; h = 150 + 80 * Math.min(1, edge * 3.2); }
    md[i] = r; md[i + 1] = gg; md[i + 2] = bb; md[i + 3] = 255; hd[i] = hd[i + 1] = hd[i + 2] = h; hd[i + 3] = 255;
  }
  g.putImageData(mosaic, 0, 0); b.putImageData(height, 0, 0);
  g.fillStyle = 'rgba(30,26,20,.12)'; for (let i = 0; i < 40; i++) g.fillRect(rnd() * HW, rnd() * H, 5 + rnd() * 20, 3); // dust drifts on the mosaic
  // Lighter flagged approach strips either side of the signpost, along the whole width (these inlays stay: the walkers follow them)
  for (const side of [-1, 1]) {
    const x = W / 2 + side * 1.2 * PX, band = 0.36 * PX;
    g.fillStyle = '#91887d'; g.fillRect(x - band / 2, 0, band, H);
    g.fillStyle = '#777269';
    for (let y = 0.6 * PX; y < H; y += 0.6 * PX) g.fillRect(x - band / 2, y - 1, band, 2);
    b.fillStyle = '#9a9a9a'; b.fillRect(x - band / 2, 0, band, H);
  }
  // Route line: blue to São Paulo, terracotta to London, ending at the signpost
  const routeY = H / 2, routeH = 0.11 * PX, routeX = 0.34 * PX;
  g.fillStyle = '#63778c'; g.fillRect(routeX, routeY - routeH / 2, W / 2 - routeX, routeH);
  g.fillStyle = '#a66c61'; g.fillRect(W / 2, routeY - routeH / 2, W / 2 - routeX, routeH);
  // Brass seam between the cities, with studs
  g.fillStyle = '#b8903f'; g.fillRect(W / 2 - 2, 0, 4, H); g.fillStyle = 'rgba(255,236,170,.55)'; g.fillRect(W / 2 - 2, 0, 1, H); b.fillStyle = '#d8d8d8'; b.fillRect(W / 2 - 2, 0, 4, H);
  for (let y = 0.25 * PX; y < H; y += 0.5 * PX) { g.fillStyle = '#d3a84c'; g.beginPath(); g.arc(W / 2, y, 3.4, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(70,50,15,.5)'; g.beginPath(); g.arc(W / 2 + 1, y + 1, 1.4, 0, Math.PI * 2); g.fill(); }
  // Edge: a granite course round the plaza
  g.strokeStyle = '#c3b79f'; g.lineWidth = 0.07 * PX; g.strokeRect(0.36 * PX, 0.36 * PX, W - 0.72 * PX, H - 0.72 * PX);
  g.strokeStyle = '#6e6a64'; g.lineWidth = 0.24 * PX; g.strokeRect(0.14 * PX, 0.14 * PX, W - 0.28 * PX, H - 0.28 * PX);
  b.strokeStyle = '#c4c4c4'; b.lineWidth = 0.24 * PX; b.strokeRect(0.14 * PX, 0.14 * PX, W - 0.28 * PX, H - 0.28 * PX);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const bump = new THREE.CanvasTexture(bv); bump.anisotropy = 8;
  tex.userData.bump = bump;
  return tex;
}
// One face of a fingerpost blade: the city on a coloured plate with an arrow at the pointing end (canvas right, or left for the back face, which is
// seen mirrored along the blade: text still reads left to right, the arrow still points at the city)
function blade(ctx, text, km, bg, fg, rim, right) {
  const { width: W, height: H } = ctx.canvas, a = H / 2, x0 = right ? 8 : a, x1 = right ? W - a : W - 8, tip = right ? W - 8 : 8;
  ctx.fillStyle = rim; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(x0, 8); ctx.lineTo(x1, 8);
  if (right) { ctx.lineTo(tip, H / 2); ctx.lineTo(x1, H - 8); ctx.lineTo(x0, H - 8); } else { ctx.lineTo(x1, H - 8); ctx.lineTo(x0, H - 8); ctx.lineTo(tip, H / 2); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = fg; ctx.textBaseline = 'middle';
  const left = right ? 26 : a + 10;
  ctx.font = `700 ${Math.round(H * 0.42)}px "Helvetica Neue", Arial, sans-serif`; ctx.fillText(text.toUpperCase(), left, H * 0.4);
  ctx.font = `500 ${Math.round(H * 0.32)}px "Helvetica Neue", Arial, sans-serif`; ctx.fillText(km, left + 2, H * 0.76); // larger: the km line is read from the bus, not up close
}
const lang = () => (document.documentElement.lang || 'en').startsWith('pt') ? 'pt' : 'en';
export function buildSwapPlaza({ half, kerb, y }) {
  const group = new THREE.Group(); group.name = 'swap-plaza';
  const tex = paving(half, kerb), geos = [], mats = [], texs = [tex, tex.userData.bump];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 2 * kerb).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex.userData.bump, bumpScale: 1.6, roughness: 0.9 }));
  floor.position.y = y; floor.receiveShadow = true; group.add(floor); geos.push(floor.geometry); mats.push(floor.material);
  // fingerpost in the middle: iron post crowned by a heritage lantern (its glass glows at night through sky.js's glow loop; the light pool is
  // registered by city.js), two blades (west: São Paulo, east: London)
  const iron = new THREE.MeshStandardMaterial({ color: '#34383d', roughness: 0.58, metalness: 0.45 }); mats.push(iron);
  // One batch for both portal edges; inset onto the coping so the sidewalk approaches stay open.
  const railLength = 2 * kerb - 0.1, barGaps = Math.ceil(railLength / 0.135), postGaps = Math.ceil(railLength / 2);
  const railGeo = new THREE.BoxGeometry(1, 1, 1), railCount = 2 * (barGaps + postGaps + 2);
  const rails = new THREE.InstancedMesh(railGeo, iron, railCount), member = new THREE.Object3D();
  rails.name = 'swap-plaza-guardrails'; rails.castShadow = true; rails.receiveShadow = true;
  let railIndex = 0;
  const addRailMember = (x, h, z, w, height, depth) => {
    member.position.set(x, y + h, z); member.scale.set(w, height, depth); member.updateMatrix();
    rails.setMatrixAt(railIndex++, member.matrix);
  };
  for (const side of [-1, 1]) {
    const x = side * (half - 0.1);
    addRailMember(x, 1.065, 0, 0.08, 0.07, 2 * kerb);
    addRailMember(x, 0.13, 0, 0.06, 0.05, railLength);
    for (let i = 0; i <= postGaps; i++) addRailMember(x, 0.55, -railLength / 2 + i * railLength / postGaps, 0.08, 1.1, 0.1);
    for (let i = 1; i < barGaps; i++) addRailMember(x, 0.5825, -railLength / 2 + i * railLength / barGaps, 0.035, 0.895, 0.035);
  }
  rails.instanceMatrix.needsUpdate = true; rails.computeBoundingBox(); rails.computeBoundingSphere();
  group.add(rails); geos.push(railGeo);
  const wood=new THREE.MeshStandardMaterial({color:'#80522f',roughness:.88});
  const stone=new THREE.MeshStandardMaterial({color:'#aaa392',roughness:.95});
  mats.push(wood,stone);
  const seats=[],legs=[],containers=[],soil=[],batches=[],obstacles=[];
  // Two 3 m benches, one each side, backs to the rails; four corner planters (the plants inside come from swap-plaza-detail.js).
  for(const side of [-1,1]){
    const x=side*(half-1.15);
    for(let i=0;i<5;i++)seats.push([x+(i-2)*.12,.46,0,.095,.08,3.0]);
    for(let i=0;i<4;i++)seats.push([x+side*.32,.66+i*.12,0,.08,.085,3.0]);
    for(const end of [-1.3,1.3]){legs.push([x,.25,end,.5,.42,.08]);legs.push([x+side*.32,.70,end,.075,.55,.075]);legs.push([x+side*.16,.69,end,.32,.065,.08]);}
    obstacles.push({kind:'bench',rect:{x0:x-.4,x1:x+.4,z0:-1.55,z1:1.55}});
    for(const zs of [-1,1]){
      const px=side*(half-1.05),z=zs*(kerb-2.4);
      containers.push([px,.05,z,1,.1,1.8]);
      for(const end of [-1,1]){containers.push([px+end*.44,.32,z,.12,.5,1.8]);containers.push([px,.32,z+end*.84,.76,.5,.12]);}
      soil.push([px,.52,z,.76,.04,1.56]);
      obstacles.push({kind:'planter',rect:{x0:px-.5,x1:px+.5,z0:z-.9,z1:z+.9}});
    }
  }
  const batch=(name,material,records,geometry=railGeo)=>{
    const mesh=new THREE.InstancedMesh(geometry,material,records.length);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
    records.forEach(([x,h,z,w,height,d],i)=>{member.position.set(x,y+h,z);member.scale.set(w,height,d);member.updateMatrix();mesh.setMatrixAt(i,member.matrix);});
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);batches.push(mesh);return mesh;
  };
  const woodBatch=batch('swap-plaza-benches-wood',wood,[...seats,...soil]);
  const plankColors=['#fff8ef','#f8ebd9','#fffdf9'].map(color=>new THREE.Color(color));
  seats.forEach((_,i)=>woodBatch.setColorAt(i,plankColors[i%plankColors.length]));
  soil.forEach((_,i)=>woodBatch.setColorAt(seats.length+i,new THREE.Color(.35,.3,.25)));
  woodBatch.instanceColor.needsUpdate=true;
  batch('swap-plaza-benches-iron',iron,legs);batch('swap-plaza-planters',stone,containers);
  const detail=buildSwapPlazaDetail({half,kerb});detail.group.position.y=y;group.add(detail.group);obstacles.push(...detail.obstacles);
  group.userData.obstacles=obstacles;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.3, 12).translate(0, 1.65, 0), iron);
  const glass = new THREE.MeshStandardMaterial({ color: '#fff1c8', roughness: 0.25 }); mats.push(glass);
  Object.assign(glass.userData, { glow: true, glowColor: new THREE.Color('#ffcf7a'), glowK: 2.4 });
  const lantern = [ // collar, glass body, iron corner posts, roof and finial, all on top of the post (3.3 m)
    new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.12, 12).translate(0, 3.36, 0), iron),
    new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.5, 4, 1).rotateY(Math.PI / 4).translate(0, 3.67, 0), glass),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.52, 0.03).translate(0.13 * a, 3.67, 0.13 * b), iron)),
    new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.22, 4).rotateY(Math.PI / 4).translate(0, 4.03, 0), iron),
    new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6).translate(0, 4.17, 0), iron),
  ];
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.2, 16).translate(0, 0.1, 0), iron);
  for (const m of [post, base, ...lantern]) { m.position.y = y; m.castShadow = true; group.add(m); geos.push(m.geometry); }
  const blades = [
    { key: 'saoPaulo', dir: -1, h: 2.85, bg: '#1f4e8c', fg: '#ffffff', rim: '#f4f1ea' }, // São Paulo street-plate blue
    { key: 'london', dir: 1, h: 2.45, bg: '#f4f1ea', fg: '#1a1a1a', rim: '#c8102e' }, // London street-name white, red rim
  ].map((b) => {
    const faces = [true, false].map((right) => { // front (+z, arrow right) and back (-z, arrow left)
      const cv = document.createElement('canvas'); cv.width = 640; cv.height = 160;
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; texs.push(t);
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); mats.push(mat);
      return { right, ctx: cv.getContext('2d'), t, mat };
    });
    const edge = new THREE.MeshStandardMaterial({ color: b.rim, roughness: 0.6 }); mats.push(edge);
    // BoxGeometry faces: +x, -x, +y, -y, +z, -z; text on +-z (across the road), the blade's +x end points at its city (turned round for the west blade)
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.54, 0.05), [edge, edge, edge, edge, faces[0].mat, faces[1].mat]);
    m.position.set(b.dir * 1.17, y + b.h, 0); if (b.dir < 0) m.rotation.y = Math.PI; m.castShadow = true; group.add(m); geos.push(m.geometry);
    return { ...b, faces };
  });
  const paint = () => {
    const s = i18n[lang()].ui.signpost;
    for (const b of blades) for (const f of b.faces) { blade(f.ctx, s[b.key], s.km, b.bg, b.fg, b.rim, f.right); f.t.needsUpdate = true; }
  };
  paint();
  const watch = new MutationObserver(paint); watch.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  return { group, dispose() { watch.disconnect(); rails.dispose(); detail.dispose(); batches.forEach(m=>m.dispose()); geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); texs.forEach((t) => t.dispose()); } };
}
