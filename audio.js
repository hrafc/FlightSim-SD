export class AudioEngine{constructor(){this.ctx=null;this.on=false}init(){if(this.ctx){this.ctx.resume();return}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;this.ctx=new A();const c=this.ctx;this.master=c.createGain();this.master.connect(c.destination);this.engine=c.createGain();this.engine.gain.value=0;this.engine.connect(this.master);const buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=buffer.getChannelData(0);let last=0;for(let i=0;i<d.length;i++){last=(last+Math.random()*.15-.075)/1.045;d[i]=last*4}this.noise=c.createBufferSource();this.noise.buffer=buffer;this.noise.loop=true;this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.noise.connect(this.filter);this.filter.connect(this.engine);this.noise.start();this.tone=c.createOscillator();this.tone.type='sawtooth';this.toneGain=c.createGain();this.tone.connect(this.toneGain);this.toneGain.connect(this.engine);this.toneGain.gain.value=.055;this.tone.start();// Feed the existing engine noise through a separate hydraulic band.
 this.hydraulic=c.createBiquadFilter();this.hydraulic.type='bandpass';this.hydraulic.Q.value=4;
 this.ram=c.createGain();this.ram.gain.value=0;
 this.noise.connect(this.hydraulic);this.hydraulic.connect(this.ram);this.ram.connect(this.master);
 this.on=true}
 gearClick(lock){
  if(!this.on)return;
  const c=this.ctx,t=c.currentTime,g=c.createGain(),f=c.createBiquadFilter(),pulse=c.createBufferSource();
  pulse.buffer=this.noise.buffer;f.type='lowpass';f.frequency.value=lock?490:970;
  g.gain.setValueAtTime(lock?.43:.22,t);g.gain.exponentialRampToValueAtTime(.0001,t+.145);
  pulse.connect(f);f.connect(g);g.connect(this.master);pulse.start(t,1.3,.16);
  this.beep(lock?83:175,lock?.18:.08,'triangle',lock?.135:.07);
 }
 update(s,settings,active,cam,a){if(!this.on)return;const t=this.ctx.currentTime,v=(x,y)=>x.setTargetAtTime(y,t,.15);v(this.master.gain,settings.master/100);
 const moving=active&&s.gearProgress>0&&s.gearProgress<1;
 v(this.ram.gain,moving?settings.engine/100*(cam===1||cam===6?.18:.115):0);
 if(moving)v(this.hydraulic.frequency,660+420*Math.sin(s.gearProgress*Math.PI)+(s.gear?0:170));
 v(this.engine.gain,active?settings.engine/100*(.10+s.throttle*.38+(s.boost?.35:0))*(cam===1?.7:1):0);v(this.filter.frequency,90+s.speed*3+s.throttle*450+(s.boost?700:0));v(this.tone.frequency,38+a.engines*17+s.throttle*70+s.speed*.15);v(this.toneGain.gain,.04+s.throttle*.045)}beep(freq=550,dur=.15,type='sine',gain=.11){if(!this.on)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(gain,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+dur);o.connect(g);g.connect(this.master);o.start();o.stop(c.currentTime+dur)}boom(){if(!this.on)return;const c=this.ctx,b=c.createBuffer(1,c.sampleRate*1.1,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.exp(-i/(c.sampleRate*.12));const o=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();o.buffer=b;f.type='lowpass';f.frequency.value=220;g.gain.value=.8;o.connect(f);f.connect(g);g.connect(this.master);o.start()}

// Short one-shot synthesis, routed through the existing master level. The
// dry metal transients and the longer water wash have independent envelopes.
stopImpact(){
 const bus=this.bus;if(!bus)return;
 const t=this.ctx.currentTime;
 bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(0,t,.016);
 for(const source of this.oneShots)source.stop(t+.075);
 this.bus=null;this.oneShots=[];
}
impact(type,force,cues=[]){
 if(!this.on)return;
 this.stopImpact();
 const c=this.ctx,now=c.currentTime,bus=this.bus=c.createGain(),wet=type==='water';
 this.oneShots=[];bus.connect(this.master);
 bus.gain.value=Math.min(.91,.34+.43*force);
 if(!this.grit){
  const b=this.grit=c.createBuffer(1,c.sampleRate*5,c.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 }
 const layer=(start,attack,dur,volume,lo,hi,kind='lowpass',q=.78)=>{
  const t=now+start,g=c.createGain(),f=c.createBiquadFilter(),tone=kind==='sine';
  const src=tone?c.createOscillator():c.createBufferSource();
  const hz=tone?src.frequency:f.frequency;
  if(!tone){src.buffer=this.grit;f.type=kind;f.Q.value=q;src.connect(f);f.connect(g)}
  else src.connect(g);
  hz.setValueAtTime(lo,t);hz.exponentialRampToValueAtTime(hi,t+dur*(tone?.34:.84));
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+attack);
  g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  g.connect(bus);src.start(t,tone?0:Math.random()*.42);src.stop(t+dur);this.oneShots.push(src);
 };
 layer(0,.006,wet?.88:1.55,.47,wet?132:94,wet?42:27,'sine');
 layer(0,.004,.79,.64,3700,170);
 if(wet){
  layer(.033,.26,3.8,.48,380,1480,'bandpass',.42);
  layer(.055,.56,4.4,.33,6100,1630,'bandpass',.72);
  layer(1.63,.65,3,.32,1300,520);
  // A low cavity thump under the much brighter falling spray.
  layer(1.87,.16,1.56,.19,97,36,'sine');
  layer(2.2,.72,3.8,.34,840,2650,'bandpass',.55);
  layer(3.35,.93,3.3,.25,3650,780,'bandpass',.54);
  for(let j=0;j<26;j++)layer(1.7+Math.random()*2.57,.013,.24,.046,400+Math.random()*990,2900,'bandpass',3);
 }else{
  layer(.02,.087,3.8,1.66,430,92);
  layer(.065,.14,3.4,.72,196,48,'bandpass',1.2);
  layer(.29,.006,.56,.27,1300,240);
  if(type!=='air'){
   const hard=type==='pavement'||type==='deck';
   layer(.017,.036,1.7,hard?.36:.18,1850,260,'bandpass',2.2);
   layer(.072,.11,1.21,.084,754,150,'sine');
   layer(.36,.083,2.7,.25,251,62);
   layer(1.56,.75,4.87,.14,720,260,'bandpass',.6);
   for(let j=0;j<38;j++)layer(1.45+Math.random()*4.7,.004,.13,.033,3100,440,'bandpass',1.31);
  }
  for(let j=0;j<20;j++){
   const at=.03+Math.random()**2*2.7;
   layer(at,.002,.095+Math.random()*.48,.18/(1+at),3900+Math.random()*2300,190,'bandpass',2.1);
  }
  layer(.24,.5,4.45,.13,2190,470);
 }
 for(const hit of cues){
  if(hit.wet)layer(hit.at,.028,.97,.16,2830,414,'bandpass',.66);
  else{
   layer(hit.at,.005,.45,.18,1580,330,'bandpass',1.2);
   layer(hit.at,.008,.23,.068,213,78,'sine');
  }
 }
}
}
