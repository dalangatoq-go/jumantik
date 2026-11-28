(function(){
  "use strict";
  /* Tandai bila dibuka dari TWA (Android menyetel referrer android-app://) */
  try{
    if(document.referrer&&document.referrer.indexOf("android-app://")===0)sessionStorage.setItem("jw_twa","1");
    if(sessionStorage.getItem("jw_twa")==="1")document.documentElement.classList.add("is-twa");
  }catch(e){}
  if(!("serviceWorker" in navigator))return;
  var ok=location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1";
  if(!ok)return;
  window.addEventListener("load",function(){
    navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}).then(function(reg){
      /* cari versi baru setiap aplikasi dibuka kembali; versi baru dipakai pada pembukaan berikutnya (tanpa memuat ulang saat kader sedang mengisi) */
      try{reg.update()}catch(e){}
      document.addEventListener("visibilitychange",function(){if(!document.hidden){try{reg.update()}catch(e){}}});
      reg.addEventListener("updatefound",function(){
        var nw=reg.installing;if(!nw)return;
        nw.addEventListener("statechange",function(){
          /* versi baru siap: aktifkan langsung, halaman memakai versi baru pada pembukaan berikutnya */
          if(nw.state==="installed"&&navigator.serviceWorker.controller)nw.postMessage({type:"SKIP_WAITING"});
        });
      });
    }).catch(function(){});
  });
})();
