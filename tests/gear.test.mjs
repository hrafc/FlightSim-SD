import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {AIRCRAFT,loadAircraft,prepareAircraft,animateAircraft} from '../aircraft.js';
import {disposeJet} from '../traffic.js';
import {gearLabel,stepGear} from '../gear.js';
import {GEAR_PARTS} from '../gear-parts.js';

const paint=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(target,k)=>target[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>paint})};
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload())}};
globalThis.fetch=async path=>new Response(readFileSync(new URL('../'+path.split('?')[0],import.meta.url)));
const pos=new T.Vector3();
function lowest(node){
 let y=Infinity;
 node.traverseVisible(mesh=>{
  if(!mesh.isMesh)return;
  const g=mesh.geometry,idx=g.index.array;
  for(let i=0;i<idx.length;i++){
   pos.fromBufferAttribute(g.attributes.position,idx[i]).applyMatrix4(mesh.matrixWorld);
   y=Math.min(y,pos.y);
  }
 });
 return y;
}
function indexBag(meshes){
 const bag=new Map();
 for(const mesh of meshes){
  const g=mesh.geometry;
  if(!bag.has(g.attributes.position))bag.set(g.attributes.position,[]);
  const list=bag.get(g.attributes.position);
  for(let i=0;i<g.index.count;i+=3)list.push(g.index.array.slice(i,i+3).join(','));
 }
 for(const list of bag.values())list.sort();
 return bag;
}
function visibleMeshes(root){
 const out=[];root.traverseVisible(mesh=>{if(mesh.isMesh)out.push(mesh)});return out;
}
assert.deepEqual(new Set(Object.keys(GEAR_PARTS)),new Set(AIRCRAFT.map(x=>x.id)));
for(const a of AIRCRAFT){
 const source=await loadAircraft(T,a),jet=prepareAircraft(T,source,a);
 const p=jet.userData;
 const s={gear:false,gearProgress:0,flaps:0,speed:138,throttle:0};
 function setPose(v){
  s.gearProgress=v;animateAircraft(jet,a,s,0);jet.updateMatrixWorld(true);
 }
 setPose(0);
 assert.equal(gearLabel(s),'GEAR UP');
 assert(!p.gear.visible&&p.gearOff.visible&&!p.gearRig);
 s.gear=true;
 let clock=0,locks=0;
 while(s.gearProgress<1&&clock<7){
  if(stepGear(s,a,.01))locks++;
  clock+=.01;
 }
 assert.equal(locks,1);
 assert(clock>2.9&&clock<6);
 assert.equal(gearLabel(s),'GEAR DOWN');
 setPose(1);const down=lowest(p.gear);
 assert(Math.abs(down+a.gear)<.02);
 const original=indexBag(visibleMeshes(p.gear));
 setPose(.999999);
 const rig=p.gearRig.root;
 assert(!p.gear.visible&&!p.gearOff.visible&&rig.visible);
 assert.deepEqual(indexBag(visibleMeshes(rig)),original,a.id+' changed triangles');
 assert(Math.abs(lowest(rig)-down)<.00001);
 const legs=['mainR','mainL','nose'].map(name=>rig.getObjectByName(name));
 const start=legs.map(lowest);
 const heights=[];
 for(const v of [.86,.7,.54,.35,.15,.01]){
  setPose(v);
  const y=legs.map(lowest);heights.push(y);
  assert(y.every(Number.isFinite));
  assert(Math.abs(y[0]-y[1])<.15,a.id+' asymmetric '+y);
  if(a.id==='b2')assert(rig.getObjectByName('truckR').getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion())<1e-6);
 }
 for(let i=0;i<3;i++){
  const delta=heights.at(-1)[i]-start[i];
  assert(delta>.22*a.gear,a.id+' short travel '+delta);
  assert(heights[2][i]>start[i]+.025,a.id+' frozen midway');
  assert(heights[2][i]<heights.at(-1)[i]-.025,a.id+' early stow');
 }
 setPose(.413);const remembered=visibleMeshes(rig).map(m=>m.matrixWorld.clone());
 s.gear=false;stepGear(s,a,.2);setPose(s.gearProgress);
 assert(s.gearProgress<.413&&gearLabel(s).includes('↑'));
 s.gear=true;stepGear(s,a,.2);setPose(s.gearProgress);
 assert(Math.abs(s.gearProgress-.413)<1e-8&&gearLabel(s).includes('↓'));
 visibleMeshes(rig).forEach((m,i)=>assert(m.matrixWorld.elements.every((v,k)=>Math.abs(v-remembered[i].elements[k])<1e-6)));
 setPose(1);s.gear=false;
 for(let i=0;i<420;i++)if(stepGear(s,a,1/60))locks++;
 assert.equal(locks,2);assert.equal(s.gearProgress,0);
 setPose(0);assert(!rig.visible&&p.gearOff.visible&&!p.gear.visible);
 const originalGeo=p.gear.children[0].geometry;
 let freed=false;originalGeo.addEventListener('dispose',()=>{freed=true});
 disposeJet(jet);assert(!rig.parent&&!freed);
 console.log(a.short,clock.toFixed(2)+'s', 'nose and both mains passed');
}
