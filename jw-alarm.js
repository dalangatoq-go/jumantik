/* jw-alarm.js — layar alarm kegiatan di dalam PWA.
 *
 * Pasang setelah klien Supabase siap dan pengguna sudah login:
 *     JWAlarm.init({ rpc: (nama, args) => supabase.rpc(nama, args) });
 * Uji tampilan tanpa menunggu push:  JWAlarm.uji();
 *
 * Yang dilakukan:
 *  - menerima pesan dari service worker (jw-alarm-sw.js) dan menampilkan layar alarm penuh
 *    dengan bunyi berulang, getar, dan layar tetap menyala;
 *  - tombol "Saya sudah tahu" / "Ingatkan 5 menit" memanggil RPC kegiatan_ack, sehingga server
 *    berhenti mengulang alarm untuk pengguna ini;
 *  - membaca parameter URL (?ack=dibaca|tunda&kid=..&waktu=..&off=..) saat aplikasi dibuka
 *    dari tombol aksi notifikasi; konfirmasi yang gagal (offline) diantrekan dan dicoba lagi.
 *
 * Batas browser: suara hanya bisa bunyi bila pengguna pernah menyentuh aplikasi pada sesi itu,
 * dan tidak ada PWA yang bisa menembus mode senyap atau Jangan Ganggu.
 */
(function () {
  'use strict';

  const ANTRE = 'jw_ack_antre';
  const S = { rpc: null, ctx: null, bunyi: null, getar: null, kunci: null, el: null, cur: null };

  /* ---------- audio ---------- */
  function bukaAudio() {
    try {
      S.ctx = S.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (S.ctx.state === 'suspended') S.ctx.resume();
    } catch (_) { /* tanpa audio */ }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) => addEventListener(e, bukaAudio, { passive: true }));

  function nada() {
    if (!S.ctx || S.ctx.state !== 'running') return;
    const t = S.ctx.currentTime;
    [0, 0.28, 0.56].forEach((o, i) => {
      const osc = S.ctx.createOscillator();
      const g = S.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = i % 2 ? 880 : 1175;
      g.gain.setValueAtTime(0.0001, t + o);
      g.gain.exponentialRampToValueAtTime(0.3, t + o + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + o + 0.22);
      osc.connect(g).connect(S.ctx.destination);
      osc.start(t + o);
      osc.stop(t + o + 0.25);
    });
  }
  const POLA = [500, 200, 500, 200, 900];
  function getar() { if (navigator.vibrate) navigator.vibrate(POLA); }

  async function mulaiAlarm() {
    bukaAudio();
    nada(); getar();
    S.bunyi = setInterval(nada, 1600);
    S.getar = setInterval(getar, 3000);
    try { if (navigator.wakeLock) S.kunci = await navigator.wakeLock.request('screen'); } catch (_) { /* opsional */ }
  }
  function hentikanAlarm() {
    clearInterval(S.bunyi); clearInterval(S.getar);
    S.bunyi = S.getar = null;
    if (navigator.vibrate) navigator.vibrate(0);
    if (S.kunci) { S.kunci.release().catch(() => {}); S.kunci = null; }
  }

  /* ---------- tampilan ---------- */
  function gaya() {
    if (document.getElementById('jw-alarm-gaya')) return;
    const st = document.createElement('style');
    st.id = 'jw-alarm-gaya';
    st.textContent = `
.jw-alarm{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;justify-content:center;
  gap:20px;padding:max(24px,env(safe-area-inset-top)) 24px max(24px,env(safe-area-inset-bottom));
  background:#14110f;color:#fff6e8;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.jw-alarm__jam{font-size:clamp(56px,22vw,120px);font-weight:800;line-height:1;letter-spacing:-.02em;
  font-variant-numeric:tabular-nums;color:#ffb347}
.jw-alarm__ket{font-size:15px;opacity:.75;margin-top:-8px}
.jw-alarm__judul{font-size:clamp(24px,7vw,34px);font-weight:700;line-height:1.2;overflow-wrap:anywhere}
.jw-alarm__isi{font-size:17px;line-height:1.5;opacity:.88;white-space:pre-line;overflow-wrap:anywhere;max-width:60ch}
.jw-alarm__aksi{display:grid;gap:12px;margin-top:12px}
.jw-alarm button{font:inherit;font-size:18px;font-weight:700;min-height:56px;border-radius:14px;border:0;cursor:pointer}
.jw-alarm__ya{background:#ffb347;color:#1a1108}
.jw-alarm__tunda{background:transparent;color:#fff6e8;box-shadow:inset 0 0 0 2px rgba(255,246,232,.45)}
.jw-alarm button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.jw-alarm__titik{width:14px;height:14px;border-radius:50%;background:#ff5a4d;display:inline-block;margin-right:10px}
@media (prefers-reduced-motion:no-preference){.jw-alarm__titik{animation:jwk 1s ease-in-out infinite}}
@keyframes jwk{50%{opacity:.2}}`;
    document.head.appendChild(st);
  }

  function jamWib(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  }
  function el(tag, cls, teks) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (teks !== undefined) e.textContent = teks; // teks dari server: selalu textContent, bukan innerHTML
    return e;
  }

  function tampil(info) {
    const sama = S.cur && S.cur.kid === info.kid && S.cur.waktu === info.waktu && S.cur.off === info.off;
    S.cur = info;
    if (sama && S.el) { // ulangan alarm yang sama: perbarui isi, bunyi tetap berjalan
      S.el.querySelector('.jw-alarm__isi').textContent = info.isi || '';
      return;
    }
    tutup(false);
    gaya();
    const box = el('div', 'jw-alarm');
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'jw-alarm-judul');

    const ket = el('div', 'jw-alarm__ket');
    ket.append(el('span', 'jw-alarm__titik'), document.createTextNode('Pengingat kegiatan'));
    const jam = el('div', 'jw-alarm__jam', jamWib(info.waktu) || '--:--');
    const judul = el('h1', 'jw-alarm__judul', info.judul || 'Pengingat kegiatan');
    judul.id = 'jw-alarm-judul';
    const isi = el('p', 'jw-alarm__isi', info.isi || '');
    const aksi = el('div', 'jw-alarm__aksi');
    const ya = el('button', 'jw-alarm__ya', 'Saya sudah tahu');
    const tunda = el('button', 'jw-alarm__tunda', 'Ingatkan 5 menit');
    ya.type = tunda.type = 'button';
    ya.addEventListener('click', () => konfirmasi('dibaca'));
    tunda.addEventListener('click', () => konfirmasi('tunda'));
    aksi.append(ya, tunda);
    box.append(ket, jam, judul, isi, aksi);
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(true); }); // Esc: diamkan suara saja
    document.body.appendChild(box);
    S.el = box;
    ya.focus();
    mulaiAlarm();
  }

  function tutup(diamkan) {
    hentikanAlarm();
    if (S.el) { S.el.remove(); S.el = null; }
    if (!diamkan) return;
    S.cur = null;
  }

  /* ---------- konfirmasi ke server ---------- */
  function antre() { try { return JSON.parse(localStorage.getItem(ANTRE) || '[]'); } catch (_) { return []; } }
  function simpanAntre(a) { try { localStorage.setItem(ANTRE, JSON.stringify(a.slice(-20))); } catch (_) { /* penuh */ } }

  async function kirimAck(p) {
    const { error } = await S.rpc('kegiatan_ack', {
      p_kegiatan: p.kid, p_kejadian: p.waktu, p_offset: p.off, p_aksi: p.aksi, p_tunda_menit: 5,
    });
    if (error) throw error;
  }
  async function ulangiAntre() {
    if (!S.rpc) return;
    const sisa = [];
    for (const p of antre()) {
      try { await kirimAck(p); }
      catch (e) { if (!(e && /tidak ditemukan|Aksi tidak/i.test(e.message || ''))) sisa.push(p); }
    }
    simpanAntre(sisa);
  }

  async function konfirmasi(aksi, info) {
    const c = info || S.cur;
    tutup(true);
    if (!c || c.uji) return;
    const p = { kid: Number(c.kid), waktu: new Date(c.waktu).toISOString(), off: Number(c.off) || 0, aksi };
    if (!Number.isFinite(p.kid) || isNaN(Date.parse(p.waktu))) return;
    try { await kirimAck(p); }
    catch (_) { simpanAntre(antre().concat(p)); } // offline / sesi habis: coba lagi nanti
  }

  /* ---------- pintu masuk ---------- */
  function dariPesan(m) {
    if (!m || (m.jenis !== 'jw-alarm' && m.jenis !== 'jw-alarm-buka')) return;
    const info = { kid: m.kid, waktu: m.waktu, off: m.off || 0, judul: m.judul, isi: m.isi, alarm: m.alarm };
    if (m.jenis === 'jw-alarm-buka') {
      if (m.aksi) konfirmasi(m.aksi, info);          // tombol aksi pada notifikasi
      else if (m.alarm) tampil({ ...info, judul: m.judul || 'Pengingat kegiatan' });
      return;
    }
    if (m.alarm) tampil(info);                        // notifikasi biasa tidak memakai layar alarm
  }

  function dariUrl() {
    const q = new URLSearchParams(location.search);
    if (!q.has('kid')) return;
    const info = { kid: q.get('kid'), waktu: q.get('waktu'), off: q.get('off') };
    const aksi = q.get('ack');
    ['kid', 'waktu', 'off', 'ack', 'alarm'].forEach((k) => q.delete(k));
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    if (aksi === 'dibaca' || aksi === 'tunda') konfirmasi(aksi, info);
    else if (info.waktu) tampil({ ...info, judul: 'Pengingat kegiatan', isi: 'Buka daftar kegiatan untuk detailnya.' });
  }

  window.JWAlarm = {
    init(opts) {
      S.rpc = opts && opts.rpc;
      if (typeof S.rpc !== 'function') throw new Error('JWAlarm.init butuh { rpc }');
      if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => dariPesan(e.data));
      addEventListener('online', ulangiAntre);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && S.cur && !S.el) tampil(S.cur); });
      dariUrl();
      ulangiAntre();
    },
    retry() { return ulangiAntre(); },
    uji() {
      tampil({ kid: 0, waktu: new Date(Date.now() + 10 * 60000).toISOString(), off: 10, uji: true,
               judul: 'Contoh: Rapat koordinasi kader', isi: '10 menit lagi · Aula kelurahan', alarm: true });
    },
  };
})();
