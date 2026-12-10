/* Service worker Jumantik Warakas.
   Semua berkas milik sendiri diambil dari jaringan lebih dulu; cache menjadi cadangan saat offline/sinyal lemah.
   Naikkan nama CACHE saat perubahan shell perlu mengganti cache lama secara bersih. */
try{importScripts("/jw-alarm-sw.js")}catch(_){} /* alarm kegiatan: harus sebelum handler push di bawah */
const CACHE="jw-cache-social-v19";
const CORE=["/","/index.html","/offline.html","/manifest.webmanifest","/pwa.css","/pwa.js","/config.js","/jw-core.js","/jw-photo.js","/jw-install.js","/jw-tasks.js","/jw-social-feed.js","/jw-alarm.js","/jw-alarm-sw.js","/jw-push.js","/jw-assignments.js",
 "/icons/icon-192.png","/icons/maskable-192.png","/icons/favicon-32.png","/icons/icon-512.png","/icons/maskable-512.png","/icons/apple-touch-icon.png","/icons/badge-96.png","/icons/favicon-48.png","/icons/monochrome-512.png"];
const LIB="jw-lib-v1"; /* pustaka pihak ketiga yang versinya dikunci (esm.sh), cache-first */
const RESCUE=new Map(); /* clientId -> {n,t0,done}: hitungan 401 sync_log per klien */
const WAIT=4000; /* jaringan lambat lebih dari 4 detik: pakai cadangan cache agar kader tidak menunggu */

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(CORE.map(u=>fetch(u,{cache:"reload"}).then(r=>{if(r&&r.ok)return c.put(u,r)}).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!==LIB).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("message",e=>{if(e.data&&e.data.type==="SKIP_WAITING")self.skipWaiting()});

function netFirst(req,key,nav){
  return new Promise(res=>{
    let done=false;
    const timer=setTimeout(()=>{caches.match(key).then(h=>{if(h&&!done){done=true;res(h)}})},WAIT);
    fetch(req).then(r=>{
      clearTimeout(timer);
      if(r&&r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(key,cp))}
      if(!done){done=true;res(r)}
    }).catch(()=>{
      clearTimeout(timer);
      if(done)return;
      caches.match(key).then(h=>h||(nav?caches.match("/offline.html"):null)).then(h=>{done=true;res(h||Response.error())});
    });
  });
}

self.addEventListener("fetch",e=>{
  const req=e.request,url=new URL(req.url);
  /* Pemulihan v1.8.3: halaman lama yang terjebak loop sync_log (401 berulang) dimuat ulang sekali agar memakai kode baru.
     Hanya klien yang terbukti menembak 401 >= 6 kali dalam 30 detik; maksimal sekali per 10 menit per klien. Halaman lama tidak perlu mendengarkan pesan apa pun. */
  if(req.method==="POST"&&/\/rest\/v1\/rpc\/sync_log$/.test(url.pathname)){
    e.respondWith(fetch(req).then(r=>{
      if(r.status!==401||!e.clientId)return r;
      const now=Date.now(),s=RESCUE.get(e.clientId)||{n:0,t0:now,done:0};
      if(now-s.t0>30000){s.n=0;s.t0=now}
      s.n++;RESCUE.set(e.clientId,s);
      if(s.n<6||now-s.done<600000)return r;
      s.done=now;s.n=0;
      return self.clients.get(e.clientId).then(c=>c&&c.navigate(c.url)).catch(()=>{}).then(()=>r)}));
    return;
  }
  if(req.method==="GET"&&url.origin==="https://esm.sh"){
    e.respondWith(caches.open(LIB).then(c=>c.match(req).then(h=>h||fetch(req).then(r=>{if(r&&r.ok)c.put(req,r.clone());return r}))));
    return;
  }
  if(req.method!=="GET"||url.origin!==location.origin)return;      /* API & pihak ketiga: langsung ke jaringan */
  if(url.pathname.startsWith("/.well-known/")||url.pathname==="/sw.js")return;
  if(req.mode==="navigate"){e.respondWith(netFirst(req,"/index.html",true));return}
  e.respondWith(netFirst(req,req,false));
});

self.addEventListener("push",e=>{let d={};try{d=e.data.json()}catch(_){d={body:e.data?e.data.text():""}}
  /* server mengirim judul/isi (push-kirim); format lama title/body tetap didukung. Push tipe "kegiatan" ditangani jw-alarm-sw.js */
  const judul=d.title||d.judul||"Jumantik Warakas",isi=d.body||d.isi||"";
  e.waitUntil(self.registration.showNotification(judul,{body:isi,icon:"/icons/icon-192.png",badge:"/icons/badge-96.png",tag:d.tag||(d.tipe?d.tipe+(d.id?"-"+d.id:""):undefined),data:{url:d.url||"/"}}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const raw=(e.notification.data&&e.notification.data.url)||"/";const u=new URL(raw,self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const c of l){if("focus" in c){if(c.navigate)c.navigate(u);return c.focus()}}return clients.openWindow(u)}))});
