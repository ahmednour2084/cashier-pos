'use strict';
async function enterApp() {
  $('#boot').hidden = true; $('#app').hidden = false; UI.applyBrand();
  $('#userBadge').textContent = CUR_USER.name + (CUR_USER.role === 'admin' ? ' (مدير)' : '');
  UI.syncBadge(); App.go('pos');
  Sync.start();
  const s = S(); const last = Store.meta.lastBackup; const days = last ? (Date.now() - last) / 86400000 : 999;
  if (can('backup') && Store.list('sales').length && days >= s.backupDays) setTimeout(() => UI.toast(last ? 'آخر نسخة احتياطية من ' + Math.floor(days) + ' يوم. خد نسخة من الإعدادات.' : 'ما أخدتش نسخة احتياطية لحد دلوقتي. خد نسخة من الإعدادات.', 'err'), 1500);
}
async function boot2() {
  const st = await License.status();
  if (!st.ok) { $('#boot').hidden = true; showLicenseGate(st); return; }
  if (!Store.list('users').length) { $('#boot').hidden = true; showSetup(); return; }
  const id = sessionStorage.getItem('pos-user'); const u = id && Store.get('users', id);
  if (u && u.active !== false) { CUR_USER = u; enterApp(); } else { $('#boot').hidden = true; showLogin(); }
}
(async function () {
  try {
    await Store.open(); await Store.loadAll();
    if (!Store.meta.dev) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; await Store.setMeta('dev', A[Math.floor(Math.random() * A.length)] + A[Math.floor(Math.random() * A.length)]); }
    if (!Store.meta.iid) { const h = () => Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X'); await Store.setMeta('iid', h() + '-' + h() + '-' + h()); }
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
    /* لو قاعدة البيانات رجعت فاضية وفي نسخة تجهيز محفوظة، نرجّعها بدل ما نعرض شاشة التجهيز تاني */
    if (!Store.list('users').length) {
      const o = readSetupSnapshot();
      if (o) { try { await Store.write([{ coll: 'settings', d: o.settings }, { coll: 'users', d: o.user }]); } catch (e) { console.error(e); } }
    }
    Store.on(() => App.refreshSoon());
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
    await boot2();
  } catch (e) {
    console.error(e); $('#boot').innerHTML = '<div style="text-align:center;max-width:420px;padding:20px"><b>تعذر فتح قاعدة البيانات المحلية</b><p>جرّب تفتح البرنامج بمتصفح Edge أو Chrome العادي (مش وضع التصفح الخفي)، وتأكد إن التخزين مش ممنوع.</p><p class="muted" dir="ltr">' + String(e && e.message || e) + '</p></div>';
  }
})();
