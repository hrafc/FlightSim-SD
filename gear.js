import {GEAR_PARTS} from './gear-parts.js?v=1.18.0';

// All dimensions refer to the imported airframes' local coordinates, in metres.
// Each leg uses a trunnion [x,y,z], a forward (+X) or lateral (+Z) swing,
// a final seating displacement and, where needed, a yaw about the strut.
// Left and right mounts mirror each other. Timings are tuned for this sim.
const leg=(x,y,z,pitch,roll=0,lift=0,inset=0,twist=0)=>({x,y,z,pitch,roll,lift,inset,twist});
// Door [x,y,z, pitch, roll]. Cycle doors return flush after extension.
const door=(x,y,z,pitch,roll,cycle=false)=>({x,y,z,pitch,roll,cycle});
const flanker={
 nose:leg(0,-.13,-2.92,108,0,.21),main:leg(1.81,-.14,3,92,0,.12,.17,69)
};
const profiles={
 a37b:{seconds:3.15,nose:leg(0,-.38,-2.81,100,0,.1),main:leg(2.28,.04,-.34,0,-91,.06),
  visor:door(.145,-.31,0,0,-85)},
 mig29:{seconds:3.55,
  nose:leg(0,-.35,-1.69,94,0,.19),main:leg(1.43,-.11,2.55,92,0,.12,.17,78),
  outer:door(1.73,-.08,0,0,-82),cover:door(1.39,-.33,0,0,-75),
  visor:door(.31,-.23,0,0,-88),chin:door(0,-.42,-2.86,76,0)},
 typhoon:{seconds:3.35,
  nose:leg(0,-.81,-2.38,-95,0,.14),main:leg(1.96,-.36,1.85,0,-91,.04),
  outer:door(2.24,-.39,0,0,-86)},
 f15ex:{seconds:3.95,
  nose:leg(0,-.405,-3.33,92,0,.11),main:leg(1.114,-.59,2.22,92,0,.065,.24,85),
  outer:door(1.30,-.812,0,0,-78),visor:door(.178,-.60,0,0,-83)},
 f35a:{seconds:3.7,
  nose:leg(0,-.395,-3.68,93,0,.105),main:leg(1.84,-.23,2.23,90,0,.125,.23,74),
  outer:door(2.16,-.25,0,0,-79),visor:door(.35,-.65,0,0,-79)},
 hawk:{seconds:3.1,
  nose:leg(0,-.46,-3.87,100,0,.11),main:leg(1.59,-.38,.35,0,-94,.05),
  service:door(.28,-.45,0,0,-80,true),cover:door(1.55,-.39,0,0,72,true),
  visor:door(.12,-.56,0,0,79,true),chin:door(0,-.56,-3.8,-73,0,true)},
 su27:{...flanker,seconds:3.9},
 su37:{...flanker,seconds:3.8,main:leg(1.84,-.12,3.04,92,0,.1,.18,69)},
 gripen:{seconds:3.25,
  nose:leg(0,-.32,-3,-93,0,.14),main:leg(1.14,-.13,1.87,92,0,.06,.17,79),
  service:door(.65,-.4,0,0,-89,true),chin:door(0,-.47,-1.62,-82,0,true)},
 f14:{link:door(0,.04,-3.04,30,0),seconds:4.15,
  nose:leg(0,.15,-4.34,98,0,.21),main:leg(2.16,.65,2.7,91,0,.05,.06,88),
  visor:door(.32,0,0,0,-102),inner:door(1.83,.56,0,0,76),
  cover:door(2.54,.78,0,0,-45),outer:door(2.64,.85,0,0,-86)},
 rafale:{link:door(0,-.55,-1.95,36,0),seconds:3.6,
  nose:leg(0,-.45,-3.48,92,0,.22),main:leg(.98,-.38,1.94,93,0,.07,.15,77),
  visor:door(.27,-.55,0,0,-98),chin:door(0,-.53,-4.61,81,0,true),
  service:door(.43,-.72,0,0,-91,true),outer:door(.73,-.6,0,0,46)},
 f22:{seconds:3.45,
  nose:leg(0,-.39,-3.51,91,0,.18),main:leg(1.41,-.37,2.32,0,72,.19,.17),
  inner:door(1.06,-.76,0,0,73),outer:door(2.44,.02,0,0,-113),visor:door(.23,-.56,0,0,-103)},
 su57:{link:door(0,.02,-2.52,25,0),seconds:3.85,
  nose:leg(0,.12,-3.63,94,0,.18),main:leg(2.19,.18,2.69,93,0,.08,.08,84),
  visor:door(.35,-.01,0,0,-90),chin:door(0,0,-5.62,80,0,true),outer:door(2.57,.28,0,0,-89)},
 concorde:{link:door(0,-1.35,-10.78,53,0),seconds:5.7,
  nose:leg(0,-1.1,-11.8,92,0,.2),main:leg(3.66,-1.05,6.1,0,-93,.07,-.32),
  tail:leg(0,.06,25.44,98),brace:door(1.77,-.72,0,0,42),
  visor:door(.67,-1.22,0,0,-71),outer:door(3.86,-1.09,0,0,-84),
  chin:door(0,-1.42,-10.77,64,0),aft:door(.29,.11,0,0,-88),hatch:door(0,-.16,24.14,-27,0)},
 b2:{drive:door(6.055,-.23,-1.18,-66,0),seconds:5.25,
  nose:leg(0,-.22,-9.6,-95,0,.18),main:leg(6.055,-.76,.08,-95,0,.23),
  chin:door(0,-.22,-9.68,-90,0),outer:door(6.85,-.95,0,0,-90)},
 sr71:{link:door(0,-.73,-5.27,35,0),seconds:4.65,
  nose:leg(0,-.69,-6.52,94,0,.18),main:leg(2.3,-.37,5.23,0,-92,.02),
  visor:door(.4,-.83,0,0,-110),outer:door(2.55,-.58,0,0,-86),
  inner:door(.2,-.81,0,0,81),brace:door(1.1,-.28,0,0,28)}
};
const rad=Math.PI/180;
function ease(a,b,p){
 const u=Math.max(0,Math.min(1,(p-a)/(b-a)));
 return u*u*(3-2*u);
}
export function stepGear(s,a,dt){
 const target=s.gear?1:0;
 if(s.gearProgress==null)s.gearProgress=target;
 if(s.gearProgress===target)return false;
 const step=dt/profiles[a.id].seconds;
 s.gearProgress=Math.abs(target-s.gearProgress)<=step+1e-8?target:
  s.gearProgress+(target?step:-step);
 return s.gearProgress===target;
}
export function gearLabel(s){
 const p=s.gearProgress??+s.gear;
 return p===0?'GEAR UP':p===1?'GEAR DOWN':
  'GEAR '+(s.gear?'↓ ':'↑ ')+Math.max(1,Math.min(99,Math.round(p*100)))+'%';
}

// Only the player's first movement builds a rig. Share the immutable GLB vertex
// streams and materials. Each mechanism owns just its own triangle index.
export function makeGearRig(T,model,id){
 const source=model.userData.gear,profile=profiles[id],runs=GEAR_PARTS[id];
 const root=new T.Group(),parts=new Map(),owned=[];
 root.name='Undercarriage';
 function mechanism(name){
  if(parts.has(name))return parts.get(name);
  const side=name.endsWith('L')?-1:1,kind=name.replace(/[LR]$/,'');
  const group=new T.Group();group.name=name;
  const anchor=new T.Group();
  group.add(anchor);root.add(group);
  const config=profile[kind];
  const entry={group,anchor,side,kind,config};
  parts.set(name,entry);
  return entry;
 }
 source.children.forEach((mesh,i)=>{
  const src=mesh.geometry,indices=src.index.array,row=runs[i],map=new Map();
  let start=0;
  for(let j=0;j<row.length;j+=2){
   const part=row[j],end=start+row[j+1]*3;
   if(!map.has(part))map.set(part,[]);
   const dest=map.get(part);
   for(let k=start;k<end;k++)dest.push(indices[k]);
   start=end;
  }
  if(start!==indices.length)throw Error('Landing gear geometry mismatch on '+id);
  for(const [name,index] of map){
   let geometry=src;
   if(map.size>1){
    geometry=new T.BufferGeometry();
    for(const [key,attribute] of Object.entries(src.attributes))geometry.setAttribute(key,attribute);
    geometry.setIndex(index);owned.push(geometry);
   }
   const child=new T.Mesh(geometry,mesh.material);
   child.castShadow=mesh.castShadow;child.receiveShadow=mesh.receiveShadow;
   child.name=mesh.name;child.userData={...mesh.userData};
   mechanism(name).anchor.add(child);
  }
 });
 model.add(root);
 // The Spirit carries two four-wheel bogies. Keep the tyres parallel with
 // the wing as the arms swing back into their long bays.
 if(id==='b2')for(const s of ['L','R']){
  const truck=parts.get('truck'+s),arm=parts.get('main'+s);
  arm.anchor.add(truck.group);
  truck.group.position.set(truck.side*6.055,-2.57,-.05);
  truck.anchor.position.copy(truck.group.position).negate();
  truck.arm=arm;
 }
 function position(p){
  const open=ease(0,.225,p),cycle=open*(1-ease(.805,1,p));
  for(const {group:g,anchor,kind:k,side,config:c} of parts.values()){
   if(k==='truck')continue;
   if(k==='bay'){g.visible=p>.025;continue}
   const x=c.x*side;
   anchor.position.set(-x,-c.y,-c.z);
   if(c.lift!==undefined){
    const nose=k==='nose',tail=k==='tail';
    const folded=1-(nose?ease(.205,.99,p):tail?ease(.14,.79,p):ease(.134,.913,p));
    const seated=ease(.54,1,folded);
    g.position.set(x-side*c.inset*seated,c.y+c.lift*seated,c.z);
    g.rotation.set(c.pitch*rad*folded,side*c.twist*rad*ease(.08,.94,folded),side*c.roll*rad*folded,'ZXY');
   }else{
    // Drag braces fold toward their own bulkhead hardpoints.
    const travel=k==='link'?1-ease(.205,.99,p):k==='drive'?1-ease(.134,.913,p):
     c.cycle?cycle:1-open;
    g.position.set(x,c.y,c.z);
    g.rotation.set(c.pitch*rad*travel,0,side*c.roll*rad*travel);
   }
  }
  if(id==='b2')for(const key of ['truckR','truckL']){
   const {group,arm}=parts.get(key);
   group.rotation.x=-arm.group.rotation.x;
  }
 }
 return {root,position,dispose(){
  root.removeFromParent();
  for(const g of owned){g.attributes={};g.dispose()}
 }};
}
export function poseGear(p,s){
 const v=s.gearProgress??(s.gear?1:0);
 p.gear.visible=v>=1;p.gearOff.visible=v<=0;
 if(v>0&&v<1){
  const rig=p.gearRig??=p.buildGear();
  rig.root.visible=true;rig.position(v);
 }else if(p.gearRig)p.gearRig.root.visible=false;
}
