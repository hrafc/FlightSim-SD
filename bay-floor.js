const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
// Floor in hangar coordinates. Static ambient shadows and the two airframe
// silhouettes are updated separately from the camera-dependent reflection.
function target(T,size){
 const t=new T.WebGLRenderTarget(size,size,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 t.texture.generateMipmaps=true;t.texture.minFilter=T.LinearMipmapLinearFilter;
 return t;
}
function makeNoise(T,random){
 const n=512,a=new Uint8Array(n*n*4);
 for(let i=0;i<a.length;i++)a[i]=random()*256;
 const tx=new T.DataTexture(a,n,n);
 tx.generateMipmaps=true;tx.minFilter=T.LinearMipmapLinearFilter;tx.magFilter=T.LinearFilter;
 tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.needsUpdate=true;return tx;
}
function floorPaint(T,spots,random,scale=1){
 const c=document.createElement('canvas');c.width=c.height=2048;
 const q=c.getContext('2d');q.fillStyle='white';q.fillRect(0,0,c.width,c.height);
 q.translate(1024,1024);q.scale(32,32);
 function shade(x,z,rx,rz,a,power){
  q.save();q.translate(x,z);q.rotate(-a);q.scale(rx,rz);
  const g=q.createRadialGradient(0,0,0,0,0,1.3);
  g.addColorStop(0,'rgba(0,0,0,'+power+')');g.addColorStop(.52,'rgba(0,0,0,'+power*.69+')');g.addColorStop(1,'#0000');
  q.fillStyle=g;q.fillRect(-1.3,-1.3,2.6,2.6);q.restore();
 }
 for(const [x,z,w,d,a] of spots){shade(x,z,w*1.35/scale,d*1.42/scale,a,.57);shade(x,z,w*.77/scale,d*.84/scale,a,.89)}
 for(let i=0;i<65;i++)shade(28*(i%2?1:-1),i-32,3.8,3,0,.26);
 for(let i=0;i<80;i++){
  const x=random()*54-27,z=random()*62-31,r=.1+random()*.7;
  for(let j=0;j<12;j++)shade(x+(random()-.5)*r*1.8,z+(random()-.5)*r*2,random()*r+.04,random()*r+.04,0,random()*.27);
 }
 // Overlapping tyre arcs and fine rubber scuffs.
 for(let i=0;i<54;i++){
  const x=random()*38-19,z=random()*41-20,a=random()*6.28,rad=4+random()*11;
  for(let j=0;j<4;j++){
   q.beginPath();q.arc(x,z,rad+.041*j,a,a+.12+random()*.65);
   q.strokeStyle='rgba(20,19,17,'+(.033+random()*.084)+')';q.lineWidth=.045;q.stroke();
  }
 }
 for(let i=0;i<1150;i++){
  q.save();q.translate(random()*46-23,random()*56-28);q.rotate(random()*5.6);
  q.fillStyle='rgba(31,35,34,'+random()*.26+')';q.fillRect(0,0,.04+random()*.38,.026);q.restore();
 }
 const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
}
const floorVertex=`
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec3 vBay;
 varying vec4 projected;
 void main(){
  vBay=position;
  vec4 mvPosition=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mvPosition;
  projected=gl_Position;
  #include <logdepthbuf_vertex>
 }`;
const floorFragment=`
 #include <common>
 #include <logdepthbuf_pars_fragment>
 varying vec3 vBay;
 varying vec4 projected;
 uniform sampler2D flecks,wear,mirrorMap,under,sunMask;
 uniform float bayScale,maskWidth,receiver,parking,span;
 uniform vec3 eye;
 uniform vec4 wheels[3];
 float noise(vec2 p){return texture2D(flecks,(p+.5)/512.).r;}
 float line(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x));}
 float bar(float x,float w){return line(x,w,min(.06,fwidth(x)*.68+.001));}
 vec2 tile(vec2 q,float n){return abs(fract(q/n+.5)-.5)*n;}
 void main(){
  #include <logdepthbuf_fragment>
  vec2 p=vBay.xz;
  float aa=clamp(length(fwidth(p))*.47,.0009,.1);
  vec4 grit=texture2D(flecks,p*.37);
  vec4 pores=texture2D(flecks,p*.036);
  vec4 clouds=texture2D(flecks,p*.0063);
  vec4 fleck=texture2D(flecks,p*.0026);
  vec2 warp=(pores.rg-.5)*.064+(grit.rg-.5)*.037+(clouds.rb-.5)*.019;
  vec2 s=p+warp*.028;
  vec2 cell=tile(s+vec2(2.42,1.31),4.8);
  vec2 slab=floor((p+vec2(2.42,1.31))/4.8);
  float tileId=noise(slab*7.0);
  float joint=min(cell.x,cell.y);
  float cut=1.-smoothstep(.007-aa,.011+aa,joint);
  float edge=smoothstep(.03,.16,joint);
  float g=texture2D(wear,vec2(p.x,-p.y)/64.+.5).r;
  float aggregate=(grit.r-.5)*.25+(pores.b-.5)*.18+(clouds.b-.5)*.23+(fleck.r-.5)*.18;
  float rough=clamp(.65+aggregate+.19*(tileId-.5),.3,1.);
  float chips=grit.b*.42+pores.g*.31+clouds.g*.2+fleck.g*.07;
  vec3 base=vec3(.093,.115,.132)*(.93+aggregate+.15*(tileId-.5));
  base*=.85+.15*edge;
  // Service lanes, bay perimeter, threshold hatching and docking stops.
  vec2 q=abs(s);
  float taxi=bar(s.x,.052)*smoothstep(2.,2.08,q.y);
  float outline=bar(q.x-parking,.073)*step(q.y,13.55)+bar(q.y-13.5,.071)*step(q.x,parking);
  outline*=1.-step(q.x,1.4)*step(12.,q.y);
  float dashes=bar(q.x-parking-.42,.045)*step(mod(s.y+14.,1.24),.75)*step(q.y,13.);
  float lanes=bar(q.x-17.5,.072)+bar(q.x-18.27,.05);
  float hazard=bar(q.x-17.88,.32)*smoothstep(.48,.53,fract((q.x+s.y)*1.32));
  float corners=bar(q.y-13.1,.052)*bar(q.x-parking+1.12,.69);
  float nose=bar(s.y+span,.064)*step(q.x,1.26);
  float stops=bar(s.y+span-1.,.04)*step(q.x,.75)+bar(s.y+span+1.,.04)*step(q.x,.75);
  float pigment=smoothstep(.23,.44,chips)*.9;
  float yellow=clamp(taxi+outline+lanes+hazard+nose,0.,1.);
  float ivory=clamp(corners+dashes+stops,0.,1.);
  base=mix(base,vec3(.85,.46,.046),yellow*pigment);
  base=mix(base,vec3(.67,.69,.63),ivory*pigment);
  float drain=bar(q.x-20.,.22);
  base=mix(base,vec3(.039,.047,.05)*(.51+.57*smoothstep(.21,.56,fract(14.*s.y))),drain);
  base*=1.-.53*cut;
  // Recessed circular tie-downs.
  vec2 hole=tile(s+vec2(2.,0.),4.);
  float d=length(hole);
  float anchor=1.-smoothstep(.091-aa,.101+aa,d);
  base=mix(base,vec3(.024,.03,.037)+vec3(.16)*line(d-.075,.009,aa),anchor*(1.-smoothstep(.028,.075,aa)));
  // Directional window projection across the polished concrete.
  vec2 sky=vec2(p.x+.31*p.y,p.y-.32*p.x);
  float aperture=1.-smoothstep(1.7,1.96,abs(mod(sky.x+3.7,7.4)-3.7));
  float cross=smoothstep(.06,.18,abs(mod(sky.y+1.83,3.66)-1.83));
  float sun=aperture*cross*smoothstep(4.,8.,abs(p.x))*(1.-smoothstep(22.,25.,abs(p.x)));
  float door=smoothstep(3.,24.,p.y)*(1.-smoothstep(9.,10.4,abs(p.x+.23*(32.-p.y))));
  vec2 mask=p*bayScale/maskWidth+.5;
  float inside=step(.02,min(mask.x,mask.y))*step(max(mask.x,mask.y),.98);
  vec2 shadowUv=vec2(mask.x,1.-mask.y);
  float direct=inside*(texture2DLodEXT(sunMask,shadowUv,2.5).r*.74+texture2DLodEXT(sunMask,shadowUv,4.7).r*.26);
  float ao=inside*(texture2DLodEXT(under,shadowUv,5.1).r*.53+texture2DLodEXT(under,shadowUv,6.35).r*.47);
  float contact=1.;
  for(int j=0;j<3;j++){
   vec2 df=(p*bayScale-wheels[j].xy)/wheels[j].zw;
   contact*=1.-.96*exp(-dot(df,df));
   contact*=1.-.56*exp(-.19*dot(df,df));
  }
  vec3 illumination=vec3(.52,.63,.74)+vec3(1.,.93,.77)*(.25+2.69*sun+4.54*door);
  illumination+=vec3(.18,.28,.41)*smoothstep(.0,28.,q.x);
  illumination*=.68+.32*exp(-.006*dot(p,p));
  vec3 concrete=base*illumination*(1.-.74*direct)*(1.-.73*ao);
  // A mirrored camera supplies real parallax. Mips soften distant reflections
  // while keeping the tyres and adjacent surfaces comparatively sharp.
  vec2 coord=projected.xy/projected.w*.5+.5;
  coord.y=1.-coord.y;
  vec3 v=normalize(eye-vBay);
  float fres=pow(max(0.,1.-v.y),3.7);
  float blur=clamp(rough*3.46+1.15*(1.-fres)-ao*.9,.4,4.7);
  vec2 uv=coord+warp*vec2(.078,.39)*rough;
  vec3 reflected=texture2DLodEXT(mirrorMap,clamp(uv,.002,.998),blur).rgb;
  reflected+=.19*texture2DLodEXT(mirrorMap,clamp(uv,.002,.998),blur+2.).rgb;
  float weight=receiver*(.13+.465*fres)*(1.37-rough)*(.66+.34*edge)*(1.-cut*.84)*(1.-.36*yellow);
  vec3 color=mix(concrete,reflected,weight);
  color*=g*contact*(1.-.23*ao)*(1.-.19*direct);
  color+=vec3(.02,.031,.042)*smoothstep(16.,50.,distance(eye,vBay));
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;

export function buildApron(T,room,spots,random){
 const reflection=target(T,512),under=target(T,512),sunMask=target(T,512);
 const mirror=new T.PerspectiveCamera(),ortho=new T.OrthographicCamera(-1,1,1,-1,.1,180);
 const white=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,toneMapped:false,fog:false});
 const black=new T.Color(0);
 const uniforms={};
 const wheels=Array.from({length:3},()=>new T.Vector4(0,0,.18,.42));
 const eye=new T.Vector3(),forward=new T.Vector3();
 for(const [k,value] of Object.entries({wear:floorPaint(T,spots,random),flecks:makeNoise(T,random),eye,wheels,
  mirrorMap:reflection.texture,under:under.texture,sunMask:sunMask.texture,
  parking:8,span:3,bayScale:1,receiver:1,maskWidth:20}))uniforms[k]={value};
 const material=new T.ShaderMaterial({uniforms,vertexShader:floorVertex,fragmentShader:floorFragment,extensions:{shaderTextureLOD:true}});
 const floor=new T.Mesh(new T.PlaneGeometry(56,64).rotateX(-Math.PI/2),material);
 floor.name='Sealed concrete';room.add(floor);
 let dirty=true,frame=0,last=new T.Matrix4(),lastShift=0,lastFov=0;
 function setPlane(a,feet,scale){
  if(uniforms.bayScale.value!==scale){
   uniforms.wear.value.dispose();
   uniforms.wear.value=floorPaint(T,spots,random,scale);
  }
  uniforms.bayScale.value=scale;uniforms.maskWidth.value=Math.max(a.len,a.span)*1.83;
  uniforms.parking.value=Math.min(11.9,Math.max(6.6,a.span*.5/scale+1.65));
  uniforms.span.value=Math.abs(feet[0].z)/scale;
  feet.forEach(({x,z,rx,rz},i)=>wheels[i].set(x,z,rx,rz));
  dirty=true;frame=0;
 }
 function prepare(renderer,scene,camera,low){
  const prev=renderer.getRenderTarget(),bg=scene.background,override=scene.overrideMaterial;
  const shadows=renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate=false;
  try{
   if(dirty){
    room.visible=false;scene.overrideMaterial=white;scene.background=black;
    const h=uniforms.maskWidth.value/2;
    ortho.left=-h;ortho.right=h;ortho.top=h;ortho.bottom=-h;
    ortho.position.set(0,95,0);ortho.up.set(0,0,-1);ortho.lookAt(0,0,0);
    for(const tgt of [under,sunMask]){
     ortho.updateProjectionMatrix();
     if(tgt===sunMask){
      // Project onto y=0 along the daylight direction.
      const m=ortho.projectionMatrix.elements;
      m[8]=-.62/h;m[12]=95*m[8];m[9]=.69/h;m[13]=95*m[9];
     }
     renderer.setRenderTarget(tgt);renderer.render(scene,ortho);
    }
    room.visible=true;scene.overrideMaterial=override;scene.background=bg;dirty=false;
   }
   camera.updateMatrixWorld();
   eye.copy(camera.position).divideScalar(uniforms.bayScale.value);
   const shift=camera.projectionMatrix.elements[8];
   const changed=!camera.matrixWorld.equals(last)||shift!==lastShift||lastFov!==camera.fov;
   if(changed&&(frame++%(low?3:1)===0||Math.abs(lastShift-shift)>.015)){
    last.copy(camera.matrixWorld);lastShift=shift;lastFov=camera.fov;
    const width=low?384:768;
    const height=clamp(Math.round(width/camera.aspect),192,768);
    if(reflection.width!==width||reflection.height!==height)reflection.setSize(width,height);
    mirror.position.copy(camera.position);mirror.position.y*=-1;
    camera.getWorldDirection(forward);forward.y*=-1;
    mirror.lookAt(forward.add(mirror.position));
    mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.projectionMatrix.elements[9]*=-1;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    floor.visible=false;
    renderer.setRenderTarget(reflection);renderer.render(scene,mirror);
   }
  }finally{
   renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=shadows;
   scene.background=bg;scene.overrideMaterial=override;floor.visible=true;room.visible=true;
  }
 }
 return {setPlane,prepare,floor};
}
