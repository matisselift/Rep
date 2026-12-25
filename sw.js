// Lest : tout marche hors ligne, calories comprises. Écrit par tools/build_publique.py.
const C="rep-v39",D="rep-data";
const CORE=["./","index.html","calories/calories.css?v=39","calories/design.css?v=39","calories/calories.js?v=39","manifest.webmanifest","calories/vendor/zxing.min.js?v=1","fiches.json","icon-192.png","icon-180.png","GLTFLoader.js",...["i18n","en","es","de","it","pt","nl"].map(x=>`lang/${x}.js?v=e0bfb16d`)];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:"no-cache"})))).then(()=>self.skipWaiting()))});
// n'efface que les anciennes versions de l'appli publique, jamais ceux de la bêta
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("rep-v")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  const own=u.origin===location.origin;if(!own&&!/^(fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com)$/.test(u.hostname))return;
  if(r.mode==="navigate"&&!/^(index\.html)?$/.test(u.pathname.slice(new URL("./",location).pathname.length)))return;
  if(r.mode==="navigate"||u.pathname.endsWith("fiches.json")){
    const page=r.mode==="navigate",net=fetch(r,{cache:"no-cache"}).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(page?"./":r,cp))}return res});
    const old=()=>caches.open(C).then(c=>c.match(page?"./":new URL("fiches.json",location).href));
    // réseau trop lent (salle de sport) : au bout de 4 s, on ouvre la version gardée
    const slow=new Promise(ok=>setTimeout(()=>old().then(m=>m&&ok(m)),4000));
    e.respondWith(Promise.race([net,slow]).catch(()=>old().then(m=>m||Response.error())));e.waitUntil(net.catch(()=>{}));return}
  const data=own&&(u.pathname.includes("/calories/data/")||u.pathname.includes("/lang/aliments-"));
  e.respondWith(caches.open(data?D:C).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==="opaque"){const cp=res.clone();e.waitUntil((data?c.delete(r,{ignoreSearch:true}):Promise.resolve()).then(()=>c.put(r,cp)))}return res}))));
});
