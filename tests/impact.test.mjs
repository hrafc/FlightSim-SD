import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {AIRCRAFT,loadAircraft,prepareAircraft,animateAircraft} from '../aircraft.js';
import {impactType,contactPoint,createImpact,shotDuration,movieTime} from '../impact.js';
import {groundAt,fleetPositions} from '../world.js';
import {disposeJet} from '../traffic.js';
const brush=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(target,k)=>target[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>brush})};
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload())}};
globalThis.fetch=async path=>new Response(readFileSync(new URL('../'+path.split('?')[0],import.meta.url)));
const V=T.Vector3,cp=fleetPositions(0),ground=(x,z)=>groundAt(x,z,cp);
const sea={day:{value:1},storm:{value:0},impact:{value:new T.Vector4()},impactPath:{value:new T.Vector4()}};
assert.equal(impactType(ground(8500,5400),false),'deck');
assert.equal(impactType(ground(8500,5700),false),'water');
assert.equal(impactType(ground(0,0),false),'pavement');
assert.equal(impactType(ground(8500,5700),true),'air');
assert.equal(impactType({deck:false,y:.07},false),'land');
assert(Math.abs(contactPoint({pos:new V(10,-6,0)},new V(0,14,0),()=>({y:0}),2).x-6)<.011);
for(let t=-1.24;t<=shotDuration;t+=.01)assert(movieTime(t)<movieTime(t+.01));
const scene=new T.Scene(),cam=new T.PerspectiveCamera(66,16/9,.8,90000);
for(const a of AIRCRAFT){
 const source=await loadAircraft(T,a),plane=prepareAircraft(T,source,a);
 scene.add(plane);
 const count=()=>{let n=0;plane.traverseVisible(o=>{if(o.isMesh)n+=o.geometry.index.count});return n};
 for(const [kind,x,z,ang] of [['land',16242.51,3202.39,.03],['water',8500,4740,-.66],['deck',8490,5400,-.1],['air',8500,4740,0]]){
  const pos=new V(x,kind==='air'?2500:ground(x,z).y+a.gear,z);
  const attitude=new T.Quaternion().setFromEuler(new T.Euler(ang,-1.571,.25,'YXZ'));
  const s={pos,gamma:ang,attitude,heading:1.571,speed:276,throttle:0,fuel:100,gear:kind==='deck',flaps:0};
  plane.visible=true;plane.position.copy(pos);plane.quaternion.copy(attitude);animateAircraft(plane,a,s,0);
  const indices=count(),history=[{p:pos.clone().add(new V(-12,10,0)),time:0,q:attitude.clone()}];
  if(kind==='water')plane.visible=false; // cockpit
  const shot=createImpact(T,{scene,plane,a,s,ground,history,sea,atlas:null,biome:1,low:kind==='deck',seed:123456,reason:kind==='air'?'Arcade combat damage':'Ground impact'});
  assert.equal(shot.kind,kind);assert(!plane.visible);assert(shot.parts.length>=6);
  assert.equal(shot.parts.reduce((n,b)=>n+b.root.children.reduce((sum,m)=>sum+m.geometry.index.count,0),0),indices);

  for(const time of [-.04,0,.7,1.87,2.1,3.8,shotDuration]){
   const t=shot.draw(cam,time);
   assert(cam.position.toArray().every(Number.isFinite));
   assert(cam.position.y>ground(cam.position.x,cam.position.z).y);
   const target=shot.point.clone().project(cam);
   if(time<2.1)assert(Math.abs(target.x)<1&&Math.abs(target.y)<1);
   const position=shot.parts.map(b=>b.root.position.clone());
   shot.draw(cam,time,true);
   shot.parts.forEach((b,i)=>assert(b.root.position.equals(position[i])));
   assert.equal(sea.impactPath.value.w,kind==='water'?1:kind==='air'?0:-1);
  }
  if(kind==='water')assert(shot.parts.some(b=>b.root.position.y<0));
  shot.dispose();assert.equal(sea.impactPath.value.w,0);assert.deepEqual(scene.children,[plane]);
  plane.visible=true;assert.equal(count(),indices);
 }
 if(a.id==='gripen'){
  const pos=new V(8500,21+a.gear,5233);
  const s={pos,gamma:0,heading:0,attitude:new T.Quaternion(),airborne:false,fuel:100,speed:45};
  const shot=createImpact(T,{scene,plane,a,s,ground,history:[],sea,atlas:null,seed:42,reason:'Runway excursion'});
  assert.equal(shot.kind,'water');assert(shot.drop>2&&shot.drop<2.1);
  assert(shot.point.z<5150&&shot.point.y===0);
  shot.draw(cam,-shot.drop);
  const p=shot.parts[0];assert(p.root.position.distanceTo(pos.clone().add(p.pivot))<.001);
  shot.draw(cam,0);assert(p.root.position.y<5);shot.dispose();
 }
 if(a.id==='f22'){
  // Controlled, level surfaces isolate aircraft attitude from terrain slope.
  function sim(bank,gamma,wet,speed=208,fuel=100){
   const y=wet?0:54,pos=new V(0,y+a.gear,0);
   const attitude=new T.Quaternion().setFromEuler(new T.Euler(gamma,0,bank,'YXZ'));
   const state={pos,gamma,heading:0,attitude,airborne:true,fuel,speed,throttle:0,gear:false,gearProgress:0,flaps:0};
   plane.visible=true;plane.position.copy(pos);plane.quaternion.copy(attitude);animateAircraft(plane,a,state,0);
   const v=new V(0,0,-1).applyQuaternion(attitude);
   const history=Array.from({length:40},(_,i)=>({time:i/60,p:pos.clone().addScaledVector(v,speed*(i-40)/60),q:attitude.clone()}));
   const previous=history.map(k=>[k.p.toArray(),k.q.toArray()]);
   const shot=createImpact(T,{scene,plane,a,s:state,ground:()=>({y}),history,sea,atlas:null,seed:9856,reason:'Ground impact'});
   assert.deepEqual(history.map(k=>[k.p.toArray(),k.q.toArray()]),previous);
   shot.draw(cam,0);
   const minY=Math.min(...shot.parts.flatMap(b=>b.hull.map(pt=>pt.clone().applyQuaternion(b.root.quaternion).add(b.root.position).y)));
   assert(Math.abs(minY-y)<.003,'first contact uses the aircraft skin');
   assert(shot.parts.some(b=>b.release<.002)&&shot.parts.some(b=>b.release>.012));
   shot.draw(cam,1.67);
   const replay=shot.parts.map(b=>[b.root.position.toArray(),b.root.quaternion.toArray()]);
   shot.draw(cam,shotDuration);shot.draw(cam,-.33);shot.draw(cam,1.67,true);
   assert.deepEqual(shot.parts.map(b=>[b.root.position.toArray(),b.root.quaternion.toArray()]),replay);
   for(const cue of shot.cues)assert(cue.at>0&&cue.at<shotDuration);
   const travel=Math.max(...shot.parts.map(b=>b.path[96].p.distanceTo(b.path[0].p)));
   const result={travel,x:shot.point.x,skips:shot.parts.filter(b=>b.skip).length,
    scuffs:shot.parts.reduce((n,b)=>n+b.scuffs.length,0)};
   shot.dispose();
   return result;
  }
  const left=sim(1.05,-.10,true),right=sim(-1.05,-.10,true),steep=sim(.01,-1.23,true);
  assert(left.x<-2&&right.x>2,'opposite banks should swap first contact');
  assert(left.skips>0&&right.skips>0&&steep.skips===0);
  assert(steep.travel<left.travel);
  const slow=sim(.22,-.15,false,42,0),fast=sim(.22,-.15,false,330);
  assert(fast.travel>slow.travel);
  assert(fast.scuffs>0);
  console.log('F-22 skin contact, bank reversal, water skips, steep dive, skid, speed response and replay passed');
 }
 disposeJet(plane);
 console.log(a.id,'land, water, carrier, airborne loss and deterministic replay passed');
}
