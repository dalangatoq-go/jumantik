/* Lapisan perekaman data Jumantik Warakas (tanpa tampilan): log append-only berantai hash, antrean kirim, GPS, indikator perilaku. */
(function(){"use strict";
var K={log:"jw_log_v1",syn:"jw_synced_v1",dev:"jw_dev_v1",arc:"jw_arsip_v1",off:"jw_srvoff_v1"};
function rd(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function wr(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var dev;try{dev=localStorage.getItem(K.dev)}catch(e){}
if(!dev){dev="d"+Date.now().toString(36)+Math.random().toString(36).slice(2,10);try{localStorage.setItem(K.dev,dev)}catch(e){}}
var off=+rd(K.off,0),lw=Date.now(),lp=performance.now(),cur=null,clk=0,busy=0;
function now(){return Date.now()+off}
function hs(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16)}
function uid(){try{return window.JW_AUTH_UID||ME.id}catch(e){return null}}
function mk(L,ev,d,w,p){var l=L[L.length-1]||{};return{s:(l.s||0)+1,t:w,m:Math.round(p),ev:ev,d:d,dev:dev,u:uid(),h:hs((l.h||"")+ev+JSON.stringify(d||0)+w)}}
function log(ev,d){var L=rd(K.log,[]),w=Date.now(),p=performance.now(),gap=(p-lp)-(w-lw);
 if(gap>120000){clk++;L.push(mk(L,"clock_back",{sec:Math.round(gap/1000)},w,p))}
 lw=w;lp=p;L.push(mk(L,ev,d,w,p));if(L.length>1500)L=L.slice(-1500);wr(K.log,L);return L[L.length-1]}
function sync(){if(busy||!navigator.onLine)return;var C=typeof APP_CONFIG!=="undefined"?APP_CONFIG:null;
 if(!C)return;
 var sy=+rd(K.syn,0),it=rd(K.log,[]).filter(function(e){return e.s>sy}).slice(0,500);if(!it.length)return;busy=1;
 var send;
 if(C.BACKEND_MODE==="supabase"&&window.JW_SUPABASE_READY){
  send=window.JW_SUPABASE_READY.then(function(sb){return sb.rpc("sync_log",{p_dev:dev,p_items:it})}).then(function(r){if(r.error)throw r.error;return r.data});
 }else if(C.BACKEND_MODE==="rest"&&C.API_BASE_URL){
  send=fetch(C.API_BASE_URL+"/sync",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({dev:dev,sent:Date.now(),items:it})}).then(function(r){if(!r.ok)throw 0;return r.json().catch(function(){return{}})});
 }else{busy=0;return}
 send.then(function(j){
  var accepted=Number(j&&j.diterima||0),duplicates=Number(j&&j.duplikat||0),failed=Number(j&&j.galat||0),skipped=Number(j&&j.dilewati||0);
  // Advance only when every submitted event is confirmed accepted or already processed.
  // Any failed/skipped event remains queued and will be retried in the next batch.
  if(failed===0&&skipped===0&&accepted+duplicates===it.length){wr(K.syn,it[it.length-1].s);try{dispatchEvent(new Event("jw-sync"))}catch(e){}}
  if(j&&j.now){off=j.now-Date.now();wr(K.off,off)}
})
 .catch(function(){}).then(function(){busy=0;var more=rd(K.log,[]).some(function(e){return e.s>+rd(K.syn,0)});if(more&&navigator.onLine)setTimeout(sync,900)})}

function rec(ev,d){var e=log(ev,d);sync();return e}
function gps(){return new Promise(function(ok){if(!navigator.geolocation)return ok({err:"na"});var dn=0,t=setTimeout(function(){if(!dn){dn=1;ok({err:"timeout"})}},9000);
 navigator.geolocation.getCurrentPosition(function(p){if(dn)return;dn=1;clearTimeout(t);ok({lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy),ts:p.timestamp})},
 function(e){if(dn)return;dn=1;clearTimeout(t);ok({err:e&&e.code===1?"denied":"fail"})},{enableHighAccuracy:true,timeout:8000,maximumAge:20000})})}
function begin(){var c=cur={t0:now(),w0:Date.now(),paste:0,drop:0,hid:0,gps:null};gps().then(function(g){c.gps=g})}
function end(){var c=cur||{t0:now(),w0:Date.now(),paste:0,drop:0,hid:0,gps:{err:"none"}};cur=null;
 return{t0:c.t0,t1:now(),dur:Math.round((Date.now()-c.w0)/1000),paste:c.paste,drop:c.drop,hid:c.hid,gps:c.gps||{err:"pending"},dev:dev,clk:clk}}
function archive(I,rows){var a=rd(K.arc,[]);a.push({t:now(),info:I,rows:rows});if(a.length>12)a.shift();wr(K.arc,a);
 rec("week_reset",{n:rows.length,rtrw:I.rtrw,mg:I.mg,tgl:I.tgl})}
document.addEventListener("paste",function(e){if(!cur)return;cur.paste++;var t="";try{t=e.clipboardData.getData("text")}catch(_){}
 log("paste",{f:(e.target&&e.target.dataset&&e.target.dataset.f)||null,n:t.length})},true);
document.addEventListener("drop",function(){if(cur)cur.drop++},true);
document.addEventListener("visibilitychange",function(){if(cur&&document.hidden)cur.hid++});
addEventListener("online",sync);
function pending(){var sy=+rd(K.syn,0);return rd(K.log,[]).filter(function(e){return e.s>sy&&(e.ev==="house_add"||e.ev==="house_edit"||e.ev==="house_del"||String(e.ev).indexOf("task_")===0)}).length}
window.JWCore={pending:pending,gps:gps,now:now,begin:begin,end:end,rec:rec,log:log,sync:sync,archive:archive,dev:dev,dump:function(){return{dev:dev,log:rd(K.log,[]),arsip:rd(K.arc,[])}}};
var tz="";try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone}catch(_){}
log("app_open",{tz:tz,v:(window.JW_PWA||{}).version});sync();
})();
