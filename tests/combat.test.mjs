import assert from 'node:assert/strict';
import {ArcadeCombat,combatAllowed,chooseContact,WEAPONS} from '../combat.js';
import {AIRCRAFT,LIVERIES} from '../aircraft.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {AudioEngine} from '../audio.js';
assert.equal(AIRCRAFT.filter(combatAllowed).length,14);assert(!combatAllowed({id:'concorde'}));assert(!combatAllowed({id:'sr71'}));assert.equal(WEAPONS.Numpad1,undefined);
const near={},far={};assert.equal(chooseContact([{enemy:far,x:50,y:0,visible:true},{enemy:near,x:10,y:0,visible:true}],0,0),near);assert.equal(chooseContact([{enemy:near,x:10,y:0,visible:false}],0,0),null);
import * as T from '../vendor/three.module.js';
const {Vector3:V,Group}=T;
const el=()=>({children:[],style:{},dataset:{},classList:{toggle(){}},append(x){this.children.push(x)},replaceChildren(){this.children=[]}});globalThis.document={createElement:el};
const scene=new Group(),hud={root:el(),targets:el(),status:el(),hp:el(),alert:el(),weapons:Object.values(WEAPONS).map(w=>Object.assign(el(),{dataset:{weapon:w}}))};let paid=0;
const combat=new ArcadeCombat({T,scene,aircraft:AIRCRAFT,makeModel:()=>new Group(),animate(){},ground:()=>0,notice(){},reward:n=>paid+=n,audio:{beep(){},boom(){}},hud});
const s={pos:new V(0,2500,0),heading:0,attitude:new T.Quaternion(),speed:180,airborne:true},cam=new T.PerspectiveCamera(88,1,.1,90000);
cam.position.copy(s.pos);cam.updateMatrixWorld();
assert.deepEqual(combat.enemies.map(e=>e.type.id),['hawk','su57','f22','b2']);
const tick=(duration,mouse={x:0,y:0})=>{for(let i=0;i<Math.round(duration/.02);i++)combat.update(.02,s,cam,mouse,1000,1000)};
tick(.02);assert.equal(combat.enemies.length,4);assert(combat.enemies.every(x=>x.alive&&x.initialized));assert.equal(combat.select('Numpad2'),false);assert.equal(combat.select('Digit1'),true);assert.equal(combat.fire(s),false);
// Aim at a real enemy's projected location and acquire lock.
const aim=e=>{const p=e.position.clone().project(cam);return {x:p.x/.74,y:p.y/.74}};const target=combat.enemies[1];for(let i=0;i<25;i++)tick(.02,aim(target));assert.equal(combat.lock,target);assert.equal(combat.fire(s),true);assert.equal(combat.fire(s),false);tick(1.0);assert.equal(combat.kills,1);assert.equal(paid,350);assert(!target.alive);tick(2);assert(target.alive&&target.hp===100);
// Repeated gun rounds damage the selected contact; ammunition isn't consumed.
combat.select('Digit2');const victim=combat.enemies[0];for(let i=0;i<25;i++)tick(.02,aim(victim));assert.equal(combat.lock,victim);combat.held=true;for(let i=0;i<75;i++)tick(.02,aim(victim));combat.release();assert(combat.kills>=2);assert.equal(combat.held,false);
// Incoming tokens do damage; flares decoy missiles, with no ammo counter.
combat.shots.forEach(q=>q.m.removeFromParent());combat.shots=[];combat.attackTime=100;combat.cool=0;combat.hostileShot(s);combat.shots[0].missile=true;combat.shots[0].damage=25;combat.shots[0].decoy=false;combat.select('Digit3');assert(combat.fire(s));assert(combat.shots[0].decoy);const hp=combat.hp;tick(3);assert.equal(combat.hp,hp);combat.hostileShot(s);combat.shots[0].decoy=false;combat.shots[0].damage=25;tick(3);assert.equal(combat.hp,Math.max(0,hp-25));assert.equal(combat.snapshot().losses,1);assert.equal(combat.snapshot().kills,combat.kills);assert.equal(combat.select('Numpad4'),false);
assert(combat.select('Digit4'));combat.held=true;
const impacts=[];
const burst=combat.fx.burst.bind(combat.fx);
combat.fx.burst=(p,r,kind)=>{impacts.push(kind);burst(p,r,kind)};
for(const h of [0,275]){
 combat.ground=()=>h;combat.held=true;assert(combat.fire(s));tick(.1);assert(combat.followBomb(cam));
 assert(combat.shots[0].m.position.y<2500);tick(7);assert(!combat.shots.length);combat.release();assert(!combat.followBomb(cam));
}
assert.deepEqual(impacts,['water','land']);
const pool=()=>[...combat.enemies.map(e=>e.type.id),...combat.reserve.map(a=>a.id)];
const seen=new Set(combat.enemies.map(e=>e.type.id));
for(let i=0;i<14;i++){
 const e=combat.enemies[i%4],old=e.model;
 combat.hitEnemy(e,100);tick(1.7);
 assert(e.alive&&e.model!==old&&!old.parent);seen.add(e.type.id);
 assert.equal(new Set(pool()).size,14);
}
assert.deepEqual(seen,new Set(AIRCRAFT.filter(combatAllowed).map(a=>a.id)));
assert.equal(new Set(combat.snapshot().queue).size,14);
tick(4);assert.equal(combat.fx.items.length,0);
combat.dispose();assert.equal(scene.children.length,0);assert(hud.root.hidden);
// Production game menu integration: no unavailable aircraft, separate mode, correct gates.
const source=readFileSync(new URL('../game.js',import.meta.url),'utf8').replace(/^import .*;\s*$/gm,'').replace(/\ninit\(\);\s*$/,'');const nodes=new Map();const getElementById=id=>{if(!nodes.has(id))nodes.set(id,{classList:{add(){},remove(){},toggle(){}},addEventListener(){},style:{}});return nodes.get(id)};
const originalOrder=AIRCRAFT.map(x=>x.id);
const ctx=vm.createContext({AIRCRAFT,LIVERIES,combatAllowed,ArcadeCombat,AudioEngine,document:{getElementById,addEventListener(){},querySelectorAll(){return []}},window:{addEventListener(){}},localStorage:{getItem(){return null},setItem(){}},structuredClone,performance,console,assert});
vm.runInContext(source+`\ntab='COMBAT MODE';renderPanel();assert($('panel').innerHTML.includes('combat-launch:hawk'));assert(!$('panel').innerHTML.includes('mission-shop:concorde'));assert(!$('panel').innerHTML.includes('mission-shop:sr71'));assert($('panel').innerHTML.includes('mission-shop:b2'));const m=MODES.find(x=>x.id==='combat');save.owned.push('concorde','sr71','b2');save.selected='concorde';assert.equal(selectMissionAircraft(m),null);save.selected='sr71';assert.equal(selectMissionAircraft(m),null);save.selected='b2';assert.equal(selectMissionAircraft(m).id,'b2');assert(modeAllowed(MODES[0],AIRCRAFT.find(a=>a.id==='concorde')));assert(modeAllowed(MODES[0],AIRCRAFT.find(a=>a.id==='sr71')));`,ctx);
console.log('Combat aircraft gating, top-row weapons, target acquisition, missiles, gun bursts, flares, enemy damage, endless enemy respawn, score and cleanup passed.');

// Check the rendered card sequence, including owned cards with hidden prices.
const priceOrder = [...AIRCRAFT].sort((a,b)=>a.price-b.price||a.id.localeCompare(b.id));
function checkCards(menu,expected){
 ctx.testMenu=menu;
 const html=vm.runInContext("tab=testMenu;renderPanel();$('panel').innerHTML",ctx);
 const ids=Array.from(html.matchAll(/data-action="(?:preview|combat-launch|mission-shop):([^"]+)"/g),m=>m[1]);
 assert.deepEqual(ids,expected.map(x=>x.id),menu);
 console.log(menu,ids.join(' '));
}
vm.runInContext("save.owned=['hawk','f22','gripen'];save.selected='f22';a=AIRCRAFT.find(x=>x.id==='f22')",ctx);
checkCards('AIRCRAFT SHOP',priceOrder);
checkCards('MY HANGAR',priceOrder.filter(x=>['hawk','gripen','f22'].includes(x.id)));
checkCards('COMBAT MODE',priceOrder.filter(combatAllowed));
vm.runInContext('save.owned=AIRCRAFT.map(x=>x.id).reverse()',ctx);
checkCards('MY HANGAR',priceOrder);
assert.equal(vm.runInContext('save.selected',ctx),'f22');
assert.deepEqual(AIRCRAFT.map(x=>x.id),originalOrder);
