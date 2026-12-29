# browser-harness < tests/crowd3d.browser.py   (needs the local server; about 35 s)
# The desktop pedestrians in the live city, in the rain: the new pack is in use, nobody's pose is broken or snaps, planted shoes do not slide,
# seated people are on their seats, umbrellas are up, and nobody stands on the road.
import json, os, time
URL = os.environ.get('URL', 'http://localhost:8000/')
tab = new_tab('about:blank'); activate_tab(tab if isinstance(tab, str) else tab.get('targetId', tab))
cdp('Emulation.setDeviceMetricsOverride', width=1440, height=900, deviceScaleFactor=1, mobile=False)
cdp('Network.enable'); cdp('Network.clearBrowserCache'); cdp('Network.setBypassServiceWorker', bypass=True)
goto_url(URL + '?qa=1&nosw=1&weather=rain')
for _ in range(120):
    if js("!!document.body?.classList.contains('world-settled')"): break
    time.sleep(.5)
else: raise AssertionError('the city did not settle')
time.sleep(1)
js("document.querySelector('#intro')?.dispatchEvent(new Event('cancel',{cancelable:true}))")
js("(async()=>{const s=await import('/js/scroll.js'),c=await import('/js/content.js'),L=await import('/js/world/layout.js');const n=c.stops.length,m=s.stopMarks(L.routePoints(n));scrollTo({top:s.scrollYForStop(12,n,document.documentElement.scrollHeight,innerHeight,m),behavior:'instant'})})()")
time.sleep(6)
js(r'''(async()=>{
 const {B,COUNT}=await import('/js/world/crowd-rig.js'),{ROW,AT}=await import('/js/world/crowd-mesh.js'),L=await import('/js/world/layout.js'),{stops}=await import('/js/content.js'),T=await import('three');
 const d=__npcDiagnostics,check=(ok,m)=>{if(!ok)throw Error(m)};check(d?.crowd,'the earlier walkers are on screen: the new pack did not load');
 const D=d.crowd.data,curve=L.routeCurve(T,L.routePoints(stops.length)),line=Array.from({length:3000},(_,i)=>curve.getPoint(i/2999));
 const joint=(row,model,b)=>{const o=row*ROW*4,k=o+(b-1)*8,[x,y,z,w]=D.subarray(k,k+4),p=d.pack.people[model].body.p.subarray(3*b,3*b+3),a=o+AT; // skinning transform applied to the bind position, then the body's place
  const tx=2*(y*p[2]-z*p[1]),ty=2*(z*p[0]-x*p[2]),tz=2*(x*p[1]-y*p[0]),X=(p[0]+w*tx+y*tz-z*ty+D[k+4])*D[a+4],Y=(p[1]+w*ty+z*tx-x*tz+D[k+5])*D[a+5],Z=(p[2]+w*tz+x*ty-y*tx+D[k+6])*D[a+4],s=Math.sin(D[a+3]),c=Math.cos(D[a+3]);
  return [X*c+Z*s+D[a],Y+D[a+1],Z*c-X*s+D[a+2]]};
 const last=new Map(),slides=[],seats=[],P=ROW*4;let bodies=0,broken=0,umbrellas=0,past=null,rows=new Map(),snap={speed:0}; // snap: the fastest any bone turned between two frames, degrees a second
 for(let f=0,then=performance.now();f<420;f++){
  const now=await new Promise(requestAnimationFrame),dt=(now-then)/1000;then=now;const seen=d.snapshot().filter(n=>n.visibility.rendered);bodies=Math.max(bodies,seen.length);umbrellas=Math.max(umbrellas,d.props.counts().umbrella);
  if(past&&dt>.004&&dt<.05)for(const n of seen)if(rows.get(n.id)===n.poolSlot&&n.distanceMeters<120)for(let b=0;b<COUNT-1;b++){const o=n.poolSlot*P+8*b,turn=Math.acos(Math.min(1,Math.abs(D[o]*past[o]+D[o+1]*past[o+1]+D[o+2]*past[o+2]+D[o+3]*past[o+3])))*114.59;if(turn>14&&turn/dt>snap.speed)snap={speed:Math.round(turn/dt),turn:Math.round(turn),id:n.id,bone:b+1,act:n.act?.type,posture:n.motion.posture};}
  past=D.slice();rows=new Map(seen.map(n=>[n.id,n.poolSlot]));
  for(const n of seen){const row=n.poolSlot,m=d.cast[n.id].model;
   if(f%40===0)for(let i=row*ROW*4;i<row*ROW*4+AT+16;i++)if(!Number.isFinite(D[i])){broken++;break;}
   if(n.act?.type==='sit'&&f===120)seats.push(joint(row,m,B.pelvis)[1]-n.position.y-n.act.seat);
   if(n.act||n.distanceMeters>110||n.motion.walk<1||dt>.05){last.delete(n.id);continue;}
   for(const [k,b] of [[0,B.toe_l],[1,B.toe_r]]){const p=joint(row,m,b),key=n.id*2+k,old=last.get(key),h=p[1]-n.position.y;if(old&&h<.022&&old.h<.022)slides.push(Math.hypot(p[0]-old.p[0],p[2]-old.p[2])/dt);last.set(key,{p,h});}
  }}
 slides.sort((a,b)=>a-b);const at=q=>+slides[Math.floor(q*(slides.length-1))].toFixed(3);
 const stray=d.acts.map((a,i)=>a?i:-1).filter(i=>i>=1000).filter(i=>{const r=__qaPedestrians.people.route;return line.some(p=>Math.hypot(p.x-r.x[i],p.z-r.z[i])<L.ROAD.half)});
 check(bodies>60,'too few people: '+bodies);check(!broken,'broken poses: '+broken);check(slides.length>400,'too few footfalls: '+slides.length);
 check(snap.speed<2200,'a limb snaps from one pose to another (captured motion stays under 1400 degrees a second): '+JSON.stringify(snap));
 check(at(.5)<.12&&at(.9)<.6,`planted shoes slide: median ${at(.5)} m/s, p90 ${at(.9)}`);
 check(seats.length&&seats.every(h=>h>.05&&h<.2),'seated hips off the seat: '+seats.map(h=>h.toFixed(2)));check(umbrellas>10,'umbrellas in the rain: '+umbrellas);check(!stray.length,'standing on the road: '+stray); // people 996-999 talk on the plaza above the tunnel, over the road
 return {pass:true,bodies,footfalls:slides.length,slideMedian:at(.5),slideP90:at(.9),fastestTurn:snap.speed,seated:seats.length,umbrellas,standing:d.acts.filter(Boolean).length};
})().then(r=>window.__crowdTest=r,e=>window.__crowdTest={pass:false,error:String(e)});0''')
for _ in range(80):
    result = js('window.__crowdTest||null')
    if result: break
    time.sleep(.5)
assert result and result.get('pass'), result
print(result)
