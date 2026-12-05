/* Langganan Web Push untuk kader + penghubung layar alarm (jw-alarm.js).
   - Setelah izin notifikasi diberikan dan kader masuk, perangkat didaftarkan ke server (fungsi push-pengguna).
   - Pendaftaran diperbarui otomatis bila akun berganti di HP yang sama atau kunci server berubah.
   API: JWPush.status() | aktifkan() | nonaktifkan() | uji() | sync(paksa) */
(function(){"use strict";
var BASE="https://wkldfxdehvqkxoyvwuzp.supabase.co/functions/v1/push-pengguna";
var KEY="jw_push_sync",TTL=12*60*60*1000;
var SB=null,busy=null;

function g(k){try{return localStorage.getItem(k)}catch(e){return null}}
function s(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function del(k){try{localStorage.removeItem(k)}catch(e){}}
function didukung(){return "serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window}
function bytes(b64){var p="=".repeat((4-b64.length%4)%4),r=atob((b64+p).replace(/-/g,"+").replace(/_/g,"/")),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o}
function sama(buf,u8){if(!buf||buf.byteLength!==u8.length)return false;var x=new Uint8Array(buf);for(var i=0;i<x.length;i++)if(x[i]!==u8[i])return false;return true}

function siap(){
  if(SB)return Promise.resolve(SB);
  if(!window.JW_SUPABASE_READY)return Promise.reject(new Error("Supabase belum siap"));
  return window.JW_SUPABASE_READY.then(function(sb){SB=sb;return sb});
}
function sesi(){return siap().then(function(sb){return sb.auth.getSession()}).then(function(r){return r&&r.data&&r.data.session||null})}
function api(path,method,body,token){
  return fetch(BASE+path,{method:method,headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined})
    .then(function(r){
      if(r.status===204)return {};
      return r.json().catch(function(){return {}}).then(function(j){
        if(!r.ok){var e=new Error(j.message||("Gagal ("+r.status+")"));e.status=r.status;throw e}
        return j});
    });
}

/* Daftarkan (atau segarkan) langganan perangkat ini. Hasil: aktif | tidak-aktif | belum-masuk | gagal */
function sync(paksa){
  if(busy)return busy;
  if(!didukung()||Notification.permission!=="granted")return Promise.resolve("tidak-aktif");
  busy=sesi().then(function(se){
    if(!se)return "belum-masuk";
    var uid=se.user.id,last=(g(KEY)||"").split("|");
    return navigator.serviceWorker.ready.then(function(reg){
      return reg.pushManager.getSubscription().then(function(sub){
        if(!paksa&&sub&&last[0]===uid&&last[1]===sub.endpoint&&Date.now()-(+last[2]||0)<TTL)return "aktif";
        return api("/kunci","GET",null,se.access_token).then(function(k){
          var kunci=bytes(k.public_key);
          var pakai=(sub&&sama(sub.options&&sub.options.applicationServerKey,kunci))
            ?Promise.resolve(sub)
            :(sub?sub.unsubscribe():Promise.resolve()).then(function(){return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:kunci})});
          return pakai.then(function(n){
            return api("/langganan","POST",{endpoint:n.endpoint,keys:n.toJSON().keys},se.access_token).then(function(){
              s(KEY,uid+"|"+n.endpoint+"|"+Date.now());return "aktif"});
          });
        });
      });
    });
  }).catch(function(){return "gagal"}).then(function(r){busy=null;return r});
  return busy;
}

/* Minta izin (bila perlu) lalu daftarkan. Hasil: aktif | ditolak | belum | tidak-didukung | belum-masuk | gagal */
function aktifkan(){
  if(!didukung())return Promise.resolve("tidak-didukung");
  if(Notification.permission==="denied")return Promise.resolve("ditolak");
  return Promise.resolve(Notification.permission==="granted"?"granted":Notification.requestPermission()).then(function(r){
    if(r==="granted")return sync(true);
    return r==="denied"?"ditolak":"belum";
  });
}

function nonaktifkan(){
  if(!didukung())return Promise.resolve("tidak-didukung");
  return navigator.serviceWorker.ready.then(function(reg){
    return reg.pushManager.getSubscription().then(function(sub){
      if(!sub)return "nonaktif";
      var ep=sub.endpoint;
      return sesi().then(function(se){
        return se?api("/berhenti","POST",{endpoint:ep},se.access_token).catch(function(){}):null;
      }).then(function(){return sub.unsubscribe()}).then(function(){del(KEY);return "nonaktif"});
    });
  }).catch(function(){return "gagal"});
}

function status(){
  if(!didukung())return Promise.resolve("tidak-didukung");
  if(Notification.permission==="denied")return Promise.resolve("ditolak");
  if(Notification.permission!=="granted")return Promise.resolve("belum");
  return navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription()})
    .then(function(sub){return sub&&(g(KEY)||"").split("|")[1]===sub.endpoint?"aktif":"belum-terdaftar"})
    .catch(function(){return "gagal"});
}

function uji(){
  return sesi().then(function(se){
    if(!se)return {message:"Masuk dulu."};
    return api("/uji","POST",{},se.access_token);
  });
}

window.JWPush={sync:sync,aktifkan:aktifkan,nonaktifkan:nonaktifkan,status:status,uji:uji};

/* Sambungkan setelah halaman dimuat: layar alarm memakai klien Supabase aplikasi; perangkat didaftarkan setelah masuk. */
window.addEventListener("load",function(){
  siap().then(function(sb){
    if(window.JWAlarm){try{window.JWAlarm.init({rpc:function(n,a){return sb.rpc(n,a)}})}catch(e){}}
    sb.auth.onAuthStateChange(function(ev,se){
      if(!se||(ev!=="SIGNED_IN"&&ev!=="INITIAL_SESSION"))return;
      /* tunda: jangan memanggil Supabase dari dalam callback auth */
      setTimeout(function(){sync();if(window.JWAlarm&&window.JWAlarm.retry)window.JWAlarm.retry()},1500);
    });
  }).catch(function(){});
});
})();
