import { finishArchitecture } from './building-finish.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SURFACE as S, townhouseMaterials, roomGlassMaterial, addRoomCoordinates } from './building-slice-materials.js';
import { loadGlb } from './glb-loader.js';
import { east } from './layout.js';

export const SLICE_LOT_ID = 'block-827--54-0';
export const TOWNHOUSE_LOT_IDS=Object.freeze([SLICE_LOT_ID,'block-827--54-1','block-827--54-2']);
const profile=Object.freeze({ground:3.2,upper:3,eaves:9.2,ridge:11.52,reveal:.2,frame:.085,windowWidth:1.15,windowHeight:1.6});

// Local hashes never advance the layout RNG. Palettes tint shared atlas samples in linear space.
const palettes=[{},
  {[S.plaster]:[.96,.985,1],[S.brick]:[1,.98,.94],[S.roof]:[.94,.97,1],[S.trim]:[1,1,.98],[S.glass]:[.97,.99,1],[S.litGlass]:[.97,.99,1]},
  {[S.plaster]:[1,.97,.93],[S.brick]:[.96,.96,1],[S.roof]:[1,.96,.91],[S.trim]:[1,.985,.96],[S.glass]:[1,.98,.95],[S.litGlass]:[1,.98,.95]}];
export function townhouseRecipe(plot,neighbors=[]) {
  let seed=2166136261;
  for(const c of plot.id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
  const alternate=seed%2===1;
  const exposed=side=>!neighbors.some(p=>p.id!==plot.id&&Math.abs((p.x-side*p.width/2)-(plot.x+side*plot.width/2))<.5&&Math.abs(p.z-plot.z)<(p.depth+plot.depth)/2);
  const exposedBack=!neighbors.some(p=>p.id!==plot.id&&Math.abs((p.z+p.depth/2)-(plot.z-plot.depth/2))<.5&&Math.abs(p.x-plot.x)<(p.width+plot.width)/2);
  return {...profile,structural:alternate?'B':'A',floors:3,bays:2,roof:'gable',entrySide:alternate?-1:1,bayOffset:alternate?.20:.24,windowWidth:alternate?1.08:1.15,palette:Math.floor(seed/2)%3,windowSeed:seed%3,exposedWest:exposed(-1),exposedEast:exposed(1),exposedBack};
}

function townhouseGeometry(plot,recipe,level=0,storage=null,modular=false) {
  const {x,z,width,depth,height}=plot;
  if (![x,z,width,depth,height].every(Number.isFinite)||width<4.8||depth<5.5||height<recipe.ridge+.08-1e-6) throw new TypeError('Townhouse recipe does not fit plot');
  const w=width-.3,d=depth-(recipe.bayWindows?.5:.3),front=d/2,openings=[],upperWall=recipe.upperWall??S.plaster; // each city's own walls: city-rollout.js cityHouse
  const buckets=storage?storage.map(b=>{b.count=0;return b}):Array.from({length:3},()=>({position:[],normal:[],uv:[],surface:[],color:[]}));
  function quad(points,normal,surface,bucket=0,uv) {
    points=points.map(p=>new THREE.Vector3(...p));
    if(new THREE.Vector3().subVectors(points[1],points[0]).cross(new THREE.Vector3().subVectors(points[2],points[0])).dot(new THREE.Vector3(...normal))<0){points.reverse();if(uv)uv=uv.slice().reverse()}
    const b=buckets[bucket],axis=Math.abs(normal[1])>.7?'y':Math.abs(normal[0])>.7?'x':'z';
    for(const i of [0,1,2,0,2,3]) {
      const p=points[i],tint=palettes[recipe.palette][surface];
      if(storage){
        const v=b.count++;if(v>=b.surface.length)throw new RangeError('Townhouse scratch capacity exceeded');
        b.position[v*3]=p.x;b.position[v*3+1]=p.y;b.position[v*3+2]=p.z;
        for(let k=0;k<3;k++){b.normal[v*3+k]=normal[k];b.color[v*3+k]=tint?.[k]??1;}
        b.surface[v]=surface;b.uv[v*2]=uv?.[i]?.[0]??(axis==='x'?p.z:p.x);b.uv[v*2+1]=uv?.[i]?.[1]??(axis==='y'?p.z:p.y);
      }else{
        b.position.push(...p.toArray());b.normal.push(...normal);b.surface.push(surface);b.color.push(...(tint||[1,1,1]));
        b.uv.push(...(uv?.[i]||(axis==='x'?[p.z,p.y]:axis==='y'?[p.x,p.z]:[p.x,p.y])));
      }
    }
  }
  function box(x,y,z,w,h,d,surface,bucket=0) {
    const X=[x-w/2,x+w/2],Y=[y-h/2,y+h/2],Z=[z-d/2,z+d/2];
    quad([[X[0],Y[0],Z[1]],[X[1],Y[0],Z[1]],[X[1],Y[1],Z[1]],[X[0],Y[1],Z[1]]],[0,0,1],surface,bucket);
    quad([[X[0],Y[0],Z[0]],[X[1],Y[0],Z[0]],[X[1],Y[1],Z[0]],[X[0],Y[1],Z[0]]],[0,0,-1],surface,bucket);
    for(const [xx,n] of [[X[0],-1],[X[1],1]])quad([[xx,Y[0],Z[0]],[xx,Y[0],Z[1]],[xx,Y[1],Z[1]],[xx,Y[1],Z[0]]],[n,0,0],surface,bucket);
    for(const [yy,n] of [[Y[0],-1],[Y[1],1]])quad([[X[0],yy,Z[0]],[X[1],yy,Z[0]],[X[1],yy,Z[1]],[X[0],yy,Z[1]]],[0,n,0],surface,bucket);
  }
  function facade(face,span,holes) {
    const frontFace=face==='front',back=face==='back',side=face==='east'?1:-1,alongZ=frontFace||back,normal=alongZ?[0,0,back?-1:1]:[side,0,0];
    const useModules=modular&&(frontFace||face==='west');
    const pt=(u,y,v=0)=>alongZ?[back?-u:u,y,(back?-1:1)*(front+v)]:[side*(w/2+v),y,u];
    const piece=(u,y,v,wu,h,t,surface,bucket=1)=>{
      if((level===1||back||side===1&&!frontFace)&&bucket===1){quad([pt(u-wu/2,y-h/2,v),pt(u+wu/2,y-h/2,v),pt(u+wu/2,y+h/2,v),pt(u-wu/2,y+h/2,v)],normal,surface,bucket);return;}
      const [px,py,pz]=pt(u,y,v);
      return alongZ?box(px,py,pz,wu,h,t,surface,bucket):box(px,py,pz,t,h,wu,surface,bucket);
    };
    const ys=[...new Set([0,recipe.plinth??.35,recipe.ground,recipe.eaves,...holes.flatMap(o=>[o.y-o.h/2,o.y+o.h/2])])].sort((a,b)=>a-b);
    // Emit only the wall spans between openings in this row; a global X/Y grid over-tessellates blank wall.
    for(let j=1;j<ys.length;j++){
      const y=(ys[j-1]+ys[j])/2,active=holes.filter(o=>Math.abs(y-o.y)<o.h/2).sort((a,b)=>a.u-b.u);
      let left=-span/2;
      const wallTo=right=>{if(right>left+1e-6)quad([pt(left,ys[j-1]),pt(right,ys[j-1]),pt(right,ys[j]),pt(left,ys[j])],normal,y<(recipe.plinth??.35)?S.stone:y<recipe.ground?recipe.groundWall??S.brick:upperWall);};
      for(const o of active){wallTo(o.u-o.w/2);left=Math.max(left,o.u+o.w/2);}
      wallTo(span/2);
    }
    holes.forEach((o,index)=>{
      openings.push({...o,face});const a=o.u-o.w/2,b=o.u+o.w/2,lo=o.y-o.h/2,hi=o.y+o.h/2;
      const lateral=alongZ?[back?-1:1,0,0]:[0,0,1];
      for(const [u,sign] of [[a,1],[b,-1]])quad([pt(u,lo),pt(u,hi),pt(u,hi,-recipe.reveal),pt(u,lo,-recipe.reveal)],lateral.map(n=>n*sign),S.stone);
      for(const [y,sign] of [[lo,1],[hi,-1]])quad([pt(a,y),pt(b,y),pt(b,y,-recipe.reveal),pt(a,y,-recipe.reveal)],[0,sign,0],S.stone);
      const f=recipe.frame;
      if(!useModules){
      for(const u of [a-f/2,b+f/2])piece(u,o.y,.025,f,o.h+2*f,.09,S.trim);
      piece(o.u,hi+f/2,.025,o.w,f,.09,S.trim);
      }
      if(o.type==='door'&&!useModules){
        piece(o.u,o.y,-.185,o.w,o.h,.03,S.door,0);
      }else if(o.type!=='door'){
        if(level===0&&!useModules)piece(o.u,lo-f/2,.06,o.w+.22,.10,.15,S.stone);
        if(recipe.bayWindows&&frontFace&&o.y>recipe.ground){box(o.u,o.y,front+.12,o.w+.28,o.h+.22,.24,S.stone,1);box(o.u,o.y,front+.12,o.w,o.h,.18,S.glass,2);}
        if(recipe.shutters&&frontFace&&level===0&&o.y>recipe.ground)for(const s of [-1,1])for(const k of [0,1])piece(o.u+s*(o.w/2+f+.24),o.y+(k-.5)*(o.h/2+.01),.05,.42,o.h/2-.03,.06,S.door);
        if(useModules)return;
        quad([pt(o.u-.0275,lo,-recipe.reveal+.045),pt(o.u+.0275,lo,-recipe.reveal+.045),pt(o.u+.0275,hi,-recipe.reveal+.045),pt(o.u-.0275,hi,-recipe.reveal+.045)],normal,S.trim,1);
        quad([pt(a,o.y+.09,-recipe.reveal+.05),pt(b,o.y+.09,-recipe.reveal+.05),pt(b,o.y+.145,-recipe.reveal+.05),pt(a,o.y+.145,-recipe.reveal+.05)],normal,S.trim,1);
        const lit=((index*5+(frontFace?1:0)+recipe.windowSeed)%7)<3; // ~3 in 7 panes lit, scattered rather than every third bay
        const u0=index*.137+(frontFace?0:.19)+recipe.windowSeed*.07,v0=index*.271;
        quad([pt(a,lo,-recipe.reveal),pt(b,lo,-recipe.reveal),pt(b,hi,-recipe.reveal),pt(a,hi,-recipe.reveal)],normal,lit?S.litGlass:S.glass,2,[[u0,v0],[u0+.78,v0],[u0+.78,v0+1.65],[u0,v0+1.65]]);
      }
    });
  }
  const upper=Array.from({length:recipe.floors-1},(_,i)=>recipe.ground+recipe.upper*(i+.52));
  const bayPositions=recipe.bays===2?[-w*recipe.bayOffset,w*recipe.bayOffset]:Array.from({length:recipe.bays},(_,i)=>(i-(recipe.bays-1)/2)*w/recipe.bays);
  const frontHoles=upper.flatMap(y=>bayPositions.map(u=>({u,y,w:recipe.windowWidth,h:recipe.windowHeight,type:'window'})));
  if(recipe.bays===2)frontHoles.push(recipe.garage?{u:-recipe.entrySide*w*.22,y:.06+2.1/2,w:Math.min(2.5,w*.38),h:2.1,type:'door'}:{u:-recipe.entrySide*w*.24,y:1.65,w:1.2,h:1.5,type:'window'},{u:recipe.entrySide*w*.24,y:.12+2.2/2,w:.95,h:2.2,type:'door'});
  else bayPositions.forEach((u,i)=>{const door=i===(recipe.entrySide>0?recipe.bays-1:0);frontHoles.push({u,y:door?.12+2.2/2:1.65,w:door?.95:1.2,h:door?2.2:1.5,type:door?'door':'window'});});
  const sideHoles=upper.flatMap(y=>[-d*.29,d*.19].map(u=>({u,y,w:1.0,h:Math.min(1.45,recipe.windowHeight),type:'window'})));
  sideHoles.unshift({u:d*.19,y:1.65,w:1.0,h:1.35,type:'window'});
  facade('front',w,frontHoles);
  if(recipe.exposedWest)facade('west',d,sideHoles);
  else quad([[-w/2,0,-d/2],[-w/2,0,d/2],[-w/2,recipe.eaves,d/2],[-w/2,recipe.eaves,-d/2]],[-1,0,0],upperWall);
  if(recipe.exposedBack!==false)facade('back',w,frontHoles.filter(o=>o.type==='window'));
  else quad([[-w/2,0,-d/2],[w/2,0,-d/2],[w/2,recipe.eaves,-d/2],[-w/2,recipe.eaves,-d/2]],[0,0,-1],upperWall);
  if(recipe.exposedEast!==false)facade('east',d,sideHoles);
  else quad([[w/2,0,-d/2],[w/2,0,d/2],[w/2,recipe.eaves,d/2],[w/2,recipe.eaves,-d/2]],[1,0,0],upperWall);
  if(level===0){
    // Painted drainage belongs to trim; the roof surface receives dark commercial-spandrel shading.
    for(const side of [-1,1])box(side*(w/2-.10),recipe.eaves/2,front+.045,.065,recipe.eaves-.16,.065,S.trim,1);
    box(0,recipe.eaves-.20,front+.06,w,.09,.10,S.trim,1);
  }
  // On a two-storey house the upper band lies at the eaves, where the kit's cornice stands .07 out as well: a centimetre behind it there.
  if(level===0&&recipe.bands!==false)for(const y of [recipe.ground,recipe.ground+recipe.upper]){const out=recipe.eaves-y<.2?.12:.14;box(0,y,0,w+out,.12,d+out,S.stone,1);}
  if(!modular)box(0,recipe.eaves-.09,0,width-.04,.18,depth-.04,S.trim);
  const half=width/2-.02,rz=(recipe.bayWindows?d:depth)/2-.02,dy=recipe.ridge-recipe.eaves,slope=Math.hypot(half,dy);
  if(recipe.roof==='side'||recipe.roof==='hip'){ // ridge parallel to the street (rollout variety); 'hip' also slopes the two ends
    const a=recipe.roof==='hip'?Math.max(0,half-rz):half,sz=Math.hypot(rz,dy);
    for(const side of [-1,1]){
      const n=new THREE.Vector3(0,rz,side*dy).normalize().toArray();
      quad([[-a,recipe.ridge,0],[-half,recipe.eaves,side*rz],[half,recipe.eaves,side*rz],[a,recipe.ridge,0]],n,S.roof,0,[[-half,0],[-half,sz],[half,sz],[half,0]]);
      if(recipe.roof==='hip'){const m=new THREE.Vector3(side*dy,half-a,0).normalize().toArray();quad([[side*half,recipe.eaves,-rz],[side*half,recipe.eaves,rz],[side*a,recipe.ridge,0],[side*a,recipe.ridge,0]],m,S.roof,0,[[-rz,0],[rz,0],[0,sz],[0,sz]]);}
      else{const xx=side*w/2,ge=recipe.ridge-dy*(d/2)/rz;quad([[xx,recipe.eaves,-d/2],[xx,recipe.eaves,d/2],[xx,ge,d/2],[xx,ge,-d/2]],[side,0,0],S.plaster);quad([[xx,ge,-d/2],[xx,ge,d/2],[xx,recipe.ridge,0],[xx,recipe.ridge,0]],[side,0,0],S.plaster);}
    }
    box(0,recipe.ridge+.02,0,Math.max(.14,2*a),.12,.14,S.roof);
  }else{
  for(const side of [-1,1]){
    const n=new THREE.Vector3(side*dy,half,0).normalize().toArray();
    quad([[0,recipe.ridge,-rz],[side*half,recipe.eaves,-rz],[side*half,recipe.eaves,rz],[0,recipe.ridge,rz]],n,S.roof,0,[[-rz,0],[-rz,slope],[rz,slope],[rz,0]]);
  }
  const gableEdge=recipe.ridge-dy*(w/2)/half;
  for(const [zz,n] of [[front,1],[-front,-1]]){
    quad([[-w/2,recipe.eaves,zz],[w/2,recipe.eaves,zz],[w/2,gableEdge,zz],[-w/2,gableEdge,zz]],[0,0,n],S.plaster);
    // The duplicate ridge point closes one triangle without a through-building tunnel.
    quad([[-w/2,gableEdge,zz],[w/2,gableEdge,zz],[0,recipe.ridge,zz],[0,recipe.ridge,zz]],[0,0,n],S.plaster);
  }
  box(0,recipe.ridge+.02,0,.14,.12,(recipe.bayWindows?d:depth)-.04,S.roof);
  }
  if(recipe.entryGable){
    const door=frontHoles.find(o=>o.type==='door'),cx=door?.u??0,base=Math.max(2.30,Math.min(2.72,recipe.ground-.30)),peak=base+.34,z0=front-.12,z1=front+.12,leftNormal=new THREE.Vector3(peak-base,-.76,0).normalize().toArray(),rightNormal=new THREE.Vector3(peak-base,.76,0).normalize().toArray();
    for(const x of [cx-.62,cx+.62])box(x,base/2,(z0+z1)/2,.12,base,.24,S.stone,1);
    quad([[cx-.76,base,z1],[cx+.76,base,z1],[cx,peak,z1],[cx,peak,z1]],[0,0,1],S.stone,1);
    quad([[cx-.76,base,z0],[cx,peak,z0],[cx,peak,z1],[cx-.76,base,z1]],leftNormal,S.roof,0);
    quad([[cx,peak,z0],[cx+.76,base,z0],[cx+.76,base,z1],[cx,peak,z1]],rightNormal,S.roof,0);
  }
  if(recipe.chimney){
    const top=height-.02,base=recipe.eaves+dy*.35;
    box(-w*.31,(top+base)/2-.01,-d*.18,.55,top-base-.02,.55,S.brick); // under its cap
    box(-w*.31,top-.08,-d*.18,.68,.16,.68,S.stone,1);
  }
  if(recipe.gardenPair){
    const z=rz*.48,y=recipe.eaves+dy*(1-z/rz),h=Math.min(.34,dy*.35);
    for(const x of [-w*.25,w*.25]){box(x,y+h/2,z,.82,h,.75,S.stone);box(x,y+h+.03,z,.9,.06,.8,S.trim,1);}
  }
  const geometries=buckets.map(data=>{
    const geometry=new THREE.BufferGeometry();
    for(const [key,size] of [['position',3],['normal',3],['uv',2],['surface',1],['color',3]])geometry.setAttribute(key==='surface'?'aSurface':key,new THREE.Float32BufferAttribute(storage?data[key].subarray(0,data.count*size):data[key],size));
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    return geometry;
  });
  return {geometries,metadata:{plotId:plot.id,openings,front,recipe}};
}

const KIT_URL=new URL('../../assets/processed/buildings/townhouse-kit.glb?v=3',import.meta.url).href; // bump ?v when the kit is rebuilt (static hosts cache GLBs)
let kitPromise;
export const loadTownhouseKit=()=>kitPromise??=loadGlb(KIT_URL).then(scene=>{
  const modules=new Map();
  scene.updateMatrixWorld(true);
  scene.traverse(node=>{
    const category=node.userData?.category;
    if(!category)return;
    const roles={mass:[],trim:[],glass:[]};
    node.children.forEach(role=>{
      const name=role.userData?.semantic_role;
      if(!roles[name])return;
      role.traverse(mesh=>{if(mesh.isMesh){const geometry=mesh.geometry.clone();geometry.applyMatrix4(mesh.matrixWorld);roles[name].push(geometry.toNonIndexed());}});
    });
    modules.set(node.name,{category,anchor:node.userData.anchor,roles});
  });
  return modules;
});
const moduleNames={
  window:['window_sash_6light_01','window_sash_4light_02','window_tall_8light_03','window_paired_sash_04','window_slim_sash_05','window_shop_upper_06','window_broad_sash_07','window_grille_08','window_balconette_09'],
  door:['door_recessed_panel_01','door_glazed_top_02','door_sidelight_03','door_double_leaf_04','storefront_timber_05','storefront_pilaster_06','door_gated_07','door_rollshutter_08'],
  cornice:['cornice_classical_01','cornice_bracketed_02','string_course_03','cornice_stepped_04','cornice_terrace_05','cornice_parapet_06'],
  roof:['roof_chimney_brick_01','roof_chimney_stone_02','roof_dormer_sash_03','roof_ridge_vent_04','roof_ridge_finial_05','roof_water_tank_06']
};
// Sao Paulo (x<0) variant pools: indices into moduleNames. Hash-picked per lot, never the city RNG.
// ponytail: x<0 is the same map-region shortcut as city-rollout.js; swap for lot metadata if the route is re-laid.
const SP={upper:[8,1,8,0,4,8],ground:[7,7,7,2],side:[1,0,4,7],door:[6,7,6,0,7],cornice:[5,5,2,0,5],roof:[3,5,3,0,5,3]};
const lotHash=id=>{let seed=2166136261;for(const c of id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;return seed;};
// Which roof module a kit house wears and where it stands on the lot (centre x, height): 0 and 1 are the chimneys. Also read by the chimney smoke.
export function roofDetail(plot,recipe,variety=false) {
  const hash=lotHash(plot.id),sp=variety&&plot.x<0,w=plot.width-.3,d=plot.depth-.3,index=sp?SP.roof[(hash>>>2)%6]:(hash>>>2)%5;
  if(!recipe.roof||recipe.roof==='gable'){const x=(hash%2?1:-1)*w*.28;return {index,x,y:recipe.ridge-(recipe.ridge-recipe.eaves)*Math.abs(x)/(w/2)};}
  const a=recipe.roof==='hip'?Math.max(0,w/2-d/2):w/2; // ridge runs along X: keep detail on the ridge line (no dormer, which only fits the gable pitch)
  return {index:index===2?0:index,x:a>1.2?(hash%2?1:-1)*a*.55:0,y:recipe.ridge-.04};
}
export function modularGeometry(plot,recipe,modules,variety=false) {
  const sp=variety&&plot.x<0;
  const {geometries,metadata}=townhouseGeometry(plot,recipe,0,null,true),extra=[[],[],[]],w=plot.width-.3,d=plot.depth-.3,front=metadata.front;
  const moduleGeometry=(category,index,position,rotation,scale,surfaceByRole,tone)=>{
    const name=moduleNames[category][index%moduleNames[category].length],module=modules.get(name);
    const anchor={window:'center of sill line on facade plane',door:'center of threshold on facade plane',cornice:'center of wall run at underside datum',roof:'center of roof contact footprint'}[category];
    if(!module||module.category!==category||module.anchor!==anchor)throw new Error(`Townhouse kit contract mismatch for ${name}`);
    const roleOrder={mass:0,trim:1,glass:2},palette=palettes[recipe.palette];
    for(const [role,items] of Object.entries(module.roles))for(const source of items){
      const geometry=source.clone(),matrix=new THREE.Matrix4().compose(position,rotation,scale);
      geometry.applyMatrix4(matrix);
      const surface=surfaceByRole[role];
      geometry.setAttribute('aSurface',new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(surface),1));
      const tint=tone??palette[surface]??[1,1,1],colors=new Float32Array(geometry.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3)colors.set(tint,i);
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      if(!geometry.attributes.normal)geometry.computeVertexNormals();
      extra[roleOrder[role]].push(geometry);
    }
  };
  const hash=lotHash(plot.id);
  const faceIndices={front:0,west:0};
  for(const [index,o] of metadata.openings.entries()){
    if(o.face!=='front'&&o.face!=='west')continue;
    const face=o.face==='front',angle=face?0:-Math.PI/2,rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle);
    const faceIndex=faceIndices[o.face]++;
    const x=face?o.u:-w/2,z=face?front:o.u,scale=new THREE.Vector3(o.w,o.h,1);
    if(o.type==='window'){
      // variety: per-house hash picks the window family; ground floor and side faces shift it so a facade never repeats one sash.
      const wi=sp?SP[face?o.y<recipe.ground?'ground':'upper':'side'][(hash>>>3)%(face?o.y<recipe.ground?4:6:4)]:variety?((hash>>>3)+(o.y<recipe.ground?2:0)+(face?0:3))%7:(recipe.windowSeed+index+(face?0:3))%7,name=moduleNames.window[wi],dims=[[.92,1.48],[1.05,1.48],[.88,1.72],[1.34,1.55],[.76,1.44],[1.28,1.12],[1.48,1.58],[.92,1.48],[1.2,1.5]][moduleNames.window.indexOf(name)];
      scale.set(o.w/dims[0],o.h/dims[1],1);
      const lit=((faceIndex*5+(face?1:0)+recipe.windowSeed)%7)<3;
      moduleGeometry('window',wi,new THREE.Vector3(x, o.y-o.h/2, face?z-.06:z),rotation,scale,{mass:S.stone,trim:S.trim,glass:lit?S.litGlass:S.glass});
    }else{
      const doorIndex=o.w>1.6?7:sp?SP.door[(hash>>>5)%5]:variety?(hash>>>5)%4:(recipe.windowSeed+(recipe.structural==='B'?3:0))%6,dims=[[1.02,2.24],[1.02,2.32],[1.34,2.35],[1.48,2.42],[2.05,2.62],[2.32,2.72],[1.02,2.3],[1.02,2.3]][doorIndex];
      scale.set(o.w/dims[0],o.h/dims[1],1);
      moduleGeometry('door',doorIndex,new THREE.Vector3(x,.09,z-.06),rotation,scale,{mass:S.door,trim:S.trim,glass:S.glass});
    }
  }
  const corniceY=recipe.eaves-.3;
  moduleGeometry('cornice',sp?SP.cornice[(hash>>>7)%5]:variety?(hash>>>7)%5:(recipe.palette+recipe.windowSeed)%5,new THREE.Vector3(0, corniceY, front-.12),new THREE.Quaternion(),new THREE.Vector3(w/5.08,1,1),{mass:S.stone,trim:S.trim,glass:S.glass});
  const roof=roofDetail(plot,recipe,variety);
  moduleGeometry('roof',roof.index,new THREE.Vector3(roof.x,roof.y,0),new THREE.Quaternion(),new THREE.Vector3(1,1,1),roof.index===5?{mass:S.trim,trim:S.trim,glass:S.glass}:{mass:S.roof,trim:S.roof,glass:S.glass},roof.index===5?[.20,.42,.74]:undefined); // 5: the blue water tank of a Brazilian roof, not a terracotta drum
  const result=geometries.map((base,i)=>{
    const merged=mergeGeometries([base,...extra[i]],false);
    base.dispose();extra[i].forEach(g=>g.dispose());
    if(!merged)throw new Error('Unable to merge townhouse modules');
    merged.computeBoundingBox();merged.computeBoundingSphere();return merged;
  });
  return result;
}

const names=['slice-mass','slice-details','slice-glass'];
function part(geometry,i,materials) {
  const mesh=new THREE.Mesh(geometry,i===2?materials.glass:materials.architecture);
  mesh.name=names[i];mesh.castShadow=i===0;mesh.receiveShadow=true;
  return mesh;
}

export function createTownhouseSlice(plot,recipe=townhouseRecipe(plot),level=0) {
  const {geometries,metadata}=townhouseGeometry(plot,recipe,level),materials=townhouseMaterials();
  const group=new THREE.Group();group.name='townhouse-visual-slice';group.position.set(plot.x,0,plot.z);
  geometries.forEach((geometry,i)=>group.add(part(geometry,i,materials)));
  group.userData=metadata;
  return group;
}

const CELL_X=east(820); // legacy literals (layout.js east()): the lots come out of the city generator moved
export function createTownhouseChunk(plots) {
  // Only the approved benchmark cell is assembled here; other city batches stay untouched.
  const group=new THREE.Group();group.name='townhouse-benchmark-chunk';group.position.set(CELL_X,0,-81);
  const buckets=[[],[],[]],houses=[],materials={...townhouseMaterials(),glass:roomGlassMaterial()};
  for(const plot of plots.slice().sort((a,b)=>a.id.localeCompare(b.id))) {
    if(!TOWNHOUSE_LOT_IDS.includes(plot.id))throw new TypeError('Lot is outside townhouse benchmark');
    if(plot.x-plot.width/2<CELL_X||plot.x+plot.width/2>CELL_X+32||plot.z-plot.depth/2< -81||plot.z+plot.depth/2> -49)throw new TypeError('Townhouse is outside benchmark cell');
    const recipe=townhouseRecipe(plot,plots),{geometries,metadata}=townhouseGeometry(plot,recipe);
    finishArchitecture(geometries,plot,'townhouse',recipe);
    const transform=new THREE.Matrix4().makeTranslation(plot.x-CELL_X,0,plot.z+81);
    geometries.forEach((geometry,i)=>buckets[i].push(geometry.applyMatrix4(transform)));
    houses.push(metadata);
  }
  buckets.forEach((items,i)=>{
    const geometry=mergeGeometries(items,false);
    items.forEach(item=>item.dispose());
    if(!geometry)throw new Error('Unable to merge townhouse bucket');
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    if(i===2)addRoomCoordinates(geometry,CELL_X,-81);
    group.add(part(geometry,i,materials));
  });
  let disposed=false;group.userData={archetype:'townhouse-benchmark-chunk',plotIds:houses.map(h=>h.plotId),houses,dispose(){if(disposed)return;disposed=true;group.children.forEach(m=>m.geometry.dispose());}};
  return group;
}


export const EXPERIMENT_LOT_IDS=Object.freeze([...Array.from({length:5},(_,i)=>`block-679--80-${i}`),...Array.from({length:4},(_,i)=>`block-712--80-${i}`)]);
export function createTownhouseExperiment(plots,neighbors) {
  if(plots.length!==9||new Set(plots.map(p=>p.id)).size!==9||plots.some(p=>!EXPERIMENT_LOT_IDS.includes(p.id)||p.width!==6||p.depth!==9||p.height!==12))throw new TypeError('Townhouse experiment descriptors diverge');
  const experiment=new THREE.Group();experiment.name='townhouse-experiment';
  const materials={...townhouseMaterials(),glass:roomGlassMaterial()};
  // Scratch includes the exposed return and rear facades; it is shared between lots.
  const scratch=Array.from({length:3},()=>Object.fromEntries([['position',3],['normal',3],['uv',2],['surface',1],['color',3]].map(([key,size])=>[key,new Float32Array(4096*size)])));
  for(const [index,x]of [678,710].map(east).entries()){
    const group=new THREE.Group();group.name=`townhouse-chunk-${index?'B':'A'}`;group.position.set(x,0,-96);
    const selected=plots.filter(p=>p.x>=x&&p.x<x+32).sort((a,b)=>a.id.localeCompare(b.id));
    if(selected.length!==(index?4:5)||selected.some(p=>p.x-3<x||p.x+3>x+32||p.z-4.5< -96||p.z+4.5> -64))throw new TypeError('Townhouse experiment footprint diverges');
    const houses=selected.map(p=>({plotId:p.id,recipe:townhouseRecipe(p,neighbors)})),lods=[],buildMs=[];
    for(let level=0;level<2;level++){
      const start=performance.now(),buckets=[[],[],[]];
      selected.forEach((p,i)=>{
        const {geometries}=townhouseGeometry(p,houses[i].recipe,level,scratch);
        finishArchitecture(geometries,p,'townhouse',houses[i].recipe,level);
        const matrix=new THREE.Matrix4().makeTranslation(p.x-x,0,p.z+96);
        geometries.forEach((g,k)=>buckets[k].push(g.applyMatrix4(matrix)));
      });
      lods.push(buckets.map((items,k)=>{
        const g=mergeGeometries(items,false);items.forEach(v=>v.dispose());
        if(!g)throw new Error('Unable to merge townhouse LOD');
        if(k===2)addRoomCoordinates(g,x,-96);
        g.computeBoundingBox();g.computeBoundingSphere();return g;
      }));
      buildMs.push(performance.now()-start);
    }
    const bounds=new THREE.Box3();lods.flat().forEach(g=>bounds.union(g.boundingBox));bounds.translate(group.position);
    lods[0].forEach((g,k)=>group.add(part(g,k,materials)));
    group.userData={plotIds:houses.map(h=>h.plotId),houses,lods,bounds,level:null,buildMs};experiment.add(group);
  }
  experiment.userData.update=camera=>{
    for(const chunk of experiment.children){
      const d=chunk.userData,distance=d.bounds.distanceToPoint(camera.position);
      const next=d.level===null?(distance<120?0:1):d.level===0?(distance>129?1:0):(distance<111?0:1);
      if(next!==d.level){for(let k=0;k<3;k++)chunk.children[k].geometry=d.lods[next][k];d.level=next;}
    }
  };
  let disposed=false;
  experiment.userData.dispose=()=>{if(disposed)return;disposed=true;experiment.children.forEach(c=>c.userData.lods.flat().forEach(g=>g.dispose()));};
  loadTownhouseKit().then(modules=>{
    if(disposed)return;
    const replacements=[];
    try{
      for(const chunk of experiment.children){
        const d=chunk.userData,x=chunk.position.x,selected=plots.filter(p=>d.plotIds.includes(p.id)).sort((a,b)=>a.id.localeCompare(b.id));
        const buckets=[[],[],[]];
        selected.forEach(p=>{
          const recipe=townhouseRecipe(p,neighbors),geometry=modularGeometry(p,recipe,modules);
          finishArchitecture(geometry,p,'townhouse',recipe);
          const matrix=new THREE.Matrix4().makeTranslation(p.x-x,0,p.z+96);
          geometry.forEach((g,k)=>buckets[k].push(g.applyMatrix4(matrix)));
        });
        replacements.push(buckets.map((items,k)=>{
          const geometry=mergeGeometries(items,false);items.forEach(g=>g.dispose());
          if(!geometry)throw new Error('Unable to merge townhouse module chunk');
          if(k===2)addRoomCoordinates(geometry,x,-96);
          geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
        }));
      }
      if(disposed){replacements.flat().forEach(g=>g.dispose());return;}
      experiment.children.forEach((chunk,i)=>{
        const d=chunk.userData,previous=d.lods[0];d.lods[0]=replacements[i];
        if(d.level===null||d.level===0)replacements[i].forEach((g,k)=>chunk.children[k].geometry=g);
        d.bounds.makeEmpty();[...replacements[i],...d.lods[1]].forEach(g=>d.bounds.union(g.boundingBox));d.bounds.translate(chunk.position);
        previous.forEach(g=>g.dispose());
      });
    }catch(error){replacements.flat().forEach(g=>g.dispose());}
  }).catch(()=>{});
  return experiment;
}
