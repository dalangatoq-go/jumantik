/* jw-alarm-sw.js — notifikasi alarm kegiatan di service worker.
 *
 * Dimuat dari sw.js paling atas (sebelum handler 'push' lama):
 *     importScripts('/jw-alarm-sw.js');
 * Handler di sini hanya mengurus push bertipe "kegiatan" dan menghentikan
 * handler lain untuk push itu, jadi tidak ada notifikasi ganda. Tipe lain
 * (notifikasi, pesan, uji) tetap lewat handler lama.

 */
const JW_ICON = '/icons/icon-192.png';
const JW_BADGE = '/icons/badge-96.png';

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (_) { return; }
  if (d.tipe !== 'kegiatan') return;
  event.stopImmediatePropagation();

  const alarm = d.alarm === true;
  const off = typeof d.offset_menit === 'number' ? d.offset_menit : 0;
  const data = { url: d.url || './?p=kegiatan', kid: d.kegiatan_id, waktu: d.waktu || '', off, alarm };

  const opts = {
    body: d.isi || '',
    icon: JW_ICON,
    badge: JW_BADGE,
    // tag sama + renotify: ulangan alarm menggantikan yang lama dan tetap bunyi/getar lagi
    tag: 'kegiatan-' + d.kegiatan_id + '-' + off,
    renotify: true,
    silent: false,
    requireInteraction: alarm,            // alarm tidak hilang sendiri
    vibrate: alarm ? [800, 300, 800, 300, 800, 300, 1500] : [250, 120, 250],
    timestamp: d.waktu ? Date.parse(d.waktu) : Date.now(),
    actions: alarm
      ? [{ action: 'dibaca', title: 'Saya sudah tahu' }, { action: 'tunda', title: 'Ingatkan 5 menit' }]
      : [{ action: 'dibaca', title: 'Oke' }],
    data,
  };

  event.waitUntil((async () => {
    await self.registration.showNotification(d.judul || 'Pengingat kegiatan', opts);
    // Jika aplikasi sedang terbuka, minta halaman menampilkan layar alarm + suara
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      c.postMessage({ jenis: 'jw-alarm', ...data, judul: d.judul || '', isi: d.isi || '', ulangan: d.ulangan || 0 });
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  const n = event.notification;
  const d = n.data || {};
  if (d.kid === undefined || d.kid === null) return; // bukan notifikasi kegiatan
  event.stopImmediatePropagation();
  n.close();

  const aksi = event.action === 'tunda' ? 'tunda' : event.action === 'dibaca' ? 'dibaca' : '';
  const u = new URL(d.url || './?p=kegiatan', self.registration.scope);
  u.searchParams.set('p', 'kegiatan');
  u.searchParams.set('kid', String(d.kid));
  u.searchParams.set('waktu', d.waktu || '');
  u.searchParams.set('off', String(d.off || 0));
  if (aksi) u.searchParams.set('ack', aksi);
  else if (d.alarm) u.searchParams.set('alarm', '1');

  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if ('focus' in c) {
        if (!aksi) await c.focus();            // tombol aksi tidak perlu membuka aplikasi
        c.postMessage({ jenis: 'jw-alarm-buka', aksi, ...d });
        return;
      }
    }
    // Tidak ada jendela terbuka: buka aplikasi; halaman membaca parameter URL (kid, waktu, off, ack)
    await self.clients.openWindow(u.href);
  })());
});
