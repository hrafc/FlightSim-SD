// Civil and military traffic use independent paths. Only an aircraft outside
// visual range may move to another circuit as the player crosses the ocean.
const routes=[
 // lateral, forward, altitude, speed, radius, heading relative to the pilot
 [-485,1070,590,115,1570,.21], [320,1620,785,162,1830,-.52],
 [-1250,520,1120,181,2240,.36],[64,344,565,146,2240,.045],
 [1410,-680,1040,177,1900,-1.47],[-1050,-1250,926,189,2050,.87],
 [988,2040,1350,227,2800,-1.16],[-1460,2260,1450,218,2500,.94],
 [-280,2420,1580,224,3700,.38],[1100,1230,955,139,2200,-.64],
 [-1900,-1570,1860,318,4020,1.73],
 [-215,660,690,166,1830,.12], [765,930,820,178,2050,-.17],
 [-915,1730,975,208,2710,.57], [1335,-135,685,161,2260,-.93],
 [282,535,470,97,1280,.14]
];
function place(p,s,first){
 const [dx,dz,alt,speed,radius,turn]=routes[p.slot%routes.length];
 const heading=s.airborne?s.heading:0;
 const later=first?0:1450;
 const ahead=first?dz:Math.abs(dz)+later;
 const X=s.pos.x+dx*Math.cos(heading)+ahead*Math.sin(heading);
 const Z=s.pos.z+dx*Math.sin(heading)-ahead*Math.cos(heading);
 p.heading=heading+(first?turn:turn+Math.PI*.73);
 p.speed=speed;p.radius=radius;
 p.dir=p.slot%2?1:-1;
 p.cx=X+p.dir*radius*Math.cos(p.heading);
 p.cz=Z+p.dir*radius*Math.sin(p.heading);
 p.alt=s.airborne?Math.max(300,s.pos.y+(alt-530)*.61):alt;
 p.altPhase=first?0:p.slot;
}
export function disposeJet(model){
 if(!model)return;
 model.parent?.remove(model);
 model.userData.gearRig?.dispose();
 model.traverse(o=>{if(o.isMesh)o.material.dispose()});
 for(const d of model.userData.deform||[])d.mesh.geometry.dispose();
 for(const f of model.userData.flames||[])f.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
}
export function newTraffic(scene,aircraft,modelFor,animate,s){
 return aircraft.map((type,slot)=>{
  const model=modelFor(type);
  model.traverse(o=>{if(o.isMesh)o.castShadow=false});
  const p={slot,model,type,position:model.position};
  place(p,s,true);scene.add(model);
  animate(model,type,{gear:false,flaps:0,speed:p.speed,throttle:.67},0);
  return p;
 });
}
export function moveTraffic(fleet,s,dt,time,ground,animate){
 for(const p of fleet){
  if(p.started&&s.pos.distanceToSquared(p.position)>5600*5600)place(p,s,false);
  p.heading+=p.dir*p.speed*dt/p.radius;
  const point=distance=>{
   const yaw=p.heading+distance*p.dir/p.radius;
   return [p.cx-p.dir*p.radius*Math.cos(yaw),p.cz-p.dir*p.radius*Math.sin(yaw)];
  };
  const [x,z]=point(0);
  const height=d=>{
   let y=p.alt+49*Math.sin((p.heading+d*p.dir/p.radius)*1.8+p.altPhase);
   for(let j=-9;j<=9;j++){
    const [tx,tz]=point(d+160*j);
    y=Math.max(y,ground(tx,tz)+213-48*Math.abs(j));
   }
   return y;
  };
  const y=height(0),pitch=Math.atan2(height(78)-height(-78),156);
  const bank=-p.dir*Math.min(.58,p.speed*p.speed/(p.radius*19));
  p.position.set(x,y,z);
  p.model.rotation.set(pitch,-p.heading,bank,'YXZ');
  p.started=true;
  const distance=p.position.distanceTo(s.pos);
  p.model.visible=distance<5300;
  if(distance<1550||p.lit){
   const boost=p.type.boost&&!p.type.heavy&&Math.sin(time*.26+p.slot*2)>.78;
   p.lit=distance<1550;
   animate(p.model,p.type,{gear:false,flaps:0,speed:p.speed,throttle:p.lit?.81:0,boost:p.lit&&boost,controlRoll:bank*.16,controlPitch:pitch},time);
  }
  for(const f of p.model.userData.flames||[])if(distance>=1550)f.visible=false;
 }
}
export function trafficTag(el,cam,p,s){
 if(!p){el.hidden=true;return}
 cam.updateMatrixWorld();
 const point=p.position.clone().project(cam);
 const relative=p.position.clone().sub(s.pos);
 const bearing=(Math.round(Math.atan2(relative.x,-relative.z)*180/Math.PI)+360)%360;
 const on=point.z>=-1&&point.z<=1&&Math.abs(point.x)<.80&&Math.abs(point.y)<.69;
 el.classList.toggle('offscreen',!on);
 el.style.left=on?(50+point.x*50)+'%':'50%';
 el.style.top=on?(50-point.y*50)+'%':'18%';
 el.textContent=p.type.short.toUpperCase()+'  ·  '+Math.round(relative.length())+' M  ·  '+String(bearing).padStart(3,'0')+'°';
 el.hidden=false;
}
