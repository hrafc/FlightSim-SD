import {CombatFX} from './effects.js?v=1.18.0';
import {disposeJet} from './traffic.js?v=1.18.0';
// Endless fictional arcade dogfighting. All values are game balance, not weapon specifications.
export const combatAllowed = a => !!a && !['concorde','sr71'].includes(a.id);
export const WEAPONS = Object.freeze({Digit1:'missile',Digit2:'gun',Digit3:'flare',Digit4:'bomb'});
export const COOLDOWN = Object.freeze({missile:.65,gun:.13,flare:1.0,bomb:1.25});
export const chooseContact = (contacts,x,y,radius=76) => contacts.filter(p=>p.visible && Math.hypot(p.x-x,p.y-y)<=radius).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]?.enemy || null;
export const clampHP = n => Math.max(0,Math.min(100,n));
export class ArcadeCombat {
 constructor({T,scene,aircraft,makeModel,animate,ground,notice,reward,audio,hud,carry={}}){
  Object.assign(this,{T,scene,aircraft,makeModel,animate,ground,notice,reward,audio,hud});
  this.weapon='missile';this.hp=100;this.kills=carry.kills||0;this.losses=carry.losses||0;this.clock=0;this.cool=0;this.lock=null;this.candidate=null;this.lockTime=0;this.held=false;this.flareTime=0;this.attackTime=6;this.shots=[];this.enemies=[];this.anchor=null;this.generation=0;
  this.group=new T.Group();scene.add(this.group);

  this.fx=new CombatFX(T,this.group);
  this.hud.root.hidden=false;this.hud.targets.replaceChildren();
  const types=aircraft.filter(combatAllowed);
  const order=new Set([...(carry.queue||['hawk','su57','f22','b2']),...types.map(a=>a.id)]);
  this.reserve=[...order].map(id=>types.find(a=>a.id===id)).filter(Boolean);
  for(let i=0;i<Math.min(4,types.length);i++){
   const tag=document.createElement('div');tag.className='combat-contact';tag.hidden=true;
   const text=document.createElement('span');tag.append(text);this.hud.targets.append(tag);
   const e={tag,text,position:new T.Vector3(),slot:i,angle:0};
   this.enemies.push(e);this.replacePilot(e);
  }
  this.paint();
 }
 replacePilot(e){
  if(e.type){this.reserve.push(e.type);disposeJet(e.model)}
  const type=this.reserve.shift(),model=this.makeModel(type);
  model.traverse(o=>{if(o.isMesh)o.castShadow=false});
  this.group.add(model);
  this.animate(model,type,{gear:false,flaps:0,speed:160,throttle:.67},this.clock);
  Object.assign(e,{type,model,hp:100,alive:true,delay:0,serial:++this.generation,initialized:false});
 }
 select(code){if(!WEAPONS[code])return false;this.weapon=WEAPONS[code];this.release();this.paint();return true;}
 release(){this.held=false;this.tracking=null}
 snapshot(){return {kills:this.kills,losses:this.losses+1,queue:[...this.reserve,...this.enemies.map(e=>e.type)].map(a=>a.id)}}
 fire(s){
  if(this.cool>0||this.hp<=0)return false;
  const T=this.T,kind=this.weapon;
  if(kind==='flare'){
   this.cool=COOLDOWN.flare;this.flareTime=3;
   for(const shot of this.shots)if(shot.kind==='incoming'&&shot.missile)shot.decoy=true;
   this.fx.launchFlares(s);this.notice('FLARES RELEASED');this.audio.beep(520,.15,'triangle');return true;
  }
  if(this.shots.length>=40)return false;
  if(kind==='bomb'){
   if(!s.airborne)return false;
   const start=new T.Vector3(0,-1.85,.35).applyQuaternion(s.attitude).add(s.pos);
   const velocity=new T.Vector3(0,0,-1).applyQuaternion(s.attitude).multiplyScalar(Math.max(80,s.speed*.88));
   velocity.y=Math.min(velocity.y,0)-18;
   const m=this.fx.create(kind,start);m.quaternion.setFromUnitVectors(this.fx.axis,velocity.clone().normalize());
   const q={kind,start,velocity,m,t:0,heading:s.heading};
   this.shots.push(q);this.tracking=this.held?q:null;this.cool=COOLDOWN.bomb;
   this.audio.beep(210,.12,'triangle');return true;
  }
  if(!this.lock?.alive||this.lockTime<.28){this.cool=.24;this.notice('AIM AT A RED CONTACT TO LOCK');return false;}
  const gun=kind==='gun',target=this.lock;
  this.side=this.side===1?-1:1;
  const start=new T.Vector3(gun?1.12:this.side*3.4,gun?-.32:-1.45,gun?-5.7:-.75).applyQuaternion(s.attitude).add(s.pos);
  this.cool=COOLDOWN[kind];const m=this.fx.create(kind,start);
  this.fx.light(start,gun?4:6,.12);
  this.shots.push({kind,target,serial:target.serial,start,m,t:0,duration:gun?.22:.85,damage:gun?20:100});
  this.audio.beep(gun?175:360,gun?.07:.23,gun?'square':'sawtooth',.07);return true;
 }
 updateEnemies(dt,s){
  const T=this.T;if(!this.anchor)this.anchor=s.pos.clone();const center=s.pos.clone().add(new T.Vector3(Math.sin(s.heading),0,-Math.cos(s.heading)).multiplyScalar(Math.min(450,s.speed*.7)));this.anchor.lerp(center,1-Math.exp(-dt*.85));
  for(const e of this.enemies){
   if(!e.alive){e.delay-=dt;if(e.delay>0)continue;this.replacePilot(e);}
   e.angle+=dt*(.20+.025*e.slot);
   // Nearby drifting airshow-style loops keep arcade encounters on screen at all player speeds.
   const theta=e.angle+e.slot*.91-.9,dist=620+e.slot*150;
   const desired=new T.Vector3(Math.sin(theta)*dist,Math.sin(theta*1.6)*100+40+e.slot*25,-Math.cos(theta)*dist).add(this.anchor);
   desired.y=Math.max(this.ground(desired.x,desired.z)+180,desired.y);
   const old=e.position.clone();if(!e.initialized||e.position.distanceTo(s.pos)>3500){
    const angle=s.heading+(e.slot-1.5)*.24;e.angle=angle-e.slot*.91+.9;
    e.position.set(s.pos.x+Math.sin(angle)*dist,s.pos.y+(e.slot-1.5)*35,s.pos.z-Math.cos(angle)*dist);e.position.y=Math.max(this.ground(e.position.x,e.position.z)+180,e.position.y);e.initialized=true;e.model.rotation.set(0,-angle,0);
   }else{e.position.lerp(desired,1-Math.exp(-dt*1.25));const diff=e.position.clone().sub(old);if(diff.lengthSq()>.001)e.model.rotation.set(Math.atan2(diff.y,Math.hypot(diff.x,diff.z)), -Math.atan2(diff.x,-diff.z),-.22);}
   e.model.position.copy(e.position);
   this.animate(e.model,e.type,{gear:false,flaps:0,speed:185,throttle:.84,boost:e.type.boost&&Math.sin(this.clock*.76+e.slot*2)>.54},this.clock);
  }
 }
 project(cam,mouse,w,h,dt){
  const T=this.T;cam.updateMatrixWorld();const forward=cam.getWorldDirection(new T.Vector3());const contacts=[];
  const ax=(.5+mouse.x*.37)*w,ay=(.5-mouse.y*.37)*h;
  for(const e of this.enemies){const p=e.position.clone().project(cam);const x=(p.x*.5+.5)*w,y=(.5-p.y*.5)*h;const visible=e.alive&&e.position.clone().sub(cam.position).dot(forward)>0&&p.z>=-1&&p.z<=1&&x>25&&x<w-25&&y>35&&y<h-35;contacts.push({enemy:e,x,y,visible});}
  const prior=this.candidate,contact=['gun','missile'].includes(this.weapon)?chooseContact(contacts,ax,ay):null;this.candidate=contact;
  this.lockTime=contact?(prior===contact?Math.min(1,this.lockTime+dt):0):0;
  const lockedBefore=this.lock;this.lock=contact&&this.lockTime>=.28?contact:null;if(this.lock&&lockedBefore!==this.lock)this.audio.beep(950,.08,'sine',.045);
  for(const p of contacts){const e=p.enemy;e.tag.hidden=!p.visible;if(!p.visible)continue;e.tag.style.left=p.x+'px';e.tag.style.top=p.y+'px';e.tag.classList.toggle('locked',this.lock===e);e.tag.classList.toggle('acquiring',this.candidate===e);e.text.textContent=`${e.type.short.toUpperCase()} · ${e.hp}%${this.lock===e?' · LOCKED':''}`;}
 }
 hitEnemy(e,damage){if(!e.alive)return;e.hp=clampHP(e.hp-damage);this.fx.burst(e.position,e.hp?3:27);if(e.hp)return;e.alive=false;e.model.visible=false;e.tag.hidden=true;e.delay=1.6;this.kills++;if(this.lock===e)this.lock=null;if(this.candidate===e){this.candidate=null;this.lockTime=0;}this.audio.boom();this.reward(350,'Arcade victory');}

 hostileShot(s){
  const e=this.enemies.filter(e=>e.alive).sort((a,b)=>a.position.distanceTo(s.pos)-b.position.distanceTo(s.pos))[0];
  if(!e)return;
  const missile=this.kills%3!==2||Math.random()>.45,start=e.position.clone(),m=this.fx.create(missile?'missile':'gun',start);
  this.shots.push({kind:'incoming',missile,start,m,t:0,duration:missile?2.8:1.7,damage:missile?25:9,decoy:missile&&this.flareTime>0});
  this.audio.beep(780,.22,'square',.07);
 }
 // Arcade time compression keeps a high-altitude drop watchable.
 fall(q,dt){
  const p=q.m.position,v=q.velocity;
  v.y-=dt*118;v.x*=Math.exp(-dt*.08);v.z*=Math.exp(-dt*.08);
  p.addScaledVector(v,dt);
  q.m.quaternion.setFromUnitVectors(this.fx.axis,v.clone().normalize());
  q.m.rotateZ(.24*q.t);
  const ground=this.ground(p.x,p.z);
  const hit=this.enemies.find(e=>e.alive&&e.position.distanceTo(p)<24);
  if(!hit&&p.y>Math.max(0,ground))return false;
  if(hit)this.hitEnemy(hit,100);
  else{
   p.y=Math.max(0,ground)+1;
   this.fx.burst(p,19,ground>0?'land':'water');
   this.audio.boom();
  }
  q.impact=this.clock;return true;
 }
 followBomb(cam){
  const q=this.tracking;
  if(!q||!this.held)return false;
  if(q.impact&&this.clock-q.impact>1.17){this.tracking=null;return false}
  const p=q.m.position,h=q.heading;
  const clearance=Math.max(0,p.y-Math.max(0,this.ground(p.x,p.z)));
  const extra=1-Math.min(1,clearance/340);
  const d=1+extra*extra*10;
  const side=6*d,rear=4.5*d;
  cam.position.set(p.x+side*Math.cos(h)-rear*Math.sin(h),p.y+2*d+extra*extra*21,p.z+side*Math.sin(h)+rear*Math.cos(h));
  cam.position.y=Math.max(cam.position.y,this.ground(cam.position.x,cam.position.z)+3);
  cam.up.set(0,1,0);cam.lookAt(p);cam.updateMatrixWorld();
  for(const e of this.enemies)e.tag.hidden=true;
  return true;
 }
 update(dt,s,cam,mouse,w,h){
  this.clock+=dt;this.cool=Math.max(0,this.cool-dt);this.flareTime=Math.max(0,this.flareTime-dt);
  this.updateEnemies(dt,s);this.project(cam,mouse,w,h,dt);
  if(this.held&&this.weapon==='gun'&&this.lock)this.fire(s);
  this.attackTime-=dt;if(this.attackTime<=0&&s.airborne){this.hostileShot(s);this.attackTime=4.5+Math.random()*2}
  for(let i=this.shots.length-1;i>=0;i--){
   const q=this.shots[i];q.t+=dt;
   if(q.kind==='bomb'){
    if(this.fall(q,dt)){q.m.removeFromParent();this.shots.splice(i,1)}
    continue;
   }
   const incoming=q.kind==='incoming',p=q.m.position,prev=p.clone(),missile=incoming?q.missile:q.kind==='missile';
   const fraction=Math.min(1,q.t/q.duration);
   const end=incoming?s.pos.clone():q.target.position;
   if(incoming&&q.decoy)end.add(new this.T.Vector3(55,-55,65));
   p.copy(q.start).lerp(end,fraction);
   if(missile)p.y+=Math.sin(Math.PI*fraction)*18;
   const dir=p.clone().sub(prev).normalize();
   if(dir.lengthSq())q.m.quaternion.setFromUnitVectors(this.fx.axis,dir);
   if(missile){
    this.fx.trace(prev,p,8,.85,.39);
    this.fx.light(p.clone().addScaledVector(dir,-2.28),7,.12);
   }else{
    q.m.scale.setScalar(Math.max(1,p.distanceTo(cam.position)/260));
    this.fx.light(p,Math.max(2,p.distanceTo(cam.position)*.022),.059,[1,.55,.13]);
   }
   if(fraction<1)continue;
   q.m.removeFromParent();this.shots.splice(i,1);
   if(incoming){
    if(q.decoy){this.fx.burst(p,4);this.notice('INCOMING MISSILE DECOYED')}
    else{this.hp=clampHP(this.hp-q.damage);this.fx.burst(s.pos,3);this.audio.boom();this.notice('AIRFRAME HIT · '+this.hp+'% INTEGRITY')}
   }else if(q.target.alive&&q.target.serial===q.serial)this.hitEnemy(q.target,q.damage);
  }
  this.fx.step(dt);
  this.paint();return this.hp>0;
 }
 paint(){const incoming=this.shots.some(x=>x.kind==='incoming'&&!x.decoy);this.hud.status.textContent=`INTEGRITY ${this.hp}%  ·  KILLS ${this.kills}  ·  LOSSES ${this.losses}`;this.hud.hp.style.width=this.hp+'%';this.hud.alert.textContent=incoming?'INCOMING FIRE · 3 + LMB FOR FLARES':this.weapon==='bomb'?(this.tracking?'RELEASE LMB TO RETURN':'LMB DROP · HOLD FOR BOMB CAMERA'):this.flareTime>0?'COUNTERMEASURES ACTIVE':this.weapon==='flare'?'LMB RELEASE FLARES':this.lock?'TARGET LOCKED · LMB FIRE':this.candidate?'ACQUIRING TARGET…':'PLACE AIM CURSOR ON A RED CONTACT';this.hud.alert.classList.toggle('danger',incoming);this.hud.root.dataset.lock=this.lock?'yes':'no';for(const el of this.hud.weapons)el.classList.toggle('active',el.dataset.weapon===this.weapon);}

 dispose(){
  this.group.removeFromParent();for(const e of this.enemies)disposeJet(e.model);
  this.fx.dispose();this.shots.length=0;this.group.clear();
  this.hud.root.hidden=true;this.hud.targets.replaceChildren();this.release();
 }
}
