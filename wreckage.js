// Spatial details that need a real silhouette in both replay cameras.
// Every draw uses absolute time so Restart Replay never re-rolls the shot.
const tau=2*Math.PI;
const prefix=`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float clock;
`;
const frag=`
#include <logdepthbuf_pars_fragment>
uniform sampler2D grain;
uniform float clock,light;
`;
function effect(T,root,g,uniforms,vs,fs,order){
 const mat=new T.ShaderMaterial({uniforms,vertexShader:prefix+vs,fragmentShader:frag+fs,
  transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
 mat.forceSinglePass=true;
 const m=new T.Mesh(g,mat);m.renderOrder=order;m.frustumCulled=false;root.add(m);
 return m;
}

// A moving curtain of displaced water. The root follows the opening
// cavity. The lip follows the faster ballistic droplets above it.
function curtain(T,ctx,root,u,inner){
 const {point,forward,across,force,steep,carry,rand,quality}=ctx;
 const g=new T.PlaneGeometry(1,1,Math.floor(230*quality),Math.floor(31*quality));
 const pos=g.attributes.position,uv=g.attributes.uv,emit=new Float32Array(pos.count*3);
 const phase=rand()*tau;
 for(let i=0;i<pos.count;i++){
  const a=uv.getX(i)*tau,h=uv.getY(i),x=Math.cos(a),z=Math.sin(a);
  const lobes=.53+.26*Math.cos(7*a+phase)+.19*Math.sin(13*a)+.11*Math.sin(29*a+phase)+.08*Math.sin(67*a);
  const fan=(.38+.62*Math.abs(x))*(1-steep)+steep;
  const speed=(inner?11:24)*force*(.76+.35*lobes)*(1-.31*steep);
  const height=(inner?44:27)*force*fan*(.36+.87*lobes)*(.9+.42*steep);
  const r=speed*(.37+.63*h)+Math.sin(a*21+4*h)*.48;
  const lead=carry*(inner?.30:.47)*(.62+.42*fan+.23*z+.22*h);
  pos.setXYZ(i,across.x*x*r+forward.x*(z*r+lead),height*(.18+.82*h),across.z*x*r+forward.z*(z*r+lead));
  emit[3*i]=.9*force*x*across.x+.96*force*z*forward.x;
  emit[3*i+1]=(inner?.083:0)+.046*(1+Math.sin(5*a+phase));
  emit[3*i+2]=.9*force*x*across.z+.96*force*z*forward.z;
 }
 g.setAttribute('source',new T.BufferAttribute(emit,3));
 const m=effect(T,root,g,u,`
 attribute vec3 source;
 varying vec3 local;
 varying float crest,age;
 void main(){
  float t=max(0.,clock-source.y);
  float h=uv.y;
  vec3 p=position*(1.-exp(-1.06*t))*.94;
  p.xz+=source.xz*(1.+3.*sin(h*2.7)*min(1.,t*3.));
  p.y=h*(p.y-4.91*t*t)-1.5*(1.-h);
  p.y+=min(t*4.,1.)*.37*sin(uv.x*193.+h*6.+t*7.);
  local=vec3(uv.x*30.,h*7.,t);crest=h;age=t;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  #include <logdepthbuf_vertex>
 }`,`
 varying vec3 local;
 varying float crest,age;
 void main(){
  #include <logdepthbuf_fragment>
  vec2 p=local.xy-vec2(0.,age*1.35);
  vec4 a=texture2D(grain,p*vec2(.17,.057));
  vec4 b=texture2D(grain,p*.043+.022*a.rg);
  float density=.48*a.a+.33*b.b+.19*a.b;
  float opacity=smoothstep(.04,.44,density+.32-crest*.61-age*.16);
  opacity*=smoothstep(0.,.09,age)*(1.-smoothstep(.63,1.9,age));
  float rim=smoothstep(.05,.83,crest+.63*(b.b-.5));
  vec3 c=mix(vec3(.12,.47,.54),vec3(.92,.983,1.),.22+.78*rim);
  c=mix(c,vec3(.94,1.,1.),smoothstep(.55,.84,density)*.77);
  c*=light*(.69+.38*a.a+.19*b.a);
  gl_FragColor=vec4(c,.88*opacity);
 }`,5);
 m.position.copy(point);return m;
}

// Ribbons are subdivided on the same height field as the runway and
// terrain. A gap in contact leaves a gap in the skid.
function grooves(T,ctx,root,u){
 const {V,parts,point,across,forward,floor,rand,carry,scale,hard}=ctx;
 const positions=[],params=[],indices=[];
 function stripe(path,w,tint){
  let last;
  for(const [idx,k] of path.entries()){
   const n=positions.length/3,reach=w*(.73+.54*rand())*Math.min(1,(idx+.1)*.52,(path.length-idx-.9)*.58);
   for(const side of [-1,1]){
    const p=k.p.clone().addScaledVector(across,side*reach);
    positions.push(p.x,floor(p.x,p.z)+.065,p.z);params.push(side,k.t,tint);
   }
   if(last&&k.t-last.t<.15&&k.p.distanceTo(last.p)<10)
    indices.push(n-2,n-1,n,n,n-1,n+1);
   last=k;
  }
 }
 for(const s of [-1,0,1]){
  const track=[];
  for(let j=0;j<=41;j++){
   const k=j/41,t=k*1.02;
   const p=point.clone().addScaledVector(forward,carry*.64*(1-Math.exp(-t*2.2)))
    .addScaledVector(across,s*(.63+2.7*k)*scale+.14*Math.sin(k*14+s));
   track.push({p,t});
  }
  stripe(track,s===0?1.82*scale:.36*scale,s===0?.85:.65);
 }
 for(const b of parts)stripe(b.scuffs,Math.min(.87,b.extent*.27),.46);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('scar',new T.Float32BufferAttribute(params,3));g.setIndex(indices);
 return effect(T,root,g,u,`
 attribute vec3 scar;
 varying vec3 mark;
 varying vec2 coord;
 void main(){
  mark=scar;coord=position.xz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
 }`,`
 varying vec3 mark;
 varying vec2 coord;
 void main(){
  #include <logdepthbuf_fragment>
  float n=texture2D(grain,coord*.057).a;
  float f=abs(mark.x)+.75*(n-.5);
  float a=mark.z*(.33+.67*n)*(1.-smoothstep(.48,1.,f))*smoothstep(-.04,.04,clock-mark.y);
  vec3 c=mix(vec3(.079,.058,.052),vec3(.34,.25,.16),smoothstep(.52,.92,f));
  gl_FragColor=vec4(c*light*(.42+.86*n),a);
 }`,3);
}

// A small bent, double-sided panel with a torn edge, spun in world space.
// Tiny flecks are still handled by the single particle batch in impact.js.
function panels(T,ctx,root){
 const {V,parts,force,quality,rand,water,air,normal,across,forward,floor,carry}=ctx;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([
  -1,0,-.55, .81,-.22,-.4, .45,.07,.63, -.65,0,.4, -.13,.36,.15],3));
 g.setIndex([0,1,4,1,2,4,2,3,4,3,0,4]);g.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({roughness:.48,metalness:.47,side:T.DoubleSide});
 const n=Math.floor(154*quality*(water?.56:1)),mesh=new T.InstancedMesh(g,mat,n);
 mesh.frustumCulled=false;mesh.castShadow=false;root.add(mesh);
 const dummy=new T.Object3D(),tracks=[],col=new T.Color(),dt=1/30;
 for(let i=0;i<n;i++){
  const b=parts[i%parts.length],start=b.release+rand()**2*.18;
  const p=b.path[Math.round(start*60)].p.clone();
  const v=forward.clone().multiplyScalar(carry*(.45+rand()))
   .addScaledVector(across,(rand()-.5)*53*force)
   .addScaledVector(normal,(rand()*(water?18:28)+1.4)*force);
  const sz=(.044+.52*rand()**4)*force,spin=8+rand()*19;
  const path=[];
  for(let j=0;j<175;j++){
   path.push({p:p.clone(),angle:j*dt*spin});
   v.y-=9.81*dt;v.multiplyScalar(.973);p.addScaledVector(v,dt);
   const y=floor(p.x,p.z);
   if(p.y<y+sz*.18){
    if(y<=0)break;
    p.y=y+sz*.18;v.y=Math.abs(v.y)*.45;v.multiplyScalar(.63);
    if(v.length()<2)break;
   }
  }
  tracks.push({start,path,sz,phase:rand()*tau});
  col.setScalar(.024+.53*rand()**3);mesh.setColorAt(i,col);
 }
 return {mesh,draw(t){
  for(const [i,s] of tracks.entries()){
   const k=(t-s.start)/dt,end=s.path.length-1,j=Math.max(0,Math.min(end,Math.floor(k)));
   const a=s.path[j],b=s.path[j+1]||a,f=k-j;
   const stopped=k>=end;
   dummy.position.lerpVectors(a.p,b.p,f);
   const spin=a.angle+(b.angle-a.angle)*f;
   dummy.rotation.set(stopped?0:spin,s.phase+spin*.32,stopped?0:spin*.71);
   dummy.scale.setScalar(k<0||(stopped&&water)?0:s.sz);
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;
 }};
}

export function spatialEffects(T,ctx,root,grain){
 const u={clock:{value:-1},light:{value:1},grain:grain||{value:null}};
 const effects=ctx.water?[curtain(T,ctx,root,u,false),curtain(T,ctx,root,u,true)]:
  ctx.air?[]:[grooves(T,ctx,root,u)];
 const shards=panels(T,ctx,root);
 effects.push(shards.mesh);
 return {draw(t,light){
  u.clock.value=t;u.light.value=light;
  for(const m of effects)m.visible=t>=0;
  if(t>=0)shards.draw(t);
 },dispose(){
  shards.mesh.dispose();
  for(const m of effects){m.material.dispose();m.geometry.dispose()}
 }};
}
