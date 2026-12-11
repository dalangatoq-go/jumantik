/* Jumantik Warakas — social feed adapter (Supabase, global untuk semua pengguna aktif) */
(function (w) {
  'use strict';
  const PAGE_SIZE = 10;
  const client = async () => {
    if (!w.JW_SUPABASE_READY) throw new Error('Layanan sosial belum siap. Muat ulang aplikasi.');
    const sb = await w.JW_SUPABASE_READY;
    const { data } = await sb.auth.getSession();
    if (!data || !data.session) throw new Error('Sesi login berakhir. Silakan masuk kembali.');
    return sb;
  };
  const message = (err, fallback) => {
    const s = String((err && (err.message || err.details || err.hint)) || fallback || 'Terjadi kesalahan.');
    if (/row-level security|permission denied|42501/i.test(s)) return 'Akses tidak diizinkan. Pastikan akun Anda aktif.';
    if (/duplicate key|unique constraint/i.test(s)) return 'Tindakan ini sudah tercatat.';
    if (/network|fetch/i.test(s)) return 'Koneksi internet bermasalah. Coba lagi.';
    return s;
  };
  const fail = (err, fallback) => { throw new Error(message(err, fallback)); };
  const stamp = value => value ? new Date(value).getTime() : Date.now();
  const mapPost = row => {
    const reactions = Array.isArray(row.feed_reactions) ? row.feed_reactions : [];
    const comments = Array.isArray(row.feed_comments) ? row.feed_comments : [];
    const shares = Array.isArray(row.feed_shares) ? row.feed_shares : [];
    return {
      id: row.id, user_id: row.author_id, created_at: stamp(row.created_at), updated_at: stamp(row.updated_at),
      content: row.content || '', media: Array.isArray(row.media_urls) ? row.media_urls : [],
      reacts: Math.max(0, reactions.length - (reactions.some(x => x.user_id === w.JW_AUTH_UID) ? 1 : 0)), reacted: reactions.some(x => x.user_id === w.JW_AUTH_UID) ? 1 : 0,
      cc: Number(comments[0] && comments[0].count || 0), shares: Number(shares[0] && shares[0].count || 0), comments: []
    };
  };
  const signedPost = async (sb, row) => {
    const paths = Array.isArray(row.media_urls) ? row.media_urls : [];
    const signed = await Promise.all(paths.map(async path => {
      const result = await sb.storage.from('feed-media').createSignedUrl(path, 86400);
      if (result.error) { console.warn('Foto feed tidak dapat ditandatangani', result.error); return null; }
      return result.data && result.data.signedUrl || null;
    }));
    return mapPost(Object.assign({}, row, { media_urls: signed.filter(Boolean) }));
  };
  const mapComment = row => ({ id: row.id, post_id: row.post_id, user_id: row.author_id, parent: row.parent_id || null, text: row.content, t: stamp(row.created_at) });
  const uid = () => w.JW_AUTH_UID || null;
  const makeId = () => (w.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  const mediaUpload = async (sb, dataUrl, postId) => {
    if (!dataUrl) return [];
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) throw new Error('Foto postingan tidak valid.');
    const blob = await fetch(dataUrl).then(r => r.blob());
    if (!/^image\/(jpeg|png|webp)$/i.test(blob.type)) throw new Error('Gunakan foto JPG, PNG, atau WEBP.');
    if (blob.size > 8 * 1024 * 1024) throw new Error('Ukuran foto maksimal 8 MB.');
    const path = uid() + '/' + postId + '-' + Date.now() + '.jpg';
    const up = await sb.storage.from('feed-media').upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: '3600' });
    if (up.error) fail(up.error, 'Foto gagal diunggah.');
    return [path];
  };
  let refreshTimer = 0, refreshInFlight = false, refreshPending = false, channelRetry = 0, channelRetryTimer = 0, stopped = false;
  const api = {
    async listPosts({ cursor = 0 } = {}) {
      const sb = await client();
      const from = Math.max(0, Number(cursor) || 0);
      const { data, error } = await sb.from('feed_posts')
        .select('id,author_id,content,media_urls,created_at,updated_at,feed_reactions(user_id),feed_comments(count),feed_shares(count)')
        .order('created_at', { ascending: false }).order('id', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (error) fail(error, 'Feed gagal dimuat.');
      const rows = await Promise.all((data || []).map(row => signedPost(sb, row)));
      return { items: rows, next: rows.length === PAGE_SIZE ? from + PAGE_SIZE : null };
    },
    async getPost(id) {
      const sb = await client();
      const { data, error } = await sb.from('feed_posts')
        .select('id,author_id,content,media_urls,created_at,updated_at,feed_reactions(user_id),feed_comments(count),feed_shares(count)')
        .eq('id', id).maybeSingle();
      if (error) fail(error, 'Postingan tidak dapat dibuka.');
      return data ? signedPost(sb, data) : null;
    },
    async createPost({ content = '', media = null } = {}) {
      const sb = await client();
      const text = String(content || '').trim();
      if (text.length > 5000) throw new Error('Postingan maksimal 5.000 karakter.');
      if (!text && !media) throw new Error('Tulis sesuatu atau tambahkan foto.');
      const id = makeId();
      const urls = await mediaUpload(sb, media, id);
      const { data, error } = await sb.from('feed_posts').insert({ id, content: text, media_urls: urls }).select('id,author_id,content,media_urls,created_at,updated_at').single();
      if (error) {
        if (urls.length) await sb.storage.from('feed-media').remove(urls).catch(() => {});
        fail(error, 'Postingan gagal diterbitkan.');
      }
      const signed = urls.length ? await sb.storage.from('feed-media').createSignedUrl(urls[0], 86400) : null;
      return mapPost(Object.assign({}, data, { media_urls: signed && signed.data ? [signed.data.signedUrl] : [], feed_reactions: [], feed_comments: [{ count: 0 }], feed_shares: [{ count: 0 }] }));
    },
    async updatePost(id, content) {
      const sb = await client();
      const text = String(content || '').trim();
      if (!text || text.length > 5000) throw new Error('Isi postingan harus 1–5.000 karakter.');
      const { data, error } = await sb.from('feed_posts').update({ content: text }).eq('id', id).select('id,content,updated_at,edited_at').single();
      if (error) fail(error, 'Postingan gagal diperbarui.');
      return data;
    },
    async react(id, on) {
      const sb = await client();
      if (on) {
        const { error } = await sb.from('feed_reactions').insert({ post_id: id, reaction: 'like' });
        if (error && !/duplicate key|unique constraint/i.test(error.message || '')) fail(error, 'Like gagal disimpan.');
      } else {
        const { error } = await sb.from('feed_reactions').delete().eq('post_id', id).eq('user_id', uid());
        if (error) fail(error, 'Like gagal dibatalkan.');
      }
      return true;
    },
    async listComments(id) {
      const sb = await client();
      const { data, error } = await sb.from('feed_comments').select('id,post_id,author_id,parent_id,content,created_at').eq('post_id', id).order('created_at', { ascending: true });
      if (error) fail(error, 'Komentar gagal dimuat.');
      return (data || []).map(mapComment);
    },
    async addComment(id, text, parent) {
      const sb = await client();
      const content = String(text || '').trim();
      if (!content || content.length > 1000) throw new Error('Komentar harus 1–1.000 karakter.');
      const { data, error } = await sb.from('feed_comments').insert({ post_id: id, content, parent_id: parent || null }).select('id,post_id,author_id,parent_id,content,created_at').single();
      if (error) fail(error, 'Komentar gagal dikirim.');
      return mapComment(data);
    },
    async removeComment(id) {
      const sb = await client();
      const { error } = await sb.from('feed_comments').delete().eq('id', id);
      if (error) fail(error, 'Komentar tidak dapat dihapus.');
      return true;
    },
    async share(id) {
      const sb = await client();
      const { error } = await sb.from('feed_shares').insert({ post_id: id });
      if (error) fail(error, 'Bagikan belum dapat dicatat.');
      return true;
    },
    async remove(id) {
      const sb = await client();
      const { data: row, error: readError } = await sb.from('feed_posts').select('media_urls,author_id').eq('id', id).single();
      if (readError) fail(readError, 'Postingan tidak dapat ditemukan.');
      const { error } = await sb.from('feed_posts').delete().eq('id', id);
      if (error) fail(error, 'Postingan tidak dapat dihapus.');
      if (row && row.author_id === uid() && Array.isArray(row.media_urls) && row.media_urls.length) {
        const paths = row.media_urls.filter(Boolean);
        if (paths.length) await sb.storage.from('feed-media').remove(paths);
      }
      return true;
    },
    async report(id, reason) {
      const sb = await client();
      const { error } = await sb.from('feed_reports').insert({ post_id: id, reason: reason || 'other' });
      if (error) fail(error, 'Laporan tidak dapat dikirim.');
      return true;
    },
    async listInboxNotifications(limit = 60) {
      const sb = await client();
      const { data, error } = await sb.rpc('inbox_saya', { p_batas: Math.min(100, Math.max(1, Number(limit) || 60)), p_sebelum: null });
      if (error) fail(error, 'Pembaruan gagal dimuat.');
      return data && Array.isArray(data.item) ? data.item : [];
    },
    async inboxUnreadCount() {
      const sb = await client();
      const { data, error } = await sb.rpc('inbox_hitung');
      if (error) fail(error, 'Jumlah notifikasi gagal dimuat.');
      return Number(data && data.belum || 0);
    },
    async markInboxRead(id) {
      const sb = await client();
      const { error } = await sb.rpc('inbox_baca', { p_id: id, p_kunci: null });
      if (error) fail(error, 'Notifikasi tidak dapat diperbarui.');
      return true;
    },
    async markAllInboxRead() {
      const sb = await client();
      const { error } = await sb.rpc('inbox_baca_semua');
      if (error) fail(error, 'Notifikasi tidak dapat diperbarui.');
      return true;
    },
    async listNotifications() {
      const sb = await client();
      const { data, error } = await sb.from('feed_notifications').select('id,actor_id,post_id,comment_id,kind,created_at,read_at').order('created_at', { ascending: false }).limit(40);
      if (error) fail(error, 'Notifikasi gagal dimuat.');
      return data || [];
    },
    async unreadCount() {
      return this.inboxUnreadCount();
    },
    async markNotificationRead(id) {
      const sb = await client();
      const { error } = await sb.from('feed_notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null);
      if (error) fail(error, 'Notifikasi tidak dapat diperbarui.');
      return true;
    },
    async markAllNotificationsRead() {
      const sb = await client();
      const { error } = await sb.from('feed_notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
      if (error) fail(error, 'Notifikasi tidak dapat diperbarui.');
      return true;
    },
    channel: null,
    start() {
      stopped = false;
      if (this.channel || channelRetryTimer || !w.JW_SUPABASE_READY || !uid()) return;
      w.JW_SUPABASE_READY.then(sb => {
        if (stopped || this.channel || !uid()) return;
        const ch = sb.channel('jw-social-feed-' + uid())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'feed_posts' }, () => this.refresh())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'feed_comments' }, () => this.refresh())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'feed_reactions' }, () => this.refresh())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'feed_shares' }, () => this.refresh())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'feed_notifications', filter: 'recipient_id=eq.' + uid() }, () => this.updateBadge())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox', filter: 'user_id=eq.' + uid() }, () => this.updateBadge());
        this.channel = ch.subscribe(status => {
          if (status === 'SUBSCRIBED') { channelRetry = 0; this.updateBadge(); }
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            if (this.channel === ch) this.channel = null;
            if (!stopped && !channelRetryTimer) {
              const delay = Math.min(60000, 2000 * Math.pow(2, Math.min(channelRetry++, 5)));
              channelRetryTimer = setTimeout(() => { channelRetryTimer = 0; this.start(); }, delay);
            }
          }
        });
      }).catch(e => { console.warn('Realtime feed belum tersedia', e); if (!stopped && !channelRetryTimer) { channelRetryTimer = setTimeout(() => { channelRetryTimer = 0; this.start(); }, Math.min(60000, 3000 * Math.pow(2, Math.min(channelRetry++, 5)))); } });
    },
    refresh() {
      if (stopped || w.document.hidden || w.location.hash.indexOf('#/beranda') !== 0 || !w.Feed) return;
      refreshPending = true;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => this.flushRefresh(), 650);
    },
    async flushRefresh() {
      if (stopped || !refreshPending || w.document.hidden || w.location.hash.indexOf('#/beranda') !== 0 || !w.Feed) return;
      if (refreshInFlight || w.Feed.busy) { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => this.flushRefresh(), 1200); return; }
      refreshPending = false; refreshInFlight = true;
      try { if (w.Feed.soft) await w.Feed.soft(); else await w.Feed.load(1); }
      finally { refreshInFlight = false; if (refreshPending) { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => this.flushRefresh(), 500); } }
    },
    async updateBadge() {
      try { const n = await this.unreadCount(); if (w.JWSetNotifBadge) w.JWSetNotifBadge(n); } catch (_) {}
    },
    stop() {
      stopped = true; clearTimeout(refreshTimer); clearTimeout(channelRetryTimer); refreshPending = false; channelRetryTimer = 0;
      const ch = this.channel; this.channel = null;
      if (ch && w.JW_SUPABASE_READY) w.JW_SUPABASE_READY.then(sb => sb.removeChannel(ch)).catch(() => {});
    }
  };
  w.JWSocialFeed = api;
})(window);
