// Fait marcher l'appli sans réseau.
// La page vient du réseau quand il répond vite, sinon de la copie gardée sur le téléphone.
// Les fichiers à garder sont lus dans index.html. Ceux dont le nom n'y est pas écrit en entier vont dans EXTRA.
const CACHE='lockin-v1',PAGE=new URL('./',self.registration.scope).href,MAX_WAIT=3000;
const EXTRA=['seances','tonnes','records','regularite','complete','objectifs'].map(n=>`assets/medals/${n}.webp`);

self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(fetch(PAGE,{cache:'no-store'}).then(res=>{
    if(!usable(res))throw new Error('Page indisponible');
    return keepPage(res);
  }));
});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));

self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||!url.href.startsWith(PAGE))return;
  if(e.request.mode==='navigate'){
    if(url.pathname.replace(/index\.html$/,'')===new URL(PAGE).pathname)openPage(e);
  }else openFile(e);
});

function usable(res){return res.ok&&!res.redirected;}

function openPage(e){
  const network=fetch(PAGE,{cache:'no-store'});
  // La nouvelle page n'est montrée qu'avec tous ses fichiers. Si elle arrive trop tard, elle sert à la prochaine ouverture.
  const updated=network.then(async res=>{
    if(!usable(res))return null;
    await keepPage(res.clone());
    return res.clone();
  }).catch(()=>null);
  e.waitUntil(updated);
  e.respondWith((async()=>{
    const saved=await(await caches.open(CACHE)).match(PAGE);
    if(!saved)return network;
    const late=new Promise(ok=>setTimeout(ok,MAX_WAIT));
    return await Promise.race([updated,late])||saved;
  })());
}

function openFile(e){
  const fresh=fetch(e.request.url,{cache:'no-cache'});
  e.waitUntil(fresh.then(async res=>{
    if(!usable(res))return;
    const copy=res.clone();
    await(await caches.open(CACHE)).put(e.request.url,copy);
  }).catch(()=>{}));
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request.url)).then(saved=>saved||fresh));
}

// La nouvelle page ne remplace l'ancienne qu'une fois tous ses fichiers présents,
// pour qu'une coupure en pleine mise à jour ne casse pas l'appli.
async function keepPage(res){
  const cache=await caches.open(CACHE),html=await res.clone().text();
  const files=[...new Set([...html.match(/assets\/[\w/-]+\.\w+(?:\?v=[\w.]+)?|manifest\.webmanifest/g),...EXTRA])].map(f=>new URL(f,PAGE).href);
  await Promise.all(files.map(async url=>{
    if(await cache.match(url))return;
    const file=await fetch(url,{cache:'no-cache'});
    if(file.ok)await cache.put(url,file);
    else if(file.status!==404)throw new Error('Fichier indisponible : '+url);
  }));
  await cache.put(PAGE,res);
  // Les anciennes versions (?v=) des mêmes fichiers ne servent plus
  const paths=new Map(files.map(f=>[new URL(f).pathname,f]));
  for(const req of await cache.keys()){
    const current=paths.get(new URL(req.url).pathname);
    if(current&&current!==req.url)await cache.delete(req);
  }
}
