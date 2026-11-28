/* Service worker Jumantik Warakas — naikkan VERSION setiap rilis agar cache lama dibuang */
const VERSION="jw-v1.4.0";
const CORE=["/","/index.html","/offline.html","/manifest.webmanifest","/pwa.css","/pwa.js","/config.js","/jw-core.js","/jw-photo.js","/jw-install.js","/jw-tasks.js",
 "/icons/icon-192.png","/icons/icon-512.png","/icons/maskable-512.png","/icons/apple-touch-icon.png","/icons/badge-96.png"];

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("message",e=>{if(e.data&&e.data.type==="SKIP_WAITING")self.skipWaiting()});

self.addEventListener("fetch",e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==location.origin)return;      /* API & pihak ketiga: langsung ke jaringan */
  if(url.pathname.startsWith("/.well-known/")||url.pathname==="/sw.js")return;

  if(req.mode==="navigate"){                                        /* halaman: jaringan dulu, cadangan cache */
    e.respondWith(fetch(req).then(r=>{
      if(r&&r.ok){const cp=r.clone();caches.open(VERSION).then(c=>c.put("/index.html",cp))}
      return r;
    }).catch(()=>caches.match("/index.html").then(r=>r||caches.match("/offline.html"))));
    return;
  }
  e.respondWith(caches.match(req).then(hit=>{                       /* aset: cache dulu, perbarui di latar */
    const net=fetch(req).then(r=>{
      if(r&&r.ok){const cp=r.clone();caches.open(VERSION).then(c=>c.put(req,cp))}
      return r;
    }).catch(()=>hit);
    return hit||net;
  }));
});

self.addEventListener("push",e=>{let d={};try{d=e.data.json()}catch(_){d={body:e.data?e.data.text():""}}
  e.waitUntil(self.registration.showNotification(d.title||"Jumantik Warakas",{body:d.body||"",icon:"/icons/icon-192.png",badge:"/icons/badge-96.png",tag:d.tag,data:{url:d.url||"/"}}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||"/";
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const c of l){if("focus" in c){if(c.navigate)c.navigate(u);return c.focus()}}return clients.openWindow(u)}))});
