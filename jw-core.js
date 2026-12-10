/* Lapisan perekaman data Jumantik Warakas (tanpa tampilan): log append-only berantai hash, antrean kirim, GPS, indikator perilaku. */
(function(){"use strict";
var K={log:"jw_log_v1",syn:"jw_synced_v1",dev:"jw_dev_v1",arc:"jw_arsip_v1",off:"jw_srvoff_v1",try:"jw_synctry_v1",bad:"jw_syncbad_v1"};
function rd(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function wr(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){console.error("Jumantik storage write failed",k,e);return false}}
var dev;try{dev=localStorage.getItem(K.dev)}catch(e){}
if(!dev){dev="d"+Date.now().toString(36)+Math.random().toString(36).slice(2,10);try{localStorage.setItem(K.dev,dev)}catch(e){}}
var off=+rd(K.off,0),lw=Date.now(),lp=performance.now(),cur=null,clk=0,busy=0;
function now(){return Date.now()+off}
function hs(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16)}
function uid(){try{return window.JW_AUTH_UID||ME.id}catch(e){return null}}
function mk(L,ev,d,w,p){var l=L[L.length-1]||{};return{s:(l.s||0)+1,t:w,m:Math.round(p),ev:ev,d:d,dev:dev,u:uid(),h:hs((l.h||"")+ev+JSON.stringify(d||0)+w)}}
function appendLog(ev,d){var L=rd(K.log,[]),w=Date.now(),p=performance.now(),gap=(p-lp)-(w-lw);
 if(gap>120000){clk++;L.push(mk(L,"clock_back",{sec:Math.round(gap/1000)},w,p))}
 lw=w;lp=p;L.push(mk(L,ev,d,w,p));if(L.length>1500)L=L.slice(-1500);if(!wr(K.log,L))throw new Error("Antrean sinkronisasi tidak dapat disimpan di perangkat. Kosongkan ruang penyimpanan sebelum melanjutkan.");return L[L.length-1]}
/* Web Locks membuat alokasi nomor urut append-only atomik lintas tab pada browser modern. */
function log(ev,d){if(navigator.locks&&navigator.locks.request)return navigator.locks.request("jw-log-"+dev,{mode:"exclusive"},function(){return appendLog(ev,d)}).then(function(e){sync();return e}).catch(function(e){console.warn("Kunci pencatatan lintas tab gagal; memakai pencatatan lokal:",e&&e.message||e);var r=appendLog(ev,d);sync();return r});var r=appendLog(ev,d);sync();return r}
/* ---- Sinkronisasi (rev. 1.8.3): sesi dicek lokal dulu, jeda bertingkat saat gagal, penunjuk maju mengikuti last_seq server ---- */
var fails=0,tmr=0,tries=rd(K.try,{}),MAXTRY=5,syncLockPending=false;
function jeda(){var b=Math.min(600000,2000*Math.pow(2,Math.min(fails,9)));return Math.round(b*(0.75+Math.random()*0.5))}
function again(ms){clearTimeout(tmr);tmr=setTimeout(sync,ms)}
function authErr(e){var st=+(e&&e.status)||0,c=String(e&&e.code||"");return st===401||st===403||c==="42501"||c==="28000"||c==="PGRST301"||c==="PGRST303"}
function syncUnlocked(){if(busy||!navigator.onLine)return;var C=typeof APP_CONFIG!=="undefined"?APP_CONFIG:null;
 if(!C)return;
 var sy=+rd(K.syn,0),it=rd(K.log,[]).filter(function(e){return e.s>sy}).slice(0,500);if(!it.length)return;
 var send;
 if(C.BACKEND_MODE==="supabase"&&window.JW_SUPABASE_READY){
  busy=1;
  send=window.JW_SUPABASE_READY.then(function(sb){
   /* tanpa sesi login: JANGAN menembak server (sebelumnya 401 tiap 0,9 detik); lanjut otomatis saat login/online/ada catatan baru */
   return sb.auth.getSession().then(function(q){
    if(!(q&&q.data&&q.data.session)){var n=new Error("tanpa-sesi");n.tanpaSesi=1;throw n}
    return sb.rpc("sync_log",{p_dev:dev,p_items:it}).then(function(r){if(r.error){r.error.status=r.status;throw r.error}return r.data})})});
 }else if(C.BACKEND_MODE==="rest"&&C.API_BASE_URL){
  busy=1;
  send=fetch(C.API_BASE_URL+"/sync",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({dev:dev,sent:Date.now(),items:it})}).then(function(r){if(!r.ok){var e=new Error("http");e.status=r.status;throw e}return r.json().catch(function(){return{}})});
 }else return;
 var maju=false,stop=false;
 return send.then(function(j){
  var ok=Number(j&&j.diterima||0),dup=Number(j&&j.duplikat||0),gal=Number(j&&j.galat||0),lew=Number(j&&j.dilewati||0);
  var last=Number(j&&(j.last_seq||j.terakhir)||0),to=sy;
  if(gal===0&&lew===0&&ok+dup===it.length)to=it[it.length-1].s;       /* semua beres */
  else if(last>to)to=last;                                              /* server menjamin seq <= last sudah diproses/dilewati secara sah */
  if(gal>0){                                                            /* ada event rusak: coba terbatas lalu karantina agar antrean tidak macet */
   var head=it.filter(function(e){return e.s>to})[0];
   if(head){var k=String(head.s);tries[k]=(tries[k]||0)+1;
    if(tries[k]>=MAXTRY){var q=rd(K.bad,[]);q.push({s:head.s,ev:head.ev,t:head.t,at:Date.now()});wr(K.bad,q.slice(-50));delete tries[k];to=head.s}
    wr(K.try,tries)}}
  if(to>sy){wr(K.syn,to);maju=true;fails=0;try{dispatchEvent(new Event("jw-sync"))}catch(e){}}
  if(j&&j.now){off=j.now-Date.now();wr(K.off,off)}
  if(!maju)fails++;                                                     /* tidak ada kemajuan = perlakukan sebagai gagal (jeda bertingkat) */
 })
 .catch(function(e){
  if(e&&e.tanpaSesi){stop=true;return}                                  /* berhenti diam-diam, tanpa timer */
  fails+=authErr(e)?3:1})
 .then(function(){busy=0;if(stop||!navigator.onLine)return;
  var more=rd(K.log,[]).some(function(e){return e.s>+rd(K.syn,0)});
  if(more)again(fails?jeda():900)})}

function sync(){if(!navigator.locks||!navigator.locks.request)return syncUnlocked();if(syncLockPending)return;syncLockPending=true;return navigator.locks.request("jw-sync-"+dev,{mode:"exclusive",ifAvailable:true},function(lock){syncLockPending=false;if(!lock)return;return syncUnlocked()}).catch(function(e){syncLockPending=false;console.warn("Kunci sinkronisasi lintas tab tidak tersedia:",e&&e.message||e);return syncUnlocked()})}
function rec(ev,d){return log(ev,d)}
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
addEventListener("online",sync);addEventListener("storage",function(e){if(e.key===K.log||e.key===K.syn)sync()});
function pending(){var sy=+rd(K.syn,0);return rd(K.log,[]).filter(function(e){return e.s>sy&&(e.ev==="house_add"||e.ev==="house_edit"||e.ev==="house_del"||String(e.ev).indexOf("task_")===0)}).length}
window.JWCore={pending:pending,gps:gps,now:now,begin:begin,end:end,rec:rec,log:log,sync:sync,archive:archive,dev:dev,dump:function(){return{dev:dev,log:rd(K.log,[]),arsip:rd(K.arc,[])}}};
var tz="";try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone}catch(_){}
log("app_open",{tz:tz,v:(window.JW_PWA||{}).version});sync();
})();
