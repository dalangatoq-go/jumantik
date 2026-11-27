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
    navigator.serviceWorker.register("/sw.js",{scope:"/"}).then(function(reg){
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
