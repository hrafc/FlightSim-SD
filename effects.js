// Reusable airshow effects. The two billboard batches share a fixed budget,
// even with continuous fire. All lengths and timings are visual game units.
const CAP=1152;
function batch(T,group,glow){
 const quad=new T.PlaneGeometry(1,1);
 const g=new T.InstancedBufferGeometry();
 g.index=quad.index;g.setAttribute('position',quad.attributes.position);
 const add=name=>{
  const a=new T.InstancedBufferAttribute(new Float32Array(CAP*4),4);
  a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a;
 };
 const origin=add('origin'),tint=add('tint'),spin=add('spin');
 g.instanceCount=0;
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending,
  defines:glow?{INCANDESCENT:1}:{},
  vertexShader:`
   #include <common>
   #include <logdepthbuf_pars_vertex>
   attribute vec4 origin,tint,spin;
   varying vec2 uv0;
   varying vec4 paint;
   varying float seed;
   void main(){
    vec4 v=modelViewMatrix*vec4(origin.xyz,1.);
    uv0=position.xy*2.; paint=tint; seed=spin.w;
    paint.a*=smoothstep(.2,1.7,-v.z);
    v.xy+=mat2(spin.x,spin.y,-spin.y,spin.x)*position.xy*vec2(origin.w,origin.w*spin.z);
    gl_Position=projectionMatrix*v;
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:`
   #include <common>
   #include <logdepthbuf_pars_fragment>
   varying vec2 uv0;
   varying vec4 paint;
   varying float seed;
   float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
    float d=dot(uv0,uv0);
    if(d>1.) discard;
    #include <logdepthbuf_fragment>
    #ifdef INCANDESCENT
     if(seed<0.){
      float n=.5*noise(uv0*4.+seed)+.32*noise(uv0*8.-seed)+.18*noise(uv0*22.+seed);
      float heat=max(0.,1.-d)*smoothstep(.05,.81,n+.1-.27*d);
      gl_FragColor=vec4(mix(vec3(.94,.13,.018),vec3(1.,.75,.29),pow(heat,2.)),paint.a*heat);
      return;
     }
     float light=exp(-d*7.)*.6+exp(-d*70.)*1.6+exp(-d*2.)*.26;
     gl_FragColor=vec4(paint.rgb*light+vec3(1.,.96,.79)*exp(-d*235.)*2.,paint.a*(1.-d));
    #else
     vec2 q=uv0*3.2+seed;
     float f=.48*noise(q)+.3*noise(q*2.35)+.16*noise(q*5.2)+.06*noise(q*13.);
     float shape=1.-smoothstep(.04,1.,d+(.54-f)*.89);
     gl_FragColor=vec4(paint.rgb*(.64+.53*f+.15*uv0.y),paint.a*shape*mix(.44,1.,f));
    #endif
   }`
 });
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=glow?7:6;group.add(mesh);
 return {
  put(i,p,r,c,alpha,angle,ratio,seed){
   origin.setXYZW(i,p.x,p.y,p.z,r);tint.setXYZW(i,c[0],c[1],c[2],alpha);
   spin.setXYZW(i,Math.cos(angle),Math.sin(angle),ratio,seed);
  },
  finish(n){g.instanceCount=n;mesh.visible=n>0;
   for(const a of [origin,tint,spin]){a.clearUpdateRanges();a.addUpdateRange(0,4*n);a.needsUpdate=true}
  },
  dispose(){mesh.removeFromParent();g.dispose();quad.dispose();m.dispose()}
 };
}
function store(T,bomb){
 const root=new T.Group();root.name=bomb?'Free-fall bomb':'Interceptor';
 const paint=(color,metalness=.32,roughness=.53)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const skin=paint(bomb?0x656840:0xe6e4dc), dark=paint(bomb?0x323727:0x545e62),steel=paint(0x9a9d94,.71,.29),yellow=paint(0xf6b12a),black=paint(0x191c1e);
 const add=(g,m)=>{const o=new T.Mesh(g,m);root.add(o);return o};
 const lathe=(profile,m)=>{
  const g=new T.LatheGeometry(profile.map(([z,r])=>new T.Vector2(r,z)),36);
  g.rotateX(Math.PI/2);return add(g,m);
 };
 const band=(z,r,w,m)=>lathe([[z-w,r-.009],[z-w*.89,r],[z+w*.89,r],[z+w,r-.009]],m);
 if(bomb){
  lathe([[-1.95,0],[-1.95,.128],[-1.52,.184],[-1.21,.237],[-.97,.309],[-.7,.345],[.82,.345],[1.08,.32],[1.38,.26],[1.58,.202],[1.76,.116],[1.82,.06],[1.82,0]],skin);
  lathe([[-2.08,0],[-2.08,.17],[-2.03,.185],[-1.54,.195],[-1.51,.185]],dark);
  lathe([[1.74,.123],[1.79,.111],[1.84,.086],[1.85,0]],steel);
  band(-.65,.351,.059,dark);band(.89,.346,.052,yellow);band(.78,.349,.013,yellow);
  for(const z of [-.57,.63])band(z,.35,.017,steel);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   const o=add(new T.BoxGeometry(.012,.017,1.02),dark);
   o.position.set(-Math.sin(a)*.341,Math.cos(a)*.341,.035);o.rotation.z=a;
  }
  for(const z of [-.33,.4]){
   const o=add(new T.TorusGeometry(.056,.016,8,18),steel);o.position.set(0,.35,z);o.rotation.y=1.57;
  }
  for(let i=0;i<5;i++){
   const o=add(new T.BoxGeometry(.007,.017,i%2?.09:.18),yellow);
   o.position.set(.345,-.035+i*.03,.24);
  }
 }else{
  lathe([[-2.05,0],[-2.05,.133],[-1.92,.17],[1.23,.17],[1.66,.139],[1.89,.09],[2,.035],[2,0]],skin);
  lathe([[1.65,.14],[1.87,.1],[1.97,.054],[2.015,.013],[2.015,0]],dark);
  lathe([[-2.09,0],[-2.09,.139],[-1.98,.158]],black);
  for(const z of [-1.76,-.55,.93])band(z,.175,.038,z>.5?yellow:dark);
  band(1.43,.166,.026,steel);
 }
 const fin=(outline,mat,angle)=>{
  const s=new T.Shape();
  outline.forEach(([z,r],i)=>i?s.lineTo(z,r):s.moveTo(z,r));s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:.025,bevelEnabled:false});
  g.translate(0,0,-.0125);g.rotateY(-Math.PI/2);g.rotateZ(angle);add(g,mat);
 };
 for(let i=0;i<4;i++){
  const a=(i+.5)*Math.PI/2;
  fin(bomb?[[-2.08,.145],[-2.08,.585],[-1.69,.55],[-1.1,.222]]:[[-2,.12],[-2.05,.47],[-1.78,.47],[-1.14,.12]],skin,a);
  if(!bomb)fin([[.49,.14],[.52,.35],[.68,.35],[.99,.14]],dark,a);
  else {
   const o=add(new T.BoxGeometry(.052,.055,.85),dark);
   o.position.set(-Math.sin(a)*.208,Math.cos(a)*.208,-1.62);o.rotation.z=a;
  }
 }
 return root;
}
const smoke=[.82,.84,.86],flame=[1,.43,.075];
export class CombatFX{
 constructor(T,group){
  this.T=T;this.group=group;this.items=[];this.cores=[];this.axis=new T.Vector3(0,0,1);
  this.layers=[batch(T,group,false),batch(T,group,true)];
  const tracer=new T.Group();
  for(const [r,len,color,alpha] of [[.155,15,0xff6617,.3],[.071,13,0xffda73,.85],[.043,10,0xffffff,1]]){
   const g=new T.CylinderGeometry(r,r*.12,len,7).rotateX(Math.PI/2).translate(0,0,-len*.5);
   tracer.add(new T.Mesh(g,new T.MeshBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})));
  }
  this.models={gun:tracer,bomb:store(T,true),missile:store(T,false)};
 }
 create(kind,p){
  const o=this.models[kind].clone();o.position.copy(p);this.group.add(o);return o;
 }
 puff(p,size,life,color=smoke,alpha=.5,vel=null,glow=0,from=.24,ratio=1){
  if(this.items.length>=CAP*2)return;
  this.items.push({p:p.clone(),size,life,color,alpha,vel,glow,from,ratio,t:0,seed:Math.random()*40*(glow===2?-1:1)});
 }
 light(p,size,life=.13,c=flame,alpha=1){this.puff(p,size,life,c,alpha,null,1,.95)}
 trace(a,b,width,life,opacity){
  const n=Math.max(1,Math.min(32,Math.ceil(a.distanceTo(b)/(width*.26))));
  for(let j=0;j<n;j++)this.puff(a.clone().lerp(b,j/n),width*(.87+.28*Math.random()),life,smoke,opacity,new this.T.Vector3(1.4,1.5+Math.random(),.45),0,.29);
 }
 launchFlares(s){
  const T=this.T;
  for(let i=0;i<6;i++)for(const side of [-1,1]){
   const p=new T.Vector3(side*1.75,-.53,3.8).applyQuaternion(s.attitude).add(s.pos);
   const v=new T.Vector3(side*(18+i*6+Math.random()*4),-21+i*6+Math.random()*4,-s.speed*.78+8+i*3).applyQuaternion(s.attitude);
   this.cores.push({p,v,life:2.1+Math.random()*.9,t:0,flare:true,emit:0,mark:p.clone()});
  }
 }
 burst(p,r,medium='air'){
  const T=this.T,water=medium==='water',land=medium==='land';
  const big=r>=10;
  this.light(p,r*6,.31,water?[.78,.92,1]:flame,1.6);
  for(let i=0;i<(big?25:7);i++){
   const a=Math.random()*6.283,h=Math.random(),f=r*(.3+Math.random());
   const v=new T.Vector3(Math.cos(a)*f,f*(water?h*3.9:(land?.68:0)+h),Math.sin(a)*f);
   const q=p.clone().addScaledVector(v,.23);
   this.puff(q,r*(water?1.6:2.5),(.7+Math.random()*1.7)*(big?1:.4),water?[.89,.94,1]:land&&i%2?[.56,.46,.36]:[.275,.277,.28],.86,v,0,.16,water?2:1);
   if(!water)this.puff(q,r*2.5,.4+Math.random()*.4,[1,.24,.028],.93,v.clone().multiplyScalar(.56),2,.6);
   this.cores.push({p:q.clone(),v:v.clone().multiplyScalar(2.9),life:.36+h*.67,t:0,water});
  }
  if(land||water)for(let i=0;i<42;i++){
   const a=i*Math.PI/21;
   this.puff(p,r*2.1,1.54,water?smoke:[.67,.56,.42],.55,new T.Vector3(Math.sin(a)*r*3,2,Math.cos(a)*r*3),0,.2,.4);
  }
 }
 step(dt){
  const counts=[0,0],layers=this.layers;
  for(let i=this.cores.length-1;i>=0;i--){
   const c=this.cores[i];c.t+=dt;
   if(c.t>=c.life){this.cores.splice(i,1);continue}
   c.v.multiplyScalar(Math.exp(-dt*(c.flare?.86:.61)));c.v.y-=dt*(c.flare?11:35);c.p.addScaledVector(c.v,dt);
   const fade=Math.min(1,(c.life-c.t)*2.7);
   if(c.flare){
    c.emit-=dt;
    if(c.emit<=0){this.trace(c.mark,c.p,2.8,1.64,.52);c.mark.copy(c.p);c.emit=.032}
    // One luminous head per flare, independent of frame rate.
    const color=[1,.47,.09];
    if(counts[1]<CAP)layers[1].put(counts[1]++,c.p,3.7+Math.random(),color,fade*.9,c.t,1,1);
    if(counts[1]<CAP)layers[1].put(counts[1]++,c.p,1.2,[1,.93,.6],fade*1.35,c.t,1,1);
    continue;
   }
   if(c.water)this.puff(c.p,3.6,.32,smoke,.64);
   else this.puff(c.p,1.26,.105,[1,.36,.04],fade*.74,null,1,1);
  }
  for(let i=this.items.length-1;i>=0;i--){
   const f=this.items[i];f.t+=dt;
   if(f.t>=f.life){this.items[i]=this.items[this.items.length-1];this.items.pop();continue}
   if(f.vel)f.p.addScaledVector(f.vel,dt);
   const u=f.t/f.life,k=f.glow?1:0;
   if(counts[k]>=CAP)continue;
   layers[k].put(counts[k]++,f.p,f.size*(f.from+(1-f.from)*Math.sqrt(u)),f.color,f.alpha*(1-u*u),f.seed+u*.44,f.ratio,f.seed);
  }
  layers.forEach((g,i)=>g.finish(counts[i]));
 }
 dispose(){
  const resources=new Set();
  for(const obj of Object.values(this.models))obj.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material)}});
  for(const r of resources)r.dispose();
  for(const b of this.layers)b.dispose();
  this.items.length=this.cores.length=0;
 }
}
