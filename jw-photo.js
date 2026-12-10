/* Foto bukti: hanya dari kamera langsung (bukan galeri), cap waktu+GPS pada gambar, hash SHA-256, simpan di IndexedDB, unggah saat online. */
(function(){"use strict";
var DB=null,LDB=null,URLS={},uploadBusy=false,OWNER="tab-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2),LEASE=90000;
function idb(){return DB||(DB=new Promise(function(ok,no){var r=indexedDB.open("jw_photos",1);r.onupgradeneeded=function(){if(!r.result.objectStoreNames.contains("p"))r.result.createObjectStore("p",{keyPath:"id"})};r.onsuccess=function(){var db=r.result;db.onversionchange=function(){db.close();DB=null};ok(db)};r.onerror=function(){DB=null;no(r.error)}}))}
function lockDb(){return LDB||(LDB=new Promise(function(ok,no){var r=indexedDB.open("jw_photo_locks",1);r.onupgradeneeded=function(){if(!r.result.objectStoreNames.contains("locks"))r.result.createObjectStore("locks",{keyPath:"id"})};r.onsuccess=function(){var db=r.result;db.onversionchange=function(){db.close();LDB=null};ok(db)};r.onerror=function(){no(r.error)}}))}
function put(rec){return idb().then(function(d){return new Promise(function(ok,no){var t=d.transaction("p","readwrite");t.objectStore("p").put(rec);t.oncomplete=ok;t.onerror=function(){no(t.error)}})})}
function sha(buf){return window.crypto&&crypto.subtle?crypto.subtle.digest("SHA-256",buf).then(function(b){return Array.from(new Uint8Array(b)).map(function(x){return("0"+x.toString(16)).slice(-2)}).join("")}):Promise.resolve("")}
function shot(src,sw,sh,via){return JWCore.gps().then(function(g){
 var sc=Math.min(1,960/Math.max(sw,sh)),w=Math.round(sw*sc),h=Math.round(sh*sc),c=document.createElement("canvas");c.width=w;c.height=h;var x=c.getContext("2d");x.drawImage(src,0,0,w,h);
 var d=x.getImageData(0,0,w,h).data,s=0,n=0;for(var i=0;i<d.length;i+=160){s+=d[i]*.3+d[i+1]*.59+d[i+2]*.11;n++}
 if(s/n<22)throw new Error("Foto terlalu gelap. Pastikan kamera tidak tertutup.");
 var t=JWCore.now(),dt=new Date(t),p=function(v){return("0"+v).slice(-2)};
 var tx=p(dt.getDate())+"/"+p(dt.getMonth()+1)+"/"+dt.getFullYear()+" "+p(dt.getHours())+":"+p(dt.getMinutes())+":"+p(dt.getSeconds())+(g.lat?" · "+g.lat+","+g.lng:" · GPS tidak tersedia");
 x.fillStyle="rgba(0,0,0,.55)";x.fillRect(0,h-26,w,26);x.fillStyle="#fff";x.font="13px sans-serif";x.fillText(tx,8,h-9);
 return new Promise(function(ok,no){c.toBlob(function(b){if(!b)return no(new Error("Foto tidak dapat dikompresi."));ok({b:b,g:g,t:t,w:w,h:h,via:via})},"image/jpeg",.62)})})}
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
  var im=new Image(),url=URL.createObjectURL(f);im.onload=function(){URL.revokeObjectURL(url);shot(im,im.naturalWidth,im.naturalHeight,"file").then(ok,no)};im.onerror=function(){URL.revokeObjectURL(url);no(new Error("Foto tidak terbaca."))};im.src=url};
 i.click()})}
function finish(r){return r.b.arrayBuffer().then(sha).then(function(h){var id="p"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
 return put({id:id,blob:r.b,h:h,t:r.t}).then(function(){URLS[id]=URL.createObjectURL(r.b);
  var m={id:id,h:h,t:r.t,gps:r.g,via:r.via,w:r.w,hh:r.h};return Promise.resolve(JWCore.rec("photo",m)).then(function(){upload();return m})})})}
function capture(o){o=o||{};if(o.max&&(o.have||0)>=o.max)return Promise.reject(new Error("Maksimal "+o.max+" foto."));
 return cam().catch(function(e){if(e===0)return file();throw e}).then(function(r){return r?finish(r):null})}
function txDone(t){return new Promise(function(ok,no){t.oncomplete=ok;t.onabort=t.onerror=function(){no(t.error||new Error("Transaksi antrean foto gagal."))}})}
async function takeSlot(slot){var d=await lockDb(),t=d.transaction("locks","readwrite"),st=t.objectStore("locks"),now=Date.now(),cur=await new Promise(function(ok,no){var q=st.get("upload-"+slot);q.onsuccess=function(){ok(q.result)};q.onerror=function(){no(q.error)}});if(cur&&cur.until>now&&cur.owner!==OWNER){t.abort();return false}st.put({id:"upload-"+slot,owner:OWNER,until:now+LEASE});await txDone(t);return true}
async function renewSlot(slot){var d=await lockDb(),t=d.transaction("locks","readwrite"),st=t.objectStore("locks"),key="upload-"+slot,cur=await new Promise(function(ok,no){var q=st.get(key);q.onsuccess=function(){ok(q.result)};q.onerror=function(){no(q.error)}});if(!cur||cur.owner!==OWNER){t.abort();return false}cur.until=Date.now()+LEASE;st.put(cur);await txDone(t);return true}
async function releaseSlot(slot){try{var d=await lockDb(),t=d.transaction("locks","readwrite"),st=t.objectStore("locks"),key="upload-"+slot,cur=await new Promise(function(ok,no){var q=st.get(key);q.onsuccess=function(){ok(q.result)};q.onerror=function(){no(q.error)}});if(cur&&cur.owner===OWNER)st.delete(key);await txDone(t)}catch(_){}}
async function claimPhoto(){var d=await idb(),t=d.transaction("p","readwrite"),st=t.objectStore("p"),rows=await new Promise(function(ok,no){var q=st.getAll();q.onsuccess=function(){ok(q.result||[])};q.onerror=function(){no(q.error)}}),now=Date.now(),r=rows.find(function(x){return !x.u&&x.blob&&(!x.retryAt||x.retryAt<=now)&&(!x.leaseUntil||x.leaseUntil<=now)});if(r){r.leaseOwner=OWNER;r.leaseUntil=now+LEASE;st.put(r)}await txDone(t);return r||null}
async function updatePhoto(r,ok){var d=await idb(),t=d.transaction("p","readwrite"),st=t.objectStore("p");r.leaseOwner=null;r.leaseUntil=0;if(ok){r.u=1;r.blob=null;r.retryAt=0;r.attempts=0}else{r.attempts=(r.attempts||0)+1;r.retryAt=Date.now()+Math.min(900000,3000*Math.pow(2,Math.min(r.attempts,8)))}st.put(r);await txDone(t)}
async function uploadOne(sb,uid,C,r){if(sb){var path=uid+"/"+r.id+".jpg",result=await sb.storage.from("bukti-foto").upload(path,r.blob,{contentType:"image/jpeg",upsert:false});if(result.error){var list=await sb.storage.from("bukti-foto").list(uid,{search:r.id+".jpg",limit:5});if(list.error||!list.data||!list.data.some(function(x){return x.name===r.id+".jpg"}))throw result.error}}
 else if(C.BACKEND_MODE==="rest"&&C.API_BASE_URL){var fd=new FormData();fd.append("id",r.id);fd.append("hash",r.h);fd.append("t",r.t);fd.append("dev",JWCore.dev);fd.append("file",r.blob,r.id+".jpg");var response=await fetch(C.API_BASE_URL+"/photos",{method:"POST",credentials:"include",body:fd});if(!response.ok)throw new Error("HTTP "+response.status)}else throw new Error("Mode penyimpanan foto belum tersedia.")}
async function uploadWorker(slot,C,sb,uid){if(!await takeSlot(slot))return;var heartbeat=setInterval(function(){renewSlot(slot).catch(function(){})},20000);try{while(navigator.onLine){var r=await claimPhoto();if(!r)break;try{await uploadOne(sb,uid,C,r);await updatePhoto(r,true)}catch(e){await updatePhoto(r,false);console.warn("Foto tetap aman di antrean; unggah akan dicoba ulang.",e&&e.message||e);break}}}finally{clearInterval(heartbeat);await releaseSlot(slot)}}
async function upload(){if(uploadBusy||!navigator.onLine)return;var C=typeof APP_CONFIG!=="undefined"?APP_CONFIG:null;if(!C)return;uploadBusy=true;try{var sb=null,uid=null;if(C.BACKEND_MODE==="supabase"&&window.JW_SUPABASE_READY){sb=await window.JW_SUPABASE_READY;var auth=await sb.auth.getUser();if(auth.error||!auth.data.user)return;uid=auth.data.user.id}else if(C.BACKEND_MODE!=="rest"||!C.API_BASE_URL)return;
 // Dua slot bersama lintas tab/perangkat browser: antrean foto tidak digandakan oleh setiap tab.
 await Promise.all([uploadWorker(0,C,sb,uid),uploadWorker(1,C,sb,uid)]);
 }catch(e){console.warn("Antrean foto belum dapat diunggah:",e&&e.message||e)}finally{uploadBusy=false}}

addEventListener("online",upload);document.addEventListener("visibilitychange",function(){if(!document.hidden)upload()});setTimeout(upload,3000);setInterval(function(){if(navigator.onLine&&!document.hidden)upload()},30000);
function importDataUrl(data){return new Promise(function(ok,no){if(typeof data!=="string"||data.indexOf("data:image/")!==0)return no(new Error("Foto bukti tidak valid."));var im=new Image();im.onload=function(){shot(im,im.naturalWidth,im.naturalHeight,"file").then(finish).then(ok,no)};im.onerror=function(){no(new Error("Foto bukti tidak dapat dibaca."))};im.src=data})}
window.JWPhoto={capture:capture,importDataUrl:importDataUrl,thumb:function(id){return URLS[id]||""},upload:upload};
})();
