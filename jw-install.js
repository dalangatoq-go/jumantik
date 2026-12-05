/* Banner pasang aplikasi (hanya di browser) + pop-up izin (notifikasi, kamera, lokasi, penyimpanan). */
(function(){"use strict";
var D=null,bEl=null,pEl=null,ready=0,PM,H=60*60*1000;
function g(k){try{return localStorage.getItem(k)}catch(e){return null}}
function s(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function rec(e,d){try{JWCore.rec(e,d)}catch(_){}}
function tst(m){try{toast(m)}catch(_){}}
function el(t,c){var e=document.createElement(t);e.className=c;return e}
var ua=navigator.userAgent,ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
function sa(){return matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches||navigator.standalone===true||document.documentElement.classList.contains("is-twa")}
var css=".jwi-b{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:99990;max-width:520px;margin:0 auto;display:flex;align-items:center;gap:12px;padding:12px;background:#fff;color:#141425;border:1px solid #dedee7;border-radius:16px;box-shadow:0 8px 28px rgba(0,0,0,.18);transform:translateY(-140%);transition:transform .35s ease;font-family:inherit}.jwi-b.on{transform:none}.jwi-b img{border-radius:10px;flex:none}.jwi-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.jwi-t b{font-size:14px;line-height:1.25}.jwi-t span{font-size:12px;line-height:1.35;color:#566058}.jwi-a{display:flex;flex-direction:column;gap:6px;flex:none}.jwi-p,.jwi-s,.jwi-s2,.jwp-b{font:inherit;font-weight:600;font-size:14px;min-height:44px;padding:0 16px;border-radius:12px;cursor:pointer;border:0}.jwi-p{background:#6665d3;color:#fff}.jwi-s,.jwi-s2{background:transparent;color:#403fa8}.jwi-o{position:fixed;inset:0;z-index:99995;background:rgba(25,25,47,.55);display:flex;align-items:flex-end;justify-content:center}.jwi-m{background:#fff;color:#141425;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom,0px));outline:0;font-family:inherit;display:flex;flex-direction:column;gap:12px}.jwi-m h2{margin:0;font-size:17px;line-height:1.3}.jwi-m ol{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.5}.jwi-n{margin:0;font-size:12.5px;line-height:1.45;color:#566058}.jwp-l{display:flex;flex-direction:column;gap:10px}.jwp-r{display:flex;gap:12px;align-items:flex-start;padding:12px;border:1px solid #e2e2e9;border-radius:14px}.jwp-i{flex:none;width:36px;height:36px;border-radius:10px;background:#ecebfb;display:flex;align-items:center;justify-content:center}.jwp-i svg{width:20px;height:20px;fill:#6665d3}.jwp-x{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.jwp-x b{font-size:14px}.jwp-x span{font-size:12px;color:#566058;line-height:1.4}.jwp-x em{font-style:normal;font-size:12px;color:#b3261e;line-height:1.4}.jwp-s{flex:none;font-size:12px;font-weight:600}.jwp-ok{color:#403fa8}.jwp-no{color:#b3261e}.jwp-b{background:#ecebfb;color:#403fa8;min-height:40px;padding:0 14px}.jwi-p:focus-visible,.jwi-s:focus-visible,.jwi-s2:focus-visible,.jwp-b:focus-visible{outline:3px solid #403fa8;outline-offset:2px}@media (prefers-reduced-motion:reduce){.jwi-b{transition:none}}";
function ui(){if(document.getElementById("jwi-css"))return;var t=el("style","");t.id="jwi-css";t.textContent=css;document.head.appendChild(t)}
function modal(label,html,onclose){ui();var o=el("div","jwi-o");o.innerHTML='<div class="jwi-m" role="dialog" aria-modal="true" aria-label="'+label+'" tabindex="-1">'+html+"</div>";document.body.appendChild(o);var m=o.firstChild,prev=document.activeElement;
 function close(){o.remove();document.removeEventListener("keydown",kd);if(prev&&prev.focus)try{prev.focus()}catch(_){}if(onclose)onclose()}
 function kd(e){if(e.key==="Escape")close();if(e.key==="Tab"){var f=m.querySelectorAll("button:not([disabled])");if(!f.length)return;var a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}}
 document.addEventListener("keydown",kd);setTimeout(function(){m.focus()},30);return{o:o,m:m,close:close}}
/* ---------- pasang aplikasi ---------- */
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();D=e});
window.addEventListener("appinstalled",function(){D=null;s("jw_installed","1");rec("app_installed",{});closeB();tst("Aplikasi terpasang. Buka dari ikon di layar utama.")});
function closeB(){if(!bEl)return;var b=bEl;bEl=null;b.classList.remove("on");setTimeout(function(){b.remove()},400)}
function snooze(){s("jw_inst_snooze",String(Date.now()+24*H))}
function banner(){if(bEl||sa())return;ui();var inst=g("jw_installed")==="1";bEl=el("div","jwi-b");bEl.setAttribute("role","region");bEl.setAttribute("aria-label","Pasang aplikasi");
 bEl.innerHTML='<img src="/icons/icon-192.png" alt="" width="44" height="44"><div class="jwi-t"><b>'+(inst?"Aplikasi sudah terpasang":"Pasang Jumantik di HP Anda")+"</b><span>"+(inst?"Buka dari ikon Jumantik di layar utama agar kamera, GPS, dan notifikasi berjalan penuh.":"Buka lebih cepat, tetap bisa dipakai saat sinyal lemah, dan dapat notifikasi tugas.")+'</span></div><div class="jwi-a">'+(inst?"":'<button class="jwi-p" data-i>Pasang</button>')+'<button class="jwi-s" data-x>'+(inst?"Tutup":"Nanti")+"</button></div>";
 document.body.appendChild(bEl);requestAnimationFrame(function(){requestAnimationFrame(function(){if(bEl)bEl.classList.add("on")})});rec("install_banner",{bip:!!D,ios:ios});
 bEl.querySelector("[data-x]").onclick=function(){snooze();closeB();setTimeout(function(){if(Date.now()>(+g("jw_perm_snooze")||0))perm()},700)};
 var i=bEl.querySelector("[data-i]");if(i)i.onclick=install}
function install(){rec("install_tap",{bip:!!D});if(!D)return how();var e=D;D=null;e.prompt();e.userChoice.then(function(c){rec("install_choice",{o:c.outcome});if(c.outcome!=="accepted")snooze()}).catch(function(){})}
function how(){var st=ios?["Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas) di Safari.","Gulir lalu pilih <b>Tambah ke Layar Utama</b>.","Ketuk <b>Tambah</b>. Ikon Jumantik muncul di layar utama."]:/Android/.test(ua)?["Ketuk menu <b>⋮</b> di pojok kanan atas browser.","Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.","Ketuk <b>Instal</b>. Ikon Jumantik muncul di layar utama."]:["Klik ikon <b>Pasang</b> di sisi kanan kolom alamat browser.","Pilih <b>Instal</b>."];
 var x=modal("Cara memasang aplikasi","<h2>Cara memasang aplikasi</h2><ol>"+st.map(function(t){return"<li>"+t+"</li>"}).join("")+"</ol>"+(/CriOS|FxiOS|EdgiOS/.test(ua)?'<p class="jwi-n">Jika menu itu tidak ada di browser ini, buka alamat aplikasi di Safari.</p>':"")+'<button class="jwi-p" data-c>Mengerti</button>');x.m.querySelector("[data-c]").onclick=x.close}
/* ---------- izin ---------- */
var IC={notif:"M12 22a2 2 0 002-2h-4a2 2 0 002 2zm6-6V11c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 00-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1l-2-2z",camera:"M9 3L7.2 5H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V7a2 2 0 00-2-2h-3.2L15 3H9zm3 15a5 5 0 110-10 5 5 0 010 10z",geo:"M12 2a7 7 0 00-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 119.5 9 2.5 2.5 0 0112 11.5z",store:"M4 4h16v6H4V4zm0 10h16v6H4v-6zm3-8v2h2V6H7zm0 10v2h2v-2H7z"};
PM=[{k:"notif",t:"Notifikasi",d:"Pengingat jadwal pemantauan dan kabar penting dari koordinator.",ask:function(){return Notification.requestPermission()}},
{k:"camera",t:"Kamera",d:"Untuk foto bukti pemeriksaan jentik langsung di lokasi.",q:"camera",ask:function(){return navigator.mediaDevices.getUserMedia({video:true}).then(function(st){st.getTracks().forEach(function(t){t.stop()})})}},
{k:"geo",t:"Lokasi (GPS)",d:"Untuk mencatat lokasi pemeriksaan agar data wilayah akurat.",q:"geolocation",ask:function(){return new Promise(function(ok,no){navigator.geolocation.getCurrentPosition(ok,no,{timeout:12000})})}},
{k:"store",t:"Penyimpanan data",d:"Agar foto dan data yang belum terkirim tidak dihapus otomatis oleh browser.",ask:function(){return navigator.storage.persist()}}];
function stat(p){return new Promise(function(ok){try{
 if(p.k==="notif"){if(!("Notification" in window))return ok("na");var v=Notification.permission;return ok(v==="granted"?"granted":v==="denied"?"denied":"prompt")}
 if(p.k==="store"){if(!(navigator.storage&&navigator.storage.persisted))return ok("na");return navigator.storage.persisted().then(function(v){ok(v?"granted":"prompt")},function(){ok("na")})}
 if(p.k==="camera"&&!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia))return ok("na");
 if(p.k==="geo"&&!navigator.geolocation)return ok("na");
 if(navigator.permissions&&navigator.permissions.query)return navigator.permissions.query({name:p.q}).then(function(r){ok(r.state)},function(){ok(g("jw_p_"+p.k)||"prompt")});
 ok(g("jw_p_"+p.k)||"prompt")}catch(e){ok("na")}})}
function welcome(){try{navigator.serviceWorker.ready.then(function(r){r.showNotification("Notifikasi aktif",{body:"Anda akan menerima pengingat jadwal pemantauan.",icon:"/icons/icon-192.png",badge:"/icons/badge-96.png",tag:"jw-welcome",data:{url:"/"}})})}catch(e){}}
function ask(p){return Promise.resolve().then(p.ask).then(function(r){return p.k==="notif"?(r==="granted"?"granted":r==="denied"?"denied":"prompt"):p.k==="store"?(r?"granted":"prompt"):"granted"},function(e){return e&&(e.name==="NotAllowedError"||e.code===1||e.name==="SecurityError")?"denied":"prompt"}).then(function(res){if(p.k!=="notif")s("jw_p_"+p.k,res);rec("perm",{k:p.k,s:res});if(p.k==="notif"&&res==="granted"){welcome();try{window.JWPush&&JWPush.sync(true)}catch(_){}}return refresh()})}
function refresh(){return Promise.all(PM.map(stat)).then(function(st){if(pEl)rows(st);return st})}
function rows(st){var L=pEl.m.querySelector(".jwp-l");if(!L)return;L.innerHTML=PM.map(function(p,i){var v=st[i],hint="",act="";
 if(v==="granted")act='<span class="jwp-s jwp-ok">✓ Aktif</span>';
 else if(v==="denied"){act='<span class="jwp-s jwp-no">Ditolak</span>';hint='<em>Buka Setelan browser atau HP, pilih Izin situs (atau Aplikasi, lalu Jumantik, lalu Izin), lalu aktifkan '+p.t+".</em>"}
 else if(v==="na"){act='<span class="jwp-s">Belum tersedia</span>';hint="<em>"+(p.k==="notif"&&ios&&!sa()?"Di iPhone, tersedia setelah aplikasi dipasang ke layar utama.":"Browser ini belum mendukung.")+"</em>"}
 else act='<button class="jwp-b" data-k="'+p.k+'">Izinkan</button>';
 return'<div class="jwp-r"><div class="jwp-i"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+IC[p.k]+'"/></svg></div><div class="jwp-x"><b>'+p.t+"</b><span>"+p.d+"</span>"+hint+'</div><div aria-live="polite">'+act+"</div></div>"}).join("")}
function allow(){PM.reduce(function(pr,p){return pr.then(function(){return stat(p).then(function(v){if(v==="prompt")return ask(p)})})},Promise.resolve()).then(refresh).then(function(st){if(st.every(function(v){return v==="granted"||v==="na"})&&pEl){tst("Semua izin aktif");var x=pEl;setTimeout(function(){x.close()},900)}})}
function perm(force){if(pEl)return;Promise.all(PM.map(stat)).then(function(st){if(pEl||(!force&&!st.some(function(v){return v==="prompt"||v==="denied"})))return;
 pEl=modal("Izin aplikasi",'<h2>Aktifkan izin agar aplikasi berjalan penuh</h2><p class="jwi-n">Izin hanya dipakai untuk tugas pemantauan jentik. Anda bisa mengubahnya kapan saja di setelan.</p><div class="jwp-l"></div><button class="jwi-p" data-all>Izinkan semua</button><button class="jwi-s2" data-later>Nanti saja</button>',function(){pEl=null});
 pEl.m.querySelector("[data-later]").onclick=function(){s("jw_perm_snooze",String(Date.now()+12*H));pEl.close()};
 pEl.m.querySelector("[data-all]").onclick=allow;
 pEl.m.addEventListener("click",function(e){var b=e.target.closest("[data-k]");if(b)ask(PM.filter(function(p){return p.k===b.dataset.k})[0])});rows(st);rec("perm_popup",{st:st})})}
/* ---------- alur awal ---------- */
function start(){ready=1;var sn=+g("jw_inst_snooze")||0,ps=+g("jw_perm_snooze")||0,sw=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);
 rec("pwa_state",{sa:sa(),sw:sw,bip:!!D,ios:ios});
 if(!sa()&&Date.now()>sn)banner();else if(Date.now()>ps)perm()}
function afterSplash(){var t0=Date.now();(function p(){var l=document.querySelector(".lw"),vis=l&&l.offsetParent!==null&&l.getClientRects().length;if(!vis||Date.now()-t0>9000)setTimeout(start,600);else setTimeout(p,400)})()}
if(document.readyState==="complete")afterSplash();else addEventListener("load",afterSplash);
window.JWInstall={banner:banner,how:how};window.JWPerm={open:function(){perm(true)}};
})();
