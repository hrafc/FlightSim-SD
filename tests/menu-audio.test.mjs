import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const game=readFileSync(new URL('../game.js',import.meta.url),'utf8');
const code=game.slice(game.indexOf('const menuTheme='),game.indexOf('function updateAim'));
const button={},events={},settings={master:70,music:35};
let audio,blocked=true,tab;
class TestAudio{
 constructor(){audio=this;this.paused=true;this.currentTime=0;this.listeners={};this.starts=0}
 addEventListener(event,fn){this.listeners[event]=fn}
 async play(){
  if(blocked)throw Object.assign(new Error('Autoplay blocked'),{name:'NotAllowedError'});
  this.paused=false;this.starts++;this.listeners.playing();
 }
 pause(){this.paused=true}
}
const scope=vm.createContext({
 Audio:TestAudio,console,save:{settings},phase:'menu',combat:null,
 clamp:(n,l,h)=>Math.max(l,Math.min(h,n)),$:()=>button,setTab:id=>tab=id,
 document:{body:{classList:{toggle(){}}}},window:{getSelection(){},addEventListener(k,f){events[k]=f}}
});
vm.runInContext(code,scope);
assert(audio.loop&&audio.src==='./assets/menu-theme.mp3');
events.pageshow();assert(audio.paused);
vm.runInContext('menuReady=true;syncMenuTheme()',scope);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(button.textContent,'PLAY MUSIC');
blocked=false;
button.onclick();assert(!audio.paused&&button.hidden);
assert.equal(audio.volume,.245);
audio.currentTime=26;events.pointerdown({target:{}});assert.equal(audio.starts,1);
for(const phase of ['flight','paused','crash','debrief']){
 scope.setPhase(phase);assert(audio.paused);assert.equal(audio.currentTime,0);
 events.keydown({});assert(audio.paused);
}
scope.setPhase('menu');assert(!audio.paused);
settings.music=0;scope.syncMenuTheme();assert(audio.paused);
button.onclick();assert.equal(tab,'SETTINGS');
settings.music=50;scope.syncMenuTheme();assert.equal(audio.volume,.35);assert(!audio.paused);
events.pagehide();assert(audio.paused);events.pageshow();assert(!audio.paused);
scope.setPhase('flight');audio.listeners.playing();assert(audio.paused);
console.log('Menu music, blocked autoplay, saved volumes, spawn, pause, replay and hangar return passed.');
