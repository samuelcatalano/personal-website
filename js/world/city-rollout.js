import { finishArchitecture } from './building-finish.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { townhouseRecipe, createTownhouseSlice, loadTownhouseKit, modularGeometry,roofDetail } from './building-slice.js';
import { midriseRecipe, createMidriseSlice } from './midrise-slice.js';
import { officeRecipe, createOfficeSlice } from './office-slice.js';
import { towerRecipe, createTowerSlice } from './tower-slice.js';
import { createShopSlice, heroShopRecipe } from './shop-slice.js';
import { hash, REGION_SALT, regionForPlot, tint } from './lot-tint.js';
import { trackWork } from './load-progress.js';
import { createCellBuilder } from './cell-builder.js';
export { tint };
import { SURFACE as S, addRoomCoordinates, roomGlassMaterial, townhouseMaterials } from './building-slice-materials.js';

export function classifyPlot(p) {
  if (![p.x??0,p.z??0,p.width,p.depth,p.height].every(Number.isFinite)) return null;
  const {kind,width:w,depth:d,height:h}=p;
  if (kind==='terrace'&&w>=4.8&&w<=12&&d>=5.5&&d<=12&&h>=6&&h<=16) return 'townhouse';
  if (kind==='shop'&&w>=5&&d>=5&&h>=5.5&&h<=12) return 'shop';
  if (['office','tower','midrise'].includes(kind)&&w>=9.8&&d>=9.8&&h>=40) return 'tower';
  if (kind==='office'&&w>=8&&d>=8&&h>=12) return 'office';
  if (kind==='midrise'&&w>=8&&d>=6&&h>=6&&h<40) return 'midrise';
  return null;
}
export function classifyCompletion(p) {
  if(p.kind!=='midrise'||p.height>=12)return null;
  if(p.id?.startsWith('country-flat')||p.id?.startsWith('glasgow-tenement'))return 'B';
  if(p.width>=8&&p.depth>=8&&p.height>=6)return p.z<=-100?'C':'A';
  return 'B';
}
const ARCHETYPES={townhouse:['brick-terrace','side-gable-terrace','hip-roof-terrace'],shop:['high-street-shop','wraparound-shop'],midrise:['stone-tenement','banded-apartment'],office:['horizontal-office','vertical-office'],tower:['straight-tower','stepped-tower','asymmetric-tower']};
const REGIONAL_ARCHETYPES={
  'paulista-arcade-shop':['shop',0], 'paulista-brise-apartment':['midrise',0], 'paulista-finned-tower':['tower',0],
  'london-bay-terrace':['townhouse',0], 'london-mansion-block':['midrise',1], 'london-corner-pub':['shop',1],
  'glasgow-blonde-bay-tenement':['midrise',0], 'glasgow-red-stepped-tenement':['midrise',1], 'glasgow-sandstone-gabled-row':['townhouse',0],
  'country-slate-cottage':['townhouse',2], 'country-garden-pair':['townhouse',1], 'country-garden-flat':['midrise',1],
};
function facadeStyle(p,kind){
  const region=regionForPlot(p),styles=ARCHETYPES[kind],variant=(hash(p.id)+REGION_SALT[region])%styles.length;
  const explicit=styles.indexOf(p.archetype),regional=REGIONAL_ARCHETYPES[p.archetype];
  if(explicit>=0)return {archetype:p.archetype,region,variant:explicit,explicit:true};
  if(regional?.[0]===kind)return {archetype:p.archetype,region,variant:regional[1],explicit:true};
  return {archetype:styles[variant],region,variant,explicit:false};
}
// What tells the three cities' houses apart: Sao Paulo is rendered and painted from a stone skirting up, with shutters and a garage; Glasgow is ashlar
// with bay windows; a third of London is brick to the eaves. Corner stones belong to London and the country only.
function cityHouse(region,id){
  const h=hash(id);
  if(region==='paulista')return {groundWall:S.plaster,plinth:.85,plainCorners:true,shutters:h%4!==0,garage:(h>>>3)%2===0};
  if(region==='glasgow')return {groundWall:S.stone,upperWall:S.stone,plainCorners:true,bayWindows:(h>>>4)%3!==0};
  return region==='london'&&(h>>>5)%3===0?{upperWall:S.brick}:{};
}
function fittedTownhouse(p,neighbors,style) {
  const recipe=townhouseRecipe(p,neighbors),roof=Math.min(2.1,p.width*.32,p.height*(.15+(hash(p.id)%4)*.03));
  const floors=p.height<8.6?2:p.height>13.4?4:3,eaves=p.height-roof;
  const ground=Math.min(3.2,eaves/floors),upper=(eaves-ground)/(floors-1);
  const archetype=style.archetype;
  return {...recipe,archetype,region:style.region,roof:archetype==='country-garden-pair'?'side':archetype==='country-slate-cottage'?'hip':['gable','side','hip'][style.variant],bays:(style.variant===2||archetype==='country-garden-pair')&&p.width>=8?3:2,bands:style.variant!==1,palette:(hash(p.id)+REGION_SALT[style.region])%3,floors,ground,upper,eaves,ridge:p.height-.08,windowHeight:Math.min(1.6,upper*.56),bayWindows:archetype==='london-bay-terrace',entryGable:archetype==='glasgow-sandstone-gabled-row',chimney:archetype==='country-slate-cottage',gardenPair:archetype==='country-garden-pair',...cityHouse(style.region,p.id)};
}
function towerFamily(p,neighbors){
  const selected=neighbors.filter(p=>['office','tower','midrise'].includes(p.kind)&&p.height>=40&&p.width>=9.8&&p.depth>=9.8).slice().sort((a,b)=>a.x-b.x||a.z-b.z||a.id.localeCompare(b.id)),assigned=[];
  for(const q of selected){
    const near=assigned.filter(o=>Math.hypot(q.x-o.p.x,q.z-o.p.z)<42),initial=(hash(q.id)+REGION_SALT[regionForPlot(q)])%3;
    let family=initial,best=Infinity;
    for(let k=0;k<3;k++){const f=(initial+k)%3,cost=near.filter(o=>o.family===f).length;if(cost<best){best=cost;family=f;}}
    assigned.push({p:q,family});if(q.id===p.id)return ['straight','stepped','asymmetric'][family];
  }
  return ['straight','stepped','asymmetric'][hash(p.id)%3];
}
export function rolloutRecipe(p,kind,neighbors=[p]){
  const style=facadeStyle(p,kind),seed=hash(p.id)+REGION_SALT[style.region];
  if(kind==='townhouse')return fittedTownhouse(p,neighbors,style);
  if(kind==='shop'){const r=heroShopRecipe(p,neighbors,style.variant===0?0:3);return {...r,plainCorners:style.region==='paulista'||style.region==='glasgow',archetype:style.archetype,region:style.region,ground:Math.min(3.4,p.height*(.40+(seed%3)*.04)),canopy:style.variant===0?false:true,baseSurface:style.variant===0?S.stone:S.brick,arcade:style.archetype==='paulista-arcade-shop',cornerPub:style.archetype==='london-corner-pub'};}
  if(kind==='midrise'){
    const r=midriseRecipe(p),compact=p.height<12,floors=compact?Math.max(2,Math.round(p.height/3.3)):r.floors,ground=compact?Math.min(3.2,p.height*.45):3.4+(seed%3)*.1;
    const archetype=style.archetype,mansion=archetype==='london-mansion-block',steppedRoof=archetype==='glasgow-red-stepped-tenement',gardenRoof=archetype==='country-garden-flat';
    return {...r,archetype,region:style.region,compact,floors,ground,exposedBack:!neighbors.some(q=>q.id!==p.id&&Math.abs(q.z+q.depth/2-(p.z-p.depth/2))<.5&&Math.abs(q.x-p.x)<(q.width+p.width)/2),bays:Math.max(3,r.bays+(seed%3)-1),windowHeight:compact?Math.min(1.8,(p.height-1.1-ground)/(floors-1)*.56):1.8,simplified:classifyCompletion(p)==='C',emphasis:style.variant?'vertical':'horizontal',rooftop:!compact&&style.variant===1&&!mansion&&!steppedRoof&&!gardenRoof,penthouse:compact||mansion||steppedRoof||gardenRoof?0:style.variant+1,palette:(seed)%3,brise:archetype==='paulista-brise-apartment',bayWindows:archetype==='glasgow-blonde-bay-tenement',mansion,steppedRoof,gardenRoof};
  }
  if(kind==='office'){const r=officeRecipe(p);return {...r,archetype:style.archetype,region:style.region,bays:Math.max(2,r.bays+(seed%3)-1),lobbyHeight:3.8+(seed%3)*.2,spandrel:style.variant ? .85 : .36,reveal:style.variant ? .22 : .4,emphasis:style.variant?'vertical':'horizontal',rooftop:style.variant===1,crown:style.variant ? 2 : 0};}
  const r=towerRecipe(p),silhouette=style.archetype==='paulista-finned-tower'?'finned':style.explicit?['straight','stepped','asymmetric'][style.variant]:towerFamily(p,neighbors),profiles={straight:{setbacks:[.12,.82,.96],scales:[.91,.91,.91],offsets:[0,0,0]},stepped:{setbacks:[.12,.70,.88],scales:[.91,.74,.52],offsets:[0,0,0]},asymmetric:{setbacks:[.12,.62,.86],scales:[.91,.62,.42],offsets:[0,.14,.20]},finned:{setbacks:[.12,.82,.96],scales:[.91,.91,.91],offsets:[0,0,0]}};
  const archetype=silhouette==='finned'?'paulista-finned-tower':style.explicit?style.archetype:{straight:'straight-tower',stepped:'stepped-tower',asymmetric:'asymmetric-tower'}[silhouette];
  // Per-lot jitter (footprint/height untouched) so neighbouring towers of one family are not clones.
  const j=(n,m)=>((Math.floor(seed/n)%m)/(m-1)-.5),pr=profiles[silhouette],setbacks=pr.setbacks.map((v,i)=>i?+(v+j(19+i,5)*.06).toFixed(3):v),scales=pr.scales.map((v,i)=>i?+(v+j(23+i,5)*.1).toFixed(3):v);
  return {...r,archetype,region:style.region,silhouette,...pr,setbacks,scales,chamfer:.65+(seed%3)*.12,bayWidth:[3.1,4.0,2.7,3.6,4.4][Math.floor(seed/3)%5],spandrel:[.18,.3,.5][Math.floor(seed/13)%3],reveal:[.30,.22,.38][Math.floor(seed/17)%3],crown:silhouette==='straight'?0:silhouette==='stepped'?1:2,...(silhouette==='finned'?{finDepth:.19,finWidth:.18}:{})}; // .19: at .20 the metal fins of facade-articulation.js end on the same plane
}
export function building(p,kind,neighbors,level=0){
  const recipe=rolloutRecipe(p,kind,neighbors);
  const h=kind==='townhouse'?createTownhouseSlice(p,recipe,level):kind==='shop'?createShopSlice(p,neighbors,recipe):kind==='midrise'?createMidriseSlice(p,recipe):kind==='office'?createOfficeSlice(p,recipe):createTowerSlice(p,recipe);
  const geometries=finishArchitecture(h.children.map(m=>m.geometry),p,kind,recipe,level,neighbors);
  h.children.forEach((m,k)=>m.geometry=geometries[k]);
  return h;
}
// Kit rollout: every terraced townhouse (UK x>0 and Sao Paulo x<0, which gets its own variant pools in building-slice.js) swaps their LOD0 for authored kit modules once the GLB loads. `?kit=off` keeps the procedural facade.
const KIT_ON=!(typeof location!=='undefined'&&/[?&]kit=off\b/.test(location.search));
const kitLot=(p,kind)=>KIT_ON&&kind==='townhouse';
export function houseGeometries(p,kind,neighbors,cell,level,modules) {
  let geometries;
  if(modules&&level===0&&kitLot(p,kind)){geometries=modularGeometry(p,rolloutRecipe(p,kind,neighbors),modules,true);finishArchitecture(geometries,p,kind,rolloutRecipe(p,kind,neighbors),0,neighbors);tint({children:geometries.map(geometry=>({geometry}))},p);}
  else{const h=building(p,kind,neighbors,level);tint(h,p);geometries=h.children.map(m=>m.geometry);}
  geometries.forEach(g=>{if(!g.hasAttribute('aFlutter'))g.setAttribute('aFlutter',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count),1));g.translate(p.x-cell.x,0,p.z-cell.z);});
  return geometries;
}
export function mergeCell(cell,neighbors,level,modules) {
  const houses=cell.plots.map(({p,kind})=>houseGeometries(p,kind,neighbors,cell,level,modules));
  const merged=[0,1,2].map(k=>{
    const geometry=mergeGeometries(houses.map(h=>h[k]),false);
    if(!geometry)throw new Error('Incompatible city architecture bucket');geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
  });
  addRoomCoordinates(merged[2], cell.x, cell.z);
  houses.flat().forEach(g=>g.dispose());
  return merged;
}
const VIEW_STEP=15,VIEW_STEPS=4,STEP_MAX=25,VIEW_MARGIN=8; // how far ahead of their first draw near sets go to the GPU: four steps of 15 frames, as the view moves now (25 m each at most), and 8 m on every side for turns
export function createCityRollout(plots,neighbors=plots) {
  const group=new THREE.Group();group.name='citywide-architecture';
  const cells=new Map(),counts={townhouse:0,shop:0,midrise:0,office:0,tower:0},ids=new Set();
  for(const p of [...plots].sort((a,b)=>a.id.localeCompare(b.id))){
    const kind=classifyPlot(p);if(!kind||ids.has(p.id))throw new TypeError('Invalid/duplicate rollout lot');ids.add(p.id);counts[kind]++;
    const x=Math.floor(p.x/32)*32,z=Math.floor(p.z/32)*32,key=`${x}:${z}`;
    if(!cells.has(key))cells.set(key,{x,z,plots:[]});cells.get(key).plots.push({p,kind});
  }
  let kitLots=0;const {architecture}=townhouseMaterials(),glass=roomGlassMaterial(),start=performance.now();
  for(const cell of cells.values()){
    const chunk=new THREE.Group();chunk.name=`architecture-cell-${cell.x}-${cell.z}`;chunk.position.set(cell.x,0,cell.z);
    const far=mergeCell(cell,neighbors,1,null),lods=[far,far];
    far.forEach((geometry,k)=>{const mesh=new THREE.Mesh(geometry,k===2?glass:architecture);mesh.name=['city-mass','city-trim','city-glass'][k];mesh.castShadow=k!==1;mesh.receiveShadow=true;chunk.add(mesh);});
    const bounds=new THREE.Box3();far.forEach(g=>bounds.union(g.boundingBox));bounds.translate(chunk.position);
    const n=cell.plots.filter(({p,kind})=>kitLot(p,kind)).length;kitLots+=n;
    chunk.userData={plotIds:cell.plots.map(({p})=>p.id),lods,bounds,level:null,cell,near:null,nearFactory:null,builtFactory:null,builtKit:null,...(n?{kitCell:cell,kit:null}:{})};group.add(chunk);
  }
  let disposed=false,kit=null,builder=null,kitSent=false,facadeSent=false,job=null,sending=null; // job: the one near cell being built in the worker; sending: the one whose near set is on its way to the GPU
  const view=new THREE.Frustum(),pv=new THREE.Matrix4(),reach=new THREE.Box3(),move=new THREE.Vector3(),eye=new THREE.Vector3(Infinity,0,0);
  const entry=d=>{reach.copy(d.bounds).expandByScalar(VIEW_MARGIN);for(let k=0;k<=VIEW_STEPS;k++){if(reach.distanceToPoint(eye)<111&&view.intersectsBox(reach))return k;reach.translate(move);}return Infinity;}; // steps until a block is in view and near enough to show its near set; 0: it is
  function replaceNear(chunk,next){
    const d=chunk.userData,previous=d.near;
    d.near=next;d.ready=false;d.lods[0]=next||d.lods[1];d.kit=next&&d.kitCell&&kit?next:null;
    const active=d.lods[d.level??1];chunk.children.forEach((m,k)=>m.geometry=active[k]);
    d.bounds.makeEmpty();new Set(d.lods.flat()).forEach(g=>d.bounds.union(g.boundingBox));d.bounds.translate(chunk.position);
    previous?.forEach(g=>g.dispose());
  }
  group.userData={archetype:'citywide-architecture',get disposed(){return disposed},get kitLots(){return kitLots},get kitReady(){return !!kit},plotIds:[...ids],counts,buildMs:performance.now()-start,
    // Foot of each British kit house's chimney, in world space (particles.js smokes from them)
    get chimneys(){return KIT_ON?[...cells.values()].flatMap(c=>c.plots).filter(({p,kind})=>kind==='townhouse'&&p.x>0).flatMap(({p,kind})=>{const r=roofDetail(p,rolloutRecipe(p,kind,neighbors),true);return r.index<2?[[p.x+r.x,r.y,p.z]]:[];}):[];},
    update(camera,send){ // send(geometries,done) passes geometry to the GPU a few megabytes a frame, ahead of its first draw (scene.js); without it a near set is drawn, and sent whole, once built
      if(disposed)return;
      if(send){
        camera.updateMatrixWorld();view.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        if(eye.x!==Infinity)move.subVectors(eye,camera.position).multiplyScalar(VIEW_STEP).clampLength(0,STEP_MAX);eye.copy(camera.position);
      }
      let closest=null,best=Infinity,due=null,soonest=Infinity,waiting=false;
      for(const chunk of group.children){
        const d=chunk.userData,distance=d.bounds.distanceToPoint(camera.position);
        d.level=d.level===null?(distance<120?0:1):d.level===0?(distance>129?1:0):(distance<111?0:1);
        // Build one cell inside 140 m, the soonest seen and then the nearest; retain detail until 180 m to avoid rebuilding on every LOD switch.
        if(d.near&&distance>180)replaceNear(chunk,null);
        const steps=send&&distance<=180?Math.min(entry(d),9):0,rank=steps*1000+distance;
        let level=d.level;
        if(send&&d.near&&!d.ready){
          if(!steps){level=1;waiting=true;} // in view: the far set stays until the whole near one is on the GPU
          if(!sending&&steps<9&&rank<soonest){due=d;soonest=rank;}
        }
        if(!job&&!d.next&&distance<140&&rank<best&&(!d.near||d.builtFactory!==d.nearFactory||(d.kitCell&&d.builtKit!==kit))){closest=chunk;best=rank;}
        const set=d.lods[level];chunk.children.forEach((m,k)=>m.geometry=set[k]);
      }
      if(due){const {near}=sending=due;send(near,()=>{sending=null;if(due.near===near)due.ready=true;});}
      if(closest){
        const d=closest.userData,buildTownhouse=p=>houseGeometries(p,'townhouse',neighbors,d.cell,0,kit);
        const built=(next,factory,usedKit)=>{
          d.builtFactory=factory;d.builtKit=usedKit;
          if(!send||!d.ready)return replaceNear(closest,next);
          d.next=next;send(next,()=>{d.next=null;if(!disposed){replaceNear(closest,next);d.ready=true;}}); // a near set on show gives way only to one that is on the GPU
        };
        // Plain cells build in the geometry worker (identical output, main thread stays free); factory cells (Paulista kit) and any worker failure build here as before.
        const sync=(usedKit)=>d.nearFactory?d.nearFactory(buildTownhouse):mergeCell(d.cell,neighbors,0,usedKit);
        if((!d.nearFactory||(d.nearFactory.remote&&group.userData.facade))&&(builder??=createCellBuilder(neighbors)).available){
          if(kit&&!kitSent){builder.setKit(kit);kitSent=true;}
          if(d.nearFactory&&!facadeSent){builder.setFacade(group.userData.facade);facadeSent=true;}
          const usedKit=kit,factory=d.nearFactory;job=closest;
          builder.build(d.cell,0,!!usedKit,!!factory).then(next=>{job=null;if(disposed)next.forEach(g=>g.dispose());else{built(next,factory,usedKit);factory?.remote(next.ms);}},()=>{job=null;if(!disposed)built(sync(usedKit),factory,usedKit);});
        } else built(sync(kit),d.nearFactory,kit);
      }
      return !!closest||!!job||waiting;
    },
    dispose(){if(disposed)return;disposed=true;builder?.dispose();const geometries=new Set(group.children.flatMap(c=>[...c.userData.lods.flat(),...c.userData.next??[]]));geometries.forEach(g=>g.dispose());}};
  if(kitLots)trackWork(loadTownhouseKit().then(m=>{if(!disposed)kit=m;}).catch(()=>{}));
  return group;
}
