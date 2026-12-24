import {SITES,accessRoad,elevation} from './islands.js?v=1.18.0';

// All road coordinates are relative to the airfield. Mirror the centreline
// BEFORE assigning lanes so traffic drives on the right on every layout.
const LANE=2.08, CUT=9, GAP=8;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function line(points){
 let length=0;
 const pts=points.map(([x,z],i)=>{
  if(i)length+=Math.hypot(x-points[i-1][0],z-points[i-1][1]);
  return {x,z,d:length};
 });
 return {pts,length};
}
function sample(path,s,out){
 const p=path.pts;
 let l=0,h=p.length-1;
 while(h-l>1){const m=(l+h)>>1;if(p[m].d<s)l=m;else h=m}
 const a=p[l],b=p[h],k=clamp((s-a.d)/(b.d-a.d),0,1);
 out.x=a.x+(b.x-a.x)*k;out.z=a.z+(b.z-a.z)*k;
 return out;
}
function curve(edge,next){
 const a=edge.pts.at(-1),b=next.pts[0];
 const u=edge.end,v=next.start;
 const dot=u.x*v.x+u.z*v.z;
 const k=dot<-.9?LANE*4/3:dot>.9?CUT*.67:.5523*Math.hypot(b.x-a.x,b.z-a.z)/Math.SQRT2;
 const points=[];
 for(let i=0;i<=16;i++){
  const t=i/16,q=1-t,w=t*t*(3-2*t);
  const component=n=>a[n]*(1-w)+b[n]*w+3*k*q*t*(q*u[n]-t*v[n]);
  points.push([component('x'),component('z')]);
 }
 return {...line(points),limit:dot<-.9?2.9:dot>.9?Math.min(edge.limit,next.limit):5.6};
}

export function roadNetwork(map,models=16){
 const {type,east,south}=map;
 let seed=(map.seed^0xb21ea529)>>>0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const edges=[],nodes=[],cars=[];
 function node(x,z){
  const n={x:east*x,z:south*z,outs:[],busy:null,queue:new Set()};nodes.push(n);return n;
 }
 function lane(from,to,points,kind,limit){
  const p=points.map(([x,z],i)=>{
   const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
   const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
   return [x-LANE*(b[1]-a[1])/d,z+LANE*(b[0]-a[0])/d];
  });
  const dir=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);return {x:dx/d,z:dz/d}};
  const start=dir(p[0],p[1]),end=dir(p.at(-2),p.at(-1));
  p[0][0]+=CUT*start.x;p[0][1]+=CUT*start.z;
  p.at(-1)[0]-=CUT*end.x;p.at(-1)[1]-=CUT*end.z;
  const e={...line(p),from,to,start,end,kind,limit,drivers:new Set(),turns:new Map()};
  from.outs.push(e);edges.push(e);
 }
 function join(from,to,kind,limit,bends=[]){
  const path=[[from.x,from.z],...bends.map(([x,z])=>[x*east,z*south]),[to.x,to.z]];
  lane(from,to,path,kind,limit);lane(to,from,path.reverse(),kind,limit);
 }
 const sites=SITES[type];
 const exits=sites.map(([x,z])=>node(Math.sign(x)*690,z));
 // Two half circuits around the airport. The terrain shader uses 100 m corner radii.
 for(const side of [-1,1]){
  const bends=[];
  for(const sign of [-1,1])for(let i=0;i<=24;i++){
   const angle=(sign<0?i:24-i)*Math.PI/48;
   bends.push([sign*(590+100*Math.cos(angle)),side*(1330+100*Math.sin(angle))]);
  }
  join(exits[0],exits[1],'perimeter',21,bends);
 }
 sites.forEach(([cx,cz,y,size],i)=>{
  const at=(x,z)=>node(cx+size*x,cz+size*z);
  // Four rotated districts have the same three street offsets on each axis.
  const grid=[-10.63,-7.63,-4.63,0,4.63,7.63,10.63];
  const junctions=grid.map(x=>grid.map(z=>at(x,z)));
  for(const vertical of [false,true])for(let j=0;j<7;j++){
   const avenue=j===3,reach=avenue?14.97:13.69;
   const tip=d=>vertical?at(grid[j],d):at(d,grid[j]);
   const street=grid.map((_,k)=>vertical?junctions[j][k]:junctions[k][j]);
   for(const sign of [-1,1]){
    if(avenue&&!vertical&&sign===-Math.sign(cx)){
     const end=cx+sign*size*15.1,begin=-sign*690,steps=Math.ceil(Math.abs(end-begin)/6);
     const bends=[];
     for(let q=2;q<=steps;q++){
      const x=begin+(end-begin)*q/steps;bends.push([x,accessRoad(x,type)]);
     }
     join(exits[i],street[sign<0?0:6],'access',18,bends);
    }else{
     const end=tip(sign*reach);if(sign<0)street.unshift(end);else street.push(end);
    }
   }
   for(let j=1;j<street.length;j++)join(street[j-1],street[j],avenue?'avenue':'residential',avenue?13.5:9.75);
  }
 });
 for(const e of edges){
  for(const out of e.to.outs){
   if(e.to.outs.length>1&&out.to===e.from&&e.kind!=='perimeter')continue;
   if(e.kind==='perimeter'&&out.kind==='perimeter'&&e.end.z*out.start.z<0)continue;
   e.turns.set(out,curve(e,out));
  }
 }
 function choose(c){
  const paths=Array.from(c.edge.turns.keys());
  const ahead=paths.find(p=>p.start.x*c.edge.end.x+p.start.z*c.edge.end.z>.98);
  c.next=ahead&&rand()<.56?ahead:paths[Math.floor(rand()*paths.length)];
  c.turn=c.edge.turns.get(c.next);
 }
 function locate(c){
  const path=c.crossing?c.turn:c.edge;
  sample(path,c.s,c);
  const a=sample(path,c.s-1.2,before),b=sample(path,c.s+1.2,after);
  const d=Math.hypot(b.x-a.x,b.z-a.z);
  c.dx=(b.x-a.x)/d;c.dz=(b.z-a.z)/d;
 }
 const before={},after={};
 const spacing={residential:250,avenue:88,access:106,perimeter:160};
 for(const edge of edges){
  const count=Math.floor(edge.length/spacing[edge.kind]+rand());
  for(let i=0;i<count;i++){
   const s=(i+.28+.44*rand())*edge.length/count;
   const cruise=.82+.17*rand(),model=Math.floor(rand()*models);
   const car={edge,s,cruise,model,speed:Math.min(edge.limit*cruise,Math.sqrt(4+7*(edge.length-s))),crossing:false};
   edge.drivers.add(car);cars.push(car);choose(car);locate(car);
  }
 }
 function tick(dt){
  for(const c of cars){
   const {edge,s,next,turn}=c,n=edge.to;
   const left=edge.length-s;
   let maxStep=Infinity,goal=c.cruise*(c.crossing?turn.limit:edge.limit);
   if(!c.crossing){
    if(c.gate&&s>3.6){c.gate.busy=null;c.gate=null}
    let gap=Infinity;
    for(const lead of edge.drivers)if(lead!==c&&lead.s>s)gap=Math.min(gap,lead.s-s);
    maxStep=Math.max(0,gap-6.65);if(gap<50)goal=Math.min(goal,Math.max(0,(gap-GAP)/1.3));
    if(left<69){
     goal=Math.min(goal,Math.sqrt(turn.limit**2+6*left));
     // Reserve one movement per junction. Wait outside if the far lane is full.
     if(left<25&&gap===Infinity&&n.busy!==c){
      let clear=true;
      for(const other of next.drivers)if(other.s<GAP+4){clear=false;break}
      if(clear&&left<12)n.queue.add(c);else n.queue.delete(c);
      if(!n.busy&&clear&&n.queue.values().next().value===c&&left<7){
       n.busy=c;n.queue.delete(c);
      }
     }
     if(n.busy!==c&&left<25&&(n.busy||n.queue.values().next().value!==c))
      goal=Math.min(goal,Math.sqrt(8*Math.max(0,left-.7)));
    }
   }
   const old=c.speed;
   c.speed+=clamp(goal-c.speed,-5.7*dt,2.7*dt);
   c.braking=c.speed<old-.4*dt||c.speed<.7;
   c.s+=Math.min(maxStep,c.speed*dt);
   if(c.crossing){
    if(c.s>=turn.length){
     c.s-=turn.length;c.crossing=false;c.gate=n;c.edge=next;next.drivers.add(c);choose(c);
    }
   }else if(c.s>=edge.length){
    if(n.busy===c){edge.drivers.delete(c);c.s-=edge.length;c.crossing=true}
    else{c.s=edge.length;c.speed=0}
   }
   locate(c);
  }
 }
 function ground(x,z){
  const X=x*east,Z=z*south,[cx,cz,y,size]=sites[X>0?1:0];
  const dx=Math.abs(X-cx),dz=Math.abs(Z-cz);
  if(Math.max(dx,dz)<15.1*size)return y+(Math.min(dx,dz)<size*1.14 ? .065 : .128-.00135*size);
  return elevation(type,X,Z)+.015;
 }
 return {nodes,edges,cars,ground,tick};
}

// At flying distances a car occupies only a few pixels. Batch silhouettes,
// windows and tyres in a single draw call, keeping actual dimensions and paint.
function distanceBody(T){
 const positions=[],colors=[];
 const quad=(a,b,c,d,brightness)=>{
  for(const p of [a,b,c,c,d,a]){positions.push(...p);colors.push(brightness,brightness,brightness)}
 };
 // Cross sections follow the bumpers, wheel arches, glass and roof.
 const sections=[[-.50,.42,.46],[-.44,.50,.53],[-.295,.49,.59],[-.135,.394,.965],
  [.185,.394,1],[.346,.487,.60],[.453,.488,.57],[.5,.406,.486]];
 let last;
 for(const [z,w,h] of sections){
  const ring=[[-w*.94,.158,z],[-Math.max(.45,w),Math.min(.57,h),z],
              [-w*.94,h,z],[w*.94,h,z],[Math.max(.45,w),Math.min(.57,h),z],[w*.94,.158,z]];
  if(last){
   for(let j=0;j<5;j++){
    const glass=(j===1||j===3||j===2&&z!==.185)&&z>=-.135&&z<=.346;
    quad(last[j],last[j+1],ring[j+1],ring[j],glass ? .105 : 1);
   }
  }else quad(ring[0],ring[5],ring[4],ring[1],.75);
  last=ring;
 }
 quad(last[0],last[1],last[4],last[5],.8);
 for(const side of [-1,1])for(const end of [-1,1]){
  const wheel=(r,i)=>[side*r,.198+Math.sin(i*Math.PI/4)*.198,end*.307+Math.cos(i*Math.PI/4)*.071];
  for(let i=0;i<8;i++){
   quad(wheel(.41,i),wheel(.515,i),wheel(.515,i+1),wheel(.41,i+1),.035);
   const p=[.516*side,.198,end*.307];
   quad(p,wheel(.515,i),wheel(.515,i+1),p,.094);
  }
 }
 const geo=new T.BufferGeometry();
 for(const [key,data] of Object.entries({position:positions,color:colors}))geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
 geo.computeVertexNormals();
 return geo;
}
function pool(T,root,name,geometry,material,capacity){
 const mesh=new T.InstancedMesh(geometry,material,capacity);
 mesh.count=0;mesh.name=name;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 root.add(mesh);return mesh;
}

// Lens centres on the source bodies, measured from the road contact plane.
// Each triple gives lateral, vertical and longitudinal displacement in metres.
const lenses=[
 [[.53,.66,1.58],[.62,.76,1.71]],[[.57,.68,2.18],[.59,.78,2.25]],
 [[.57,.73,2.05],[.6,.93,2.1]],[[.69,.55,2.47],[.78,1,2.45]],
 [[.58,.74,1.96],[.68,.94,1.88]],[[.69,.71,2.77],[.82,1.1,2.78]],
 [[.58,.74,2.3],[.66,.76,2.38]],[[.57,.6,1.84],[.64,.56,2.12]],
 [[.72,.71,2.46],[.83,1.07,2.48]],[[.56,.74,2.31],[.67,.76,2.39]],
 ...Array(5).fill([[.62,.73,2.15],[.65,.88,2.05]]),[[.62,.73,2.28],[.64,.89,2.27]]
];
export function makeRoadTraffic(T,g,models,u){
 const root=new T.Group();root.name='Road traffic';g.add(root);
 const dummy=new T.Object3D(),color=new T.Color(),groups=[];
 function batch(...args){const m=pool(T,root,...args);groups.push(m);return m}
 const options=models.children.map(m=>{
  const dims=m.geometry.boundingBox.getSize(new T.Vector3());
  const paint=new T.Color().setRGB(...m.userData.paint.map(v=>v/255),T.SRGBColorSpace);
  const mesh=batch(m.name,m.geometry,m.material,54);mesh.receiveShadow=true;
  return {dims,paint,mesh};
 });
 const max=1152;
 const distant=batch('Distant traffic',distanceBody(T),new T.MeshStandardMaterial({vertexColors:true,roughness:.7,side:T.DoubleSide}),max);
 const bulbs=new T.BoxGeometry(.232,.105,.087);
 const lamps=batch('Running lamps',bulbs,new T.MeshBasicMaterial({toneMapped:false}),max*4);
 const soft=document.createElement('canvas');soft.width=soft.height=64;
 const ctx=soft.getContext('2d'),glow=ctx.createRadialGradient(32,32,0,32,32,32);
 for(const [r,a] of [[0,1],[.55,.91],[.75,.65],[1,0]])glow.addColorStop(r,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
 const map=new T.CanvasTexture(soft),flat=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const shadow=batch('Tyre shadows',flat,new T.MeshBasicMaterial({map,color:0x030409,depthWrite:false,transparent:true,opacity:.74}),max);
 const beam=batch('Dipped beams',flat,new T.MeshBasicMaterial({map,color:0xffebbd,depthWrite:false,transparent:true,blending:T.AdditiveBlending}),max);
 const visible=[];
 function place(mesh,x,y,z,w,h,d,tint){
  const i=mesh.count++;
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
  mesh.setMatrixAt(i,dummy.matrix);
  if(tint)mesh.setColorAt(i,tint);
 }
 function update(active,x,y,z,time,graphics){
  const low=graphics==='Low',medium=graphics==='Medium';
  const far=low?1720:medium?2550:3380,detail=low?168:medium?269:380;
  const night=clamp(1.13-1.21*u.day.value,0,1);
  beam.material.opacity=.6*night;
  visible.length=0;
  for(const m of groups)m.count=0;
  for(const island of active.values()){
   const a=island.a;
   if(!island.group.visible||Math.hypot(a.x-x,a.z-z)>far+4650||y>far+120){
    island.roadTime=time;continue;
   }
   const network=island.roads??=roadNetwork(a.map,options.length);
   let dt=clamp(time-(island.roadTime??time),0,.25);
   island.roadTime=time;
   while(dt>0){const step=Math.min(.05,dt);network.tick(step);dt-=step}
   for(const c of network.cars){
    const X=a.x+c.x,Z=a.z+c.z;
    const dist=(x-X)**2+(z-Z)**2;
    if(dist>far*far)continue;
    const Y=network.ground(c.x,c.z);
    const d2=dist+(y-Y)**2;
    if(d2>far*far)continue;
    c.X=X;c.Z=Z;c.Y=Y;c.d2=d2;c.ground=network.ground;visible.push(c);
   }
  }
  visible.sort((a,b)=>a.d2-b.d2);
  for(let i=0;i<Math.min(max,visible.length);i++){
   const c=visible[i],{X,Y,Z,dx,dz,d2}=c;
   const {mesh,dims,paint}=options[c.model],{x:w,y:h,z:l}=dims;
   const close=i<(low?14:medium?30:54)&&d2<detail*detail;
   const height=q=>c.ground(c.x+dx*q,c.z+dz*q);
   const slope=(height(1.6)-height(-1.6))/3.2;
   dummy.rotation.set(Math.atan(slope),Math.atan2(-dx,-dz),0,'YXZ');
   if(close)place(mesh,X,Y,Z,1,1,1);
   else place(distant,X,Y,Z,w,h,l,paint);
   if(d2<1800*1800)place(shadow,X,Y+.055,Z,w*1.6,1,l*1.39);
   if(night>.08&&d2<880*880){
    place(beam,X+dx*5.6,height(5.6)+.102,Z+dz*5.6,5.2,1,9.2);
   }
   if(night>.04||c.braking){
    const size=clamp(Math.sqrt(d2)/114,1,6.1);
    for(const dir of [-1,1]){
     if(dir>0&&night<=.04)continue;
     const [offset,level,reach]=lenses[c.model][dir>0?0:1];
     const lamp=dir>0 ? .66+night*5 : c.braking?3.5:.38+night*1.55;
     if(dir>0)color.setRGB(lamp,lamp*.92,lamp*.72);else color.setRGB(lamp,.018,.008);
     for(const side of [-1,1]){
      const q=dir*(close?reach:l*.502),r=side*(close?offset:w*.318);
      place(lamps,X+dx*q-dz*r,Y+(close?level:h*.44)+q*slope,Z+dz*q+dx*r,size,size,size,color);
     }
    }
   }
  }
  for(const m of groups){
   m.visible=m.count>0;
   if(!m.visible)continue;
   m.instanceMatrix.needsUpdate=true;
   if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }
 }
 return {root,update,visible};
}
