import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {newTraffic,moveTraffic,trafficTag,disposeJet} from '../traffic.js';
import {AIRCRAFT} from '../aircraft.js';
import {airportAt,terrainHeight,REGIONS} from '../world.js';
const scene=new T.Scene(),s={pos:new T.Vector3(),airborne:true,heading:0};
const animate=(m,a,b)=>{assert(!b.gear);assert.equal(a.id,m.name)};
const fleet=newTraffic(scene,AIRCRAFT,a=>Object.assign(new T.Group(),{name:a.id}),animate,s);
assert.equal(fleet.length,16);
assert.deepEqual(new Set(fleet.map(p=>p.type.id)),new Set(AIRCRAFT.map(a=>a.id)));
const cam=new T.PerspectiveCamera(65,1,.1,90000);
const hud={style:{},classList:{toggle(){}}};
for(const region of REGIONS){
 const a=airportAt(...region.grid);s.pos.set(a.x,region.alt,a.z+1930);
 for(let i=0;i<120;i++){
  s.pos.z-=16;
  moveTraffic(fleet,s,.1,i*.1,terrainHeight,animate);
  if(!i)assert.equal(new Set(fleet.map(p=>[p.position.x,p.position.z].join(','))).size,16);
  cam.position.copy(s.pos);
  for(const p of fleet){
   const {x,y,z}=p.position;
   assert(y>terrainHeight(x,z)+200);
   assert(Math.hypot(s.pos.x-x,s.pos.z-z)<5700);
   assert(Number.isFinite(p.model.rotation.x));
   trafficTag(hud,cam,p,s);assert(hud.textContent.includes(p.type.short.toUpperCase()));
  }
 }
}
trafficTag(hud,cam,null,s);assert(hud.hidden);
fleet.forEach(p=>disposeJet(p.model));assert.equal(scene.children.length,0);
console.log('All 16 traffic types, terrain clearance, tracking and cleanup across six regions passed.');
