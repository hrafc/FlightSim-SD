// Map coordinates are in metres. The relief atlas is six 385² grids.
// Each sample stores height in sixteenths of a metre, sky exposure and forest cover.
export const N=385,STEP=36,HALF=(N-1)*STEP/2,TYPES=6;
const length=N*N, bytes=length*TYPES*4;
let samples;
const url=new URL('./assets/relief.bin?v=1.18.0',import.meta.url);
export async function loadRelief(){
 if(samples)return;
 const r=await fetch(url);
 if(!r.ok)throw Error('Missing island relief ('+r.status+')');
 decode(new Uint8Array(await r.arrayBuffer()));
}
function decode(b){
 if(b.length!==bytes)throw Error('Invalid relief.bin size. Extract the full game.');
 // Separate planes and delta coding keep the lossless height field small in a ZIP.
 const stride=length*TYPES;
 samples=new Uint8Array(bytes);
 let h=0;
 for(let i=0;i<stride;i++){
  if(i%N===0)h=0;
  h=(h+b[i]+(b[i+stride]<<8))&65535;
  samples[i*4]=h&255;samples[i*4+1]=h>>8;
  samples[i*4+2]=b[i+stride*2];samples[i*4+3]=b[i+stride*3];
 }
}
// Node tests use exactly the same data as the browser.
if(typeof window==='undefined'&&url.protocol==='file:'){
 const {readFileSync}=await import('node:fs');decode(readFileSync(url));
}
// Representative islands available from the free-flight route picker.
export const REGIONS=[
 {name:'Falcon Valley',climate:'Woodland',grid:[0,0],area:58,alt:920},
 {name:'Red Canyon',climate:'Desert',grid:[1,0],area:113,alt:1120},
 {name:'Frost Strait',climate:'Snow & ice',grid:[0,-1],area:79,alt:1460},
 {name:'Cinder Bay',climate:'Volcanic',grid:[-1,0],area:37,alt:1060},
 {name:'Pearl Cay',climate:'Tropical',grid:[0,1],area:13,alt:510},
 {name:'Amber Hills',climate:'Autumn',grid:[-1,-1],area:55,alt:850}
];
// Centre X, centre Z, elevation and district scale for each city.
export const SITES=[[[-1940,990,48,33],[2320,-1300,36,39]],
 [[-3720,-945,68,35],[3180,980,42,38]],
 [[-2270,-1040,28,30],[1950,-810,52,28]],
 [[-1690,680,68,31],[2230,1200,27,34]],
 [[-1230,-685,11,21],[1270,522,14,23]],
 [[-3100,875,60,37],[1800,75,43,33]]];
export function localMap(ix,iz){
 const seed=(Math.imul(ix,73856093)^Math.imul(iz,19349663))>>>0;
 const index=((ix+2*iz+3*Math.floor((iz+1)/4))%6+6)%6;
 const type=[0,1,4,5,2,3][index];
 const first=REGIONS[type].grid;
 const home=first[0]===ix&&first[1]===iz;
 return {type,east:!home&&(seed&32)?-1:1,south:!home&&(seed&512)?-1:1,seed};
}
export function citySites(a){
 const {east,south,seed,type}=a.map;
 return SITES[type].map(([x,z,y,size],i)=>({
  x:a.x+east*x,y,z:a.z+south*z,size,turn:((seed+i)%4)*Math.PI/2,side:Math.sign(x)
 }));
}
export function level(k,i,j){
 const at=(k*length+j*N+i)*4;
 return (samples[at]+samples[at+1]*256)/16-256;
}
export function value(k,i,j,channel){
 return samples[(k*length+j*N+i)*4+channel]/255;
}
// Match the two triangles of each rendered cell, including the diagonal.
export function elevation(k,x,z){
 if(Math.max(Math.abs(x),Math.abs(z))>=HALF)return -150;
 const X=(x+HALF)/STEP,Z=(z+HALF)/STEP,i=Math.floor(X),j=Math.floor(Z),u=X-i,v=Z-j;
 const b=level(k,i+1,j),c=level(k,i,j+1);
 if(u+v<=1){const a=level(k,i,j);return a+(b-a)*u+(c-a)*v}
 const d=level(k,i+1,j+1);return d+(c-d)*(1-u)+(b-d)*(1-v);
}
export function depthAtlas(T){
 const data=new Uint8Array(length*TYPES);
 for(let i=0;i<length*TYPES;i++){
  const h=(samples[i*4]+256*samples[i*4+1])/16-256;
  data[i]=Math.round(Math.max(0,Math.min(255,24-h*2)));
 }
 const tex=new T.DataTexture(data,N,N*TYPES,T.RedFormat);
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
export function accessRoad(x,k=0){
 const [cx,cz,,size]=SITES[k][x>0?1:0];
 const t=Math.max(0,Math.min(1,(Math.abs(x)-690)/(Math.abs(cx)-690-size*15.1)));
 return cz+Math.sign(x)*85*Math.sin(Math.PI*t)**2;
}
export function treePatch(k,ox,oz,count,spacing){
 // Generate in island space. Mirroring or revisiting an island keeps every tree in place.
 let seed=(k+813)*7567+ox*1739+oz*991;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const trees=[];
 for(let r=0;r<count;r++)for(let q=0;q<count;q++){
  const x=ox+(q+.07+.86*rand())*spacing,z=oz+(r+.07+.86*rand())*spacing;
  const i=Math.round((x+HALF)/STEP),j=Math.round((z+HALF)/STEP);
  if(rand()>value(k,i,j,3)*.84)continue;
  const [cx,cz,,scale]=SITES[k][x>0?1:0];
  if((Math.abs(x)<715&&Math.abs(z)<1453)||
    (Math.abs(x)<Math.abs(cx)&&Math.abs(z-accessRoad(x,k))<22)||
    (Math.max(Math.abs(x-cx),Math.abs(z-cz))<scale*15.1+14))continue;
  const y=elevation(k,x,z);
  if(y<6||y>665)continue;
  const size=(11+rand()*12+value(k,i,j,3)*5)*(k===1?.59:k===4?.82:1);
  const kind=rand()<.22?2:rand()<.52?0:1;
  trees.push(x,y-.025*size,z,size,kind,rand());
 }
 return new Float32Array(trees);
}

// A relief chart per terrain template. Panning is a pair of cheap canvas draws.
const charts=[];
function islandChart(k){
 if(charts[k])return charts[k];
 const can=document.createElement('canvas');can.width=can.height=N;
 const ctx=can.getContext('2d'),img=ctx.createImageData(N,N),b=img.data;
 for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
  const h=level(k,i,j),p=(j*N+i)*4;
  if(h<-63)continue;
  const shade=1+.38*Math.tanh((level(k,i+1,j+1)-level(k,i-1,j-1))/93);
  const trees=value(k,i,j,3),alt=Math.min(1,h/1150);
  if(h<0){b.set([29,102,112,Math.floor(223*(1+h/63))],p);continue}
  const land=h<4?[178,179,128]:[
   [69+110*alt-28*trees,118+50*alt-32*trees,89+64*alt-18*trees],
   [210-50*alt,156-72*alt,91-35*alt],[161+65*alt,188+51*alt,202+42*alt],
   [74+48*alt,101-18*alt,78+15*alt],[80-34*trees,160-43*trees,110-27*trees],
   [170-38*trees,134-55*trees,76-14*trees]
  ][k];
  b[p]=land[0]*shade;b[p+1]=land[1]*shade;b[p+2]=land[2]*shade;b[p+3]=255;
 }
 ctx.putImageData(img,0,0);charts[k]=can;return can;
}
export function paintChart(ctx,w,h,scale,pos,airports){
 ctx.fillStyle='#0a283a';ctx.fillRect(0,0,w,h);
 for(const a of airports){
  const x=w/2+(a.x-pos.x)*scale,z=h/2+(a.z-pos.z)*scale,r=HALF*scale;
  if(x<-r||z<-r||x>w+r||z>h+r)continue;
  ctx.save();ctx.translate(x,z);ctx.scale(a.map.east,a.map.south);
  ctx.drawImage(islandChart(a.map.type),-r,-r,2*r,2*r);ctx.restore();
  for(const town of citySites(a)){
   const size=town.size*30*scale;
   ctx.save();ctx.translate(x+(town.x-a.x)*scale,z+(town.z-a.z)*scale);
   ctx.fillStyle='#bcada0';ctx.fillRect(-size*.5,-size*.5,size,size);
   ctx.fillStyle='#6b6660';
   for(let p=-1;p<=1;p++)for(let q=-1;q<=1;q++){
    ctx.fillRect((p-.34)*size/3,(q-.34)*size/3,size*.225,size*.225);
   }
   ctx.restore();
  }
 }
 ctx.beginPath();
 for(let x=(w/2-pos.x*scale)%(scale*2000);x<w;x+=scale*2000){ctx.moveTo(x,0);ctx.lineTo(x,h)}
 for(let z=(h/2-pos.z*scale)%(scale*2000);z<h;z+=scale*2000){ctx.moveTo(0,z);ctx.lineTo(w,z)}
 ctx.strokeStyle='rgba(190,223,231,.12)';ctx.lineWidth=1;ctx.stroke();
}
