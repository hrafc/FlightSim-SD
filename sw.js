const CACHE='sky-dominance-v1180-road-traffic';const CORE=['./','./index.html','./style.css?v=1.18.0','./cockpit.js?v=1.18.0','./game.js?v=1.18.0','./aircraft.js?v=1.18.0','./gear.js?v=1.18.0','./gear-parts.js?v=1.18.0','./tvc.js?v=1.18.0','./combat.js?v=1.18.0','./world.js?v=1.18.0',
 './hangar.js?v=1.18.0','./bay-floor.js?v=1.18.0','./effects.js?v=1.18.0','./exhaust.js?v=1.18.0','./traffic.js?v=1.18.0','./roads.js?v=1.18.0',
 ...Array.from({length:6},(_,i)=>'./assets/region'+i+'.webp'),
 './surfaces.js?v=1.18.0','./islands.js?v=1.18.0','./districts.js?v=1.18.0',
 ...['cover.webp','treetops.webp','meadow.jpg','earth.jpg','relief.bin'].map(x=>'./assets/'+x+'?v=1.18.0'),
 './scenery.js?v=1.18.0','./departures.js?v=1.18.0','./vendor/three.module.js','./assets/airbase.webp','./assets/carrier.webp','./audio.js?v=1.18.0','./impact.js?v=1.18.0','./wreckage.js?v=1.18.0','./assets/turbulence.webp?v=1.18.0','./manifest.json','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png',...['hawk','su27','gripen','f14','su37','f22','su57','rafale','concorde','b2','sr71','mig29','typhoon','f15ex','f35a','a37b','motorpool','airport-regional','type-004','town','woodland'].map(x=>`./assets/${x}.glb?v=1.18.0`)];const THREE=['./vendor/three.module.js','https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js','https://unpkg.com/three@0.160.0/build/three.module.js'];
// Cache the whole track separately. A failed audio download must never
// prevent the rest of the game from being installed for offline play.
const THEME='./assets/menu-theme.mp3';
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await Promise.all([cache.addAll(CORE),cache.add(THEME).catch(e=>console.warn('Music unavailable offline',e))]);
 await self.skipWaiting();
})()));

async function cachedAudio(cache,request){
 const hit=await cache.match(THEME);
 if(!hit)return fetch(request);
 const range=/^bytes=(\d{0,16})-(\d{0,16})$/.exec(request.headers.get('range')||'');
 if(!range)return hit;
 const audio=await hit.blob(),size=audio.size;
 const start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
 const end=range[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1;
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 return new Response(audio.slice(start,end+1),{status:206,headers:{
  'Content-Range':'bytes '+start+'-'+end+'/'+size,'Accept-Ranges':'bytes',
  'Content-Type':'audio/mpeg','Content-Length':String(end-start+1)
 }});
}
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&k.startsWith('sky-dominance-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));async function cacheThree(){const c=await caches.open(CACHE);for(const u of THREE){try{const r=await fetch(u,{mode:u.startsWith('http')?'cors':'same-origin'});if(r.ok){await c.put(u,r);return}}catch{}}}self.addEventListener('message',e=>{if(e.data?.type==='CACHE_THREE')e.waitUntil(cacheThree())});self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith((async()=>{const c=await caches.open(CACHE);if(e.request.method==='GET'&&e.request.url===new URL(THEME,self.location.href).href)return cachedAudio(c,e.request);const hit=await c.match(e.request);if(hit&&e.request.mode!=='navigate')return hit;try{const r=await fetch(e.request);if(r.ok&&r.status!==206&&(new URL(e.request.url).origin===self.location.origin||THREE.includes(e.request.url)))await c.put(e.request,r.clone());return r}catch(err){if(e.request.mode==='navigate'){const fallback=await c.match('./index.html');if(fallback)return fallback}return new Response('Offline resource unavailable',{status:503})}})())});
