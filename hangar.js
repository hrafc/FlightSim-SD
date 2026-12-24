// Falcon maintenance bay. Dimensions are in metres. Only the menu uses this scene.
import {buildApron} from './bay-floor.js?v=1.18.0';

const TAU=Math.PI*2;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function randomSeries(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Merge structural steel, small equipment and luminaires by surface so the
// number of draw calls is independent of the number of rivets and fittings.
function workshop(T,root,groundKit=false){
 const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,14);
 const torus=new T.TorusGeometry(1,.17,7,24),up=new T.Vector3(0,1,0);
 const sets=[[],[]],colors=new Map(),tmp=new T.Object3D();
 const transforms=[new T.Matrix4()],rescale=[];
 function at(x,y,z,angle,fn){
  const m=new T.Matrix4().makeRotationY(angle);m.setPosition(x,y,z);
  transforms.push(transforms[transforms.length-1].clone().multiply(m));fn();transforms.pop();
 }
 function put(g,tint,lit=0){
  tmp.updateMatrix();
  if(!colors.has(tint))colors.set(tint,new T.Color(tint));
  sets[lit].push([g,new T.Matrix4().multiplyMatrices(transforms[transforms.length-1],tmp.matrix),colors.get(tint),transforms[1]]);
 }
 function box(x,y,z,w,h,d,c,rz=0,rx=0,ry=0){
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz,'YXZ');put(cube,c);
 }
 function lit(x,y,z,w,h,d,c){
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,0,0);put(cube,c,1);
 }
 function rod(x,y,z,a,b,c,r,color,rect=0){
  const dir=new T.Vector3(a-x,b-y,c-z);
  tmp.position.set((x+a)/2,(y+b)/2,(z+c)/2);
  tmp.scale.set(r,dir.length(),rect||r);
  tmp.quaternion.setFromUnitVectors(up,dir.normalize());put(rect?cube:cylinder,color);
 }
 function loop(x,y,z,r,c,ry=0,rx=0){
  tmp.position.set(x,y,z);tmp.scale.setScalar(r);tmp.rotation.set(rx,ry,0,'YXZ');put(torus,c);
 }
 function finish(){
  sets.forEach((list,k)=>{
   const count=list.reduce((s,[g])=>s+g.attributes.position.count,0);
   if(!count)return;
   const geo=new T.BufferGeometry();
   const pos=new Float32Array(count*3),nor=new Float32Array(count*3),rgb=new Float32Array(count*3),ix=[];
   const v=new T.Vector3(),n=new T.Matrix3(),pivot=groundKit?new Float32Array(count*3):null;let j=0;
   for(const [g,m,color,centre] of list){
    n.getNormalMatrix(m);
    for(const i of g.index.array)ix.push(i+j);
    for(let i=0;i<g.attributes.position.count;i++,j++){
     v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m).toArray(pos,3*j);
     v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n).toArray(nor,3*j);
     color.toArray(rgb,3*j);
     if(groundKit&&centre)v.setFromMatrixPosition(centre).toArray(pivot,3*j);
    }
   }
   for(const [name,data] of [['position',pos],['normal',nor],['color',rgb]])geo.setAttribute(name,new T.BufferAttribute(data,3));
   geo.setIndex(ix);geo.computeBoundingSphere();
   if(groundKit){
    const original=pos.slice();
    rescale.push(scale=>{
     for(let i=0;i<pos.length;i++)pos[i]=pivot[i]+(original[i]-pivot[i])/scale;
     geo.attributes.position.needsUpdate=true;
    });
   }
   const mat=k?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):new T.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.65,envMapIntensity:.22});
   if(!k)mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 bayPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bayPos=position;');
    shader.fragmentShader='varying vec3 bayPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 p=bayPos;
     float wall=max(abs(p.x)-25.,abs(p.z)-29.);
     float cells=abs(mod(p.z+4.,8.)-4.);
     float wash=smoothstep(-1.,2.,wall)*exp(-abs(p.y-8.3)*.65);
     float foot=mix(.49,1.,smoothstep(.0,1.1,p.y));
     float shadow=mix(.69,1.,smoothstep(.0,1.6,28.-abs(p.x)))*mix(.53,1.,smoothstep(.0,2.,32.-abs(p.z)));
     float sconces=exp(-length(vec2(mod(p.z,8.)-4.,p.y-4.9))*.80)*smoothstep(20.,27.,abs(p.x));
     float shafts=(1.-smoothstep(.0,3.,abs(mod(p.z-p.x*.47+5.0,8.)-4.)))*(1.-smoothstep(-22.,-2.,p.x))*(1.-smoothstep(2.,7.,p.y));
     float grain=fract(52.982*fract(dot(p,vec3(57.211,122.11,52.212))));
     outgoingLight*=foot*(.585+.13*grain)*shadow;
     outgoingLight*=.73+.27*smoothstep(0.,3.4,p.y);
     outgoingLight*=1.-.42*smoothstep(10.,15.,p.y);
     outgoingLight+=diffuseColor.rgb*(vec3(.39,.61,.89)*wash+vec3(2.4,1.32,.56)*sconces+vec3(.82,.84,.83)*shafts);
     #include <opaque_fragment>
    `);
   };
   const mesh=new T.Mesh(geo,mat);mesh.name=k?'Bay light strips':'Bay metalwork';root.add(mesh);
   list.length=0;
  });
  cube.dispose();cylinder.dispose();torus.dispose();return scale=>rescale.forEach(fn=>fn(scale));
 }
 return {box,lit,rod,loop,at,finish};
}

function markings(T,room){
 // A single painted decal atlas keeps wall stencils legible at grazing angles.
 const c=document.createElement('canvas');c.width=2048;c.height=1024;
 const q=c.getContext('2d'),cream='#e5e9d9',orange='#efb539',navy='#25333c';
 function text(t,x,y,size,color=cream,max=930){
  q.fillStyle=color;q.font='900 '+size+'px Arial, sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(t,x,y,max);
 }
 function rect(x,y,w,h,t){q.fillStyle=t;q.fillRect(x,y,w,h)}
 rect(0,0,512,512,navy);rect(0,0,512,20,orange);
 text('B A Y',256,86,67,orange,420);text('04',256,318,402,cream,476);
 rect(512,0,512,512,'#324653');rect(527,15,482,482,cream);rect(535,23,466,466,'#324653');
 // Winged falcon emblem.
 for(const sign of [-1,1]){
  q.save();q.translate(768,211);q.scale(sign,1);
  for(let i=0;i<3;i++){
   q.fillStyle=i?cream:orange;q.beginPath();q.moveTo(6,72-i*39);q.lineTo(115+i*42,-5-i*54);
   q.lineTo(85+i*42,41-i*54);q.lineTo(6,105-i*39);q.fill();
  }
  q.restore();
 }
 text('F A L C O N',768,383,66,cream,425);text('A I R   B A S E',768,450,31,orange);
 rect(1024,0,1024,248,navy);rect(1024,228,1024,20,orange);
 text('FALCON AIR BASE',1536,120,112);
 rect(1024,256,1024,248,orange);text('SWL   20 T',1536,390,166,'#232a2f');
 rect(0,512,1024,252,'#202a2d');text('FLIGHT   OPERATIONS',512,650,94);
 rect(1024,512,1024,252,'#173333');text('←    EXIT',1536,647,158,'#c6ffe7');
 rect(0,772,2048,252,'#e3a72d');
 for(let i=-1;i<13;i++){q.fillStyle='#191f21';q.beginPath();q.moveTo(i*190,772);q.lineTo(i*190+91,772);q.lineTo(i*190+210,1024);q.lineTo(i*190+119,1024);q.fill()}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const mat=new T.MeshBasicMaterial({map,toneMapped:false});
 const slots=[[0,0,512,512],[512,0,512,512],[1024,0,1024,248],[1024,256,1024,248],[0,512,1024,252],[1024,512,1024,252],[0,772,2048,252]];
 const pos=[],uv=[],ix=[];
 function sign(id,x,y,z,w,h,ang=0){
  const [u,v,a,b]=slots[id],base=pos.length/3;
  for(const [dx,dy] of [[0,0],[1,0],[1,1],[0,1]]){
   pos.push(x+Math.cos(ang)*(dx-.5)*w,y+(dy-.5)*h,z-Math.sin(ang)*(dx-.5)*w);
   uv.push((u+2+dx*(a-4))/2048,1-(v+2+(1-dy)*(b-4))/1024);
  }
  ix.push(base,base+1,base+2,base,base+2,base+3);
 }
 function finish(){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);room.add(new T.Mesh(g,mat));
 }
 return {sign,finish};
}

function structure(T,room){
 const {box:b,lit:l,rod:r,at,finish}=workshop(T,room);
 const paint=markings(T,room),sign=paint.sign,rand=randomSeries(76812);
 const steel=0x465864,edge=0x84949b,dark=0x202c33,navy=0x344c58,orange=0xe6a12b,white=0xe7f5ff;
 // Ribbed metal cladding, I-columns, electrical conduit and continuous high glazing.
 for(const side of [-1,1]){
  const X=d=>side*(28-d);
  b(X(-.11),6.8,0,.2,13.6,64,0x697980);
  b(X(.04),2.17,0,.12,4.35,64,0x354954);
  b(X(.14),4.4,0,.12,.17,64,orange);
  for(let i=-127;i<128;i++)b(X(.13),8.99,i*.25,.095,9.24,.043,0x52626d);
  for(const y of [.3,4.62,6.18,10.43,12.58])b(X(.26),y,0,.34,.15,64,dark);
  for(const y of [5.1,5.31,11.38])r(X(.41),y,-31.9,X(.41),y,31.9,.095,y===5.1?0x9d4537:edge);
  for(let z=-32;z<=32;z+=8){
   b(X(.49),6.75,z,1.04,13.5,.18,steel);
   for(const dx of [.18,1])b(X(dx),6.75,z,.13,13.5,.61,steel);
   b(X(.99),1.04,z,.36,2.08,.76,orange);
   for(let j=0;j<4;j++)b(X(1.18),.33+j*.47,z,.046,.2,.77,dark,0,.19);
   b(X(.57),.22,z,1.46,.44,1.24,0x4a5050);
   if(Math.abs(z)<32){
    b(X(1.11),3.1,z,.23,.55,.49,0x912820);
    r(X(1.13),3.42,z,X(1.13),8.33,z,.043,dark);
    b(X(1.24),3.05,z,.038,.16,.19,0xfff0ce);
    for(const sy of [-1,1])for(const h of [2.24,4.14,5.72,7.08,9.73])
     b(X(1.076),h,z+sy*.192,.035,.068,.068,edge);
   }
   if(z===32)continue;
   const m=z+4;
   if(z===8||z===-8||z===-24){
    b(X(.51),1.36,m,.65,2.72,4.25,dark);
    for(let i=0;i<14;i++)b(X(.88),.12+i*.175,m,.09,.158,3.83,0x707b7e);
    sign(6,X(.95),2.62,m,4.04,.28,-side*Math.PI/2);
    l(X(.82),2.98,m,.05,.06,2.65,0xffd99c);
   }
   if(z===0||z===-16||z===16){
    for(const d of [-1,1])r(X(.33),.6,m+3.65*d,X(.33),4.14,m-3.65*d,.097,edge,.077);
   }
   b(X(.24),8.33,m,.12,4.09,7.44,dark);
   for(let j=0;j<6;j++)for(let k=0;k<3;k++){
    const color=new T.Color(k===0?0xc0d4df:k===1?0xe0f3ff:0xffffff);
    color.multiplyScalar((.83+.28*rand())*(side===1?1:.8));
    l(X(.325),7.05+1.29*k,m+(j-2.5)*1.206,.045,1.214,1.146,color.getHex());
   }
   for(let i=-3;i<=3;i++)b(X(.48),8.35,m+i*1.207,.21,4.05,.05,edge);
   b(X(.45),6.32,m,.66,.17,7.27,steel);
   b(X(.47),4.94,m,.62,.18,2.45,dark);
   l(X(.8),4.9,m,.06,.10,2.31,0xffe6bc);
  }
  for(const z of [-20,4,20]){
   b(X(.64),8.28,z,.26,6.1,5.35,dark);
   sign(z===4?0:1,X(.79),8.28,z,5.22,5.88,-side*Math.PI/2);
  }
  // Twin rails and steel knee braces that support the bridge crane.
  b(X(1.88),10.99,0,1.24,.3,64,steel);
  b(X(1.88),11.23,0,.18,.24,64,edge);
  for(let z=-32;z<=32;z+=8)r(X(.84),7.48,z,X(3.24),12.65,z,.39,steel,.47);
 }
 // Anderson trusses, ridge bracing, roof battens and suspended cool work lights.
 for(const s of [-1,1]){
  b(s*14,14.55,0,28.38,.26,64,0x42515a,-s*.098);
  for(let x=1;x<29;x+=2)b(s*x,15.73-x*.098,0,.128,.3,64,steel);
  for(const x of [4,17])for(let i=-3;i<=3;i++)l(s*x,15.68-x*.098,i*8,1.08,.05,6.42,0xd1e4eb);
 }
 for(let z=-32;z<=32;z+=8){
  b(0,11.8,z,55,.23,.33,steel);
  for(const side of [-1,1]){
   r(0,15.68,z,side*27.3,13.02,z,.34,steel,.4);
   for(let i=0;i<9;i++){
    const x=i*3;
    r(side*x,11.84,z,side*(x+1.5),15.54-.098*(x+1.5),z,.17,edge,.18);
    r(side*(x+3),11.84,z,side*(x+1.5),15.54-.098*(x+1.5),z,.17,steel,.18);
    b(side*x,11.84,z,.48,.41,.38,dark);
   }
  }
  if(z!==32)for(const x of [-21,-13,-5,5,13,21]){
   for(const s of [-1,1])r(x,11.75,z,x+1.6*s,10.99,z,.033,edge);
   b(x,10.96,z,3.98,.2,.51,navy);
   for(const d of [-1,1])l(x,10.846,z+d*.134,3.83,.07,.17,white);
   if(Math.abs(x)===13)r(x,11.96,z,x+5*Math.sign(x),11.96,z+8,.077,edge);
  }
 }
 // The far door is parted, with a second closed segmented door opposite.
 for(const side of [1,-1]){
  const D=t=>side*(32-t),rot=side>0?Math.PI:0;
  const opening=side>0?10:0;
  b(0,13.52,D(-.1),56,4.93,.36,steel);
  for(const s of [-1,1]){
   const w=28-opening,cx=s*(opening+w/2);
   b(cx,5.62,D(0),w,11.24,.46,0x536571);
   for(let i=0;i<w*3;i++)b(s*(opening+.12+i/3),5.58,D(.263),.05,10.96,.08,0x374852);
   for(let x=opening;x<28;x+=4){
    b(s*x,5.61,D(.35),.24,11.24,.39,dark);
    if(x+4<=28){
     l(s*(x+2),7.79,D(.35),3.7,1.26,.094,0xb7d2df);
     for(const m of [1,2,3])b(s*(x+m),7.79,D(.42),.05,1.28,.08,dark);
    }
   }
   for(const y of [.45,3.7,7.12,8.48,10.9])b(cx,y,D(.35),w,.12,.19,dark);
   b(s*(opening+.34),5.48,D(.58),.12,10.95,.08,orange);
   for(let i=0;i<3;i++)b(s*(opening+.48),.15+i*.51,D(.4),.25,.25,.13,orange);
   if(side>0)sign(0,s*14,5.39,D(.63),2.85,3,rot);
   else sign(1,s*9,5.39,D(.63),2.85,3,rot);
   b(s*(opening+.54),10.5,D(.68),.34,.44,.28,dark);
   l(s*(opening+.54),10.5,D(.84),.21,.26,.12,0xff6339);
  }
  sign(2,0,12.19,D(.39),11,1.93,rot);
  if(side<0)sign(0,0,5.6,D(.65),6.5,6.8);
 }
 // Angular electric bridge crane and suspended hoist.
 const zc=13.3;
 for(const z of [zc,zc+1.36]){
  b(0,10.15,z,52,1.04,.4,0xca7924);
  b(0,10.69,z,52,.09,.63,orange);
  b(0,9.61,z,52,.13,.61,0xaf6220);
  for(let x=-25;x<=25;x+=2.5)b(x,10.15,z,.067,1.02,.52,orange);
 }
 for(const s of [-1,1])sign(3,s*11,10.16,zc-.283,3.45,.82,Math.PI);
 const kx=16;
 b(kx,9.48,zc+.68,2.6,.53,2.34,dark);
 b(kx,9.06,zc+.68,1.52,.42,1.2,orange);
 for(let i=0;i<4;i++)r(kx+(i-1.5)*.24,8.86,zc+.68,kx+(i-1.5)*.1,6.31,zc+.68,.043,dark);
 b(kx,6.21,zc+.68,.64,.65,.49,orange);
 for(let i=0;i<9;i++){
  const a=i*.48,c=a+.48;r(kx+.22*Math.sin(a),5.7+.22*Math.cos(a),zc+.68,kx+.22*Math.sin(c),5.7+.22*Math.cos(c),zc+.68,.091,dark);
 }
 // Service offices with illuminated windows, landings and an exposed stair.
 for(const s of [-1,1]){
  const X=d=>s*(28-d),m=s===1?-8:7;
  b(X(2.84),2.6,m,4.2,5.2,13.42,navy);
  b(X(2.94),5.24,m,4.82,.22,14.12,steel);
  b(X(5.36),2.68,m,2.4,.15,13.9,dark);b(X(6.48),1.67,m,.096,1.02,4.66,dark);
  for(let i=0;i<11;i++){
   const z=m+(i-5)*1.14;
   b(X(5.01),4.21,z,.19,1.52,1.18,dark);
   for(let j=0;j<2;j++)l(X(5.116),3.94+.72*j,z,.03,j?.58:.76,1.082,j?(i%4?0xf9d9a8:0xbacccc):i%3?0x997d60:0x49606b);
   b(X(6.51),3.29,z,.064,1.11,.064,orange);
   if(i%4===0)b(X(6.37),1.31,z,.19,2.62,.21,steel);
  }
  for(const y of [3.23,3.83])r(X(6.51),y,m-6.82,X(6.51),y,m+6.82,.069,orange);
  for(let i=0;i<15;i++){
   const z=m+6.95+i*.275, y=2.61-i*.177;
   b(X(5.77),y,z,1.44,.125,.31,edge);
   if(i%2===0)b(X(6.48),y+.51,z,.06,1.072,.06,orange);
  }
  for(const d of [5.07,6.48]){
   r(X(d),2.52,m+6.9,X(d),.02,m+10.92,.17,dark,.18);
   r(X(d),3.82,m+6.82,X(d),1.21,m+10.89,.072,orange);
  }
  sign(4,X(6.54),1.67,m,4.5,.87,-s*Math.PI/2);
  for(const z of [-25,24]){
   b(X(.51),1.31,z,.44,2.62,1.63,dark);b(X(.75),1.18,z,.09,2.36,1.36,0x687d83);
   l(X(.82),1.72,z,.05,.67,.85,0xf1dbad);sign(5,X(.86),2.71,z,1.47,.36,-s*Math.PI/2);
   for(let j=0;j<3;j++)b(X(.95),.89,z+1.6+j*.4,.26,1.33,.27,0xae291b);
  }
  for(const z of [-28,-17,16,27]){
   b(X(1.47),1.54,z,1.5,3.08,4.26,0x344348);
   for(let i=0;i<12;i++)b(X(2.29),.72+i*.161,z,.17,.08,3.87,edge);
   for(let i=-1;i<2;i++)b(X(2.38),1.53,z+i*1.72,.1,2.99,.076,dark);
  }
 }
 // Apron and control tower framed by the open south doors.
 l(0,-.088,77,190,.16,90,0xa5aaa7);
 l(0,29,116,212,80,.4,0xeaf7ff);
 for(let i=-9;i<=9;i++)b(i*5,.002,53,.037,.006,41,0x646e6d);
 for(let i=0;i<8;i++)b(0,.002,33+i*5,100,.006,.034,0x616969);
 for(const x of [-9.7,-9.41,0,9.41,9.7])b(x,.014,50,.132,.011,36,orange);
 for(let i=-3;i<=3;i++)b(0,.006,32.7+i*.24,54,.015,.082,dark);
 for(const s of [-1,1]){
  const x=9.6*s;
  for(let i=0;i<=5;i++){
   const pos=34+i*3;
   r(x,.01,pos,x,.94,pos,.19,orange);
   r(x,.25,pos,x,.39,pos,.2,dark);r(x,.68,pos,x,.82,pos,.2,dark);
   b(x,.048,pos,.38,.09,.43,steel);
  }
  for(const d of [14,29]){
   const x=d*s;
   r(x,0,57,x,10,57,.182,steel);b(x,10,57,2.1,.46,.59,steel);
   for(let j=-2;j<=2;j++)l(x+j*.394,10,56.67,.31,.32,.09,white);
   r(x,8.9,57,x+.9,9.8,57,.064,dark);r(x,8.9,57,x-.9,9.8,57,.064,dark);
  }
 }
 for(const x of [-38,-18,23,43]){
  b(x,2.36,88,18,4.7,16,0x7d8c93);
  for(const s of [-1,1])b(x+s*4.52,5.46,88,9.44,.27,16.3,steel,-s*.169);
  for(let i=-3;i<=3;i++){
   b(x+i*1.94,1.89,79.8,1.86,3.8,.29,0x526066);
   l(x+i*1.94,3.21,79.63,1.77,.6,.04,0xc3d7de);
  }
  b(x,4.66,79.66,18,.21,.33,orange);
 }
 at(4,0,86,-.25,()=>{
  b(0,5.48,0,3.74,10.96,3.7,0xaab5b6);
  for(let i=0;i<4;i++)b(-.85,1.5+i*2,-1.92,.59,1.58,.09,steel);
  for(const h of [10.33,10.89,13.13])b(0,h,0,6.99,.25,6.25,steel);
  b(0,11.94,0,6.1,1.95,5.34,0x294351);
  for(let i=-3;i<=3;i++)b(i,11.9,-2.72,.09,1.95,.16,edge);
  b(.5,13.62,0,2.36,.74,2.66,0xe3e1d7);
  for(const x of [-2,-1.62,1.54])r(x,13.05,0,x,14.4+x*.64,0,.074,steel);
  r(0,13.6,0,0,15.46,0,.11,steel);l(0,15.51,0,.16,.12,.16,0xff6532);
 });
 // Haze softens more distant ranges.
 for(let layer=0;layer<3;layer++){
  const ridge=new T.BufferGeometry(),pts=[],idx=[];
  for(let i=0;i<=320;i++){
   const x=-100+i*.625,v=i+layer*172;
   const y=17.5-5.3*layer+(2.2*Math.sin(v*.14)+4.8*Math.sin(v*.046)+1.4* Math.sin(v*.083)+rand())*(1.-layer*.22);
   pts.push(x,0,107-layer*5,x,y,107-layer*5);
   if(i)idx.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
  }
  ridge.setAttribute('position',new T.Float32BufferAttribute(pts,3));ridge.setIndex(idx);
  room.add(new T.Mesh(ridge,new T.MeshBasicMaterial({color:[0xb9ccda,0xa8bec9,0x80969c][layer],side:T.DoubleSide,toneMapped:false})));
 }
 paint.finish();finish();
}

function equipment(T,room){
 const {box:b,lit:l,rod:r,at,loop,finish}=workshop(T,room,true);
 const steel=0x5d707b,dark=0x1d282c,tire=0x141b1c,trim=0xb6c1bc,
       red=0xb73024,ochre=0xc4822d,gold=0xf5b334,wood=0x9d7750;
 const spots=[];
 function place(x,z,a,w,d,fn){
  at(x,0,z,a,fn);spots.push([x,z,w*.69,d*.78,a]);
 }
 function wheel(x,y,z,R,d){
  loop(x,y,z,R*.85,tire,Math.PI/2);
  r(x-d*.48,y,z,x+d*.48,y,z,R*1.87,tire);
  r(x-d*.52,y,z,x+d*.52,y,z,R*1.09,steel);
  r(x-d*.55,y,z,x+d*.55,y,z,R*.7,trim);
  r(x-d*.57,y,z,x+d*.57,y,z,R*.31,dark);
 }
 function tug(){
  b(0,.37,0,3.37,.37,1.63,dark);b(0,.64,0,3.42,.37,1.7,ochre);
  b(.82,1,0,1.69,.55,1.62,gold);
  b(-1.3,1,0,.81,.56,1.63,gold);
  for(const s of [-1,1]){
   for(const x of [-1.12,1.08]){
    at(x,0,s*.83,Math.PI*.5,()=>wheel(0,.43,0,.43,.28));
    b(x,.9,s*.89,1.05,.08,.28,dark);
   }
   for(let j=0;j<9;j++)b(.46+j*.102,1.05,s*.826,.042,.28,.02,dark);
   b(-.61,.91,.36*s,.55,.13,.53,dark);
   b(-.86,1.19,.36*s,.13,.56,.52,dark,.07);
   r(-.06,.76,s*.77,-.06,2.03,s*.77,.064,steel);
   r(-1.52,1.25,s*.77,-1.52,2.03,s*.77,.064,steel);
   r(-1.52,1.52,s*.77,-.06,1.52,s*.77,.036,steel);
   l(1.693,1.04,s*.62,.075,.16,.22,0xffebb2);
  }
  b(-.8,2.06,0,1.71,.13,1.75,gold);
  b(-1.31,2.17,0,.21,.08,.21,dark);l(-1.31,2.29,0,.153,.177,.153,0xff832a);
  b(1.69,.56,0,.23,.33,1.86,dark);
  for(let i=-3;i<=3;i++)b(1.82,.56,i*.24,.017,.32,.115,gold,0,-.39);
  r(-.05,.86,-.41,-.36,1.21,-.41,.066,dark);loop(-.36,1.21,-.41,.168,dark,0,1.11);
  b(1.68,1,0,.07,.45,.82,dark);for(let i=0;i<7;i++)b(1.73,.85+i*.056,0,.02,.018,.82,steel);
 }
 function chest(){
  for(const x of [-.51,.51])for(const z of [-.27,.27])wheel(x,.095,z,.092,.078);
  b(0,.17,0,1.31,.1,.79,dark);b(0,.65,0,1.26,.91,.77,red);
  b(0,1.11,0,1.32,.08,.81,steel);
  for(const s of [-1,1]){
   for(let j=0;j<6;j++){
    b(0,.44+j*.111,s*.391,1.11,.024,.021,dark);
    b(0,.47+j*.111,s*.409,.93,.022,.035,trim);
   }
   r(s*.71,.88,-.29,s*.71,.88,.29,.047,trim);
  }
  b(.41,1.25,.04,.32,.22,.38,dark);b(-.21,1.18,.06,.37,.075,.14,ochre);
 }
 function steps(){
  for(const s of [-1,1]){
   for(const z of [-1.47,1.37])wheel(.61*s,.119,z,.119,.1);
   b(.61*s,.22,0,.132,.115,3.25,dark);
   for(const z of [.74,1.4]){
    b(.61*s,1.55,z,.076,2.71,.076,steel);
    b(.61*s,3.34,z,.052,1.11,.052,gold);
   }
   r(.61*s,.24,-1.54,.61*s,2.83,.78,.135,steel,.14);
   r(.61*s,.25,1.42,.61*s,2.78,.41,.075,steel);
   for(const y of [.72,1.17]){
    r(.61*s,y,-1.52,.61*s,y+2.69,.66,.058,gold);
    r(.61*s,y+2.69,.66,.61*s,y+2.69,1.53,.058,gold);
   }
   for(const z of [-1.48,-.43,.57])b(.61*s,2.53+z*1.19,z,.046,1.12,.046,gold);
  }
  for(let j=0;j<10;j++){
   b(0,.34+j*.256,-1.43+j*.21,1.26,.091,.276,0x879497);
   b(0,.34+j*.256,-1.573+j*.21,1.26,.06,.035,ochre);
  }
  b(0,2.825,1,1.38,.13,1.17,steel);b(0,2.93,1.55,1.32,.16,.05,gold);
 }
 function pallets(){
  for(let n=0;n<2;n++){
   const x=n*1.54-.77;
   for(const z of [-.5,0,.5])b(x,.092,z,1.41,.171,.16,wood);
   b(x,.189,0,1.47,.064,1.35,0x704e2c);
   const h=n===1?.79:1.26;
   b(x,h*.5+.22,0,1.37,h,1.24,0x797556);
   for(const s of [-1,1]){
    b(x,.225+h*.5,s*.616,1.31,.086,.049,0x484c40);
    b(x+.51*s,.246+h*.5,0,.08,h+.06,1.29,dark);
    b(x,.45,s*.645,.25,.19,.021,trim);
   }
  }
 }
 function cone(){
  b(0,.039,0,.44,.078,.44,tire);
  for(let i=0;i<11;i++)r(0,.077+i*.061,0,0,.139+i*.061,0,.291-.023*i,(i===4||i===5||i===8)?0xf0f0d7:0xf1631e);
 }
 place(15.15,13.8,-1.1,3.8,1.9,tug);
 place(-16,-15.7,1.88,3.8,1.9,tug);
 for(const [x,z,a] of [[11,-3,-.6],[-11,7,.13],[4,14,.62],[-2,-16,1.2],[15,11,.96],[-17,-18,.9],[20,-5,.34]])place(x,z,a,1.45,.84,chest);
 for(const [x,z,a] of [[16.55,-14,1.5],[-17,14,-.54],[-6,21.5,2.3],[21.5,5,1.12]])place(x,z,a,1.58,3.24,steps);
 for(const [x,z] of [[11,18],[8,20],[-13,17],[16,-20],[-16,-19],[14,23],[-22,2],[5,-24],[-6,-23],[-22,-9],[21,11],[21,14],[18,10]])place(x,z,.1,3.11,1.6,pallets);
 for(const x of [-10.65,10.65])for(const z of [-13,-7,7,13])place(x,z,0,.48,.52,cone);
 // Cable coils, reels and floor hoses beside the ground equipment.
 for(const s of [-1,1]){
  at(11*s,0,s===1?-3:7,0,()=>{
   for(let i=0;i<5;i++)loop(1,.05+i*.039,1,.42+i*.026,dark,0,Math.PI/2);
   r(0,.27,.25,0,.044,.31,.063,dark);
   for(let j=0;j<11;j++){
    const u=j*Math.PI/11;
    r(.50+.49*Math.cos(u),.037,1+.49*Math.sin(u),.50+.49*Math.cos(u+Math.PI/11),.037,1+.49*Math.sin(u+Math.PI/11),.05,dark);
   }
   let a=0,c=.31;
   for(let i=0;i<=43;i++){
    const u=i/43,x=Math.sin(u*6.28)*1.33-1.42*s*u,z=.31+6.43*u;
    r(a,.044,c,x,.044,z,.065,dark);a=x;c=z;
   }
  });
 }
 return {spots,scale:finish()};
}

// Collect the low points of the three sets of wheels in aircraft space.
// Sample the visible skin independently for framing during the full orbit.
function lightSpill(T,room){
 // Feathered shafts in the dusty air and optical bloom around the glazed panels.
 // A single transparent mesh is also visible in the floor reflection.
 const pos=[],rgb=[],uv=[],kind=[],ix=[];
 function patch(corner,col,alpha,type=0){
  const k=kind.length;
  for(let i=0;i<4;i++){
   pos.push(...corner[i]);rgb.push(...col,alpha);kind.push(type);uv.push(i===1||i===2?1:0,i>1?1:0);
  }
  ix.push(k,k+1,k+2,k,k+2,k+3);
 }
 function glow(x,y,z,dx,dy,dz,c,k){
  patch([[x-dx,y-dy,z-dz],[x+dx,y-dy,z+dz],[x+dx,y+dy,z+dz],[x-dx,y+dy,z-dz]],c,k);
 }
 for(const s of [-1,1]){
  for(let i=-28;i<=28;i+=8){
   if(i!==4&&Math.abs(i)!==20){
    glow(s*26.36,8.35,i,0,6.1,7.44,[.61,.83,1],.165);
    if(s===1){
     const x=26.51;
     patch([[4,.05,i-13.4],[4,.05,i-1.6],[x,10.36,i+3.68],[x,10.36,i-3.68]],[.86,.89,1],.093,1);
    }
   }
   glow(s*26.74,4.87,i,0,1.08,2.7,[1,.65,.25],.28);
   glow(s*26.74,4.87,i,0,.24,2.74,[1,.83,.47],.42);
  }
  for(const z of [-24,-16,-8,0,8,16,24])for(const x of [5,13,21]){
   glow(s*x,10.7,z,3.83,.81,0,[.61,.87,1],.22);
  }
 }
 glow(0,5.15,30.75,20,13,0,[.73,.859,1],.207);
 const geo=new T.BufferGeometry();
 for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['tint',rgb,4],['kind',kind,1]])geo.setAttribute(name,new T.Float32BufferAttribute(data,n));
 geo.setIndex(ix);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 st;
  varying vec4 paint;
  varying float shaft;
  attribute vec4 tint;
  attribute float kind;
  void main(){
   st=uv;paint=tint;shaft=kind;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   #include <logdepthbuf_vertex>
  }`,
 fragmentShader:`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 st;
  varying vec4 paint;
  varying float shaft;
  void main(){
   #include <logdepthbuf_fragment>
   vec2 d=(st-.5)*2.;
   float strength=pow(max(0.,1.-dot(d,d)),3.);
   if(shaft>.5){
    float strut=abs(fract(st.x*6.)-.5);
    strength=st.y*st.y*smoothstep(.0,.13,1.-abs(d.x))*(1.-.86*smoothstep(.37,.49,strut));
   }
   gl_FragColor=vec4(paint.rgb,paint.a*strength);
  }`});
 mat.forceSinglePass=true;
 const o=new T.Mesh(geo,mat);o.renderOrder=5;o.name='Skylight diffusion';room.add(o);
}

function measure(T,model,a,pass=0){
 model.updateMatrixWorld(true);
 const v=new T.Vector3(),skin=[],tracks=[[],[],[]];
 let min=Infinity,top=-Infinity;
 model.traverseVisible(o=>{
  if(!o.isMesh)return;
  const p=o.geometry.attributes.position,step=Math.max(1,Math.floor(p.count/520));
  // Keep the true extremities of the mesh in the fit, even on large
  // material batches where the stride can miss a nose or a wingtip.
  const ends=Array.from({length:6},()=>new T.Vector3());
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
   if(i===0){for(const end of ends)end.copy(v)}
   else{
    if(v.x<ends[0].x)ends[0].copy(v);
    if(v.x>ends[1].x)ends[1].copy(v);
    if(v.y<ends[2].y)ends[2].copy(v);
    if(v.y>ends[3].y)ends[3].copy(v);
    if(v.z<ends[4].z)ends[4].copy(v);
    if(v.z>ends[5].z)ends[5].copy(v);
   }
   min=Math.min(min,v.y);top=Math.max(top,v.y);
   if(i%step===0)skin.push(v.x,v.y,v.z);
   if(v.y>.97)continue;
   const band=v.z<-.075*a.len&&Math.abs(v.x)<a.span*.11?0:v.x<0?1:2;
   tracks[band].push(v.x,v.y,v.z);
  }
  for(const end of ends)skin.push(end.x,end.y,end.z);
 });
 const feet=tracks.map((arr,k)=>{
  let floor=99;
  for(let j=1;j<arr.length;j+=3)floor=Math.min(floor,arr[j]);
  const margin=a.heavy?.16:.09;
  let left=99,right=-99,start=99,end=-99;
  for(let j=0;j<arr.length;j+=3){
   if(arr[j+1]>floor+margin)continue;
   left=Math.min(left,arr[j]);right=Math.max(right,arr[j]);
   start=Math.min(start,arr[j+2]);end=Math.max(end,arr[j+2]);
  }
  const rx=Math.max(.22,(right-left)*.58+.125),rz=Math.max(.36,(end-start)*.58+.164);
  return {x:(left+right)/2,z:(start+end)/2,rx,rz,clearance:floor-min};
 });
 // Some supplied meshes are authored in a nose-high takeoff pose. Solve
 // for the resting attitude from the actual lowest point on each tyre.
 const nose=feet[0],leftGear=feet[1],rightGear=feet[2];
 const run=(leftGear.z+rightGear.z)/2-nose.z;
 const rise=(leftGear.clearance+rightGear.clearance)/2-nose.clearance;
 if(pass<3&&run>1&&Math.abs(rise)>.002){
  model.rotation.x+=clamp(Math.atan2(rise,run),-.115,.115);
  return measure(T,model,a,pass+1);
 }
 model.position.y-=min;
 model.updateMatrixWorld(true);
 for(let j=1;j<skin.length;j+=3)skin[j]-=min;
 return {feet,skin:new Float32Array(skin),height:top-min,centre:model.position.y};
}

export function createHangar(T,scene){
 scene.background=new T.Color(0xacc7d7);
 scene.fog=new T.FogExp2(0x93afc1,.008);
 const room=new T.Group();room.name='Falcon Air Base / Maintenance 04';scene.add(room);
 structure(T,room);lightSpill(T,room);
 const kit=equipment(T,room);
 const floor=buildApron(T,room,kit.spots,randomSeries(114));
 const parking=new T.Group();scene.add(parking);
 const wedge=new T.BoxGeometry(1,1,1),yellow=new T.MeshStandardMaterial({color:0xe79519,roughness:.65});
 const buffer=new T.MeshStandardMaterial({color:0x182122});
 const chocks=[];
 for(let i=0;i<6;i++){
  const group=new T.Group(),body=new T.Mesh(wedge,yellow);group.add(body);
  for(const s of [-1,1]){
   const band=new T.Mesh(wedge,buffer);band.scale.set(.12,1.035,1.03);band.position.x=s*.29;group.add(band);
  }
  parking.add(group);chocks.push(group);
 }
 const top=new T.HemisphereLight(0xc0d9fc,0x3c4656,.87);scene.add(top);
 const light=(c,p,x,y,z)=>{
  const d=new T.DirectionalLight(c,p);d.position.set(x,y,z);scene.add(d);return d;
 };
 light(0xffe6c6,2.23,9,13,17);
 light(0xceeaff,.76,-7,7,-9);
 light(0xd3edff,.62,-1,1,4);
 // Floor-level light from the apron and skylight banks.
 const fill=new T.PointLight(0xbde2ff,160,40,2);
 fill.position.set(-6,8.5,-4);room.add(fill);
 const soft=new T.PointLight(0xffc284,107,34,2);soft.position.set(13,6,6);room.add(soft);
 let scale=1,shape=null,cube=null;
 function setPlane(model,a){
  const extent=Math.max(a.len,a.span);
  scale=Math.max(1,extent/22);
  kit.scale(scale);room.scale.setScalar(scale);scene.fog.density=.0072/scale;
  fill.intensity=130*scale*scale;fill.distance=34*scale;
  soft.intensity=111*scale*scale;soft.distance=30*scale;
  shape=measure(T,model,a);
  floor.setPlane(a,shape.feet,scale);
  shape.feet.forEach((f,i)=>{
   for(let j=0;j<2;j++){
    const block=chocks[2*i+j],s=j===0?1:-1;
    block.visible=f.clearance<.33;
    block.position.set(f.x,.062,f.z+s*(f.rz*.8+.054));
    block.scale.set(f.rx*1.72,.114,.19);block.rotation.x=-s*.18;
   }
  });
  // Only preview materials are clones. No flight-ready geometry is modified.
  model.traverse(o=>{if(o.isMesh){
   const mat=o.material;
   mat.envMapIntensity=a.id==='b2'?.23:.41;
   if(a.id==='b2')mat.metalness*=.32;
   if(a.id==='gripen')mat.metalness*=.68;
   mat.roughness=clamp(mat.roughness,.39,.69);
   if(mat.transparent||/glass|canopy|windshield/i.test(mat.name)){
    mat.envMapIntensity=1.45;mat.roughness=Math.min(mat.roughness,.16);
   }
   if(!mat.transparent){
    mat.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n roughnessFactor=max(roughnessFactor,0.33);');
    };
   }
   if(cube)mat.envMap=cube.texture;
  }});
 }
 function capture(renderer,model){
  if(cube)return;
  cube=new T.WebGLCubeRenderTarget(128,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
  const probe=new T.CubeCamera(.23,440,cube);
  probe.position.set(0,2.5*scale,0);
  model.visible=false;parking.visible=false;floor.floor.visible=false;
  try{probe.update(renderer,scene)}finally{model.visible=true;parking.visible=true;floor.floor.visible=true}
  model.traverse(o=>{if(o.isMesh){o.material.envMap=cube.texture;o.material.needsUpdate=true}});
 }
 function frame(cam,a,angle,pitch,zoom,clean){
  const aspect=cam.aspect;
  pitch=clamp(pitch,.03,.398);
  const dx=Math.sin(angle),dz=Math.cos(angle),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const focus=shape.centre+.13*shape.height;
  const film=Math.tan(36*Math.PI/360);
  const extent=Math.max(a.len,a.span);
  let d=extent*.77;
  const p=shape.skin;
  const width=clean?.78:aspect<1.12?.54:.586, height=clean?.67:.465;
  const tx=film*aspect*width,ty=film*height;
  // Fit the near wingtip and tail as well as the nose. A projected-bounds
  // offset keeps the jet beside the navigation, even at oblique angles.
  for(let i=0;i<p.length;i+=3){
   const lateral=p[i]*dz-p[i+2]*dx,along=p[i]*dx+p[i+2]*dz,h=p[i+1]-focus;
   const y=h*cp-along*sp,z=h*sp+along*cp;
   d=Math.max(d,Math.abs(lateral)/tx+z,Math.abs(y)/ty+z);
  }
  d*=zoom;
  const maxD=Math.min(18.9*scale,(8.57*scale-focus)/Math.max(sp,.01));
  const dist=Math.min(maxD,Math.max(extent*.73,d));
  let x0=10,x1=-10,y0=10,y1=-10;
  for(let i=0;i<p.length;i+=3){
   const lateral=p[i]*dz-p[i+2]*dx,along=p[i]*dx+p[i+2]*dz,h=p[i+1]-focus;
   const dep=Math.max(.8,dist-along*cp-h*sp);
   const x=lateral/(film*aspect*dep),y=(h*cp-along*sp)/(film*dep);
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
  }
  cam.position.set(dx*cp*dist,focus+sp*dist,dz*cp*dist);
  cam.lookAt(0,focus,0);
  const factor=clamp(Math.max((x1-x0)*.5/width,(y1-y0)*.5/height)*zoom,.57,5.25);
  cam.fov=2*Math.atan(film*factor)*180/Math.PI;cam.far=215*scale;cam.updateProjectionMatrix();
  const pm=cam.projectionMatrix;
  pm.elements[8]=clamp((x0+x1)*.5/factor-(clean?0:.297),-.79,.79);
  pm.elements[9]=clamp((y0+y1)*.5/factor-(clean?0:.007),-.61,.61);
  cam.projectionMatrixInverse.copy(pm).invert();
 }
 function display(renderer,cam,model,low){
  capture(renderer,model);
  floor.prepare(renderer,scene,cam,low);
  renderer.render(scene,cam);
 }
 return {room,frame,setPlane,display};
}
