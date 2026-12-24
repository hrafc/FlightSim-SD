import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {AIRCRAFT,loadAircraft,prepareAircraft,animateAircraft} from '../aircraft.js';
import {createHangar} from '../hangar.js';
import {disposeJet} from '../traffic.js';

// Use the same meshes as the live menu. Only canvas painting and image
// decoding need browser substitutes for this geometry test.
const paint=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(target,k)=>target[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>paint})};
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload())}};
globalThis.fetch=async path=>new Response(readFileSync(new URL('../'+path.split('?')[0],import.meta.url)));
const scene=new T.Scene(),bay=createHangar(T,scene),cam=new T.PerspectiveCamera(36,16/9,.1,215);
const floor=scene.getObjectByName('Sealed concrete');
assert(floor);
for(const a of AIRCRAFT){
 const source=await loadAircraft(T,a),jet=prepareAircraft(T,source,a);
 jet.position.y=a.gear;animateAircraft(jet,a,{gear:true,flaps:0,speed:0,throttle:0},0);
 scene.add(jet);bay.setPlane(jet,a);
 const tyres=floor.material.uniforms.wheels.value,y=[100,100,100],p=new T.Vector3(),skin=[];
 jet.traverseVisible(o=>{
  if(!o.isMesh)return;
  const attr=o.geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
   p.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
   if(i%13===0)skin.push(p.clone());
   if(p.y>1)continue;
   let j=p.z<-.075*a.len&&Math.abs(p.x)<a.span*.11?0:p.x<0?1:2;
   y[j]=Math.min(y[j],p.y);
   if(p.y<.015)assert(Math.hypot((p.x-tyres[j].x)/tyres[j].z,(p.z-tyres[j].y)/tyres[j].w)<2.1);
  }
 });
 assert(y.every(h=>Math.abs(h)<.021),a.id+' gear clearance '+y);
 for(let i=0;i<36;i++){
  const angle=i*Math.PI/18,pitch=[.03,.115,.398][i%3];
  for(const clean of [false,true]){
   bay.frame(cam,a,angle,pitch,1,clean);cam.updateMatrixWorld();
   assert(cam.position.y<9*bay.room.scale.x);
   assert(Math.hypot(cam.position.x,cam.position.z)<19*bay.room.scale.x);
   const proj=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   let min=2,max=-2,top=-2,bottom=2;
   for(const v of skin){
    p.copy(v).applyMatrix4(proj);
    min=Math.min(min,p.x);max=Math.max(max,p.x);top=Math.max(top,p.y);bottom=Math.min(bottom,p.y);
   }
   assert(min>(clean?-1:-.39)&&max<1.002&&top<1&&bottom>-1,a.id+' clipped '+[i,clean,min,max,top,bottom]);
  }
 }
 console.log(a.id,'three wheel groups grounded, 72 orbit and inspection views checked.');
 disposeJet(jet);
}
