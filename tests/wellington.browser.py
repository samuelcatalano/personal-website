# browser-harness < tests/wellington.browser.py (local preview; URL env override: BASE, default http://localhost:8000)
# Duke of Wellington for desktop (tools/landmarks/wellington): the proportions of the owner's photographs, bronze that reflects the sky, cached source shared by worlds,
# procedural fallback released when the GLB is active and untouched when it fails to load.
import os
BASE = os.environ.get('BASE', 'http://localhost:8000')
t = new_tab('about:blank'); activate_tab(t if isinstance(t, str) else t.get('targetId', t))
cdp('Network.enable'); cdp('Network.setCacheDisabled', cacheDisabled=True); cdp('Network.setBypassServiceWorker', bypass=True)
goto_url(BASE + '/'); wait_for_load()
print(js(r'''(async () => {
 const T = await import('three');
 const a = await import('./js/world/wellington-asset.js').catch(() => null);
 const check = (ok, msg) => { if (!ok) throw Error(msg); };
 check(a?.loadWellingtonAsset && a?.upgradeWellington, 'Wellington cached loader and guarded upgrade exist');
 const p = a.loadWellingtonAsset(); check(p === a.loadWellingtonAsset(), 'one cached source promise');
 const src = await p; check(src, 'production GLB loads');
 const meshes = []; src.traverse(o => { if(o.isMesh) meshes.push(o); });
 check(meshes.length === 3, 'three semantic renderables');
 const b = new T.Box3().setFromObject(src), size = b.getSize(new T.Vector3());
 check(Math.abs(b.min.y) < .005 && Math.abs(size.z - 3) < .01 && Math.abs(size.x - 5.8) < .35, `plinth keeps its 5.8 x 3 footprint ${size.toArray()}`);
 // Proportions of the owner's seven photographs, solved together (tools/landmarks/wellington/README.md). 2.6 = top of the plinth.
 const points = (name) => { const m = src.getObjectByName(name), p = m.geometry.attributes.position, v = new T.Vector3(), out = []; m.updateWorldMatrix(true, false); for (let i = 0; i < p.count; i++) out.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray()); return out; };
 const TOP = 2.6, statue = points('WellingtonBronze').filter((q) => q[1] > TOP - .02), span = (list, k) => [Math.min(...list.map((q) => q[k])), Math.max(...list.map((q) => q[k]))];
 const near = (value, want, off, msg) => check(Math.abs(value - want) < off, `${msg}: ${value.toFixed(3)}, photographs ${want}`);
 const [tail, nose] = span(statue, 0), length = nose - tail;
 near((b.max.y - TOP) / length, 1.22, .04, 'hooves to the tip of the cone, in lengths of the horse');
 const muzzle = statue.filter((q) => q[0] > nose - .03 * length); near(muzzle.reduce((n, q) => n + q[2], 0) / muzzle.length / length, -.10, .035, 'the horse looks to its left');
 for (const [end, side] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
  const foot = statue.filter((q) => q[0] * end > .08 * length && q[2] * side > .005 * length && q[1] < TOP + .3 * length);
  check(foot.length && Math.min(...foot.map((q) => q[1])) < TOP + .03, `all four hooves stand on the plinth: ${end > 0 ? 'fore' : 'hind'} ${side > 0 ? 'right' : 'left'}`);
 }
 const triangles = meshes.reduce((n,m) => n+(m.geometry.index?.count ?? m.geometry.attributes.position.count)/3,0);
 // Owner-authorized reference-led sculpt upgrade (2026-11-14); retain the three-renderable contract.
 check(triangles < 91000, `no heavier than the statue it replaces: ${triangles}`);
 for(const m of meshes) {
  const {position,normal}=m.geometry.attributes; check(normal?.count===position.count && m.material.emissive.getHex()===0,'normals and no emission');
  for(let i=0;i<normal.count;i++) check(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<.01, 'unit normals');
 }
 const cone=src.getObjectByName('WellingtonCone'),coneBounds=new T.Box3().setFromObject(cone),coneSize=coneBounds.getSize(new T.Vector3()),colors=cone.geometry.attributes.color;
 check(colors, 'cone vertex bands preserved');
 // The part of the Duke's head below the cone: cheeks of a man, not a peg (owner, 2026-12-30).
 const brim = coneBounds.min.y, axis = (coneBounds.min.x + coneBounds.max.x) / 2, cheeks = span(statue.filter((q) => Math.abs(q[0] - axis) < .4 && q[1] < brim - .02 && q[1] > brim - .16), 2);
 near((cheeks[1] - cheeks[0]) / length, .073, .010, 'width of the head at the cheeks, in lengths of the horse');
 for (const m of meshes) { const shader = { fragmentShader: '#include <color_fragment>' }; m.material.onBeforeCompile(shader); check(/clamp\(vColor/.test(shader.fragmentShader), 'vertex colours stay in range beside slivers: no coloured flashes'); }
 near(coneSize.x / coneSize.y, .61, .05, 'width of the rubber foot, in heights of the cone (mean of the seven photographs)'); near(coneSize.y / (b.max.y - TOP), .207, .02, 'the cone, in heights of the monument');
 let rubber=false,white=false;for(let i=0;i<colors.count;i++){rubber ||= colors.getX(i)<.05&&colors.getY(i)<.05&&colors.getZ(i)<.05;white ||= colors.getX(i)>.8&&colors.getY(i)>.8&&colors.getZ(i)>.8;}
 check(rubber&&white,'rubber foot and reflective band');
 const {createWellington} = await import('./js/world/landmark-geometry.js');
 const first=createWellington(12,34), second=createWellington(22,44);
 const fallback=[...first.children]; let disposed=0; fallback.forEach(m=>m.geometry.addEventListener('dispose',()=>disposed++));
 const reflecting=[], env={register:(m,o)=>reflecting.push([m.name,o.metal])};
 await Promise.all([a.upgradeWellington(first,()=>false,env),a.upgradeWellington(second,()=>false,env)]);
 check(reflecting.some(([name,metal])=>name==='WellingtonBronze'&&metal>.7),'the bronze reflects the sky: without it the statue is a black shape');
 check(first.children.length===1 && first.children[0].name==='wellington-glb' && disposed===fallback.length,'replace and release fallback geometry');
 check(first.position.equals(new T.Vector3(12,0,34)) && first.scale.equals(new T.Vector3(1,1,1)), 'placement unchanged');
 const g1=first.children[0],g2=second.children[0]; check(g1!==g2,'independent instance roots');
 let sharedDisposed=0; meshes.forEach(m=>{m.geometry.addEventListener('dispose',()=>sharedDisposed++);m.material.addEventListener('dispose',()=>sharedDisposed++);});
 first.userData.dispose(); check(first.children.length===0 && sharedDisposed===0 && g2.children.length===3,'world does not dispose cached resources');
 const late=createWellington(0,0), children=[...late.children]; let disposedWorld=false, resolveLate;
 const delayed=new Promise(resolve=>{resolveLate=resolve;}); const upgrading=a.upgradeWellington(late,()=>disposedWorld,null,delayed);
 disposedWorld=true; resolveLate(src); await upgrading;
 check(late.children.every((m,i)=>m===children[i]), 'disposed world ignores late source');
 const failure=createWellington(0,0), original=[...failure.children]; await a.upgradeWellington(failure,()=>false,null,Promise.resolve(null));
 check(failure.children.every((m,i)=>m===original[i]), 'failed source leaves fallback');
 second.userData.dispose(); late.userData.dispose(); failure.userData.dispose();
 return {passed:true,triangles,renderables:meshes.length,materials:new Set(meshes.map(m=>m.material)).size,bounds:[b.min.toArray(),b.max.toArray()]};
})()'''))
