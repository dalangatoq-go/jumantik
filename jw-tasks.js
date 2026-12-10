/* Tugas tambahan kader: kunjungan ulang rumah positif, lapor dugaan kasus, titik umum/rawan, kendala & stok. */
(function(){"use strict";
var KEY="jw_tasks_v1",ACT=["Dikuras & disikat","Ditutup / didaur ulang","Diberi abate","Edukasi warga","Belum ada tindakan"];
var T={
ulang:{n:"Kunjungan Ulang Rumah Positif",f:[["rmh","Rumah positif yang dikunjungi ulang","house"],["masih","Apakah masih ditemukan jentik?","pick",["Tidak, sudah bersih","Ya, masih ada"]],["aksi","Tindakan yang dilakukan","multi",ACT],["foto","Foto bukti kunjungan ulang","foto"]]},
kasus:{n:"Lapor Dugaan Kasus DBD",f:[["rmh","Nama kepala keluarga / alamat","text"],["jml","Jumlah warga demam","num"],["hari","Sudah berapa hari demam?","num"],["faskes","Sudah berobat ke fasilitas kesehatan?","pick",["Sudah","Belum","Tidak tahu"]],["bahaya","Tanda bahaya yang terlihat","multi",["Perdarahan (mimisan, gusi, bintik merah)","Muntah terus-menerus","Lemas berat / gelisah","Nyeri perut hebat","Tidak ada tanda bahaya"]]]},
umum:{n:"Periksa Titik Umum / Rawan",f:[["jenis","Jenis tempat","pick",["Selokan / got","Tempat sampah / TPS","Lahan kosong","Kuburan","Bengkel / tumpukan ban","Sekolah / masjid / pos","Pasar / ruko","Lainnya"]],["rmh","Nama tempat / RT","text"],["genang","Ada genangan air?","pick",["Ya","Tidak"]],["jentik","Hasil periksa jentik","pick",["Ditemukan jentik","Tidak ditemukan"]],["aksi","Tindakan","multi",["Dikuras / dibersihkan","Ditutup","Diberi abate","Dilaporkan ke koordinator","Belum ada tindakan"]],["foto","Foto lokasi","foto"]]},
kendala:{n:"Lapor Kendala & Stok",f:[["jenis","Kendala yang dihadapi","multi",["Stok abate habis","Warga menolak diperiksa","Rumah sulit dijangkau","Alat tidak tersedia","Lainnya"]],["cat","Catatan (opsional)","text",null,1]]}};
var cur=null,err="";
function head(x){var key=cur&&cur.k||"umum",m=key==="kasus"?"education":key==="kendala"?"thinking":key==="ulang"?"magnifier":"magnifier",alt=key==="kasus"?"Maskot edukasi pencegahan DBD":key==="kendala"?"Maskot berpikir membantu mengatasi kendala":key==="ulang"?"Maskot memeriksa jentik":"Maskot memeriksa lingkungan";return '<div class="jw-task-form-head"><div class="jw-task-form-copy"><strong>'+x+'</strong><small>Isi sesuai kondisi yang ditemukan di lapangan. Periksa kembali sebelum menyimpan.</small></div>'+JWMaskot.img(m,alt)+'</div><h3 class="jw-task-close"><span>Formulir laporan</span><button data-x aria-label="Tutup">'+ico("x")+'</button></h3>'}
function rd(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return[]}}
function chip(k,v,l,on){return'<button class="tj-chip'+(on?" on g":"")+'" data-jt="'+k+'" data-v="'+esc(v)+'" aria-pressed="'+!!on+'">'+l+'</button>'}
function body(){var v=cur.v,h="";T[cur.k].f.forEach(function(f){var k=f[0],ty=f[2],o=f[3];h+='<div class="tg-fld"><span>'+f[1]+'</span>';
 if(ty==="house"){o=Tugas.positives();h+=o.length?'<div class="tj-chips">'+o.map(function(r){return chip(k,String(r.id),esc(r.nama)+" · "+esc(r.alamat),String(v[k])===String(r.id))}).join("")+"</div>":"<small>Belum ada rumah positif minggu ini.</small>"}
 else if(ty==="pick")h+='<div class="tj-chips">'+o.map(function(x){return chip(k,x,x,v[k]===x)}).join("")+"</div>";
 else if(ty==="foto")h+='<div class="tj-chips">'+(cur.v[k]||[]).map(function(m){var u=JWPhoto.thumb(m.id);return'<span class="tj-chip on g">'+(u?'<img src="'+u+'" alt="Foto bukti" style="width:64px;height:64px;object-fit:cover;border-radius:8px">':"Foto")+"</span>"}).join("")+'</div><button class="tg-btn" data-jtp="'+k+'">'+((cur.v[k]||[]).length?"Tambah foto":"Ambil foto")+"</button>";
 else if(ty==="multi")h+='<div class="tj-chips">'+o.map(function(x){return chip(k,x,x,(v[k]||[]).indexOf(x)>=0)}).join("")+"</div>";
 else h+='<input data-jti="'+k+'" autocomplete="off" '+(ty==="num"?'type="number" inputmode="numeric" min="0" step="1"':"")+' value="'+esc(v[k]||"")+'">';
 h+="</div>"});
 return h+(err?'<div class="tg-err" role="alert">'+err+"</div>":"")+'<button class="tg-btn" data-jts>Simpan</button>'}
function paint(){var b=document.getElementById("jtb");if(b)b.innerHTML=body()}
function check(){var v=cur.v;for(var i=0,F=T[cur.k].f;i<F.length;i++){var f=F[i],x=v[f[0]];if(f[4])continue;
 if(f[2]==="multi"||f[2]==="foto"?!(x&&x.length):(x===undefined||x===null||String(x).trim()===""))return"Lengkapi: "+f[1]+".";
 if(f[2]==="num"&&!/^\d+$/.test(String(x)))return"Isi angka yang benar: "+f[1]+"."}
 if(cur.k==="kasus"&&v.bahaya.indexOf("Tidak ada tanda bahaya")>=0&&v.bahaya.length>1)return"Pilih salah satu: tidak ada tanda bahaya, atau tanda yang terlihat.";return""}
function save(){err=check();if(err){paint();return}
 var rc={id:Date.now(),k:cur.k,d:cur.v,meta:JWCore.end()},L=rd();L.push(rc);try{localStorage.setItem(KEY,JSON.stringify(L))}catch(e){}
 JWCore.rec("task_"+cur.k,rc);if(cur.k==="ulang")Tugas.addFu(+cur.v.rmh,{t:JWCore.now(),masih:cur.v.masih,aksi:cur.v.aksi});
 var urg=cur.k==="kasus"&&cur.v.bahaya.some(function(x){return x.indexOf("Tidak ada")<0});
 cur=null;closeSheet();toast(urg?"Tersimpan. Ada tanda bahaya: segera hubungi koordinator atau puskesmas.":"Tersimpan");try{if(window.Tugas&&typeof Tugas.render==="function")Tugas.render()}catch(e){console.warn("Tampilan tugas belum dapat diperbarui:",e)}}
document.addEventListener("click",function(e){if(!cur)return;var b=e.target.closest("[data-jt],[data-jts],[data-jtp]");if(!b)return;
 if(b.hasAttribute("data-jtp")){var fk=b.dataset.jtp;JWPhoto.capture({max:3,have:(cur.v[fk]||[]).length}).then(function(m){if(m&&cur){(cur.v[fk]=cur.v[fk]||[]).push(m);err="";paint()}}).catch(function(x){toast(x.message||"Foto gagal diambil")});return}
 if(b.hasAttribute("data-jts"))return save();var k=b.dataset.jt,v=b.dataset.v,f=T[cur.k].f.filter(function(z){return z[0]===k})[0];
 if(f[2]==="multi"){var a=cur.v[k]||(cur.v[k]=[]),i=a.indexOf(v);i<0?a.push(v):a.splice(i,1)}else cur.v[k]=v;err="";paint()});
document.addEventListener("input",function(e){var k=e.target.dataset&&e.target.dataset.jti;if(k&&cur)cur.v[k]=e.target.value});
/* Form tambahan harus selalu bersih ketika ditutup melalui tombol, backdrop, Escape, atau tombol Back Android. */
var sh=document.getElementById("sh");
if(sh&&window.MutationObserver){new MutationObserver(function(){if(!sh.classList.contains("on")){cur=null;err=""}}).observe(sh,{attributes:true,attributeFilter:["class"]})}
window.JWTasks={open:function(k,pre){if(!T[k]){toast("Jenis tugas tidak dikenal.");return}cur={k:k,v:pre||{}};err="";JWCore.begin();sheet(head(T[k].n)+'<div id="jtb">'+body()+"</div>")},all:rd};
})();
