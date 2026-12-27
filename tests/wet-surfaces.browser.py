# python3 -m http.server 8000; browser-harness < tests/wet-surfaces.browser.py
new_tab('about:blank')
cdp('Network.enable');cdp('Network.setCacheDisabled',cacheDisabled=True)
goto_url('http://localhost:8000/?weather=clear')
wait_for_load()
result = js(r'''(async () => {
  const T = await import('three');
  const { untone } = await import('./js/world/sky.js');
  const { createWetSurfaces } = await import('./js/world/wet-surfaces.js');
  const { weatherGust } = await import('./js/world/weather.js');
  const { createParticles } = await import('./js/world/particles.js');
  const { blockMaterial } = await import('./js/world/textures.js');
  const { townhouseMaterials } = await import('./js/world/building-slice-materials.js');
  const { PALETTE: P } = await import('./js/world/palette.js');
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const renderer = new T.WebGLRenderer({ antialias: false }); renderer.setSize(64, 64);
  const target = new T.WebGLRenderTarget(64, 64, {type:T.FloatType}), pixel = new Float32Array(4), shaders = new Map();
  const scene = new T.Scene(), otherScene = new T.Scene(), camera = new T.OrthographicCamera(-3, 3, 3, -3, .01, 100);
  scene.add(new T.HemisphereLight(0xffffff, 0x777777, 2));
  const sunlight = new T.DirectionalLight(0xffffff, 2); sunlight.position.set(4, 8, 4); scene.add(sunlight);
  const floor = blockMaterial(P.road), architecture = townhouseMaterials().architecture, roof = blockMaterial(P.roof);
  const originals = [floor, architecture, roof].map(material => ({material, before:material.onBeforeCompile, key:material.customProgramCacheKey}));
  for (const {material, before} of originals) material.onBeforeCompile = function(shader, renderer) { before.call(this, shader, renderer); shaders.set(this, shader); };
  const chained = [floor, architecture, roof].map(material => material.onBeforeCompile);
  const geometry = new T.BoxGeometry(6, .2, 6), floorMesh = new T.InstancedMesh(geometry, floor, 1);
  floorMesh.setMatrixAt(0, new T.Matrix4().makeTranslation(.75, 0, 0));
  floorMesh.position.x = -.75; scene.add(floorMesh);
  const atlasGeometry = new T.BoxGeometry(2, 2, 2), count = atlasGeometry.attributes.position.count;
  atlasGeometry.setAttribute('aSurface', new T.Float32BufferAttribute(new Float32Array(count).fill(2), 1));
  atlasGeometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  const atlas = new T.Mesh(atlasGeometry, architecture); atlas.position.set(8, 2, 0); scene.add(atlas);
  const roofMesh = new T.Mesh(geometry, roof); roofMesh.position.set(-8, 3, 0); scene.add(roofMesh);
  const excluded = [new T.MeshStandardMaterial({color:P.glass,name:'slice-glass'}), blockMaterial(P.grass), new T.MeshStandardMaterial({color:P.pave,transparent:true}), new T.MeshBasicMaterial({color:P.road})];
  const excludedHooks = excluded.map(m=>m.onBeforeCompile);
  for (const material of excluded) { const mesh = new T.Mesh(geometry, material); mesh.position.z = -20; scene.add(mesh); }
  const glowingRoad = blockMaterial(P.road,{glow:true}), roadHook = glowingRoad.onBeforeCompile;
  const glowingRoadMesh = new T.Mesh(geometry, glowingRoad); glowingRoadMesh.position.z = -30; scene.add(glowingRoadMesh);
  const originalSceneHook = scene.onBeforeRender;
  const lamps = [[9,0],[1,0],[8,0],[2,0],[7,0],[3,0],[6,0],[4,0],[5,0],[10,0]];
  const kerbs = [[20,-2,20,2],[1,-3,1,3],[8,-3,8,3],[2,-3,2,3],[7,-3,7,3],[3,-3,3,3],[6,-3,6,3],[4,-3,4,3],[5,-3,5,3],[-100,-.5,100,-.5]];
  const mood = {zen:[.435,.694,.91],hor:[.725,.863,.961]}, bus = new T.Vector3(2, 0, 2);
  const vehicleFx = createParticles(T, scene);
  let wet, other;
  try {
    wet = createWetSurfaces(scene, {lamps,kerbs});
    check(glowingRoad.onBeforeCompile!==roadHook, 'glowing road must retain wet reflections');
    check(excluded.every((m,i)=>m.onBeforeCompile===excludedHooks[i]), 'glass/vegetation/emissive/transparent/basic material must stay untouched');
    wet.update(3, 1, 1, .8, new T.Vector3(), mood, bus, 0, 'high');
    camera.position.set(0, 8, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    renderer.compile(scene, camera);
    renderer.setRenderTarget(target); renderer.render(scene, camera);
    const render = renderer.render;
    renderer.render = function(...args) { check(!vehicleFx.points.visible, 'vehicle spray must be hidden in the reflection'); return render.apply(this, args); };
    try { wet.reflect(renderer, camera, 'medium', [vehicleFx.points]); } finally { renderer.render = render; }
    check(vehicleFx.points.visible, 'vehicle spray must remain visible in the main scene');
    check(renderer.getRenderTarget()===target, 'reflection must restore the render target');
    check(shaders.has(floor) && shaders.has(architecture) && shaders.has(roof), 'standard and atlas shaders must really compile');
    check(renderer.info.programs.every(p=>p.diagnostics?.runnable !== false), 'wet shader failed WebGL linking');
    const shader = shaders.get(floor), atlasShader = shaders.get(architecture), u = shader.uniforms;
    check(u.uWetKerbs.value.map(v=>v.x).join(',')==='-100,1,2,3','puddles must use the nearest four kerb segments, including a long nearby segment');
    check(u.uWetKerbWeights.value.w===0 && u.uWetKerbWeights.value.x>0,'the outer selected kerb must fade out before candidate swaps');
    const gust = weatherGust(3, 1);
    check(u.uWetWind.value.equals(new T.Vector2(gust.x, gust.z)), 'surface ripples must share the rain gust');
    wet.update(3,1,1,.8,camera.position,mood,bus,0,'high',.55);
    const regionalGust=weatherGust(3,.55);
    check(u.uWetWind.value.equals(new T.Vector2(regionalGust.x,regionalGust.z)),'surface gust must preserve regional wind strength');
    const perspective=new T.PerspectiveCamera(60,1,.1,100);perspective.position.set(10,8,12);perspective.lookAt(3,1,0);perspective.updateMatrixWorld();
    wet.reflect(renderer,perspective,'medium',[vehicleFx.points]);wet.reflect(renderer,perspective,'medium',[vehicleFx.points]);
    check(renderer.getContext().getError()===0,'Wet reflection samples its own render target');
    check(u.uWetReflect.value===1 && u.uWetReflection.value.image.width===16, 'wet road must receive a scene reflection at the tier resolution');
    check(shader.vertexShader.includes('wetPosition = instanceMatrix * wetPosition') && shader.vertexShader.indexOf('vec4 wetPosition') > shader.vertexShader.indexOf('#include <project_vertex>'), 'world varying must use transformed and instanced position after project_vertex');
    check(shader.fragmentShader.includes('diffuseColor *= texture2D(map, tuv)') && atlasShader.fragmentShader.includes('sliceSample'), 'existing block and metric-atlas shader hooks must remain intact');
    check(shader.fragmentShader.indexOf('diffuseColor.rgb *= 1.0 -') < shader.fragmentShader.indexOf('#include <lights_physical_fragment>'), 'wet albedo must darken before physical lighting');
    check(shader.fragmentShader.includes('smoothstep(0.45, 0.85, wetWorldNormal.y)') && shader.fragmentShader.includes('vWetWorld.y < 0.4'), 'only upward faces get wet, and only ground gets puddles');
    check(u.uWetLamps.value.map(v=>v.x).join(',')==='1,2,3,4', 'reflections must use actual nearest four lamps');
    check(u.uWetBus.value.equals(bus) && u.uWetHeading.value.equals(new T.Vector2(1,0)), 'headlights must track bus position and heading');
    const exactSky={zen:new T.Color(.1,.2,.3),hor:new T.Color(.3,.2,.1)};
    wet.update(3,1,1,.8,new T.Vector3(),exactSky,bus,0,'high');
    check(u.uWetSky.value.equals(exactSky.zen)&&u.uWetHorizon.value.equals(exactSky.hor),'production reflections must use exact final dome colours');
    wet.update(3,1,1,.8,new T.Vector3(),mood,bus,0,'high');
    const reference = untone(new T.Color().setRGB(...mood.zen,T.SRGBColorSpace).lerp(new T.Color('#0b1530'),.8));
    check(u.uWetSky.value.equals(reference), 'authored sky palette must match tone-inverted dome palette');
    const sample = (wetness, top) => {
      camera.position.set(0, top ? 8 : 0, top ? 0 : 10); camera.up.set(0, top ? 0 : 1, top ? -1 : 0); camera.lookAt(0,0,0); camera.updateMatrixWorld();
      wet.update(4,wetness,0,0,camera.position,mood,bus,0);
      renderer.render(scene,camera); renderer.readRenderTargetPixels(target,32,32,1,1,pixel); return Array.from(pixel);
    };
    const dryTop=sample(0,true), wetTop=sample(1,true), dryWall=sample(0,false), wetWall=sample(1,false);
    check(dryTop.slice(0,3).some((v,i)=>Math.abs(v-wetTop[i])>0.0001), 'rendered upward floor must respond to wetness: '+JSON.stringify({dryTop,wetTop}));
    check(dryWall.join()===wetWall.join(), 'rendered vertical face must remain dry');
    camera.position.set(0,8,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const frame = (time, wetness, rain, position=camera.position) => {
      wet.update(time,wetness,rain,0,position,mood,bus,0,'high');
      renderer.render(scene,camera);
      const pixels=new Float32Array(64*64*4);renderer.readRenderTargetPixels(target,0,0,64,64,pixels);
      check(pixels.every(Number.isFinite),'rain impacts must keep every HDR pixel finite');return pixels;
    };
    const rainA=frame(4,1,.4),rainB=frame(4.3,1,.4),dryA=frame(4,0,.4),dryB=frame(4.3,0,.4);
    check(rainA.some((v,i)=>Math.abs(v-rainB[i])>1e-6),'exposed wet ground must show subtle moving impacts');
    check(dryA.every((v,i)=>v===dryB[i]),'dry ground must not animate rain impacts');
    const nearKerb=frame(4,1,0),savedKerbs=kerbs.splice(0),withoutKerbs=frame(4,1,0);kerbs.push(...savedKerbs);
    check(nearKerb.some((v,i)=>Math.abs(v-withoutKerbs[i])>1e-6),'real kerbs must influence rendered puddle accumulation');
    const swapA=frame(4,1,0,new T.Vector3(3.5-1e-5,8,0)),swapB=frame(4,1,0,new T.Vector3(3.5+1e-5,8,0));
    check(swapA.every((v,i)=>Math.abs(v-swapB[i])<1e-4),'swapping the fourth nearest kerb must not pop rendered puddles');
    wet.update(9,0,1,1,camera.position,mood,bus,Math.PI/2,'low');
    check(u.uWet.value===0 && u.uWetHigh.value===0 && u.uWeatherTime.value===9, 'dry amount and tier downgrade must update without recompiling');
    const sharedMesh = new T.Mesh(geometry,floor); otherScene.add(sharedMesh);
    const singleHook = floor.onBeforeCompile;
    other = createWetSurfaces(otherScene,{reducedMotion:true});
    check(floor.onBeforeCompile===singleHook, 'shared cached materials must not get duplicate shader hooks');
    other.update(100, .4, 1, .2, camera.position, mood, bus,0,'medium');
    otherScene.onBeforeRender(renderer,otherScene,camera,target);
    check(u.uWet.value===.4 && u.uWeatherTime.value===0 && u.uWetAnimate.value===0 && u.uWetHigh.value===0, 'reduced motion must freeze rain normals and splash animation');
    check(u.uWetWind.value.lengthSq()===0,'reduced motion must freeze surface gusts');
    scene.onBeforeRender(renderer,scene,camera,target);
    check(u.uWet.value===0 && u.uWeatherTime.value===9 && u.uWetAnimate.value===1, 'rendering another world must activate that world uniforms');
    wet.dispose(); wet.dispose();
    check(scene.onBeforeRender===originalSceneHook && floor.onBeforeCompile===singleHook, 'disposing one owner must restore scene hook and preserve the other owner');
    other.dispose();
    check(originals.every(({material,key},i)=>material.onBeforeCompile===chained[i] && material.customProgramCacheKey===key), 'last dispose must restore exact material hooks/cache keys');
    const rebuilt = createWetSurfaces(otherScene); rebuilt.dispose();
    check(floor.onBeforeCompile===chained[0], 'cached materials must register cleanly again after disposal');
    return {pass:true,programs:renderer.info.programs.length,dryTop,wetTop,dryWall,wetWall};
  } finally {
    wet?.dispose(); other?.dispose(); vehicleFx.dispose();
    for (const {material,before,key} of originals) {material.onBeforeCompile=before;material.customProgramCacheKey=key;material.needsUpdate=true;}
    renderer.setRenderTarget(null); target.dispose(); renderer.dispose(); geometry.dispose(); atlasGeometry.dispose();
    floor.dispose(); roof.dispose(); glowingRoad.dispose(); excluded.forEach(m=>m.dispose());
  }
})()''')
print(result)
assert isinstance(result, dict) and result.get('pass'), result
