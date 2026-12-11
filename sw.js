/* Service worker Jumantik Warakas.
   Navigasi network-first; aset statis cache-first untuk respons cepat dan dukungan offline.
   Naikkan nama CACHE saat perubahan shell perlu mengganti cache lama secara bersih. */
try{importScripts("/jw-alarm-sw.js")}catch(_){} /* alarm kegiatan: harus sebelum handler push di bawah */
const CACHE="jw-cache-social-v37";
const CORE=["/","/index.html","/offline.html","/manifest.webmanifest","/pwa.css","/pwa.js","/config.js","/jw-core.js","/jw-photo.js","/pemantauan-jentik-interaktif.html","/jw-install.js","/jw-tasks.js","/jw-mascot.js","/jw-task-polish.css","/assets/maskot/jentik.webp","/assets/maskot/checklist.webp","/assets/maskot/dbd.webp","/assets/maskot/welcome.webp","/assets/maskot/laptop.webp","/assets/maskot/poses/welcome.webp","/assets/maskot/poses/checklist.webp","/assets/maskot/poses/magnifier.webp","/assets/maskot/poses/thinking.webp","/assets/maskot/poses/thumbs.webp","/assets/maskot/poses/education.webp","/assets/maskot/poses/anxious.webp","/assets/maskot/poses/stop.webp","/assets/maskot/poses/larvae.webp","/assets/maskot/poses/working.webp","/assets/maskot/poses/clean.webp","/jw-social-feed.js","/jw-alarm.js","/jw-alarm-sw.js","/jw-push.js","/jw-assignments.js",
 "/icons/icon-192.png","/icons/maskable-192.png","/icons/favicon-32.png","/icons/icon-512.png","/icons/maskable-512.png","/icons/apple-touch-icon.png","/icons/badge-96.png","/icons/favicon-48.png","/icons/monochrome-512.png","/assets/embedded/inline-01.webp","/assets/embedded/inline-02.webp","/assets/embedded/inline-03.webp","/assets/embedded/inline-04.webp","/assets/embedded/inline-05.webp","/assets/embedded/inline-06.webp","/assets/embedded/inline-07.webp","/assets/embedded/inline-08.webp","/assets/embedded/inline-09.webp","/assets/embedded/inline-10.webp","/assets/embedded/inline-11.webp","/assets/embedded/inline-12.webp","/assets/embedded/inline-13.webp","/assets/embedded/inline-14.webp","/assets/embedded/inline-15.webp","/assets/embedded/inline-16.webp","/assets/embedded/inline-17.webp","/assets/embedded/inline-18.webp","/assets/embedded/inline-19.webp","/assets/embedded/inline-20.webp","/assets/embedded/inline-21.webp","/assets/embedded/inline-22.webp","/assets/embedded/inline-23.webp"];
const LIB="jw-lib-v1"; /* pustaka pihak ketiga yang versinya dikunci (esm.sh), cache-first */
const RESCUE=new Map(); /* clientId -> {n,t0,done}: hitungan 401 sync_log per klien */
const WAIT=4000; /* jaringan lambat lebih dari 4 detik: pakai cadangan cache agar kader tidak menunggu */

self.addEventListener("install",e=>{
  // Precache bertahap agar perangkat Android dengan RAM/CPU terbatas tidak
  // membuka puluhan request sekaligus. Kegagalan satu aset tidak menggagalkan instalasi.
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    for(let i=0;i<CORE.length;i+=5){
      await Promise.all(CORE.slice(i,i+5).map(async u=>{
        try{const r=await fetch(u,{cache:"reload"});if(r&&r.ok)await c.put(u,r)}catch(_){}
      }));
    }
    await self.skipWaiting();
  })());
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

function cacheFirst(req){
  return caches.match(req).then(hit=>hit||fetch(req).then(r=>{
    if(r&&r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{})}
    return r;
  }));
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
  // Aset shell, skrip, stylesheet, ikon, dan gambar: tampilkan cache seketika;
  // pembaruan jaringan berjalan di belakang tanpa menahan interaksi pengguna.
  e.respondWith(cacheFirst(req));
});

self.addEventListener("push",e=>{let d={};try{d=e.data.json()}catch(_){d={body:e.data?e.data.text():""}}
  /* server mengirim judul/isi (push-kirim); format lama title/body tetap didukung. Push tipe "kegiatan" ditangani jw-alarm-sw.js */
  const judul=d.title||d.judul||"Jumantik Warakas",isi=d.body||d.isi||"";
  e.waitUntil(self.registration.showNotification(judul,{body:isi,icon:"/icons/icon-192.png",badge:"/icons/badge-96.png",tag:d.tag||(d.tipe?d.tipe+(d.id?"-"+d.id:""):undefined),data:{url:d.url||"/"}}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const raw=(e.notification.data&&e.notification.data.url)||"/";const u=new URL(raw,self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const c of l){if("focus" in c){if(c.navigate)c.navigate(u);return c.focus()}}return clients.openWindow(u)}))});
