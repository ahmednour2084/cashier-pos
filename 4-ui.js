'use strict';
/* ====== الصلاحيات ====== */
const PERMS = [['discount', 'إعطاء خصم'], ['price', 'تعديل السعر في البيع'], ['viewCost', 'رؤية سعر التكلفة والربح'], ['products', 'إضافة وتعديل المنتجات'], ['customers', 'إضافة وتعديل العملاء'], ['purchases', 'المشتريات والموردين'], ['salesAll', 'رؤية كل الفواتير'], ['void', 'إلغاء الفواتير'], ['reports', 'التقارير'], ['drawer', 'الخزنة والمصروفات'], ['settings', 'الإعدادات والمستخدمين'], ['backup', 'النسخ الاحتياطي']];
const ROLE_PRESET = {
  admin: Object.fromEntries(PERMS.map(p => [p[0], true])),
  cashier: { discount: false, price: false, viewCost: false, products: false, customers: true, purchases: false, salesAll: false, void: false, reports: false, drawer: false, settings: false, backup: false }
};
function can(p) { return !!(CUR_USER && (CUR_USER.role === 'admin' || (CUR_USER.perms && CUR_USER.perms[p]))); }

const UI = {
  stack: [],
  toast(msg, kind) {
    const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), kind === 'err' ? 6000 : 2800);
  },
  modal(o) {
    const back = document.createElement('div'); back.className = 'mback';
    back.innerHTML = `<div class="modal ${o.size || ''}"><div class="mh"><span>${esc(o.title || '')}</span><button class="x" data-x>&times;</button></div><div class="mb">${o.body || ''}</div><div class="mf"></div></div>`;
    const m = { el: back, box: $('.modal', back), body: $('.mb', back), close() { back.remove(); UI.stack = UI.stack.filter(x => x !== m); if (o.onClose) o.onClose(); } };
    const mf = $('.mf', back);
    (o.buttons || []).forEach(b => {
      const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.t; if (b.id) el.id = b.id;
      el.onclick = async () => { const r = b.fn ? await b.fn(m, el) : undefined; if (r !== false) m.close(); };
      mf.appendChild(el);
    });
    if (!(o.buttons || []).length) mf.remove();
    $('[data-x]', back).onclick = () => m.close();
    if (!o.noBackdropClose) back.addEventListener('mousedown', e => { if (e.target === back && o.closeOnBack) m.close(); });
    $('#overlay').appendChild(back); UI.stack.push(m);
    const f = $('[autofocus]', back) || $('input,select', back); if (f && !o.noFocus) setTimeout(() => f.focus(), 30);
    return m;
  },
  confirm(msg, okText, cls) {
    return new Promise(res => { let done = false; UI.modal({ title: 'تأكيد', body: `<p style="margin:4px 0;white-space:pre-line">${esc(msg)}</p>`, onClose() { if (!done) res(false); }, buttons: [{ t: okText || 'تأكيد', cls: cls || '', fn() { done = true; res(true); } }, { t: 'إلغاء', cls: 'ghost' }] }); });
  },
  alert(msg, title) { UI.modal({ title: title || 'تنبيه', body: `<p style="white-space:pre-line">${esc(msg)}</p>`, buttons: [{ t: 'حسناً' }] }); },
  syncBadge() { const b = $('#syncBadge'); if (!b) return; b.className = 'badge-sync ' + Sync.state; b.textContent = Sync.state === 'off' ? '' : Sync.msg; b.hidden = Sync.state === 'off'; b.title = Sync.lastErr || ''; },
  applyBrand() {
    const s = S(); document.documentElement.style.setProperty('--pri', s.color);
    document.documentElement.style.setProperty('--pri2', `color-mix(in srgb, ${s.color} 80%, #000)`);
    $('#topName').textContent = s.name; document.title = s.name + ' - نظام الكاشير';
    const l = $('#topLogo'); if (s.logo) { l.src = s.logo; l.hidden = false; } else l.hidden = true;
    const tm = document.querySelector('meta[name=theme-color]'); if (tm) tm.content = s.color;
  },
  /* الطباعة: نحط المحتوى في منطقة الطباعة ونضبط حجم الورقة */
  printHTML(html, paper) {
    $('#printArea').innerHTML = html;
    $('#pageStyle').textContent = paper === 'A4' ? '@page{size:A4;margin:10mm}' : `@page{size:${paper === '58' ? 58 : 80}mm auto;margin:2mm}`;
    setTimeout(() => window.print(), 80);
  },
  preview(html, paper, title, extraBtns) {
    const wrap = paper === 'A4' ? 'background:#fff;padding:10px;overflow:auto;max-height:68vh;border:1px solid #ddd' : 'background:#fff;padding:8px;overflow:auto;max-height:68vh;display:flex;justify-content:center;border:1px solid #ddd';
    return UI.modal({ title: title || 'معاينة الطباعة', size: paper === 'A4' ? 'wide' : '', body: `<div id="prevBox" style="${wrap}">${html}</div>`, noFocus: true, buttons: [{ t: 'طباعة', id: 'btnDoPrint', fn() { UI.printHTML(html, paper); return false; } }].concat(extraBtns || []).concat([{ t: 'إغلاق', cls: 'ghost' }]) });
  },
  csv(rows, name) {
    const q = v => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const txt = '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
    UI.download(new Blob([txt], { type: 'text/csv;charset=utf-8' }), name);
  },
  download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 500); },
  pickFile(accept) {
    return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.onchange = () => res(i.files[0] || null); i.click(); });
  },
  readText(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(f); }); },
  resizeImage(file, max) {
    return new Promise((res, rej) => {
      const r = new FileReader(); r.onerror = () => rej(r.error);
      r.onload = () => { const im = new Image(); im.onerror = () => rej(new Error('صورة غير صالحة')); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; im.src = r.result; };
      r.readAsDataURL(file);
    });
  },
  /* قائمة منسدلة بحث للعملاء/المنتجات */
  productOptions() { return Store.list('products').filter(p => p.active !== false); },
  catOptions(sel) { return '<option value="">بدون تصنيف</option>' + Store.list('categories').sort((a, b) => a.name.localeCompare(b.name, 'ar')).map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join(''); }
};

/* ====== البحث الذكي (يتجاهل التشكيل والهمزات ويطابق عدة كلمات) ====== */
const _sc = new Map();
function searchKey(p) {
  const c = _sc.get(p.id); if (c && c.u === p.id + '|' + (p.name || '') + (p.bc || '') + (p.brand || '') + (p.size || '') + (p.sku || '') + (p.cat || '')) return c.s;
  const cat = Store.get('categories', p.cat);
  const s = normAr([p.name, p.bc, p.sku, p.brand, p.size, cat ? cat.name : '', (p.units || []).map(u => u.bc || '').join(' ')].join(' '));
  _sc.set(p.id, { u: p.id + '|' + (p.name || '') + (p.bc || '') + (p.brand || '') + (p.size || '') + (p.sku || '') + (p.cat || ''), s }); return s;
}
function matchQ(text, q) { const t = normAr(text); return normAr(q).split(/\s+/).filter(Boolean).every(w => t.includes(w)); }
function searchProducts(q, list) {
  const terms = normAr(q).split(/\s+/).filter(Boolean); if (!terms.length) return list;
  return list.filter(p => { const k = searchKey(p); return terms.every(t => k.includes(t)); });
}
function findByBarcode(code) {
  code = String(code).trim(); if (!code) return null;
  const all = Store.list('products');
  for (const p of all) { if (p.del) continue; if (p.bc === code || p.sku === code) return { p, unit: null }; const u = (p.units || []).find(u => u.bc && u.bc === code); if (u) return { p, unit: u }; }
  return null;
}

/* ====== التنقل ====== */
const App = {
  views: {}, cur: null, hist: null,
  nav: [['pos', 'نقطة البيع'], ['products', 'المنتجات والمخزون'], ['customers', 'العملاء والديون'], ['suppliers', 'الموردون والمشتريات'], ['sales', 'الفواتير والضمان'], ['drawer', 'الخزنة والمصروفات'], ['reports', 'التقارير'], ['settings', 'الإعدادات']],
  allowed(v) { const m = { products: 'viewAny', customers: 'viewAny', suppliers: 'purchases', drawer: 'drawer', reports: 'reports', settings: 'settings' }; const p = m[v]; return !p || p === 'viewAny' || can(p); },
  /* أسماء مختصرة للشريط السفلي على الموبايل */
  short: { pos: 'بيع', products: 'منتجات', customers: 'عملاء', suppliers: 'موردين', sales: 'فواتير', drawer: 'خزنة', reports: 'تقارير', settings: 'إعدادات' },
  buildNav() {
    $('#nav').innerHTML = this.nav.filter(n => this.allowed(n[0])).map(n => `<button data-nav="${n[0]}" class="${this.cur === n[0] ? 'on' : ''}"><span class="lb-full">${n[1]}</span><span class="lb-short">${this.short[n[0]] || n[1]}</span></button>`).join('') + '<div class="sp"></div>' + `<div class="ver muted" style="font-size:11px;padding:6px 10px">الإصدار ${APP_VER}</div>`;
    const tv = $('#topVer'); if (tv) tv.textContent = 'v' + APP_VER;
    /* على الموبايل: نخلي زر الشاشة الحالية ظاهر في الشريط */
    const on = $('#nav button.on'); if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { } }
  },
  go(v) {
    if (!this.allowed(v)) { UI.toast('مفيش صلاحية للشاشة دي', 'err'); return; }
    this.cur = v; document.body.dataset.view = v; this.buildNav(); const el = $('#view'); el.innerHTML = ''; this.views[v].render(el);
  },
  refreshSoon() { clearTimeout(this._rt); this._rt = setTimeout(() => { const v = this.views[this.cur]; if (v && v.onData && !UI.stack.length) v.onData(); }, 250); }
};
document.addEventListener('click', e => {
  const n = e.target.closest('[data-nav]'); if (n) { App.go(n.dataset.nav); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const fn = ACT[a.dataset.act]; if (fn) { e.preventDefault(); Promise.resolve(fn(a, e)).catch(err => { console.error(err); UI.toast('حصل خطأ: ' + (err.message || err), 'err'); }); }
});
const ACT = {
  lock() { lockApp(); }
};
function sec(title, body) { return `<div class="card mt"><h3 style="margin-top:0">${title}</h3>${body}</div>`; }
function fld(label, input) { return `<div><label>${label}</label>${input}</div>`; }
function inp(id, val, type, extra) { return `<input id="${id}" type="${type || 'text'}" value="${esc(val == null ? '' : val)}" ${extra || ''}>`; }

/* ====== شاشة الدخول وأول تشغيل ====== */
function fullScreen(html) { let f = $('#fs'); if (!f) { f = document.createElement('div'); f.id = 'fs'; f.className = 'fullscreen'; document.body.appendChild(f); } f.innerHTML = html; return f; }
function closeFull() { const f = $('#fs'); if (f) f.remove(); }

function showSetup() {
  const s = DEFAULT_SETTINGS; let logo = '';
  const f = fullScreen(`<div class="login" style="width:min(640px,100%)"><h1>أهلاً بك! خلينا نجهز النظام</h1><p class="muted c" style="text-align:center;margin:0 0 10px">بيانات المحل دي هتظهر على الفواتير وتقدر تغيرها في أي وقت من الإعدادات.</p>
  <div class="row">${fld('اسم المحل *', inp('su_name', '', 'text', 'autofocus placeholder="مثال: الأمل للعدد والأدوات"'))}${fld('رقم التليفون', inp('su_phone', '', 'tel'))}</div>
  <div class="row">${fld('العنوان', inp('su_addr', ''))}${fld('الرقم الضريبي (اختياري)', inp('su_tax', ''))}</div>
  <div class="row">${fld('العملة', inp('su_cur', s.cur))}${fld('لوجو المحل (اختياري)', '<input id="su_logo" type="file" accept="image/*">')}</div>
  ${fld('سطر أعلى الفاتورة (اختياري)', inp('su_head', '', 'text', 'placeholder="مثال: تجارة وتوريد العدد والأدوات الصناعية"'))}
  <h3>حساب المدير</h3>
  <div class="row">${fld('اسم المدير *', inp('su_an', ''))}${fld('اسم الدخول *', inp('su_au', '', 'text', 'placeholder="admin" dir="ltr"'))}${fld('كلمة السر * (4 أحرف على الأقل)', inp('su_ap', '', 'password'))}</div>
  <label style="display:flex;gap:8px;align-items:center;font-weight:500;margin-top:12px"><input type="checkbox" id="su_demo" style="width:auto"> تحميل بيانات تجريبية (منتجات عدد وأدوات وعملاء) للتجربة والعرض</label>
  <div id="su_err" class="danger-t" style="min-height:22px;margin-top:6px"></div>
  <button class="btn big" style="width:100%" id="su_go">ابدأ الاستخدام</button>
  <p class="muted" style="font-size:12px;margin:10px 0 0;text-align:center">الشاشة دي بتظهر مرة واحدة بس. لو رجعت تظهر بعد ما تدوس "ابدأ الاستخدام"، يبقى المتصفح مش بيحفظ بيانات الموقع: تأكد إنك مش بتفتح اللينك في نافذة تصفح خفي (Incognito) أو نافذة ضيف، وإن إعدادات Chrome مش بتمسح بيانات المواقع عند الإغلاق.</p></div>`);
  $('#su_logo', f).onchange = async e => { if (e.target.files[0]) { try { logo = await UI.resizeImage(e.target.files[0], 300); } catch (x) { $('#su_err').textContent = 'الصورة غير صالحة'; } } };
  $('#su_go', f).onclick = async () => {
    const v = id => $('#' + id, f).value.trim(); const err = m => { $('#su_err').textContent = m; };
    if (!v('su_name')) return err('اكتب اسم المحل'); if (!v('su_an') || !v('su_au')) return err('اكمل بيانات المدير');
    if (v('su_ap').length < 4) return err('كلمة السر لازم 4 أحرف على الأقل');
    $('#su_go').disabled = true;
    const salt = uid(); const hash = await hashPw(v('su_ap'), salt);
    const user = { id: uid(), name: v('su_an'), username: v('su_au').toLowerCase(), salt, hash, role: 'admin', perms: ROLE_PRESET.admin, active: true };
    const st = Object.assign({}, DEFAULT_SETTINGS, { name: v('su_name'), phone: v('su_phone'), address: v('su_addr'), taxNo: v('su_tax'), cur: v('su_cur') || 'ج.م', header: v('su_head'), logo });
    try {
      await Store.write([{ coll: 'settings', d: st }, { coll: 'users', d: user }]);
      /* نتأكد إن السجلات اتقرأت تاني من قاعدة البيانات، مش بس اتحفظت في الذاكرة */
      if (!(await Store.verify(['settings/main', 'users/' + user.id]))) throw new Error('البيانات ما اتسجلتش على الجهاز');
      CUR_USER = user;
      if ($('#su_demo', f).checked) await loadDemo(); sessionStorage.setItem('pos-user', user.id); closeFull(); enterApp();
    } catch (e) {
      err('تعذر الحفظ: ' + ((e && e.message) || e) + '. جرّب تفتح البرنامج في نافذة عادية (مش تصفح خفي)، وتأكد إن المتصفح مسموح له يحفظ بيانات المواقع.');
      $('#su_go').disabled = false;
    }
  };
}

function showLogin() {
  const users = Store.list('users').filter(u => u.active !== false); const s = S();
  const f = fullScreen(`<div class="login">${s.logo ? `<img class="lg" src="${esc(s.logo)}">` : ''}<h1>${esc(s.name)}</h1><p class="muted" style="text-align:center;margin:0 0 10px">سجّل دخولك</p>
  <label>المستخدم</label><select id="lg_u">${users.map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select>
  <label>كلمة السر</label><input id="lg_p" type="password" autofocus>
  <div id="lg_err" class="danger-t" style="min-height:22px;margin-top:6px"></div>
  <button class="btn big" style="width:100%" id="lg_go">دخول</button></div>`);
  let fails = 0;
  const go = async () => {
    const u = Store.get('users', $('#lg_u', f).value); if (!u) return;
    const h = await hashPw($('#lg_p', f).value, u.salt);
    if (h === u.hash) { CUR_USER = u; sessionStorage.setItem('pos-user', u.id); closeFull(); enterApp(); }
    else { fails++; $('#lg_err', f).textContent = 'كلمة السر غلط'; $('#lg_p', f).value = ''; if (fails >= 3) { $('#lg_go', f).disabled = true; setTimeout(() => { $('#lg_go', f).disabled = false; }, 4000 * fails); } }
  };
  $('#lg_go', f).onclick = go; $('#lg_p', f).onkeydown = e => { if (e.key === 'Enter') go(); };
}
function lockApp() { sessionStorage.removeItem('pos-user'); CUR_USER = null; delete document.body.dataset.view; $('#app').hidden = true; UI.stack.slice().forEach(m => m.close()); showLogin(); }

function showLicenseGate(st) {
  const P = window.PRODUCT;
  const f = fullScreen(`<div class="login" style="width:min(520px,100%)"><h1>التفعيل مطلوب</h1><p class="muted" style="text-align:center">${st.tamper ? 'تم اكتشاف تغيير في تاريخ الجهاز.' : 'انتهت فترة التجربة.'} للاستمرار ادخل كود التفعيل.</p>
  <div class="hint">رقم هذا الجهاز: <b dir="ltr" id="lic_iid">${esc(License.installId())}</b><br>ابعته للجهة البائعة${P.VENDOR_NAME ? ' (' + esc(P.VENDOR_NAME) + ')' : ''}${P.VENDOR_CONTACT ? ' على ' + esc(P.VENDOR_CONTACT) : ''} عشان تاخد كود التفعيل. بياناتك محفوظة كما هي ولن تُمسح.</div>
  <label>كود التفعيل</label><textarea id="lic_code" rows="4" dir="ltr" autofocus></textarea><div id="lic_err" class="danger-t" style="min-height:22px"></div>
  <button class="btn big" style="width:100%" id="lic_go">تفعيل</button>
  <button class="btn ghost" style="width:100%;margin-top:8px" id="lic_bk">تصدير نسخة احتياطية من بياناتي</button></div>`);
  $('#lic_go', f).onclick = async () => { try { await License.activate($('#lic_code', f).value); closeFull(); boot2(); } catch (e) { $('#lic_err', f).textContent = e.message; } };
  $('#lic_bk', f).onclick = () => ACT.exportBackup();
}
