import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SURFACE as S, preservedSurfaceMaterials } from './building-slice-materials.js';
import { createPlantGeometry, createPlantMaterial } from './plant-mesh.js';
import { createPlazaWater } from './plaza-water.js';
import { enrichHeroPlaza } from './hero-plaza-detail.js';
import { blockMaterial, REALISM } from './textures.js';
import { PALETTE as P } from './palette.js';

export const HERO_BOUNDS=Object.freeze({x0:-293,x1:-273,z0:-24,z1:24});

export function createHeroRealm(){
  const lawns=[],buckets=[[],[],[]],plantParts=[],obstacles=[],seats=[],group=new THREE.Group();group.name='hero-public-realm';group.position.set(-283,0,0);
  const stone=[.97,.99,1],edge=[.90,.91,.88],wood=[.40,.22,.095],iron=[.22,.27,.30];
  function add(geometry,x,y,z,surface,tint,bucket=1){
    if(geometry.index){const source=geometry;geometry=source.toNonIndexed();source.dispose();}
    geometry.translate(x,y,z);
    const p=geometry.attributes.position,n=geometry.attributes.normal,color=geometry.attributes.color,colors=[],surfaces=[];
    if(!geometry.attributes.uv)geometry.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.count*2),2));
    const uv=geometry.attributes.uv;
    for(let i=0;i<p.count;i++){
      colors.push(...(color?[color.getX(i),color.getY(i),color.getZ(i)]:tint));surfaces.push(surface);
      if(Math.abs(n.getY(i))>.7)uv.setXY(i,p.getX(i),p.getZ(i));
      else uv.setXY(i,n.getZ(i)*p.getX(i)-n.getX(i)*p.getZ(i),p.getY(i));
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setAttribute('aSurface',new THREE.Float32BufferAttribute(surfaces,1));buckets[bucket].push(geometry);
  }
  const box=(x,y,z,w,h,d,surface=S.stone,tint=stone,bucket=1)=>add(new THREE.BoxGeometry(w,h,d),x,y,z,surface,tint,bucket);
  const cylinder=(x,y,z,r,h,surface,tint,bucket=1)=>add(new THREE.CylinderGeometry(r,r,h,24),x,y,z,surface,tint,bucket);
  const plant=(kind,x,y,z,w,h,d,rgb)=>{const geometry=createPlantGeometry(kind);
    if(kind==='flower'){const c=geometry.attributes.color,tone=rgb?new THREE.Color(...rgb):new THREE.Color('#e5d2b3');for(let i=0;i<c.count;i++)if(c.getX(i)>c.getY(i))c.setXYZ(i,tone.r,tone.g,tone.b);}
    geometry.scale(w,h,d);geometry.translate(x,y,z);plantParts.push(geometry);};
  function seatPad(x,z,yaw,w=1.43){
    const shape=new THREE.Shape(),d=.76,r=.22;
    shape.moveTo(-w+r,-d);shape.lineTo(w-r,-d);shape.quadraticCurveTo(w,-d,w,-d+r);
    shape.lineTo(w,d-r);shape.quadraticCurveTo(w,d,w-r,d);shape.lineTo(-w+r,d);
    shape.quadraticCurveTo(-w,d,-w,d-r);shape.lineTo(-w,-d+r);shape.quadraticCurveTo(-w,-d,-w+r,-d);
    add(new THREE.ShapeGeometry(shape,3).rotateX(-Math.PI/2).rotateY(yaw),x,.112,z,S.stone,[.91,.89,.83],0);
  }
  const obstacle=(kind,x,z,w,d)=>obstacles.push({kind,rect:{x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2}});
  box(0,.015,0,20,.09,48,S.stone,stone,0);
  // A broad central spine and cross-axis retain the original garden circulation.
  box(0,.067,0,3.4,.014,48,S.stone,[.74,.70,.63],0);
  box(0,.077,0,20,.014,3,S.stone,[.74,.70,.63],0);
  for(const x of [-1.80,1.80])box(x,.072,0,.055,.008,48,S.stone,edge,0);
  for(const z of [-23.7,23.7])box(0,.095,z,20,.06,.40,S.trim,stone,0);
  // TUNNEL_CORNER: the route-start tunnel ramp (route-tunnel.js, portal at 21.5 m) crosses this plaza's south-east corner diagonally, so that lawn
  // stops short of it, the east edge trim ends before it and the corner furniture sits clear of it.
  // ponytail: plaza-local numbers fitted to the ramp's footprint; tests/hero-plaza.browser.py and tests/caio-ramp.browser.py guard the fit.
  const TUNNEL_CORNER={lawnEnd:-10.55,trimEnd:-10.1};
  for(const x of [-9.8,9.8])for(const z of [-12.8,12.8]){const a=z-11.2,b=x>0&&z<0?TUNNEL_CORNER.trimEnd:z+11.2;box(x,.095,(a+b)/2,.4,.06,b-a,S.trim,stone,0);}
  // Fine expansion joints belong to the ground batch, not individual paving blocks.
  for(let z=-21;z<=21;z+=3)box(0,.064,z,19.4,.006,.018,S.stone,[.91,.91,.88],0);
  for(const x of [-5.6,5.6])for(const z of [-13,13]){
    const z0=z-6.8,z1=x>0&&z<0?TUNNEL_CORNER.lawnEnd:z+6.8,zc=(z0+z1)/2,len=z1-z0;
    const stripes=Math.max(4,Math.round(len/1.7)); // mown stripes: two close greens alternate along the lawn
    if(REALISM)lawns.push(new THREE.BoxGeometry(5.3,.045,len).translate(x,.085,zc)); // the turf every other park has: two flat greens read as paint
    else for(let k=0;k<stripes;k++)box(x,.085,z0+(k+.5)*len/stripes,5.3,.045,len/stripes,S.plaster,k%2?[.40,.54,.27]:[.47,.62,.32],0);
    obstacle('lawn',x,zc,5.3,len);
    for(const zz of [z0-.1,z1+.1])box(x,.12,zz,5.6,.11,.20,S.stone,stone,0);
    for(const dx of [-2.75,2.75]){
      if(Math.sign(dx)!==Math.sign(x)&&Math.sign(x)===Math.sign(z)){
        const centre=Math.sign(z)*14,gap=1.65;
        for(const [a,b] of [[z-6.8,centre-gap],[centre+gap,z+6.8]])box(x+dx,.12,(a+b)/2,.20,.11,b-a,S.stone,stone,0);
      }else box(x+dx,.12,zc,.20,.11,len,S.stone,stone,0);
    }
  }
  // Low planting at the lawn ends enriches the existing beds, away from both walking axes.
  for(const x of [-5.6,5.6])for(const z of [-18.5,18.5]){
    box(x,.16,z,2.5,.20,.95,S.stone,stone,0);
    box(x,.270,z,2.25,.020,.72,S.roof,[.42,.35,.25],0);
    for(let row=0;row<2;row++)for(let i=0;i<3;i++)plant('flower',x+(i-1)*.72,.28,z+(row-.5)*.38,.58,.48,.55);
    obstacle('planting',x,z,2.6,1);
  }
  // A quiet stone apron marks the meeting point without narrowing either walking axis.
  for(let i=0;i<16;i++)add(new THREE.RingGeometry(3.20,4.12,4,1,i*Math.PI/8+.002,Math.PI/8-.004).rotateX(-Math.PI/2),0,.092,0,S.stone,i%4===0?[.84,.84,.80]:[.94,.92,.86],0);
  add(new THREE.RingGeometry(4.12,4.20,64).rotateX(-Math.PI/2),0,.093,0,S.stone,[.82,.83,.79],0);
  cylinder(0,.135,0,3.18,.13,S.stone,edge,0);
  cylinder(0,.205,0,2.52,.075,S.stone,[.61,.70,.68],0);
  const profile=[[2.51,.20],[2.51,.40],[2.58,.50],[2.82,.50],[2.94,.41],[2.94,.20]].map(([r,y])=>new THREE.Vector2(r,y)).reverse();
  add(new THREE.LatheGeometry(profile,64),0,0,0,S.stone,stone);
  cylinder(0,.40,0,.52,.37,S.stone,edge);
  cylinder(0,.63,0,.76,.12,S.stone,stone);
  cylinder(0,.72,0,.07,.10,S.roof,iron);
  add(new THREE.RingGeometry(2.60,2.64,64).rotateX(-Math.PI/2),0,.504,0,S.litGlass,[1,.88,.68],2);
  obstacle('fountain',0,0,6.5,6.5);
  // Benches are 3 m long (were 2.25) with timber slats, a four-slat reclined back and timber-capped iron arms.
  function bench(x,z,side,yaw=0,L=3){
    const h=L/2;
    seatPad(x,z,yaw,h+.3);
    seats.push({x,z,yaw:yaw+(side>0?Math.PI:0),height:.54,length:L}); // crowd-scenes.js seats people here
    const start=buckets[1].length;
    for(let i=0;i<5;i++)box(x,.50,z+(i-2)*.10,L,.075,.075,S.trim,wood);
    for(let i=0;i<4;i++)box(x,.74+i*.115,z+side*(.27+i*.012),L,.08,.07,S.trim,wood);
    for(const dx of [-h+.265,h-.265]){box(x+dx,.29,z,.10,.38,.48,S.roof,iron);box(x+dx,.74,z+side*.28,.08,.58,.08,S.roof,iron);}
    for(const dx of [-h+.125,h-.125]){box(x+dx,.73,z,.07,.055,.52,S.roof,iron);box(x+dx,.765,z,.10,.03,.56,S.trim,wood);box(x+dx,.62,z-side*.2,.05,.22,.05,S.roof,iron);}
    for(const geometry of buckets[1].slice(start))geometry.translate(-x,0,-z).rotateY(yaw).translate(x,0,z);
    const c=Math.abs(Math.cos(yaw)),sn=Math.abs(Math.sin(yaw));
    obstacle('bench',x,z,(L+.25)*c+.8*sn,.8*c+(L+.25)*sn);
  }
  const facing=(x,z,tx,tz)=>Math.atan2(-(tx-x),-(tz-z)); // yaw that turns a bench (side +1) to face a point
  // One rule for every seat: it faces what it is for. Four sit on the diagonals and look at the fountain, three sit against the hedge planters
  // (west edge, north-east edge) and look across the plaza, and two sit by the promenade and look at it.
  for(const sx of [-1,1])for(const sz of [-1,1])bench(sx*4.7,sz*4.7,1,facing(sx*4.7,sz*4.7,0,0),2.8);
  for(const [x,z] of [[8.45,3.5],[-8.45,3.5],[-8.45,-3.5]])bench(x,z,1,facing(x,z,0,z),2.8); // none south-east: the tunnel ramp is there
  for(const [x,z] of [[2.9,14],[-2.9,-14]])bench(x,z,1,facing(x,z,0,z),2.8);
  for(const x of [-5.6,5.6])for(const z of [-14.9,14.9]){
    for(let i=0;i<3;i++)plant('shrub',x+(i-1)*.60,.11,z+(i%2)*.3,.85,.32+(i%2)*.12,.74);
    for(let i=0;i<8;i++){const a=i*Math.PI/4;plant('grass',x+Math.cos(a)*1.03,.11,z+.22+Math.sin(a)*.63,.42,.28+(i%3)*.04,.42);}
    obstacle('planting',x,z+.22,2.6,1.9);
  }
  for(const x of [-8.6,8.6])for(const z of [-19,19]){
    cylinder(x,.40,z,.72,.64,S.stone,stone);
    cylinder(x,.725,z,.62,.014,S.roof,[.42,.35,.25]);
    add(new THREE.RingGeometry(.63,.76,24).rotateX(-Math.PI/2),x,.738,z,S.stone,[.91,.91,.88]);
    for(let i=0;i<3;i++)plant('shrub',x+Math.cos(i*2.1)*.20,.5125+i*.08,z+Math.sin(i*2.1)*.20,.75,.75,.75);
    obstacle('planter',x,z,1.9,1.9);
  }
  for(const x of [-8.7,8.7])for(const z of [-14,14]){
    cylinder(x,.20,z,.19,.3,S.roof,iron);
    add(new THREE.CylinderGeometry(.055,.08,3.1,8),x,1.80,z,S.roof,iron);
    cylinder(x,3.42,z,.38,.10,S.roof,iron);
    cylinder(x,3.31,z,.22,.15,S.litGlass,[1,1,1],2);
    obstacle('lamp',x,z,.8,.8);
  }
  // Low planting softens the plaza-side portal corners, outside the transverse walkway (pair moved out from z 5.8, TUNNEL_CORNER).
  for(const z of [-11.6,11.6]){
    box(9.15,.22,z,1,.30,1.10,S.stone,stone);
    plant('shrub',9.15,.38,z,.78,.32,.88);
    obstacle('portal-planter',9.15,z,1.05,1.15);
  }
  const extra=enrichHeroPlaza({add,box,plant,obstacle,seat:(s)=>seats.push(s),S,tints:{stone,edge,wood,iron}});
  const materials=preservedSurfaceMaterials();
  const turf=lawns.length?new THREE.Mesh(mergeGeometries(lawns),blockMaterial(P.grass)):null;
  if(turf){turf.name='hero-lawn';turf.receiveShadow=true;group.add(turf);}
  buckets.forEach((items,k)=>{
    const geometry=mergeGeometries(items,false);items.forEach(g=>g.dispose());
    if(!geometry)throw new Error('Unable to merge hero realm bucket');
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,k===2?materials.glass:materials.architecture);mesh.name=['hero-ground','hero-furniture','hero-water-lamps'][k];mesh.castShadow=k===1;mesh.receiveShadow=true;group.add(mesh);
  });
  const plantingGeometry=mergeGeometries(plantParts,false);plantParts.forEach(g=>g.dispose());
  plantingGeometry.computeBoundingBox();plantingGeometry.computeBoundingSphere();
  const plantingMaterial=createPlantMaterial(),planting=new THREE.Mesh(plantingGeometry,plantingMaterial);
  planting.name='hero-planting';planting.castShadow=planting.receiveShadow=true;group.add(planting);
  const water=createPlazaWater();group.add(water);
  let disposed=false;group.userData={obstacles,seats,newLights:0,lampPools:[...[-8.7,8.7].flatMap(x=>[-14,14].map(z=>[-283+x,z,.6])),...extra.pools.map(([x,z,k])=>[-283+x,z,k])],dispose(){if(disposed)return;disposed=true;group.children.filter(m=>m!==water).forEach(m=>m.geometry.dispose());water.userData.dispose();plantingMaterial.dispose();}};
  return group;
}
