# browser-harness < tests/samuel-body.browser.py (desktop; open the local preview first)
# The closing character through his complete greeting: cloth that stretches like cloth, a sleeve that follows the arm, a pose that never drifts, and a stand-in.
print(js(r'''(async()=>{
 const T=await import('three'),{loadSamuel}=await import('/js/world/samuel.js'),{buildFigure}=await import('/js/world/figure.js');
 const check=(v,m)=>{if(!v)throw Error(m)};
 const library=await loadSamuel(),actor=library.create(),root=actor.root,cloth=root.getObjectByName('Cloth'),skin=root.getObjectByName('Skin'),bone=(n)=>root.getObjectByName(n);
 const morph=(mesh,name)=>mesh.morphTargetInfluences[mesh.morphTargetDictionary[name]];
 const step=(dt,waved)=>{actor.mixer.update(dt);actor.body.update(1,waved);root.updateMatrixWorld(true);};
 step(0,null);
 // Edges of the shirt that the raised arm moves
 const {index,attributes:{position:p,skinIndex:si,skinWeight:sw}}=cloth.geometry,arm=cloth.skeleton.bones.map(b=>/^(upperarm|clavicle).*_r$/.test(b.name)),moved=i=>{let w=0;for(let k=0;k<4;k++)if(arm[si.getComponent(i,k)])w+=sw.getComponent(i,k);return w>.05;};
 const a=new T.Vector3(),b=new T.Vector3(),at=i=>cloth.getVertexPosition(i,new T.Vector3()),edges=[],seen=new Set();
 for(let t=0;t<index.count;t+=3)for(let k=0;k<3;k++){const i=index.getX(t+k),j=index.getX(t+(k+1)%3),key=i<j?i*1e6+j:j*1e6+i;if(seen.has(key)||!moved(i)||!moved(j))continue;seen.add(key);const l=a.fromBufferAttribute(p,i).distanceTo(b.fromBufferAttribute(p,j));if(l>.004)edges.push([i,j,l]);}
 const used=[...new Set(edges.flatMap(([i,j])=>[i,j]))];check(edges.length>800,'the sleeve must be sampled: '+edges.length);
 const hanging=morph(cloth,'raise');check(hanging<.05,'with the arm down the sleeve keeps its own shape: '+hanging);
 const wave=actor.wave();check(Math.abs(wave.getClip().duration-7.5)<.02,'the greeting lasts 7.5 s');
 let raised=0,bent=0,talk=0,longest=0,shortest=9;
 for(let f=0;f<75;f++){
  step(.1,wave.time);raised=Math.max(raised,morph(cloth,'raise'));talk=Math.max(talk,morph(skin,'open'));bent=Math.max(bent,morph(skin,'bend'));
  if(f%5)continue;const now=new Map(used.map(i=>[i,at(i)])),ratio=edges.map(([i,j,l])=>now.get(i).distanceTo(now.get(j))/l).sort((x,y)=>x-y);
  check(ratio.every(Number.isFinite),'the cloth broke');shortest=Math.min(shortest,ratio[ratio.length*.02|0]);longest=Math.max(longest,ratio[ratio.length*.98|0]);
 }
 check(raised>.6,'the sleeve must follow the raised arm: '+raised);check(bent>.9,'the elbow must take its bent shape: '+bent);check(talk>.25&&talk<.5,'the mouth must follow the voice, and gently: '+talk);
 // ponytail: the raised sleeve is another scan of the same shirt, so cloth slides where folds open under the arm; these bounds catch a broken pose, not an ugly fold
 check(shortest>.15&&longest<3.2,'the cloth stretches too much: '+shortest+' to '+longest);
 // Breath and weight are laid over the pose after the mixer; a frame must never inherit the previous one's
 const spine=bone('spine_02'),lean=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.02);wave.stop();step(.5,null);step(.5,null);const still=spine.quaternion.clone();
 for(let f=0;f<300;f++){step(1/60,null);spine.quaternion.multiply(lean);}
 actor.mixer.update(1/60);const drift=spine.quaternion.angleTo(still);check(drift<.01,'the pose drifts: '+drift);
 actor.dispose();library.dispose();
 // The new file cannot load: the earlier character stands in
 const fetched=window.fetch;window.fetch=(input,init)=>new URL(typeof input==='string'?input:input.url,location.href).pathname.endsWith('/samuel.glb')?Promise.reject(new Error('forced')):fetched(input,init);
 let ready=false;const figure=buildFigure(()=>{ready=true}),camera=new T.PerspectiveCamera(40,1,.1,1400);camera.position.set(0,3,20);camera.lookAt(0,1,0);camera.updateMatrixWorld();figure.updateMatrixWorld(true);figure.userData.update(0,camera);
 for(let i=0;i<200&&!ready;i++)await new Promise(r=>setTimeout(r,25));window.fetch=fetched;
 check(ready&&!figure.getObjectByName('Skin')&&figure.getObjectByName('Body'),'the earlier character must stand in');figure.userData.dispose();
 return {pass:true,edges:edges.length,raised:+raised.toFixed(2),bent:+bent.toFixed(2),talk:+talk.toFixed(2),stretch:[+shortest.toFixed(2),+longest.toFixed(2)],drift:+drift.toFixed(4)};
})()'''))
