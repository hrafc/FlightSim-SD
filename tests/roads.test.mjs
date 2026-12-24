import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {roadNetwork} from '../roads.js';
import {SITES,accessRoad,elevation} from '../islands.js?v=1.18.0';
const b=readFileSync(new URL('../assets/motorpool.glb',import.meta.url));
const glb=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
assert.equal(glb.nodes.length,16);
assert.equal(new Set(glb.nodes.map(n=>n.extras.source)).size,2);
for(const node of glb.nodes){
 const prim=glb.meshes[node.mesh].primitives[0];
 const {min,max}=glb.accessors[prim.attributes.POSITION];
 assert(Math.abs(min[1])<.001);
 assert(max[0]-min[0]<2.5&&max[2]-min[2]>3.5&&max[2]-min[2]<6);
}
for(let type=0;type<SITES.length;type++)for(const east of [1,-1])for(const south of [1,-1]){
 const layout={type,east,south,seed:1234*type+east+south};
 const {nodes,edges,cars,tick,ground}=roadNetwork(layout);
 const kinds=new Set(edges.map(e=>e.kind));
 assert.deepEqual(kinds,new Set(['avenue','residential','perimeter','access']));
 assert.equal(new Set(cars.map(c=>c.model)).size,16);
 assert(cars.length>=180);
 // Both towns, every street end and both perimeter junctions are connected.
 const reached=new Set([nodes[0]]);
 for(const n of reached)for(const e of n.outs)reached.add(e.to);
 assert.equal(reached.size,nodes.length);
 for(const e of edges){
  assert(e.length>25&&e.turns.size>0);
  for(const [next,p] of e.turns){
   const start=e.pts.at(-1),end=next.pts[0];
   assert(Math.hypot(start.x-p.pts[0].x,start.z-p.pts[0].z)<.001);
   assert(Math.hypot(end.x-p.pts.at(-1).x,end.z-p.pts.at(-1).z)<.001);
  }
  for(const point of e.pts){
   const x=point.x*east,z=point.z*south,X=Math.abs(x),Z=Math.abs(z);
   const [cx,cz,y,size]=SITES[type][x>0?1:0];
   const level=ground(point.x,point.z);
   assert(level>0&&Math.abs(level-elevation(type,x,z))<.2);
   if(e.kind==='perimeter'){
    assert(Math.abs(Math.hypot(Math.max(0,X-590),Math.max(0,Z-1330))-100)<2.13);
   }else if(e.kind==='access'&&X<Math.abs(cx)-size*15.1){
    const slope=accessRoad(x+.5,type)-accessRoad(x-.5,type);
    assert(Math.abs(z-accessRoad(x,type))/Math.hypot(1,slope)<2.48);
   }else{
    assert(Math.abs(level-y)<.15);
    const gap=Math.min(...[0,4.63,7.63,10.63].flatMap(k=>[Math.abs(Math.abs(x-cx)-size*k),Math.abs(Math.abs(z-cz)-size*k)]));
    assert(gap<2.1);
   }
  }
 }
 const first=cars.map(c=>[c.x,c.z]);tick(0);
 assert.deepEqual(first,cars.map(c=>[c.x,c.z]));
 let turns=0,waiting=0;
 for(let i=0;i<(east===south&&east>0?900:35);i++){
  tick(.05);
  for(const c of cars){
   if(c.crossing){assert(c.edge.to.busy===c);turns++}
   if(c.speed<.5)waiting++;
   assert(Math.abs(Math.hypot(c.dx,c.dz)-1)<1e-5);
   assert(c.speed>=0&&c.speed<22);
   assert(Math.hypot(c.x-c.X0,c.z-c.Z0)<=1.11||i===0);
   c.X0=c.x;c.Z0=c.z;
  }
 }
 if(east===south&&east>0)assert(turns>100&&waiting>0);
 assert(cars.filter(c=>c.speed>1).length>cars.length*.6);
}
console.log('16 road vehicles, 6 regions × 4 orientations, road surfaces, both cities, turns, queues and continuous motion passed.');
