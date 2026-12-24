import {spatialEffects} from './wreckage.js?v=1.18.0';
// One short, deterministic 3D scene per loss. Distances are in metres.
// The fragment tracks and particle emission events are built only once.
// Scrubbing and replay never run the flight/reward code a second time.
const sat=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>sat(x)**2*(3-2*sat(x));
const TAU=Math.PI*2, STEP=1/60, LAST=5.6;
const randStream=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
// Quarter speed at contact, ramping to normal speed over one second.
export function movieTime(t){
 if(t<0)return t*.45;
 const ramp=sat(t-1.1);
 return t*.25+.75*(Math.max(0,t-1.1)-ramp*(1-ramp*.5));
}
export const shotDuration=LAST+1.2;
export function impactType(hit,airKill){
 return airKill?'air':hit.deck?'deck':hit.runway||hit.taxi?'pavement':hit.y<=0?'water':'land';
}
function normalAt(V,floor,p){
 return new V(floor(p.x-1,p.z)-floor(p.x+1,p.z),2,floor(p.x,p.z-1)-floor(p.x,p.z+1)).normalize();
}
// Find contact inside the last physics step, including fast dives on steep relief.
export function contactPoint(s,prev,ground,clearance){
 const p=s.pos.clone();
 if(prev&&prev.y>ground(prev.x,prev.z).y+clearance&&p.y<=ground(p.x,p.z).y+clearance){
  let lo=0,hi=1;
  for(let i=0;i<10;i++){
   const k=(lo+hi)*.5;
   p.lerpVectors(prev,s.pos,k);
   if(p.y>ground(p.x,p.z).y+clearance)lo=k;else hi=k;
  }
  p.lerpVectors(prev,s.pos,hi);
 }
 p.y=ground(p.x,p.z).y;return p;
}
// Split indexed material batches along the fuselage, wings, fins and nose.
// Reuse the original UVs, actual hinged pose, paint, glazing and nozzle deformation.
export function breakAirframe(T,plane,a){
 const parts=Array.from({length:10},(_,i)=>({i,root:new T.Group(),box:new T.Box3()}));
 const V=T.Vector3,p=new V(),mid=new V(),m=new T.Matrix4(),owned=[];
 const visible=plane.visible;
 plane.visible=true;plane.updateMatrixWorld(true);
 const inv=plane.matrixWorld.clone().invert();
 const flames=plane.userData.flames,lit=flames.map(x=>x.visible);
 for(const f of flames)f.visible=false;
 plane.traverseVisible(o=>{
  if(!o.isMesh||!o.geometry.index)return;
  m.multiplyMatrices(inv,o.matrixWorld);
  const g=o.geometry,idx=g.index.array,xyz=g.attributes.position;
  const bins=parts.map(()=>[]);
  for(let k=0;k<idx.length;k+=3){
   mid.set(0,0,0);
   for(let j=k;j<k+3;j++)mid.add(p.fromBufferAttribute(xyz,idx[j]));
   mid.multiplyScalar(1/3).applyMatrix4(m);
   const x=mid.x/a.span,z=mid.z/a.len,w=Math.abs(x),side=x>0?1:0;
   const i=w>.318?6+side:w>.117&&z<.308?2+side:z>.29&&w>.048?4+side:
      z<-.215?1:z>.24?8:mid.y>a.gear*.6&&z>.035?9:0;
   bins[i].push(idx[k],idx[k+1],idx[k+2]);parts[i].box.expandByPoint(mid);
  }
  for(const [i,bin] of bins.entries()){
   if(!bin.length)continue;
   const geo=new T.BufferGeometry();
   for(const [k,v] of Object.entries(g.attributes))geo.setAttribute(k,v);
   geo.setIndex(bin);
   const mesh=new T.Mesh(geo,o.material);
   mesh.castShadow=o.castShadow;mesh.frustumCulled=false;
   m.decompose(mesh.position,mesh.quaternion,mesh.scale);
   parts[i].root.add(mesh);owned.push(geo);
  }
 });
 flames.forEach((f,i)=>f.visible=lit[i]);plane.visible=visible;
 const pieces=parts.filter(b=>!b.box.isEmpty());
 for(const b of pieces){
  b.pivot=b.box.getCenter(new V());
  for(const mesh of b.root.children)mesh.position.sub(b.pivot);
  b.root.name='Airframe section '+b.i;
  b.radius=Math.max(.15,Math.min(a.gear*.68,b.box.getSize(new V()).length()*.09));
 }
 return {pieces,dispose(){for(const g of owned){g.attributes={};g.dispose()}}};
}
function at(b,t,p,q){
 const k=Math.min(LAST,Math.max(0,t))/STEP,i=Math.floor(k),f=k-i,u=b.path[i],v=b.path[i+1]||u;
 p.lerpVectors(u.p,v.p,f);if(q)q.slerpQuaternions(u.q,v.q,f);return p;
}
// Pick a small set of extreme vertices from the *posed* model. This keeps
// physics independent of the number of triangles in the imported GLB.
function supportHull(T,b){
 const dirs=[],v=new T.Vector3(),seen=new Set();
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
  if(x||y||z)dirs.push({x,y,z,max:-Infinity,p:v.clone()});
 }
 for(const m of b.root.children){
  m.updateMatrix();
  const g=m.geometry,xyz=g.attributes.position;
  const used=new Uint8Array(xyz.count);
  for(const i of g.index.array){
   if(used[i])continue;
   used[i]=1;
   v.fromBufferAttribute(xyz,i).applyMatrix4(m.matrix);
   for(const d of dirs){
    const val=d.x*v.x+d.y*v.y+d.z*v.z;
    if(val>d.max){d.max=val;d.p.copy(v)}
   }
  }
 }
 return dirs.map(d=>d.p).filter(p=>{
  const id=p.toArray().map(x=>x.toFixed(3)).join();
  if(seen.has(id))return false;
  seen.add(id);return true;
 });
}

// The flight solver can detect a loss a few frames after a wing clips a
// slope. Walk the recorded approach backwards, then bisect that interval.
// Flight, mission state and the original pose samples remain untouched.
function touchDown(ctx,history,drop){
 const {V,parts,jet,point,centre,floor,water,air,normal,speed}=ctx;
 const poses=history.slice(),prev=poses.at(-1),q=jet.clone(),p=centre.clone();
 let endT=(prev?.time||0)+(prev?prev.p.distanceTo(centre)/Math.max(1,speed):0);
 const pt=new V(),tip=new V(),origin=new V();
 function gap(){
  let best=Infinity;
  for(const b of parts){
   origin.copy(b.pivot).applyQuaternion(q).add(p);
   for(const key of b.hull){
    pt.copy(key).applyQuaternion(q).add(origin);
    const diff=pt.y-(water?0:floor(pt.x,pt.z));
    if(diff<best){best=diff;tip.copy(pt)}
   }
  }
  return best;
 }
 if(!air&&!drop){
  let clearance=gap();
  if(clearance<0&&prev&&ctx.airborne){
   let last={p:centre,q:jet,time:endT};
   for(let j=poses.length-1;j>=0;j--){
    const early=poses[j];
    p.copy(early.p);q.copy(early.q);
    const d=gap();
    if(d>=0){
     let lo=0,hi=1;
     for(let k=0;k<11;k++){
      const u=(lo+hi)*.5;
      p.lerpVectors(early.p,last.p,u);q.slerpQuaternions(early.q,last.q,u);
      if(gap()>0)lo=u;else hi=u;
     }
     endT=mix(early.time,last.time,hi);
     p.lerpVectors(early.p,last.p,hi);q.slerpQuaternions(early.q,last.q,hi);
     poses.length=j+1;break;
    }
    if(j===0||endT-early.time>.37){p.copy(centre);q.copy(jet);break}
    last=early;
   }
  }
  clearance=gap();
  centre.copy(p);centre.y-=clearance;jet.copy(q);
  point.copy(tip);point.y-=clearance;
  if(!water&&!ctx.hard)normal.copy(normalAt(V,floor,point));
 }
 if(!drop){
  while(poses.length&&poses.at(-1).time>=endT-1e-6)poses.pop();
  poses.push({p:centre,q:jet,time:endT});
 }
 return {poses,endT};
}

function fragmentTracks(ctx){
 const {V,Q,parts,jet,normal,point,forward,across,air,water,force,carry,floor,rand,steep,path,speed,hard}=ctx;
 const spots=[],delta=new V(),probe=new V(),surface=new V(),tumble=new Q(),align=new Q();
 const up=new V(0,1,0),flat=new V(),strike=new V();
 for(const b of parts){
  const q=jet.clone(),p=b.pivot.clone().applyQuaternion(q).add(ctx.centre);
  const wing=[2,3,6,7].includes(b.i),tail=[4,5,8,9].includes(b.i),core=b.i===0||b.i===8;
  const side=Math.sign(b.pivot.clone().applyQuaternion(q).dot(across));
  const axis=new V(rand()-.5,rand()-.5,rand()-.5).normalize();
  const outward=(side*(wing?10:4)+(rand()-.5)*8)*force;
  const lift=air?rand()*24-9:water?0:(core?2.3:3)+rand()*(wing?14:7);
  const thrown=forward.clone().multiplyScalar(carry*(core?.85:wing?.46+rand()*.63:.64+rand()*.65))
   .addScaledVector(normal,lift*force).addScaledVector(across,outward);
  const v=path.clone().multiplyScalar(speed);
  // Distances to the skin and the first contact govern when each joint fails.
  let gap=Infinity,dist=Infinity;
  for(const key of b.hull){
   probe.copy(key).applyQuaternion(q).add(p);
   gap=Math.min(gap,probe.y-(water?0:floor(probe.x,probe.z)));
   dist=Math.min(dist,probe.distanceTo(point));
  }
  b.release=air?0:Math.min(.22,dist/(65+.24*speed),Math.max(0,gap*normal.y)/Math.max(2,steep*speed));
  b.path=[];b.hits=[];b.scuffs=[];b.submerged=Infinity;b.skip=false;
  let spin=(wing?5:tail?3:2.2)*(.6+rand())*force,wet=false,rest=false,loose=false;
  let settled=0,skips=0,scuff=-1;
  for(let i=0;i<=Math.ceil(LAST/STEP)+1;i++){
   const t=i*STEP;
   b.path.push({p:p.clone(),q:q.clone()});
   if(rest)continue;
   let dt=STEP;
   if(!loose){
    const before=Math.min(dt,Math.max(0,b.release-t));
    p.addScaledVector(v,before);dt-=before;
    if(dt<1e-7)continue;
    loose=true;v.copy(thrown);
    if(water){
     // The first edge slices in. Unloaded panels can peel upwards.
     v.y=wing||tail?force*((rand()-.28)*13-8*steep):-Math.min(49,4+speed*steep*.25);
    }
    if(!air)spots.push({p:p.clone(),t:b.release,wet:water,initial:true,part:b.i});
   }
   q.premultiply(tumble.setFromAxisAngle(axis,spin*dt)).normalize();
   if(wet){
    v.multiplyScalar(Math.exp(-3.2*dt));v.y-=dt*(wing?2.4:10);
    p.addScaledVector(v,dt);continue;
   }
   v.y-=9.81*dt;v.multiplyScalar(Math.exp(-dt*(wing?.43:.29)));
   p.addScaledVector(v,dt);
   const y=floor(p.x,p.z);
   if(y<=0){
    if(p.y>b.radius*.6||v.y>=0)continue;
    const skip=!skips&&steep<.36&&carry>23&&(wing||tail||b.i===0)&&v.length()>19;
    const wetPoint=p.clone();wetPoint.y=0;
    spots.push({p:wetPoint,t:t+dt,wet:true,skip,part:b.i});
    if(skip){
     b.skip=true;skips++;v.multiplyScalar(.62);v.y=force*(3.8+rand()*5);spin*=.82;
     p.y=b.radius*.45;continue;
    }
    wet=true;b.submerged=t+dt;b.splash=wetPoint;v.multiplyScalar(.28);
    v.y=Math.min(wing?-1.8:-4,v.y);spin*=.28;continue;
   }
   if(p.y-y>b.extent+2)continue;
   surface.copy(hard?up:normalAt(V,floor,p));
   // Find the lowest support along the terrain normal, then check the
   // exact local terrain beneath it. Broad panels settle onto their face.
   let lowest=Infinity;
   for(const key of b.hull){
    const d=probe.copy(key).applyQuaternion(q).dot(surface);
    if(d<lowest){lowest=d;delta.copy(probe)}
   }
   strike.copy(p).add(delta);
   const depth=Math.max(y+.08-p.y,floor(strike.x,strike.z)-strike.y);
   if(depth<-.025)continue;
   p.y+=Math.max(0,depth);
   const vn=v.dot(surface),incoming=Math.max(0,-vn);
   if(incoming>3.1&&(!b.hits.length||t-b.hits.at(-1)>.25)){
    b.hits.push(t);
    spots.push({p:strike.clone().addScaledVector(up,depth),t:t+dt,wet:false,part:b.i});
   }
   if(vn<0)v.addScaledVector(surface,-vn*(incoming>3?(hard?1.42:1.24):1));
   if(incoming>3){spin*=.66;v.multiplyScalar(hard?.84:.68)}
   else{
    settled+=dt;
    flat.copy(up).applyQuaternion(q);if(flat.dot(surface)<0)flat.negate();
    align.setFromUnitVectors(flat,surface);
    q.premultiply(tumble.identity().slerp(align,1-Math.exp(-7*dt)));
    spin*=Math.exp(-4.3*dt);
    v.multiplyScalar(Math.exp(-dt*(hard?1.12:2.34)));
    if(settled>.44&&v.length()<.66){rest=true;spin=0}
   }
   if(t-scuff>.055&&v.length()>2){
    b.scuffs.push({p:strike.clone().addScaledVector(up,depth),t:t+dt,v:v.clone()});scuff=t;
   }
  }
 }
 return spots;
}
// The channels of each atlas cell store integrated opacity, directional
// light transmittance and turbulent density from a 3-D volume.
const vertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 centre;
attribute vec4 shape,params,tint,bed;
varying float altitude;
varying vec2 coord;
varying vec4 data,colour;
void main(){
 vec4 mvPosition=modelViewMatrix*vec4(centre,1.);
 vec2 r=position.xy*shape.xy;
 vec2 edge=mat2(shape.z,shape.w,-shape.w,shape.z)*r;
 mvPosition.xy+=edge;
 // Fade against the local terrain tangent before the depth buffer cuts a
 // hard line through the transparent quad. Bias the volume toward its front.
 vec3 offset=vec3(edge,0.)*mat3(viewMatrix);
 altitude=(bed.w+dot(offset,bed.xyz))/(.24+shape.y*.19);
 if(params.x<4.5)mvPosition.xyz*=max(.70,1.+shape.y*.24/min(mvPosition.z,-.5));
 coord=uv;data=params;colour=tint;
 gl_Position=projectionMatrix*mvPosition;
 #include <logdepthbuf_vertex>
}`;
const fragment=`
#include <logdepthbuf_pars_fragment>
varying float altitude;
uniform sampler2D atlas,grainMap;
uniform float daylight;
varying vec2 coord;
varying vec4 data,colour;
void main(){
 #include <logdepthbuf_fragment>
 vec2 p=coord*2.-1.;
 float r=dot(p,p),mode=data.x,opacity=colour.a;
 vec3 c=colour.rgb;
 if(mode<4.5)opacity*=smoothstep(-.05,1.,altitude);
 if(mode<3.5){
  vec2 tile=vec2(mod(data.y,4.),floor(data.y*.25));
  vec2 v=clamp(.5+p*(.494-.042*data.w),.008,.992);
  vec4 turbulence=texture2D(grainMap,v*.42+vec2(data.y*.15,-data.w*.50));
  v=clamp(v+(turbulence.rg-.5)*(mode<.5?.14:.064),.008,.992);
  vec3 den=texture2D(atlas,(tile+v)*vec2(.25,.5)).rgb;
  float grain=den.b-.47+.43*(turbulence.a-.5),light=den.g;
  opacity*=den.r*(1.-smoothstep(.72,1.04,r));
  if(mode<.5){
   // Temperature falls from white hot to ember to soot.
   float h=clamp(data.z-.26*r+grain*1.16+.21*(light-.5),0.,1.24);
   vec3 soot=c*(.28+1.26*light+grain*.68)*daylight;
   c=mix(soot,vec3(.64,.094,.014),smoothstep(.04,.31,h));
   c=mix(c,vec3(1.,.385,.062),smoothstep(.28,.61,h));
   c=mix(c,vec3(1.,.79,.32),smoothstep(.59,.89,h));
   c=mix(c,vec3(1.,.996,.88),smoothstep(.85,1.15,h));
  }else if(mode<1.5){
   c*=daylight*(.46+.76*light+.58*grain);
   c+=vec3(.64,.205,.048)*data.z*(1.12-light*.6);
  }else{
   c*=daylight*(.36+.63*light+grain*.52);
   c+=daylight*vec3(.054,.05,.058)*data.z;
  }
 }else if(mode<4.5){
  opacity*=max(0.,exp(-4.8*r)-.0083);
 }else{
  opacity*=(1.-smoothstep(.08,.98,abs(p.y)))*(1.-smoothstep(.25,1.,abs(p.x)));
 }
 if(opacity<.003)discard;
 gl_FragColor=vec4(c,opacity);
}`;
// A single depth-sorted draw for all expanding eddies, ribbons, drops and streaks.
function cloudBatch(T,atlas,n,root,floor,grainMap){
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 const attr=(name,k)=>{
  const a=new T.InstancedBufferAttribute(new Float32Array(n*k),k).setUsage(T.DynamicDrawUsage);
  g.setAttribute(name,a);return a;
 };
 const bed=attr('bed',4),pos=attr('centre',3),shape=attr('shape',4),data=attr('params',4),colour=attr('tint',4);
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
  uniforms:{grainMap:grainMap||{value:null},atlas:{value:atlas},daylight:{value:1}},transparent:true,depthWrite:false,toneMapped:false});
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=7;root.add(mesh);
 const visible=[];
 return {draw(list,cam,t,light){
  cam.updateMatrixWorld();
  const e=cam.matrixWorldInverse.elements;
  visible.length=0;
  for(const b of list){
   const age=t-b.start;
   if(age<0||age>b.life)continue;
   b.step(age,age/b.life,b);
   const {x,y,z}=b.p;
   b.z=x*e[2]+y*e[6]+z*e[10]+e[14];
   if(b.z<-1&&b.alpha>.002)visible.push(b);
  }
  visible.sort((a,b)=>a.z-b.z);
  for(let i=0;i<visible.length;i++){
   const b=visible[i],{x,y,z}=b.p;
   let a=b.rot,w=b.width;
   if(b.dir){
    const v=b.dir,dx=v.x*e[0]+v.y*e[4]+v.z*e[8],dy=v.x*e[1]+v.y*e[5]+v.z*e[9];
    a=Math.atan2(dy,dx);w+=b.stretch*Math.hypot(dx,dy);
   }
   if(b.mode<4.5){
    const base=floor(x,z),dx=base===0?0:(floor(x-1,z)-floor(x+1,z))*.5;
    const dz=base===0?0:(floor(x,z-1)-floor(x,z+1))*.5;
    bed.setXYZW(i,dx,1,dz,y-base);
   }
   pos.setXYZ(i,x,y,z);shape.setXYZW(i,w,b.height,Math.cos(a),Math.sin(a));
   data.setXYZW(i,b.mode,b.tile,b.heat,b.age);colour.setXYZW(i,...b.color,b.alpha);
  }
  for(const a of [pos,shape,data,colour,bed])a.needsUpdate=true;
  g.instanceCount=visible.length;mat.uniforms.daylight.value=light;
 },dispose(){mat.dispose();g.dispose()}};
}

function emit(ctx,spots){
 const {V,parts,point,forward,normal,across,air,water,scale:S,force:F,carry,floor,rand,quality,smoke,dust,fuel}=ctx;
 const list=[],wind=new V(3.9,.45,-1.34),range=(a,b)=>mix(a,b,rand());
 const offset=(p,x,y,z)=>p.clone().addScaledVector(across,x).addScaledVector(normal,y).addScaledVector(forward,z);
 const polar=(theta,r,h)=>offset(new V(),Math.cos(theta)*r,h,Math.sin(theta)*r);
 const chalk=[.96,1,1],surf=[.75,.92,.99],amber=[1,.45,.055];
 function add(mode,start,life,color,step){
  const b={mode,start,life,color,step,tile:Math.floor(rand()*4)+(mode===2?0:4),
   rot:rand()*TAU,width:1,height:1,p:new V(),heat:0,alpha:1,age:0};
  list.push(b);return b;
 }
 function puff(mode,p,v,start,life,d,color,alpha,heat=0,rise=0){
  const spin=range(-.63,.63),phi=TAU*rand(),drag=range(1.3,2.4);
  return add(mode,start,life,color,(t,k,b)=>{
   b.p.copy(p).addScaledVector(v,(1-Math.exp(-drag*t))/drag).addScaledVector(wind,t*.8);
   b.p.y+=rise*t;
   b.width=b.height=d*(.26+.83*(1-Math.exp(-k*4))+.18*k);
   b.rot=phi+t*spin;b.age=k;
   b.alpha=alpha*smooth(t/.075)*smooth((1-k)*2);
   b.heat=heat*(1-k);
  });
 }
 function glow(p,start,life,d,color,amp){
  add(4,start,life,color,(t,k,b)=>{
   b.p.copy(p);b.width=b.height=d*(.65+.6*k);b.alpha=amp*(1-k)**2;
  });
 }
 // Ballistic droplets, carbon splinters and sparks. The apparent streak
 // length is the velocity projected onto the sensor over the shutter time.
 function spray(p,t0,count,size,isWet,drift=0){
  for(let i=0;i<count*quality;i++){
   const theta=rand()*TAU,r=range(4,isWet?26:53)*size;
   const v=polar(theta,r,range(1,isWet?34:27)*size).addScaledVector(forward,drift*rand());
   const spark=!isWet&&rand()<.77,ttl=range(.36,isWet?3.5:1.75);
   const thick=range(.031,.123)*(spark?1:1.08)*size;
   const col=isWet?(rand()<.35?surf:chalk):spark?(rand()>.5?[1,.92,.48]:amber):[.115,.091,.077];
   const start=t0+rand()**2*.17;
   const b=add(5,start,ttl,col,(t,k,b)=>{
    const dec=Math.exp(-.86*t);
    b.p.copy(p).addScaledVector(v,(1-dec)/.86);
    b.p.y-=5*t*t;
    b.dir.copy(v).multiplyScalar(dec);b.dir.y-=10*t;
    b.alpha=smooth((1-k)*3.2)*(isWet?.84:1);
    if(b.p.y<(isWet?0:floor(b.p.x,b.p.z))-.06)b.alpha=0;
   });
   b.dir=new V();b.width=thick;b.height=thick;b.stretch=isWet?range(.006,.026):spark?range(.012,.041):.008;
  }
 }
 if(!water){
  const heat=F*fuel*smooth(ctx.speed/95),fire=S*(.26+.73*heat);
  const flash=air?0:.05+(1-ctx.steep)*.075;
  const firebase=offset(point,0,1.3,carry*flash*.67);
  const solids=ctx.hard?.22:1;
  if(!air){
   // Directional earth ejecta. Keep the centre clear until the fuselage hits.
   for(let i=0;i<78*quality*solids;i++){
    const start=rand()**1.5*.57,side=rand()<.5?-1:1;
    const p=offset(point,side*rand()*S,0,carry*(1-Math.exp(-start*1.25))*.76);
    p.y=floor(p.x,p.z)+.34;
    const v=offset(new V(),side*range(9,43)*F,range(1,10)*F,carry*range(.05,.71));
    const cloud=puff(1,p,v,start,range(1.7,4.6),range(5,14)*S,dust,range(.19,.62),.13,.61);
    cloud.dir=v;cloud.stretch=.097;
   }
   for(const b of parts){
    for(const mark of b.scuffs){
     const {p,t,v}=mark;
     const vol=sat(v.length()/24);
     const d=puff(1,p,v.clone().multiplyScalar(.24).addScaledVector(normal,3),t,1.65,
      (2+vol*6)*S,dust,.6*solids,.14,.76);
     d.dir=v;d.stretch=.18;
     if(vol>.2)spray(p,t,ctx.hard?12:5,.32*vol,false,v.length()*.94);
    }
   }
  }
  if(heat>.05){
   glow(firebase,flash,.24,27*fire,[1,.88,.57],.88);
   glow(firebase,flash,.83,41*fire,amber,.44);
   // Rupture moves down the flight path. Each lobe ignites separately,
   // curls upward, cools to soot and drifts with the wind.
   for(let i=0;i<42*quality;i++){
    const start=flash+rand()**1.3*.58;
    const src=air?firebase:offset(firebase,range(-2,2),0,carry*(start-flash)*.79);
    if(!air)src.y=floor(src.x,src.z)+1;
    const vel=polar(rand()*TAU,range(2,12)*fire,range(2,15)*fire).addScaledVector(forward,carry*range(.06,.41));
    const phi=rand()*TAU,spin=range(-1.32,1.32),temp=range(.63,1.14);
    const diam=range(8,19)*fire,life=range(1.65,3.54);
    add(0,start,life,smoke,(t,k,b)=>{
     b.p.copy(src).addScaledVector(vel,(1-Math.exp(-1.41*t))*.81).addScaledVector(wind,t);
     b.p.y+=k*k*13*S;
     b.width=diam*(.14+.92*Math.sqrt(1-Math.exp(-t*3.6)));
     b.height=b.width*(.75+.62*k);
     b.alpha=smooth((1-k)*2.1)*smooth((t+.01)/.11);b.age=k;
     b.rot=phi+spin*k;b.heat=temp*Math.exp(-t*1.55)+.09*Math.sin(10*t+phi);
    });
   }
   // The centre section carries a sustained fire beyond the first flash.
   for(const b of parts){
    if(![0,2,3,8].includes(b.i))continue;
    const main=b.i===0||b.i===8,length=main?LAST:range(.64,2.1);
    for(let t=b.release+.049;t<length&&t<b.submerged;t+=(main?.046:.072)/quality){
     const p=at(b,t,new V()),d=range(3.1,7.3)*fire*(main?1:.64);
     const track=at(b,t+.06,new V()).sub(p);
     const hot=puff(0,p,polar(rand()*TAU,2,6),t,range(.42,1.07),d,smoke,.97,1.26,2.6);
     hot.dir=track;hot.stretch=1.38;
     glow(p,t,.25,d*1.8,amber,.32);
     const streak=puff(1,p,polar(rand()*TAU,4,5),t+.075,range(2.4,4.1),d*range(1.2,2.11),smoke,.75,.48,range(6.6,9.5));
     streak.dir=track;streak.stretch=1.27;
     if(main&&rand()<.62){
      const offsetP=p.clone().addScaledVector(across,range(-2,2));
      puff(0,offsetP,polar(rand()*TAU,4,6),t+.115,.64,d*.75,smoke,1,1.1,3);
     }
    }
   }
   if(!air)for(let i=0;i<74*quality;i++){
    const q=rand(),start=flash+q*.5+rand()**1.5*4.85;
    const p=offset(firebase,range(-3,3)*S,0,q*carry*.53);
    p.y=floor(p.x,p.z)+.34;
    puff(0,p,polar(rand()*TAU,2,range(4,8)),start,range(.48,1.17),range(2.5,7.6)*fire,smoke,.97,1.27,1.9);
    if(i%2===0)puff(1,p,polar(rand()*TAU,3,8),start,range(1.5,3.5),range(5,14)*fire,smoke,.87,.37,4);
   }
  }
  spray(point,0,ctx.hard?320:127,F,false,carry*1.23);
  for(const b of parts){
   const p=at(b,b.release+.03,new V());
   spray(p,b.release+.03,22,F*.52,false,carry);
  }
 }else{
  // Impact cavity ejects a crown of water. Its tall jets are biased
  // downrange on a shallow strike and vertical in a steep dive.
  const steep=ctx.steep,h=F*(1.05+steep*.54),lateral=F*(1.35-.42*steep);
  const seed=offset(point,0,.6,0);
  const jets=Math.round(41*quality)+11;
  for(let i=0;i<jets;i++){
   const phi=TAU*(i+rand())/jets;
   const tall=rand()<.34,wide=rand()<.43;
   const vh=range(tall?24:wide?6:14,tall?43:wide?15:24)*h;
   const vr=range(tall?5:wide?20:9,tall?15:wide?32:21)*lateral;
   const bias=carry*range(.22,.91),lag=rand()*.23;
   const dir=polar(phi,vr,vh).addScaledVector(forward,bias);
   const steps=tall?23:16;
   for(let j=0;j<steps;j++){
    const k=j/steps,v=dir.clone().multiplyScalar(.21+.8*k).addScaledVector(across,range(-.72,.72));
    const start=lag+(1-k)*.22,d=range(2.6,5.75)*(1.27-.88*k)*S;
    const opacity=range(.72,1);
    const b=add(2,start,3.64,k>.64?chalk:k>.31?surf:[.52,.79,.89],(t,u,b)=>{
     const decay=Math.exp(-1.02*t);
     b.p.copy(seed).addScaledVector(v,(1-decay)/1.02);
     b.p.y-=4.38*t*t;b.p.addScaledVector(wind,.15*t*t);
     b.dir.copy(v).multiplyScalar(decay);b.dir.y-=8.76*t;
     b.height=d*(.48+1.22*t);b.width=b.height*1.28;
     b.alpha=opacity*smooth((b.p.y+1)/2.5)*smooth(t/.063)*Math.exp(-.63*t);
     b.age=u;b.heat=k;
    });
    b.dir=new V();b.stretch=range(.045,.109);
   }
  }
  for(let i=0;i<72*quality;i++){
   const v=polar(rand()*TAU,range(5,29)*lateral,range(3,28)*h).addScaledVector(forward,carry*range(.35,.91));
   puff(2,seed,v,rand()*.38,range(1.1,3.1),range(7,13)*S,i%2?chalk:surf,.65,.42,1.1);
  }
  // Wide, low, downrange spray front, then collapsing mist and returning drops.
  for(let i=0;i<50*quality;i++){
   const t=range(.07,1.1),p=offset(seed,0,0,carry*.71*(1-Math.exp(-t*2.7)));
   const v=polar(rand()*TAU,range(6,23)*F,range(1,10)*F);
   puff(2,p,v,t,range(1.2,3.8),range(5,13)*S,chalk,.62,.81,.65);
  }
  for(let i=0;i<135*quality;i++){
   const p=polar(rand()*TAU,range(2,20)*F,0).add(seed).addScaledVector(forward,carry*.42);
   const v=polar(rand()*TAU,3,range(2,7));
   puff(2,p,v,range(1.25,3.95),range(.5,1.5),range(1,4.5)*S,chalk,.66,.66);
  }
  // Falling water lands in a broad, broken fan. The sheets hit
  // first and are followed by progressively finer spray.
  for(let i=0;i<110*quality;i++){
   const a=rand()*TAU,t=range(1.45,4.35);
   const p=polar(a,range(3,19)*F,.08).add(seed).addScaledVector(forward,range(.12,.76)*carry);
   const jet=polar(a,range(3,12),range(2,7));
   puff(2,p,jet,t,range(.42,1.56),range(1.4,5.5)*S,i%2?chalk:surf,.79,.64,-.83);
   spray(p,t,5,.25,true,1);
  }
  // Secondary upward jet as the cavity closes, then windblown mist.
  for(let i=0;i<54*quality;i++){
   const t=range(.55,1.12),base=offset(seed,range(-2,2),0,carry*.31);
   const v=polar(rand()*TAU,range(2,13),range(5,29)*h);
   puff(2,base,v,t,range(1.35,2.54),range(4.1,10.6)*S,i%3?chalk:surf,.55,.42,-.75);
  }
  spray(seed,0,1550,F,true,carry);
  for(const side of [-1,1]){
   const p=offset(seed,side*3*S,.4,carry*.26);
   spray(p,.17,315,F*.82,true,carry*.53);
  }
 }
 for(const hit of spots){
  if(hit.wet!==water&&!hit.wet&&air)continue;
  const {p,t,wet}=hit;
  if(hit.initial&&(!water||hit.p.y>2.6))continue;
  if(wet)p.y=.14;
  spray(p,t,wet?74:25,hit.skip?.71:.48,wet,wet?carry*.38:carry*.18);
  for(let i=0;i<5;i++)puff(wet?2:1,p,polar(rand()*TAU,5,range(1,9)),t+i*.02,1.1,range(2,5)*S,wet?chalk:dust,.73,.11);
 }
 return list;
}

export function createImpact(T,{scene,plane,a,s,reason,ground,history,sea,atlas,low,biome,seed}){
 const V=T.Vector3,Q=T.Quaternion;
 const rand=randStream(seed),floor=(x,z)=>ground(x,z).y;
 const air=reason==='Arcade combat damage';
 const hit=ground(s.pos.x,s.pos.z);
 const kind=impactType(hit,air),water=kind==='water';
 const point=air?s.pos.clone():contactPoint(s,history.at(-1)?.p,ground,a.gear);
 const normal=air||water||hit.deck||hit.fieldId?new V(0,1,0):normalAt(V,floor,point);

 const jet=s.attitude.clone();
 const path=new V(Math.sin(s.heading)*Math.cos(s.gamma),Math.sin(s.gamma),-Math.cos(s.heading)*Math.cos(s.gamma));
 // If the aircraft rolled off a carrier, the last ground position is
 // still at deck height. Continue the unsupported arc to the actual splash.
 const height=s.pos.y-a.gear;
 const drop=water&&s.airborne===false&&height>5?Math.sqrt(2*height/9.81):0;
 const arcStart=s.pos.clone(),velocity=path.clone().multiplyScalar(s.speed);
 let speed=s.speed;
 if(drop){
  point.addScaledVector(velocity,drop);point.y=0;
  path.copy(velocity);path.y=-9.81*drop;speed=path.length();path.normalize();
  jet.multiply(new Q().setFromAxisAngle(new V(1,0,0),Math.max(-.55,Math.asin(path.y))));
 }
 const centre=point.clone().addScaledVector(normal,air?0:a.gear);
 const frame=breakAirframe(T,plane,a),parts=frame.pieces;
 for(const b of parts){
  b.hull=supportHull(T,b);
  b.extent=Math.max(...b.hull.map(p=>p.length()));
 }
 const hard=kind==='deck'||kind==='pavement';
 const {poses,endT}=touchDown({V,parts,jet,point,centre,floor,water,air,normal,speed,hard,
  airborne:s.airborne!==false},history,drop);
 const steep=air?0:sat(-path.dot(normal));
 const forward=path.clone().projectOnPlane(normal);
 if(forward.lengthSq()<.0001)forward.set(Math.sin(s.heading),0,-Math.cos(s.heading)).projectOnPlane(normal);
 forward.normalize();
 const across=new V().crossVectors(forward,normal).normalize();
 const fuel=Math.sqrt(sat(s.fuel/100)),energy=sat(Math.sqrt(speed/360));
 const scale=(.57+energy*.48)*Math.min(1.48,(a.mass/9800)**.135);
 const force=(.24+energy*.99)*Math.sqrt(scale);
 const carry=(speed/(1+speed/(hard?113:84)))*Math.sqrt(1-steep*steep)*(1-.39*steep);
 const smoke=[.155,.151,.149];
 const dust=hard?[.54,.52,.49]:
  [[.52,.453,.34],[.864,.63,.424],[.83,.88,.92],[.38,.34,.335],[.82,.782,.63],[.61,.51,.36]][biome]||[.68,.56,.4];
 const root=new T.Group();root.name='Impact • '+kind;
 // Local material instances preserve the player's paint when retrying.
 const paint=[];
 for(const b of parts){
  root.add(b.root);
  if(water||!fuel)continue;
  const copies=new Map();
  for(const mesh of b.root.children){
   const original=mesh.material;
   if(!original.color||original.transparent)continue;
   if(!copies.has(original)){
    const mat=original.clone();
    copies.set(original,mat);
    paint.push({mat,original,b});
   }
   mesh.material=copies.get(original);
  }
 }
 plane.visible=false;
 const ctx={V,Q,parts,jet,point,centre,normal,forward,across,air,water,scale,force,carry,
  floor,rand,steep,smoke,dust,fuel,quality:low?.56:1,speed,path,hard};
 const spots=fragmentTracks(ctx),list=emit(ctx,spots);
 // Place the sound cues on the same variable-speed clock as the picture.
 const cues=spots.filter(h=>!h.initial&&h.t>.16&&h.t<4.9).sort((a,b)=>a.t-b.t)
  .filter((h,i,all)=>!i||h.t-all[i-1].t>.13).slice(0,8).map(h=>{
   let lo=0,hi=shotDuration;
   for(let i=0;i<14;i++){
    const m=(lo+hi)*.5;
    if(movieTime(m)<h.t)lo=m;else hi=m;
   }
   return {at:hi,wet:h.wet};
  });
 if(water&&sea.splashes){
  const wet=spots.filter(h=>h.wet&&!h.initial).sort((a,b)=>b.t-a.t);
  sea.splashes.value.forEach((v,i)=>{
   const h=wet[i];if(h)v.set(h.p.x,h.p.z,h.t,h.skip?1:.73);
   else v.set(0,0,100,0);
  });
 }
 const details=spatialEffects(T,ctx,root,sea.grain);
 const batch=cloudBatch(T,atlas,list.length,root,floor,sea.grain);
 const burst=new T.PointLight(0xff7822,0,85*scale,2);
 burst.position.copy(point).addScaledVector(normal,3*scale);
 if(!water)root.add(burst);
 scene.add(root);
 // The sea and terrain materials share these uniforms. No duplicate ocean plane.
 const event=sea.impact.value,dir=sea.impactPath.value;
 dir.set(forward.x,forward.z,carry,water?1:air?0:-1);
 const lead=drop?0:Math.min(.58,endT-poses[0].time);
 const sharpness=Math.max(a.len,a.span)*.99,base=Math.max(14,sharpness*1.14);
 const center=new V(),orient=new Q(),axis=new V(0,1,0),look=new V(),eye=new V();
 function approach(t){
  if(drop){
   const u=Math.max(0,t+drop);
   center.copy(arcStart).addScaledVector(velocity,u);center.y-=4.905*u*u;
   orient.slerpQuaternions(s.attitude,jet,smooth(u/drop));
   return;
  }
  const time=endT+t;
  const i=Math.max(1,poses.findIndex(k=>k.time>=time));
  const b=poses[i]||poses[0],a=poses[i-1];
  const f=sat((time-a.time)/Math.max(.00001,b.time-a.time));
  center.lerpVectors(a.p,b.p,f);orient.slerpQuaternions(a.q,b.q,f);
 }
 function camera(cam,t,replay,quiet){
  // Follow the momentum of the wreck with a stable horizon. Stay on
  // the same side of the impact axis throughout each shot.
  const u=Math.max(0,t),zoom=1-Math.exp(-u*(water?2.45:2.12));
  const sweep=(hit.deck?-1:1)*(replay?-1:1)*((replay?1.32:1.04)+.09*Math.min(t,0)+.58*(1-Math.exp(-u*.63)));
  const drift=carry*(air?(1-Math.exp(-.29*u))*2.2:
   water?(.31+.16*(1-steep))*(1-Math.exp(-1.85*u)):.67*(1-Math.exp(-1.29*u)));
  look.lerpVectors(centre,point,zoom).addScaledVector(forward,drift);
  look.addScaledVector(normal,zoom*scale*(water?7.4:5.35));
  look.y+=water?4.7*Math.sin(Math.min(1,u/3.45)*Math.PI)*force:air?-3.3*u*u:scale*1.04*u;
  if(t<0)look.copy(center);
  if(water&&u>1.3)look.y=mix(look.y,1.3,smooth((u-1.3)/2.4));
  let radius=mix(base,Math.max(base*1.08,(water?47:38)*scale+carry*(water?.47:.56)),zoom);
  radius+=Math.min(.77,u*.18)*10;
  if(t<0)radius+=Math.min(1,-t*2)*base*.47;
  if(hit.hangar)radius=Math.min(radius,26);
  radius*=Math.max(1,1.32/cam.aspect);
  const height=(replay?.56:.19)+.13*zoom+(water?smooth((u-1.5)/2.4)*.58:0);
  eye.copy(forward).multiplyScalar(-Math.cos(sweep)).addScaledVector(across,Math.sin(sweep));
  eye.addScaledVector(normal,height+.81*(1-normal.y));
  // On cliffs favour the downhill side, keeping the contact patch in view.
  if(normal.y<.94)eye.addScaledVector(normal,1.26*(1-normal.y)).addScaledVector(axis,.37);
  eye.normalize().multiplyScalar(radius).add(look);
  if(hit.hangar){eye.x=Math.min(424,eye.x);eye.z=Math.min(731,Math.max(669,eye.z));eye.y=Math.min(31,eye.y)}
  for(let i=1;i<=9;i++){
   const k=i/9,x=mix(look.x,eye.x,k),z=mix(look.z,eye.z,k);
   eye.y=Math.max(eye.y,look.y+(floor(x,z)+1.4*k-look.y)/k);
  }
  const shock=quiet||t<0?0:Math.exp(-u*5.7)*force*(water?.22:.41)*Math.min(1,28*u);
  cam.position.copy(eye).addScaledVector(across,shock*Math.sin(t*129));
  cam.position.y+=shock*Math.sin(91*t);
  cam.up.set(0,1,0);cam.lookAt(look);
  cam.fov=43+zoom*5+(water?3:0)+shock*3;cam.updateProjectionMatrix();
 }
 function draw(cam,clock,replay=false,quiet=false){
  const t=drop&&clock<0?clock:Math.min(LAST,movieTime(clock));
  if(t<0)approach(t);
  for(const b of parts){
   if(t<0){
    b.root.position.copy(b.pivot).applyQuaternion(orient).add(center);
    b.root.quaternion.copy(orient);
   }else at(b,t,b.root.position,b.root.quaternion);
   b.root.visible=t<b.submerged+1.6;
  }
  for(const {mat,original,b} of paint){
   const char=(b.i===0||b.i===8?.92:b.i===2||b.i===3?.74:.38)*
    smooth((t-b.release-.08)/.88)*fuel*smooth(speed/95);
   mat.color.copy(original.color).multiplyScalar(1-char);
   mat.roughness=mix(original.roughness,.98,char);
  }
  camera(cam,t,replay,quiet);
  event.set(point.x,point.z,t,scale);
  const daylight=.32+.68*Math.sqrt(sea.day.value)*(1-.19*sea.storm.value);
  const flare=Math.max(0,t-(air?0:.05+(1-steep)*.075));
  burst.position.copy(point).addScaledVector(forward,carry*.53*(1-Math.exp(-1.8*flare))).addScaledVector(normal,3*scale);
  burst.intensity=t<0?0:scale*scale*(163*Math.exp(-t*12)+fuel*smooth(speed/95)*smooth(flare*16)*
   (3200*Math.exp(-flare*4.55)+245+55*Math.sin(t*19)+48*Math.sin(t*11)));
  details.draw(t,daylight);batch.draw(list,cam,t,daylight);
  return t;
 }
 return {kind,point,parts,lead,drop,speed,force,cues,draw,
  dispose(){event.z=-1;dir.w=0;root.removeFromParent();for(const {mat} of paint)mat.dispose();frame.dispose();details.dispose();batch.dispose();burst.dispose()}};
}
