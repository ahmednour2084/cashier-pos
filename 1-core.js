'use strict';
/* ====== أدوات عامة ====== */
const APP_VER = '1.0.1';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const r3 = n => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
const AR_DIG = '٠١٢٣٤٥٦٧٨٩', FA_DIG = '۰۱۲۳۴۵۶۷۸۹';
function num(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v == null ? '' : v).replace(/[٠-٩]/g, d => AR_DIG.indexOf(d)).replace(/[۰-۹]/g, d => FA_DIG.indexOf(d)).replace(/٫/g, '.').replace(/[,،\s]/g, '');
  const n = parseFloat(s); return isFinite(n) ? n : 0;
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + (Store.meta.dev || ''); }
function pad(n, w) { return String(n).padStart(w, '0'); }
function normAr(s) {
  return String(s || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, d => AR_DIG.indexOf(d)).trim();
}
function dayStart(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function fmtDate(ts) { const d = new Date(ts); return pad(d.getDate(), 2) + '/' + pad(d.getMonth() + 1, 2) + '/' + d.getFullYear(); }
function fmtTime(ts) { const d = new Date(ts); return pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2); }
function fmtDT(ts) { return fmtDate(ts) + ' ' + fmtTime(ts); }
function isoDay(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }

/* ====== التخزين المحلي (IndexedDB) ====== */
/* كل سجل: {k, coll, id, d, u, del, dirty}. الحركات والقيود لا تتعدل أبداً (إضافة فقط) عشان المزامنة بين جهازين تكون آمنة. */
const LOCAL_ONLY = new Set(['held']);
const IMMUTABLE = new Set(['moves', 'ledger', 'sledger', 'logs', 'cash']);
const Store = {
  db: null, mem: {}, meta: {}, ver: 0, listeners: [],
  open() {
    return new Promise((res, rej) => {
      const q = indexedDB.open('pos-db', 1);
      q.onupgradeneeded = () => { const d = q.result; d.createObjectStore('docs', { keyPath: 'k' }); d.createObjectStore('meta', { keyPath: 'k' }); };
      q.onsuccess = () => { this.db = q.result; res(); };
      q.onerror = () => rej(q.error);
      q.onblocked = () => rej(new Error('blocked'));
    });
  },
  async loadAll() {
    const tx = this.db.transaction(['docs', 'meta'], 'readonly');
    const docs = await new Promise(r => { const q = tx.objectStore('docs').getAll(); q.onsuccess = () => r(q.result); });
    const metas = await new Promise(r => { const q = tx.objectStore('meta').getAll(); q.onsuccess = () => r(q.result); });
    this.mem = {}; this.meta = {};
    docs.forEach(r => this._set(r));
    metas.forEach(m => { this.meta[m.k] = m.v; });
    this.ver++;
  },
  _set(r) { (this.mem[r.coll] || (this.mem[r.coll] = new Map())).set(r.id, r); },
  list(coll) { const m = this.mem[coll]; if (!m) return []; const a = []; m.forEach(r => { if (!r.del) a.push(r.d); }); return a; },
  get(coll, id) { const m = this.mem[coll]; const r = m && m.get(id); return r && !r.del ? r.d : null; },
  rec(coll, id) { const m = this.mem[coll]; return m && m.get(id); },
  /* يكتب مجموعة عمليات في عملية واحدة (all or nothing). ops: [{coll, d, del}] metaOps: {key: value} */
  write(ops, metaOps) {
    const now = Date.now(); const recs = [];
    ops.forEach(o => {
      const id = o.d.id || (o.d.id = uid());
      const prev = this.rec(o.coll, id);
      const u = Math.max(now, prev ? prev.u + 1 : 0);
      recs.push({ k: o.coll + '/' + id, coll: o.coll, id, d: JSON.parse(JSON.stringify(o.d)), u, del: o.del ? 1 : 0, dirty: LOCAL_ONLY.has(o.coll) ? 0 : 1 });
    });
    return new Promise((res, rej) => {
      /* durability: strict = المتصفح يستنى الكتابة تتحفظ على القرص فعلاً قبل ما يقول تم.
         من غيرها Chrome بيعتبر الكتابة "خفيفة" وممكن تضيع لو الجهاز اتقفل فجأة. */
      let tx;
      try { tx = this.db.transaction(['docs', 'meta'], 'readwrite', { durability: 'strict' }); }
      catch (e) { tx = this.db.transaction(['docs', 'meta'], 'readwrite'); }
      const ds = tx.objectStore('docs'), ms = tx.objectStore('meta');
      recs.forEach(r => ds.put(r));
      Object.keys(metaOps || {}).forEach(k => ms.put({ k, v: metaOps[k] }));
      tx.oncomplete = () => {
        recs.forEach(r => this._set(r));
        Object.keys(metaOps || {}).forEach(k => { this.meta[k] = metaOps[k]; });
        if (recs.some(r => (r.coll === 'settings' || r.coll === 'users') && !r.del)) setupSnapshot();
        this.ver++; this.emit(); Sync.kick();
        res(recs.map(r => r.d));
      };
      tx.onerror = tx.onabort = () => rej(tx.error || new Error('write failed'));
    });
  },
  /* يتأكد إن السجلات فعلاً اتقرأت تاني من قاعدة البيانات (مش بس من الذاكرة) */
  verify(keys) {
    return new Promise(res => {
      let tx; try { tx = this.db.transaction('docs', 'readonly'); } catch (e) { return res(false); }
      const ds = tx.objectStore('docs'); const out = {};
      keys.forEach(k => { try { const q = ds.get(k); q.onsuccess = () => { out[k] = !!q.result; }; q.onerror = () => { out[k] = false; }; } catch (e) { out[k] = false; } });
      tx.oncomplete = () => res(keys.every(k => out[k]));
      tx.onerror = tx.onabort = () => res(false);
    });
  },
  put(coll, d) { return this.write([{ coll, d }]).then(a => a[0]); },
  remove(coll, id) { const d = this.get(coll, id); if (!d) return Promise.resolve(); return this.write([{ coll, d, del: 1 }]); },
  setMeta(k, v) { return this.write([], { [k]: v }); },
  /* يطبق سجلات جاية من السحابة أو من نسخة احتياطية */
  applyRemote(list, asDirty) {
    const recs = [];
    list.forEach(x => {
      const prev = this.rec(x.coll, x.id);
      if (prev) {
        if (prev.u > x.u) return;                       // المحلي أحدث
        if (prev.u === x.u && prev.del === (x.del ? 1 : 0)) { if (!asDirty && prev.dirty) { recs.push(Object.assign({}, prev, { dirty: 0 })); } return; }
        if (IMMUTABLE.has(x.coll)) return;
      }
      recs.push({ k: x.coll + '/' + x.id, coll: x.coll, id: x.id, d: x.d, u: x.u, del: x.del ? 1 : 0, dirty: asDirty ? 1 : 0 });
    });
    if (!recs.length) return Promise.resolve(0);
    return new Promise((res, rej) => {
      const tx = this.db.transaction('docs', 'readwrite'); const ds = tx.objectStore('docs');
      recs.forEach(r => ds.put(r));
      tx.oncomplete = () => { recs.forEach(r => this._set(r)); this.ver++; this.emit(); res(recs.length); };
      tx.onerror = tx.onabort = () => rej(tx.error);
    });
  },
  clearDocs() {
    return new Promise((res, rej) => {
      const tx = this.db.transaction('docs', 'readwrite'); tx.objectStore('docs').clear();
      tx.oncomplete = () => { this.mem = {}; this.ver++; this.emit(); res(); }; tx.onerror = () => rej(tx.error);
    });
  },
  dirtyRecs() { const a = []; Object.keys(this.mem).forEach(c => this.mem[c].forEach(r => { if (r.dirty) a.push(r); })); return a; },
  emit() { this.listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }); },
  on(f) { this.listeners.push(f); }
};

/* ====== نسخة أمان من بيانات التجهيز ====== */
/* بنحفظ بيانات المحل وحساب المدير في localStorage كمان، لأن localStorage بيتكتب على القرص فوراً.
   لو IndexedDB رجع فاضي (تنظيف بيانات، إغلاق مفاجئ، أو كتابة ضاعت) بنرجّع التجهيز تلقائياً
   بدل ما المستخدم يلاقي شاشة التجهيز كل مرة ويعيد كتابة كل حاجة. */
const SETUP_KEY = 'pos-setup-v1';
function setupSnapshot() {
  try {
    const s = Store.get('settings', 'main');
    const u = Store.list('users').filter(x => x.role === 'admin')[0];
    if (!s || !u) return;
    localStorage.setItem(SETUP_KEY, JSON.stringify({ at: Date.now(), settings: s, user: u }));
  } catch (e) { }
}
function readSetupSnapshot() {
  try {
    const o = JSON.parse(localStorage.getItem(SETUP_KEY) || 'null');
    if (!o || !o.settings || !o.user || !o.user.id || !o.user.hash) return null;
    return o;
  } catch (e) { return null; }
}

/* ====== الإعدادات (محايدة، أي محل يقدر يستخدمها) ====== */
const DEFAULT_SETTINGS = {
  id: 'main', name: 'اسم المحل', logo: '', phone: '', address: '', taxNo: '', header: '', footer: 'شكراً لزيارتكم',
  cur: 'ج.م', dec: 2, taxRate: 0, color: '#2456a6', paper: '80', autoPrint: false, prefix: 'INV', pprefix: 'PUR',
  negStock: true, lowDefault: 3, showBarcodeOnReceipt: true, showTaxLine: true, backupDays: 3, quickNotes: ['توصيل', 'تغليف هدية', 'حجز']
};
function S() { return Object.assign({}, DEFAULT_SETTINGS, Store.get('settings', 'main') || {}); }
function fmt(n, dec) {
  const d = dec == null ? S().dec : dec;
  return Number(r2(n)).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function money(n) { return fmt(n) + ' ' + S().cur; }
function fq(n) { return Number(r3(n)).toLocaleString('en-US', { maximumFractionDigits: 3 }); }

/* ====== فهارس محسوبة (المخزون، أرصدة العملاء والموردين) ====== */
let _idx = { ver: -1 };
function idx() {
  if (_idx.ver === Store.ver) return _idx;
  const stock = {}, cbal = {}, sbal = {};
  Store.list('moves').forEach(m => { stock[m.pid] = (stock[m.pid] || 0) + m.q; });
  Store.list('ledger').forEach(l => { cbal[l.cid] = (cbal[l.cid] || 0) + l.amt; });
  Store.list('sledger').forEach(l => { sbal[l.sid] = (sbal[l.sid] || 0) + l.amt; });
  _idx = { ver: Store.ver, stock, cbal, sbal };
  return _idx;
}
const stockOf = pid => r3(idx().stock[pid] || 0);
const custBal = cid => r2(idx().cbal[cid] || 0);
const suppBal = sid => r2(idx().sbal[sid] || 0);

/* ====== تشفير كلمات السر (يحمي الدخول للبرنامج فقط) ====== */
async function hashPw(pw, salt) {
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 60000, hash: 'SHA-256' }, key, 256);
    return Array.from(new Uint8Array(bits)).map(b => pad(b.toString(16), 2)).join('');
  } catch (e) {
    let h = 5381; const s = salt + pw; for (let i = 0; i < 20000; i++) { h = ((h << 5) + h + s.charCodeAt(i % s.length)) | 0; } return 'w' + h;
  }
}

/* ====== سجل النشاط ====== */
let CUR_USER = null;
function logOp(act, txt) {
  return { coll: 'logs', d: { id: uid(), ts: Date.now(), uid: CUR_USER ? CUR_USER.id : '', un: CUR_USER ? CUR_USER.name : '', dev: Store.meta.dev, act, txt } };
}
function nextNo(kind) {
  const s = S(); const key = kind === 'p' ? 'cnt_p' : 'cnt_s';
  const n = (Store.meta[key] || 0) + 1;
  const pre = kind === 'p' ? s.pprefix : s.prefix;
  return { n, key, no: pre + '-' + Store.meta.dev + '-' + pad(n, 5) };
}

/* ====== المزامنة مع Firebase (اختيارية، المشروع بتاع صاحب المحل) ====== */
const Sync = {
  state: 'off', msg: 'المزامنة غير مفعلة', fs: null, unsub: null, busy: false, timer: null, lastErr: '', scripts: false,
  cfg() { return Store.meta.sync || null; },
  setState(s, m) { this.state = s; this.msg = m; if (window.UI && UI.syncBadge) UI.syncBadge(); },
  loadScripts() {
    if (this.scripts) return Promise.resolve();
    const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('تعذر تحميل ' + src)); document.head.appendChild(s); });
    return load('vendor/firebase-app-compat.js').then(() => load('vendor/firebase-auth-compat.js')).then(() => load('vendor/firebase-firestore-compat.js')).then(() => { this.scripts = true; });
  },
  async start() {
    const c = this.cfg(); if (!c || !c.config || !c.shop) { this.setState('off', 'المزامنة غير مفعلة'); return; }
    try {
      await this.loadScripts();
      if (!firebase.apps.length) firebase.initializeApp(c.config);
      firebase.auth().onAuthStateChanged(u => {
        if (!u) { this.stop(); this.setState('login', 'سجّل دخول المزامنة من الإعدادات'); return; }
        this.attach();
      });
    } catch (e) { this.lastErr = String(e.message || e); this.setState('err', 'المزامنة: لا يوجد اتصال، الشغل محلي'); }
  },
  async login(email, pw) {
    await this.loadScripts();
    const c = this.cfg(); if (!firebase.apps.length) firebase.initializeApp(c.config);
    await firebase.auth().signInWithEmailAndPassword(email, pw);
  },
  async logout() { try { await firebase.auth().signOut(); } catch (e) { } this.stop(); this.setState('login', 'سجّل دخول المزامنة من الإعدادات'); },
  col() { return firebase.firestore().collection('shops').doc(this.cfg().shop).collection('pos_docs'); },
  stop() { if (this.unsub) { this.unsub(); this.unsub = null; } },
  attach() {
    this.stop();
    const last = Store.meta.lastSt || 0;
    this.setState('sync', 'جاري المزامنة...');
    const q = this.col().where('st', '>', firebase.firestore.Timestamp.fromMillis(last)).orderBy('st');
    this.unsub = q.onSnapshot(async snap => {
      const list = []; let maxSt = Store.meta.lastSt || 0;
      snap.docChanges().forEach(ch => {
        const x = ch.doc.data(); if (!x || !x.st) return;
        try { list.push({ coll: x.coll, id: x.id, d: JSON.parse(x.d), u: x.u, del: x.del }); } catch (e) { }
        maxSt = Math.max(maxSt, x.st.toMillis());
      });
      try { if (list.length) await Store.applyRemote(list, false); if (maxSt !== Store.meta.lastSt) await Store.setMeta('lastSt', maxSt); } catch (e) { console.error(e); }
      this.pull = true; this.kick(true);
    }, err => { this.lastErr = (err && err.code) || String(err); this.setState('err', err && err.code === 'permission-denied' ? 'المزامنة: الصلاحيات مش مضبوطة (راجع دليل الإعداد)' : 'المزامنة متوقفة، الشغل محلي'); });
  },
  kick(now) { if (!this.cfg() || !this.unsub) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), now ? 50 : 1500); },
  async push() {
    if (this.busy || !this.unsub) return;
    if (!navigator.onLine) { this.setState('offline', 'بدون إنترنت، البيانات محفوظة على الجهاز'); return; }
    const dirty = Store.dirtyRecs(); if (!dirty.length) { this.setState('ok', 'متزامن ✓'); return; }
    this.busy = true; this.setState('sync', 'جاري رفع ' + dirty.length + ' سجل...');
    try {
      const col = this.col(); const FV = firebase.firestore.FieldValue;
      const pack = r => ({ coll: r.coll, id: r.id, d: JSON.stringify(r.d), u: r.u, del: r.del, st: FV.serverTimestamp(), dev: Store.meta.dev });
      const imm = dirty.filter(r => IMMUTABLE.has(r.coll)), mut = dirty.filter(r => !IMMUTABLE.has(r.coll));
      const ok = [];
      for (let i = 0; i < imm.length; i += 400) {
        const b = firebase.firestore().batch(); const part = imm.slice(i, i + 400);
        part.forEach(r => b.set(col.doc(r.coll + '__' + r.id), pack(r)));
        await b.commit(); part.forEach(r => ok.push(r));
      }
      for (const r of mut) {
        const ref = col.doc(r.coll + '__' + r.id);
        await firebase.firestore().runTransaction(async t => {
          const s = await t.get(ref);
          if (s.exists && s.data().u > r.u) return;      // السحابة أحدث: ما نكتبش فوقها
          t.set(ref, pack(r));
        });
        ok.push(r);
      }
      // نفك علامة "غير مرفوع" بس لو السجل ما اتغيرش وقت الرفع
      const tx = Store.db.transaction('docs', 'readwrite'); const ds = tx.objectStore('docs');
      ok.forEach(r => { const cur = Store.rec(r.coll, r.id); if (cur && cur.u === r.u) { cur.dirty = 0; ds.put(cur); } });
      await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      this.setState('ok', 'متزامن ✓');
    } catch (e) {
      this.lastErr = (e && e.code) || String(e);
      this.setState('err', e && e.code === 'permission-denied' ? 'المزامنة: الصلاحيات مش مضبوطة (راجع دليل الإعداد)' : 'تعذر الرفع الآن، هيعيد المحاولة');
      setTimeout(() => this.kick(), 30000);
    }
    this.busy = false;
    if (Store.dirtyRecs().length && this.state === 'ok') this.kick();
  }
};
window.addEventListener('online', () => Sync.kick(true));
window.addEventListener('offline', () => { if (Sync.cfg()) Sync.setState('offline', 'بدون إنترنت، البيانات محفوظة على الجهاز'); });

/* ====== نسخة احتياطية ====== */
const Backup = {
  build() {
    const docs = []; Object.keys(Store.mem).forEach(c => { if (LOCAL_ONLY.has(c)) return; Store.mem[c].forEach(r => docs.push({ coll: r.coll, id: r.id, d: r.d, u: r.u, del: r.del })); });
    return { app: 'pos-backup', v: 1, ver: APP_VER, at: Date.now(), dev: Store.meta.dev, count: docs.length, docs };
  },
  async restore(obj, replace) {
    if (!obj || obj.app !== 'pos-backup' || !Array.isArray(obj.docs)) throw new Error('الملف ده مش نسخة احتياطية صالحة');
    const ok = obj.docs.every(x => x && x.coll && x.id && x.d && typeof x.u === 'number');
    if (!ok) throw new Error('الملف تالف أو ناقص');
    if (replace) await Store.clearDocs();
    return Store.applyRemote(obj.docs, true);
  }
};

/* ====== باركود Code39 (للملصقات ورقم الفاتورة) ====== */
const C39 = { '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn', K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn' };
function code39svg(text, h) {
  const t = '*' + String(text).toUpperCase().replace(/[^0-9A-Z\-\. ]/g, '') + '*'; let x = 0, bars = '';
  const N = 1, W = 2.5;
  for (const ch of t) {
    const p = C39[ch]; if (!p) continue;
    for (let i = 0; i < 9; i++) { const w = p[i] === 'w' ? W : N; if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="${h || 30}" fill="#000"/>`; x += w; }
    x += N;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${h || 30}" preserveAspectRatio="none" style="width:100%;height:${h || 30}px;display:block">${bars}</svg>`;
}
