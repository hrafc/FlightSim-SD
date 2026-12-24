import {makeGearRig,poseGear} from './gear.js?v=1.18.0';
import {plumeLayers,heat} from './exhaust.js?v=1.18.0';
import {TVC,axisFor,nozzleWeight,rotate} from './tvc.js?v=1.18.0';
export const AIRCRAFT=[
{id:'hawk',name:'BAE Systems Hawk T1',short:'Hawk T1',type:'Advanced jet trainer',price:0,len:11.9,span:9.4,mass:5100,max:285,stall:45,accel:8.6,turn:.70,roll:2.1,boost:false,engines:1,gear:1.55,desc:' forgiving handling / excellent training aircraft'},
{id:'su27',name:'Sukhoi Su-27 Flanker',short:'Su-27 Flanker',type:'Air superiority fighter',price:5000,len:21.9,span:14.7,mass:23400,max:690,stall:65,accel:12,turn:.76,roll:2.2,boost:true,engines:2,gear:1.9,desc:'Twin-engine power and sustained turns'},
{id:'gripen',name:'Saab JAS 39 Gripen',short:'JAS 39 Gripen',type:'Multirole fighter',price:12500,len:14.1,span:8.4,mass:8500,max:620,stall:55,accel:13,turn:.93,roll:2.8,boost:true,engines:1,gear:1.65,desc:'Canard-delta agility and rapid response'},
{id:'f14',name:'Grumman F-14 Tomcat',short:'F-14 Tomcat',type:'Fleet defense interceptor',price:20000,len:19.1,span:19.5,mass:27000,max:690,stall:67,accel:11.5,turn:.63,roll:1.7,boost:true,engines:2,gear:2,desc:'Variable-sweep wings and carrier capability'},
{id:'rafale',name:'Dassault Rafale M',short:'Rafale M',type:'Carrier-capable multirole fighter',price:28000,len:15.27,span:10.51,mass:15000,max:530,stall:54,accel:13.8,turn:1.04,roll:2.8,boost:true,engines:2,gear:2.4765,desc:'Twin-engine canard-delta agility and naval deck capability'},
{id:'su37',name:'Sukhoi Su-37 Terminator',short:'Su-37 Terminator',type:'Thrust-vectoring demonstrator',price:35000,len:22.2,span:14.7,mass:25000,max:690,stall:58,accel:14,turn:1.06,roll:2.6,boost:true,engines:2,gear:1.9,vector:true,desc:'Supermaneuverable thrust-vectoring airframe'},
{id:'f22',name:'Lockheed Martin F-22 Raptor',short:'F-22 Raptor',type:'Stealth air superiority fighter',price:60000,len:18.9,span:13.6,mass:26000,max:680,stall:58,accel:16,turn:1.02,roll:2.7,boost:true,engines:2,gear:2,vector:true,desc:'High thrust, supercruise and agile handling'},
{id:'su57',name:'Sukhoi Su-57 Felon',short:'Su-57 Felon',type:'Fifth-generation fighter',price:75000,len:20.1,span:14.1,mass:25000,max:720,stall:56,accel:16.5,turn:1.12,roll:2.8,boost:true,engines:2,gear:2,vector:true,desc:'Extreme agility and high-energy performance'},
{id:'concorde',name:'British Airways Concorde',short:'Concorde',type:'Supersonic passenger airliner',price:100000,len:61.66,span:24.83,mass:185000,max:605,stall:76,accel:7.6,turn:.24,roll:.65,boost:true,engines:4,gear:4.939594,heavy:true,ceiling:20000,desc:'Four-engine supersonic legend / Mach 2 cruise and long-runway operations'},
{id:'b2',name:'Northrop Grumman B-2 Spirit',short:'B-2 Spirit',type:'Stealth flying-wing aircraft',price:125000,len:21.51,span:52.43,mass:152000,max:280,stall:66,accel:5.8,turn:.24,roll:.65,boost:false,engines:4,gear:3.108664,heavy:true,ceiling:15240,desc:'Wide flying-wing airframe / subsonic high-altitude flight and long-runway operations'},
{id:'sr71',name:'Lockheed SR-71 Blackbird',short:'SR-71 Blackbird',type:'Supersonic high-altitude reconnaissance aircraft',price:150000,len:32.74,span:16.53,mass:69000,max:960,stall:76,accel:10.4,turn:.24,roll:.85,boost:true,engines:2,gear:2.474467,heavy:true,ceiling:26000,desc:'Mach 3 high-altitude flight / twin afterburners and all-moving canted rudders'},
{id:'mig29',name:'Mikoyan MiG-29 Fulcrum',short:'MiG-29 Fulcrum',type:'Air superiority fighter',price:9500,len:17.36,span:11.16,mass:15400,max:680,stall:59,accel:13.6,turn:.97,roll:2.55,boost:true,engines:2,gear:1.94118,desc:'Quick nose response and strong climb from two afterburning engines'},
{id:'typhoon',name:'Eurofighter Typhoon',short:'Eurofighter Typhoon',type:'Canard-delta multirole fighter',price:39500,len:16.12,span:11.06,mass:16500,max:665,stall:53,accel:15.7,turn:1.08,roll:2.95,boost:true,engines:2,gear:2.12095,desc:'Fast rolls and tight turns with forward canards and delta-wing elevons'},
{id:'f15ex',name:'Boeing F-15EX Eagle II',short:'F-15EX Eagle II',type:'Heavy multirole fighter',price:46000,len:19.42,span:13.01,mass:25900,max:735,stall:64,accel:15.1,turn:.85,roll:2.2,boost:true,engines:2,gear:2.435,desc:'High-speed interceptor with external tanks, Sidewinders and AMRAAMs'},
{id:'f35a',name:'Lockheed Martin F-35A Lightning II',short:'F-35A Lightning II',type:'Stealth multirole fighter',price:54000,len:15.7,span:10.69,mass:22300,max:535,stall:57,accel:14.5,turn:.95,roll:2.5,boost:true,engines:1,gear:2.265,desc:'Single-engine stealth fighter with flaperons and a panoramic cockpit display'},
{id:'a37b',name:'Cessna A-37B Dragonfly',short:'Cessna A-37B Dragonfly',type:'Light attack jet',price:0,len:10.18,span:11.96,mass:4370,max:226,stall:38,accel:7.7,turn:.79,roll:2.05,boost:false,engines:2,gear:1.05045,desc:'Twin-engine starter with gentle handling for low passes'},
];
export const LIVERIES=[['factory','Factory finish',null],['arctic','Arctic gray',0x9caab2],['night','Midnight',0x242e35],['desert','Desert sand',0xb79a73],['demo','Display red',0x9d2933]];
// Imported source assets: standard GLB buffers, authored normals, UVs and embedded PBR textures.
export function loadAircraft(T,a){return loadModel(T,a)}
// Environment GLBs are baked into the same flat, indexed material batches as the airframes.
export async function loadModel(T,a,scenery=false){
 const r=await fetch(`assets/${a.id}.glb?v=1.18.0`);if(!r.ok)throw Error(`Missing ${a.id}.glb (${r.status})`);
 const b=await r.arrayBuffer(),d=new DataView(b);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2)throw Error('Invalid GLB');
 const n=d.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,n))),off=28+n;
 const types={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array},sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 const read=i=>{const x=j.accessors[i],v=j.bufferViews[x.bufferView],p=off+(v.byteOffset||0)+(x.byteOffset||0),C=types[x.componentType];return new C(b,p,x.count*sizes[x.type])};
 const texCache=new Map();const tex=(i,srgb=false)=>{if(i===undefined)return Promise.resolve(null);const key=i+':'+srgb;if(texCache.has(key))return texCache.get(key);const task=(async()=>{const im=j.images[j.textures[i].source],v=j.bufferViews[im.bufferView],url=URL.createObjectURL(new Blob([new Uint8Array(b,off+(v.byteOffset||0),v.byteLength)],{type:im.mimeType}));try{const img=await new Promise((ok,fail)=>{const image=new Image();image.onload=()=>ok(image);image.onerror=()=>fail(Error('Texture decode failed: '+a.id));image.src=url});const t=new T.Texture(img);t.flipY=false;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;const sampler=j.samplers?.[j.textures[i].sampler];
 t.wrapS=scenery&&sampler?.wrapS===33071?T.ClampToEdgeWrapping:T.RepeatWrapping;
 t.wrapT=scenery&&sampler?.wrapT===33071?T.ClampToEdgeWrapping:T.RepeatWrapping;
 t.anisotropy=scenery?8:4;t.needsUpdate=true;return t}finally{URL.revokeObjectURL(url)}})();texCache.set(key,task);return task};
 const mats=await Promise.all(j.materials.map(async m=>{const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[1,1,1,1],mr=await tex(p.metallicRoughnessTexture?.index);return new T.MeshStandardMaterial({name:m.name,alphaTest:m.alphaMode==='MASK'?(m.alphaCutoff??.5):0,emissive:new T.Color(...(m.emissiveFactor||[0,0,0])),emissiveIntensity:m.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1,color:new T.Color(c[0],c[1],c[2]),map:await tex(p.baseColorTexture?.index,true),normalMap:await tex(m.normalTexture?.index),metalnessMap:mr,roughnessMap:mr,metalness:p.metallicFactor??.12,roughness:p.roughnessFactor??.65,side:T.DoubleSide,transparent:m.alphaMode==='BLEND',opacity:c[3],depthWrite:m.alphaMode!=='BLEND'})}));
 const model=new T.Group();for(const node of j.nodes){for(const p of j.meshes[node.mesh].primitives){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(read(p.attributes.POSITION),3));if(p.attributes.NORMAL!==undefined)g.setAttribute('normal',new T.BufferAttribute(read(p.attributes.NORMAL),3));if(p.attributes.TEXCOORD_0!==undefined)g.setAttribute('uv',new T.BufferAttribute(read(p.attributes.TEXCOORD_0),2));g.setIndex(new T.BufferAttribute(read(p.indices),1));if(!g.hasAttribute('normal'))g.computeVertexNormals();g.computeBoundingBox();const mesh=new T.Mesh(g,mats[p.material]);mesh.name=node.name;mesh.userData=node.extras||{};mesh.castShadow=!mesh.material.transparent;mesh.receiveShadow=scenery;model.add(mesh)}}if(!scenery)model.userData={exhaust:j.extras.exhaust};return model;
}
export function prepareAircraft(T,source,a,livery='factory'){
 const model=source.clone(true),wings=[],flaps=[],tails=[],controls=[],nozzles=[],gear=new T.Group(),gearOff=new T.Group();model.add(gear,gearOff);
 const tint=LIVERIES.find(l=>l[0]===livery)?.[2],groups=new Map();
 for(const o of [...model.children]){if(!o.isMesh)continue;o.material=o.material.clone();const {role,pivot,hingeAxis,parentSweep,sideIndex,surface}=o.userData;if(tint!=null&&!o.material.transparent&&!/cockpit|seat|vc_|wheel|gear|glass|light|engine|nozzle|hud/i.test(o.name+' '+o.material.name))o.material.color.setHex(tint);
 if(role==='gear_on'){gear.add(o);continue}if(role==='gear_off'){gearOff.add(o);continue}if(!pivot||!['flap','flaperon','aileron','elevon','tail','canard','leading','rudder','brake','sweep'].includes(role))continue;
 const key=role+':'+(surface||o.name);let g=groups.get(key);if(!g){g=new T.Group();g.position.set(...pivot);g.userData.sideIndex=sideIndex??(pivot[0]<0?0:1);g.userData.role=role;g.userData.parentSweep=parentSweep;g.name=o.name;g.userData.hingeAxis=hingeAxis?new T.Vector3(...hingeAxis).normalize():new T.Vector3(1,0,0);model.add(g);groups.set(key,g);if(role==='sweep')wings.push(g);else{controls.push(g);if(['flap','flaperon','aileron','elevon','leading'].includes(role))flaps.push(g);if(['tail','canard'].includes(role))tails.push(g)}}g.add(o);o.position.copy(g.position).multiplyScalar(-1);
 }
 // Hinges for the Tomcat's wing controls must move with the variable-sweep wing, not the fuselage.
 for(const g of controls){if(!g.userData.parentSweep)continue;const parent=wings.find(w=>w.name===g.userData.parentSweep);if(parent){g.position.set(g.position.x-parent.position.x,g.position.y-parent.position.y,g.position.z-parent.position.z);parent.add(g)}}
 wings.sort((x,y)=>x.position.x-y.position.x);gearOff.visible=false;
 const config=TVC[a.id],deform=[];
 if(config)for(const mesh of model.children){if(!mesh.isMesh)continue;const geo=mesh.geometry,positions=geo.attributes.position,normals=geo.attributes.normal,bounds={min:geo.boundingBox.min.toArray(),max:geo.boundingBox.max.toArray()},verts=[];
 for(let k=0;k<positions.count;k++){const x=positions.getX(k),y=positions.getY(k),z=positions.getZ(k),hit=nozzleWeight(config,mesh.name,bounds,x,y,z);if(hit&&hit.w>0)verts.push({k,x,y,z,n:[normals.getX(k),normals.getY(k),normals.getZ(k)],...hit})}
 if(verts.length){mesh.geometry=geo.clone();mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage);mesh.geometry.attributes.normal.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;deform.push({mesh,verts})}}
 const engines=config?config.engines:source.userData.exhaust;
 const flames=[];for(let i=0;i<engines.length;i++){const [x,y,z,radius,hinge]=engines[i],group=new T.Group();group.position.set(x,y,config?hinge:z);if(config)group.userData.tvcAxis=new T.Vector3(...axisFor(config,i));const plume=new T.Group();if(config)plume.position.z=z-hinge;group.add(plume);
plumeLayers(T,plume,radius,config?.flat);
 model.add(group);group.visible=false;flames.push(group)}model.userData={wings,flaps,tails,controls,nozzles,gear,gearOff,buildGear:()=>makeGearRig(T,model,a.id),flames,config,deform,lastAngles:[]};return model}
export function animateAircraft(model,a,s,t){const p=model.userData;if(!p.gear)return;poseGear(p,s);
 // Animation is driven by pilot commands, not Euler attitude. Inverted flight and loops no longer reverse the controls.
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),pitch=clamp(s.controlPitch??s.pitch??0,-1,1),roll=clamp(s.controlRoll??-(s.bank||0),-1,1),yaw=clamp(s.controlYaw??roll*.48,-1,1),flap=clamp((s.flaps||0)/2,0,1),swept=clamp(((s.speed||0)-130)/310,0,1);const activeFlap=a.id==='f14'?flap*(1-swept):flap;
 for(const g of p.controls){const role=g.userData.role,side=g.userData.sideIndex===0?1:-1;let angle=0;switch(role){
 case 'flap':angle=activeFlap*.47;break;
 case 'flaperon':angle=activeFlap*.40+roll*side*.23;break;
 case 'aileron':angle=roll*side*.40;break;
 case 'elevon':angle=-pitch*.40+roll*side*.32+flap*.12;break;
 case 'tail':angle=-pitch*.40+roll*side*.09;break;
 case 'canard':angle=pitch*.42+roll*side*.08;break;
 case 'leading':angle=-Math.max(flap*.32,Math.max(0,pitch)*.27);break;
 case 'rudder':angle=yaw*.35;break;
 case 'brake':angle=s.brake?(a.id==='hawk'?.55:-.62):0;break;
 }g.quaternion.setFromAxisAngle(g.userData.hingeAxis,clamp(angle,-.65,.65))}
 p.wings.forEach(w=>w.rotation.y=(w.position.x<0?1:-1)*swept*.803);const angles=p.config?(s.tvcAngles||[0,0]):[];
 if(p.config&&angles.some((angle,i)=>angle!==p.lastAngles[i])){for(const {mesh,verts} of p.deform){const pos=mesh.geometry.attributes.position,nor=mesh.geometry.attributes.normal;for(const v of verts){const [cx,cy,,r,hinge]=p.config.engines[v.i],axis=axisFor(p.config,v.i),angle=(angles[v.i]||0)*v.w;const [x,y,z]=rotate([v.x-cx,v.y-cy,v.z-hinge],axis,angle),n=rotate(v.n,axis,angle);pos.setXYZ(v.k,x+cx,y+cy,z+hinge);nor.setXYZ(v.k,...n)}pos.needsUpdate=true;nor.needsUpdate=true}p.lastAngles=angles.slice()}
 p.flames.forEach((f,i)=>{const throttle=s.fuel===0?0:(s.throttle||0),boost=!!s.boost&&s.fuel!==0&&a.boost;f.visible=boost||throttle>.42;if(p.config)f.quaternion.setFromAxisAngle(f.userData.tvcAxis,angles[i]||0);heat(f.children[0],s,boost,throttle,t,i);});}
