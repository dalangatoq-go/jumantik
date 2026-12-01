/* Foto bukti: hanya dari kamera langsung (bukan galeri), cap waktu+GPS pada gambar, hash SHA-256, simpan di IndexedDB, unggah saat online. */
(function(){"use strict";
var DB=null,URLS={};
function idb(){return DB||(DB=new Promise(function(ok,no){var r=indexedDB.open("jw_photos",1);r.onupgradeneeded=function(){r.result.createObjectStore("p",{keyPath:"id"})};r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)}}))}
function put(rec){return idb().then(function(d){return new Promise(function(ok,no){var t=d.transaction("p","readwrite");t.objectStore("p").put(rec);t.oncomplete=ok;t.onerror=function(){no(t.error)}})})}
function sha(buf){return window.crypto&&crypto.subtle?crypto.subtle.digest("SHA-256",buf).then(function(b){return Array.from(new Uint8Array(b)).map(function(x){return("0"+x.toString(16)).slice(-2)}).join("")}):Promise.resolve("")}
function shot(src,sw,sh,via){return JWCore.gps().then(function(g){
 var sc=Math.min(1,960/Math.max(sw,sh)),w=Math.round(sw*sc),h=Math.round(sh*sc),c=document.createElement("canvas");c.width=w;c.height=h;var x=c.getContext("2d");x.drawImage(src,0,0,w,h);
 var d=x.getImageData(0,0,w,h).data,s=0,n=0;for(var i=0;i<d.length;i+=160){s+=d[i]*.3+d[i+1]*.59+d[i+2]*.11;n++}
 if(s/n<22)throw new Error("Foto terlalu gelap. Pastikan kamera tidak tertutup.");
 var t=JWCore.now(),dt=new Date(t),p=function(v){return("0"+v).slice(-2)};
 var tx=p(dt.getDate())+"/"+p(dt.getMonth()+1)+"/"+dt.getFullYear()+" "+p(dt.getHours())+":"+p(dt.getMinutes())+":"+p(dt.getSeconds())+(g.lat?" · "+g.lat+","+g.lng:" · GPS tidak tersedia");
 x.fillStyle="rgba(0,0,0,.55)";x.fillRect(0,h-26,w,26);x.fillStyle="#fff";x.font="13px sans-serif";x.fillText(tx,8,h-9);
 return new Promise(function(ok){c.toBlob(function(b){ok({b:b,g:g,t:t,w:w,h:h,via:via})},"image/jpeg",.62)})})}
function cam(){return new Promise(function(ok,no){
 if(!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia))return no(0);
 navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280}},audio:false}).then(function(st){
  var o=document.createElement("div");o.setAttribute("role","dialog");o.setAttribute("aria-label","Kamera foto bukti");
  o.style.cssText="position:fixed;inset:0;z-index:9999;background:#000;display:flex;flex-direction:column";
  o.innerHTML='<video playsinline muted autoplay style="flex:1;min-height:0;width:100%;object-fit:cover"></video><div style="display:flex;justify-content:space-between;align-items:center;padding:16px 24px calc(16px + env(safe-area-inset-bottom,0px));background:#000"><button data-c style="color:#fff;background:none;border:0;font-size:16px;min-height:48px;padding:0 12px">Batal</button><button data-s aria-label="Ambil foto" style="width:68px;height:68px;border-radius:50%;border:4px solid #fff;background:rgba(255,255,255,.25)"></button><span style="width:64px"></span></div>';
  document.body.appendChild(o);var v=o.querySelector("video");v.srcObject=st;
  function close(){st.getTracks().forEach(function(t){t.stop()});o.remove()}
  o.querySelector("[data-c]").onclick=function(){close();ok(null)};
  o.querySelector("[data-s]").onclick=function(){if(!v.videoWidth)return;shot(v,v.videoWidth,v.videoHeight,"cam").then(function(r){close();ok(r)},function(e){close();no(e)})}
 },function(){no(0)})})}
function file(){return new Promise(function(ok,no){var i=document.createElement("input");i.type="file";i.accept="image/*";i.setAttribute("capture","environment");
 i.onchange=function(){var f=i.files[0];if(!f)return ok(null);if(Math.abs(Date.now()-f.lastModified)>180000)return no(new Error("Foto harus diambil langsung sekarang, bukan dari galeri."));
  var im=new Image();im.onload=function(){shot(im,im.naturalWidth,im.naturalHeight,"file").then(ok,no)};im.onerror=function(){no(new Error("Foto tidak terbaca."))};im.src=URL.createObjectURL(f)};
 i.click()})}
function finish(r){return r.b.arrayBuffer().then(sha).then(function(h){var id="p"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
 return put({id:id,blob:r.b,h:h,t:r.t}).then(function(){URLS[id]=URL.createObjectURL(r.b);
  var m={id:id,h:h,t:r.t,gps:r.g,via:r.via,w:r.w,hh:r.h};JWCore.rec("photo",m);upload();return m})})}
function capture(o){o=o||{};if(o.max&&(o.have||0)>=o.max)return Promise.reject(new Error("Maksimal "+o.max+" foto."));
 return cam().catch(function(e){if(e===0)return file();throw e}).then(function(r){return r?finish(r):null})}
function upload(){var C=typeof APP_CONFIG!=="undefined"?APP_CONFIG:null;if(!C||!navigator.onLine)return;
 idb().then(function(d){var q=d.transaction("p").objectStore("p").getAll();q.onsuccess=function(){q.result.filter(function(r){return!r.u&&r.blob}).forEach(function(r){
  if(C.BACKEND_MODE==="supabase"&&window.JW_SUPABASE_READY){window.JW_SUPABASE_READY.then(async function(sb){
   var u=await sb.auth.getUser();if(u.error||!u.data.user)return;var path=u.data.user.id+"/"+r.id+".jpg";
   var putResult=await sb.storage.from("bukti-foto").upload(path,r.blob,{contentType:"image/jpeg",upsert:false});
   if(putResult.error){var list=await sb.storage.from("bukti-foto").list(u.data.user.id,{search:r.id+".jpg",limit:5});if(list.error||!list.data||!list.data.some(function(x){return x.name===r.id+".jpg"}))return}
   r.u=1;r.blob=null;await put(r);
  }).catch(function(){});return}
  if(C.BACKEND_MODE==="rest"&&C.API_BASE_URL){var fd=new FormData();fd.append("id",r.id);fd.append("hash",r.h);fd.append("t",r.t);fd.append("dev",JWCore.dev);fd.append("file",r.blob,r.id+".jpg");
   fetch(C.API_BASE_URL+"/photos",{method:"POST",credentials:"include",body:fd}).then(function(x){if(x.ok){r.u=1;r.blob=null;put(r)}}).catch(function(){})}
 })}}).catch(function(){})}
addEventListener("online",upload);setTimeout(upload,3000);
window.JWPhoto={capture:capture,thumb:function(id){return URLS[id]||""},upload:upload};
})();
