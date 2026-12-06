'use strict';
/* ====== الإعدادات ====== */
const Settings = {
  tab: 'shop',
  render(el) {
    const T = [['shop', 'بيانات المحل'], ['print', 'الفاتورة والطباعة'], ['users', 'المستخدمون'], ['backup', 'النسخ الاحتياطي'], ['sync', 'المزامنة'], ['log', 'سجل النشاط'], ['about', 'عن النظام']];
    el.innerHTML = `<h2>الإعدادات</h2><div class="tabs">${T.map(t => `<button data-act="setTab" data-t="${t[0]}" class="${this.tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div id="setbody"></div>`;
    this['t_' + this.tab]($('#setbody'));
  },
  async saveS(patch) { const d = Object.assign({}, S(), patch); await Store.put('settings', d); UI.applyBrand(); UI.toast('تم حفظ الإعدادات', 'ok'); },
  t_shop(b) {
    const s = S();
    b.innerHTML = `<div class="card"><div class="row">${fld('اسم المحل / الشركة', inp('s_name', s.name))}${fld('التليفون', inp('s_phone', s.phone, 'tel'))}${fld('الرقم الضريبي', inp('s_tax', s.taxNo))}</div><div class="row">${fld('العنوان', inp('s_addr', s.address))}${fld('رمز العملة', inp('s_cur', s.cur))}${fld('عدد الكسور العشرية', `<select id="s_dec"><option value="2" ${s.dec == 2 ? 'selected' : ''}>2 (مثال 10.50)</option><option value="0" ${s.dec == 0 ? 'selected' : ''}>0 (بدون كسور)</option></select>`)}</div>
    <div class="row">${fld('نسبة الضريبة % (الأسعار شاملة الضريبة، 0 = بدون)', inp('s_rate', s.taxRate, 'number', 'min="0" step="any"'))}${fld('لون النظام', `<input id="s_col" type="color" value="${esc(s.color)}" style="height:38px;padding:2px">`)}${fld('حد التنبيه الافتراضي للمخزون', inp('s_low', s.lowDefault, 'number', 'min="0"'))}</div>
    <label>اللوجو</label><div class="flex">${s.logo ? `<img id="lgp" src="${esc(s.logo)}" style="max-height:60px;border:1px solid #ddd;border-radius:8px;padding:2px">` : '<span class="muted" id="lgp">لا يوجد</span>'}<button class="btn ghost small" id="s_lgb">رفع لوجو</button><button class="btn ghost small" id="s_lgx">حذف اللوجو</button></div>
    <label style="display:flex;gap:8px;align-items:center;font-weight:500;margin-top:12px"><input type="checkbox" id="s_neg" style="width:auto" ${s.negStock ? 'checked' : ''}> السماح بالبيع حتى لو المخزون خلصان (يبقى بالسالب مع تنبيه)</label>
    <div class="actions mt"><button class="btn" id="s_save">حفظ</button></div></div>`;
    let logo = s.logo;
    $('#s_lgb').onclick = async () => { const f = await UI.pickFile('image/*'); if (f) { try { logo = await UI.resizeImage(f, 300); $('#lgp').outerHTML = `<img id="lgp" src="${logo}" style="max-height:60px;border:1px solid #ddd;border-radius:8px;padding:2px">`; } catch (e) { UI.toast('صورة غير صالحة', 'err'); } } };
    $('#s_lgx').onclick = () => { logo = ''; $('#lgp').outerHTML = '<span class="muted" id="lgp">لا يوجد</span>'; };
    $('#s_save').onclick = () => { const v = id => $('#' + id).value.trim(); if (!v('s_name')) { UI.toast('اسم المحل مطلوب', 'err'); return; } this.saveS({ name: v('s_name'), phone: v('s_phone'), taxNo: v('s_tax'), address: v('s_addr'), cur: v('s_cur') || 'ج.م', dec: +v('s_dec'), taxRate: Math.max(0, num(v('s_rate'))), color: $('#s_col').value, lowDefault: num(v('s_low')), negStock: $('#s_neg').checked, logo }); };
  },
  t_print(b) {
    const s = S();
    b.innerHTML = `<div class="card"><div class="row">${fld('الطباعة الافتراضية', `<select id="p_paper"><option value="80" ${s.paper === '80' ? 'selected' : ''}>إيصال حراري 80 مم</option><option value="58" ${s.paper === '58' ? 'selected' : ''}>إيصال حراري 58 مم</option><option value="A4" ${s.paper === 'A4' ? 'selected' : ''}>فاتورة A4</option></select>`)}${fld('بادئة رقم فاتورة البيع', inp('p_pre', s.prefix, 'text', 'dir="ltr"'))}${fld('بادئة فاتورة الشراء', inp('p_ppre', s.pprefix, 'text', 'dir="ltr"'))}</div>
    ${fld('سطر تحت اسم المحل (نشاط المحل)', inp('p_head', s.header))}${fld('نص أسفل الفاتورة', `<textarea id="p_foot" rows="2">${esc(s.footer)}</textarea>`)}${fld('ملاحظات سريعة (مفصولة بسطر جديد)', `<textarea id="p_qn" rows="3">${esc((s.quickNotes || []).join('\n'))}</textarea>`)}
    <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="p_auto" style="width:auto" ${s.autoPrint ? 'checked' : ''}> طباعة الإيصال مباشرة بعد كل بيع (من غير معاينة)</label>
    <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="p_bc" style="width:auto" ${s.showBarcodeOnReceipt ? 'checked' : ''}> إظهار باركود رقم الفاتورة على الإيصال</label>
    <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="p_tax" style="width:auto" ${s.showTaxLine ? 'checked' : ''}> إظهار سطر الضريبة</label>
    <div class="hint">رقم الجهاز في أرقام الفواتير: <b dir="ltr">${esc(Store.meta.dev)}</b>. لو بتشغل النظام على أكتر من جهاز لازم كل جهاز يكون له رقم مختلف.</div>
    <div class="row">${fld('رقم/رمز هذا الجهاز (حرفان أو ثلاثة)', inp('p_dev', Store.meta.dev, 'text', 'maxlength="3" dir="ltr"'))}</div>
    <div class="actions mt"><button class="btn" id="p_save">حفظ</button><button class="btn ghost" id="p_test">معاينة فاتورة تجريبية</button></div></div>`;
    $('#p_save').onclick = async () => { const v = id => $('#' + id).value.trim(); const dev = v('p_dev').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3); if (!dev) { UI.toast('رمز الجهاز مطلوب', 'err'); return; } if (dev !== Store.meta.dev) await Store.setMeta('dev', dev); await this.saveS({ paper: v('p_paper'), prefix: v('p_pre') || 'INV', pprefix: v('p_ppre') || 'PUR', header: v('p_head'), footer: $('#p_foot').value.trim(), quickNotes: $('#p_qn').value.split('\n').map(x => x.trim()).filter(Boolean), autoPrint: $('#p_auto').checked, showBarcodeOnReceipt: $('#p_bc').checked, showTaxLine: $('#p_tax').checked }); };
    $('#p_test').onclick = () => { const s2 = { no: S().prefix + '-' + Store.meta.dev + '-00001', ts: Date.now(), un: CUR_USER.name, cn: 'عميل تجريبي', cp: '01000000000', lines: [{ name: 'صنف تجريبي', u: 'قطعة', f: 1, q: 2, p: 50, d: 0, t: 100, w: 12, sn: '' }, { name: 'صنف آخر بخصم', u: 'كرتونة', f: 12, q: 1, p: 300, d: 20, t: 280, w: 0, sn: '' }], sub: 380, disc: 0, tax: S().taxRate ? r2(380 * S().taxRate / (100 + S().taxRate)) : 0, rate: S().taxRate, total: 380, pay: { cash: 300, card: 0, wallet: 0 }, change: 0, debt: 80, prevBal: 120, note: '', void: 0 }; const p = S().paper; UI.preview(p === 'A4' ? a4HTML(s2) : receiptHTML(s2, p), p, 'معاينة'); };
  },
  t_users(b) {
    const l = Store.list('users');
    b.innerHTML = `<div class="flex"><button class="btn" data-act="uNew">+ مستخدم جديد</button></div><div class="tablewrap mt"><table><thead><tr><th>الاسم</th><th>اسم الدخول</th><th>الدور</th><th>الحالة</th><th></th></tr></thead><tbody>${l.map(u => `<tr><td>${esc(u.name)}</td><td dir="ltr">${esc(u.username)}</td><td>${u.role === 'admin' ? 'مدير' : 'كاشير'}</td><td>${u.active === false ? '<span class="tag danger">موقوف</span>' : '<span class="tag ok">نشط</span>'}</td><td><button class="btn small ghost" data-act="uEdit" data-id="${u.id}">تعديل</button></td></tr>`).join('')}</tbody></table></div><div class="hint">كلمات السر محفوظة بشكل مشفّر وبتحمي الدخول للبرنامج. بيانات المبيعات نفسها على الجهاز مش مشفّرة، فاحمِ الجهاز نفسه.</div>`;
  },
  userForm(u) {
    const isNew = !u; u = u || { role: 'cashier', perms: Object.assign({}, ROLE_PRESET.cashier), active: true };
    const m = UI.modal({
      title: isNew ? 'مستخدم جديد' : 'تعديل مستخدم', size: 'wide', body: `<div class="row">${fld('الاسم *', inp('u_name', u.name, 'text', 'autofocus'))}${fld('اسم الدخول (إنجليزي) *', inp('u_un', u.username, 'text', 'dir="ltr"'))}${fld(isNew ? 'كلمة السر * (4 أحرف+)' : 'كلمة سر جديدة (اتركها فاضية لو مش هتغير)', inp('u_pw', '', 'password'))}</div>
      <div class="row">${fld('الدور', `<select id="u_role"><option value="cashier" ${u.role !== 'admin' ? 'selected' : ''}>كاشير</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>مدير (كل الصلاحيات)</option></select>`)}${fld('الحالة', `<select id="u_act"><option value="1" ${u.active !== false ? 'selected' : ''}>نشط</option><option value="0" ${u.active === false ? 'selected' : ''}>موقوف</option></select>`)}</div>
      <h3>الصلاحيات (للكاشير)</h3><div class="perm" id="u_perms">${PERMS.map(p => `<label><input type="checkbox" data-p="${p[0]}" ${u.perms && u.perms[p[0]] ? 'checked' : ''}> ${p[1]}</label>`).join('')}</div>`,
      buttons: [{
        t: 'حفظ', async fn() {
          const v = id => $('#' + id, m.el).value.trim(); const un = v('u_un').toLowerCase(); if (!v('u_name') || !un) { UI.toast('اكمل الاسم واسم الدخول', 'err'); return false; }
          if (Store.list('users').some(x => x.id !== u.id && x.username === un)) { UI.toast('اسم الدخول مستخدم', 'err'); return false; }
          const d = Object.assign({}, u, { name: v('u_name'), username: un, role: v('u_role'), active: v('u_act') === '1', perms: {} });
          $$('#u_perms input', m.el).forEach(i => { d.perms[i.dataset.p] = d.role === 'admin' ? true : i.checked; });
          const pw = $('#u_pw', m.el).value; if (isNew && pw.length < 4) { UI.toast('كلمة السر 4 أحرف على الأقل', 'err'); return false; } if (pw) { if (pw.length < 4) { UI.toast('كلمة السر 4 أحرف على الأقل', 'err'); return false; } d.salt = uid(); d.hash = await hashPw(pw, d.salt); }
          if (!d.active || d.role !== 'admin') { const admins = Store.list('users').filter(x => x.id !== d.id && x.role === 'admin' && x.active !== false); if (!admins.length) { UI.toast('لازم يفضل مدير نشط واحد على الأقل', 'err'); return false; } }
          await Store.write([{ coll: 'users', d }, logOp('user', (isNew ? 'إضافة مستخدم ' : 'تعديل مستخدم ') + d.name)]); if (CUR_USER && CUR_USER.id === d.id) { CUR_USER = d; } UI.toast('تم', 'ok'); Settings.render($('#view'));
        }
      }, { t: 'إلغاء', cls: 'ghost' }]
    });
    $('#u_role', m.el).onchange = e => { $$('#u_perms input', m.el).forEach(i => { i.checked = e.target.value === 'admin' ? true : ROLE_PRESET.cashier[i.dataset.p]; }); };
  },
  t_backup(b) {
    const last = Store.meta.lastBackup; const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
    b.innerHTML = `<div class="card"><h3 style="margin-top:0">نسخة احتياطية</h3><p>${last ? 'آخر نسخة: ' + fmtDT(last) + (days >= S().backupDays ? ' <span class="danger-t">(من ' + days + ' يوم، خد نسخة جديدة)</span>' : '') : '<span class="danger-t">لسه ما أخدتش نسخة احتياطية!</span>'}</p><div class="flex"><button class="btn big ok" data-act="exportBackup">حفظ نسخة احتياطية الآن</button><button class="btn big ghost" data-act="importBackup">استرجاع من ملف</button></div>
    <div class="hint">احفظ الملف على فلاشة أو في Google Drive. الملف فيه كل المبيعات والمنتجات والعملاء والمستخدمين. "استرجاع" بيدمج الملف مع بيانات الجهاز (الأحدث يكسب) ومن غير ما يمسح حاجة، و"استرجاع كامل" بيمسح بيانات الجهاز الأول (بعد ما بيحفظ لك نسخة أمان تلقائياً).</div>
    <div class="row">${fld('نبّهني لو عدى على آخر نسخة (أيام)', inp('b_days', S().backupDays, 'number', 'min="1"'))}</div><button class="btn small" id="b_save">حفظ</button></div>
    <div class="card mt"><h3 style="margin-top:0">بيانات تجريبية</h3><p class="muted">للتجربة والعرض على العملاء. بتتضاف منتجات وعملاء وفواتير تجريبية، وبتتمسح كلها بزرار واحد من غير ما تلمس بياناتك الحقيقية.</p><div class="flex"><button class="btn ghost" data-act="loadDemo">إضافة بيانات تجريبية</button><button class="btn danger" data-act="clearDemo">حذف البيانات التجريبية فقط</button></div></div>`;
    $('#b_save').onclick = () => this.saveS({ backupDays: Math.max(1, num($('#b_days').value)) });
  },
  t_sync(b) {
    const c = Sync.cfg() || {};
    b.innerHTML = `<div class="card"><h3 style="margin-top:0">المزامنة السحابية (اختيارية)</h3><div class="alert" style="margin-bottom:10px">الحالة الآن: <b>${esc(Sync.msg)}</b></div><p class="muted">النظام يشتغل كامل من غير إنترنت. لو عايز جهازين يشوفوا نفس المبيعات والمخزون، فعّل المزامنة بمشروع Firebase المجاني الخاص بالمحل (الخطوات في دليل الإعداد).</p>
    ${fld('إعدادات Firebase (الصق الكود اللي بيبدأ بـ { apiKey ... })', `<textarea id="y_cfg" rows="6" dir="ltr" placeholder='{"apiKey":"...","authDomain":"...","projectId":"..."}'>${c.config ? esc(JSON.stringify(c.config, null, 1)) : ''}</textarea>`)}
    <div class="row">${fld('معرّف المحل (أي اسم إنجليزي، لازم يكون نفسه على كل الأجهزة)', inp('y_shop', c.shop || '', 'text', 'dir="ltr"'))}</div>
    <div class="flex"><button class="btn" id="y_save">حفظ وتفعيل</button>${c.config ? '<button class="btn ghost" id="y_off">إيقاف المزامنة</button>' : ''}</div>
    ${c.config ? `<h3>تسجيل دخول المزامنة</h3><div class="row">${fld('البريد الإلكتروني', inp('y_em', '', 'email', 'dir="ltr"'))}${fld('كلمة السر', inp('y_pw', '', 'password'))}</div><div class="flex"><button class="btn ok" id="y_login">دخول</button><button class="btn ghost" id="y_logout">خروج</button><button class="btn ghost" id="y_now">مزامنة الآن</button></div><div id="y_msg" class="danger-t mt"></div>` : ''}
    <div class="hint">السجلات الجديدة (فواتير، حركات مخزون، دفعات) بتتجمع من الجهازين من غير ما حاجة تتكتب فوق حاجة. تعديل نفس المنتج أو العميل من جهازين في نفس الوقت: آخر تعديل هو اللي يفضل.</div></div>`;
    $('#y_save').onclick = async () => { let cfg; try { const t = $('#y_cfg').value.trim().replace(/^[^{]*/, '').replace(/;?\s*$/, ''); cfg = JSON.parse(t.replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":').replace(/'/g, '"')); } catch (e) { UI.toast('الإعدادات مش مكتوبة صح', 'err'); return; } const shop = $('#y_shop').value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, ''); if (!cfg.apiKey || !cfg.projectId || !shop) { UI.toast('كمل الإعدادات ومعرّف المحل', 'err'); return; } await Store.setMeta('sync', { config: cfg, shop }); UI.toast('تم الحفظ، جاري التفعيل', 'ok'); Sync.stop(); location.reload(); };
    if ($('#y_off')) $('#y_off').onclick = async () => { if (await UI.confirm('إيقاف المزامنة على هذا الجهاز؟ بياناتك المحلية هتفضل زي ما هي.')) { await Store.setMeta('sync', null); location.reload(); } };
    if ($('#y_login')) { $('#y_login').onclick = async () => { try { $('#y_msg').textContent = ''; await Sync.login($('#y_em').value.trim(), $('#y_pw').value); $('#y_pw').value = ''; UI.toast('تم تسجيل الدخول', 'ok'); } catch (e) { $('#y_msg').textContent = 'تعذر الدخول: ' + (e.code === 'auth/invalid-credential' || e.code === 'auth/wrong-password' ? 'البيانات غلط' : (e.message || e)); } }; $('#y_logout').onclick = () => Sync.logout(); $('#y_now').onclick = () => { Sync.kick(true); UI.toast('جاري المزامنة'); }; }
  },
  t_log(b) {
    const l = Store.list('logs').sort((a, b2) => b2.ts - a.ts).slice(0, 300);
    b.innerHTML = `<div class="tablewrap"><table><thead><tr><th>الوقت</th><th>المستخدم</th><th>الجهاز</th><th>الحدث</th></tr></thead><tbody>${l.map(x => `<tr><td>${fmtDT(x.ts)}</td><td>${esc(x.un)}</td><td dir="ltr">${esc(x.dev || '')}</td><td>${esc(x.txt)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">لا يوجد</td></tr>'}</tbody></table></div>`;
  },
  async t_about(b) {
    const st = await License.status(); const P = window.PRODUCT;
    b.innerHTML = `<div class="card"><p>نظام الكاشير - الإصدار ${APP_VER}</p><p>رقم هذا الجهاز: <b dir="ltr">${esc(License.installId())}</b></p><p>حالة الترخيص: <b>${st.mode === 'off' ? 'غير مطلوب' : st.mode === 'licensed' ? 'مرخّص' + (st.daysLeft != null ? ' (باقي ' + st.daysLeft + ' يوم)' : ' (دائم)') : st.mode === 'trial' ? 'نسخة تجريبية (باقي ' + st.daysLeft + ' يوم)' : 'منتهي'}</b></p>${P.LICENSE_REQUIRED && st.mode !== 'licensed' ? `<label>كود التفعيل</label><textarea id="l_code" rows="3" dir="ltr"></textarea><button class="btn mt" id="l_go">تفعيل</button><div id="l_err" class="danger-t"></div>` : ''}<div id="dbinfo" class="muted"></div></div>`;
    if ($('#l_go')) $('#l_go').onclick = async () => { try { await License.activate($('#l_code').value); UI.toast('تم التفعيل', 'ok'); Settings.render($('#view')); } catch (e) { $('#l_err').textContent = e.message; } };
    let est = ''; try { const e = await navigator.storage.estimate(); est = 'المساحة المستخدمة: ' + (e.usage / 1048576).toFixed(1) + ' ميجا. '; } catch (x) { }
    const per = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; $('#dbinfo').textContent = est + (per === true ? 'التخزين محمي من المسح التلقائي.' : per === false ? 'تنبيه: المتصفح ممكن يمسح البيانات لو المساحة قلّت، خد نسخ احتياطية دايماً.' : '');
  }
};
App.views.settings = Settings;
Object.assign(ACT, {
  setTab(a) { Settings.tab = a.dataset.t; Settings.render($('#view')); },
  uNew() { Settings.userForm(null); }, uEdit(a) { Settings.userForm(Store.get('users', a.dataset.id)); },
  async exportBackup() { const o = Backup.build(); UI.download(new Blob([JSON.stringify(o)], { type: 'application/json' }), 'backup-' + isoDay(Date.now()) + '-' + pad(new Date().getHours(), 2) + pad(new Date().getMinutes(), 2) + '.json'); await Store.setMeta('lastBackup', Date.now()); UI.toast('تم حفظ النسخة (' + o.count + ' سجل). احفظها على فلاشة.', 'ok'); if (App.cur === 'settings' && Settings.tab === 'backup') Settings.render($('#view')); },
  async importBackup() {
    const f = await UI.pickFile('.json,application/json'); if (!f) return; let o; try { o = JSON.parse(await UI.readText(f)); } catch (e) { UI.alert('الملف ده مش نسخة صالحة'); return; }
    if (!o || o.app !== 'pos-backup') { UI.alert('الملف ده مش نسخة احتياطية من النظام'); return; }
    const m = UI.modal({ title: 'استرجاع نسخة احتياطية', body: `<p>نسخة بتاريخ <b>${fmtDT(o.at)}</b> فيها <b>${o.count}</b> سجل.</p><p><b>دمج:</b> يضيف الناقص ويحدّث الأقدم، ومن غير ما يمسح حاجة (الأأمن).<br><b>استرجاع كامل:</b> يمسح بيانات الجهاز ويرجع البيانات زي النسخة بالضبط (هيحفظ لك نسخة أمان قبلها).</p>`, buttons: [{ t: 'دمج (الأأمن)', cls: 'ok', async fn() { try { const n = await Backup.restore(o, false); UI.toast('تم دمج ' + n + ' سجل', 'ok'); App.go('settings'); } catch (e) { UI.alert(e.message); } } }, { t: 'استرجاع كامل', cls: 'danger', async fn() { if (!(await UI.confirm('هتتمسح بيانات الجهاز الحالية وتتبدل بالنسخة. اتأكد؟', 'استرجاع كامل', 'danger'))) return false; await ACT.exportBackup(); try { const n = await Backup.restore(o, true); UI.toast('تم استرجاع ' + n + ' سجل', 'ok'); sessionStorage.removeItem('pos-user'); setTimeout(() => location.reload(), 800); } catch (e) { UI.alert(e.message); } } }, { t: 'إلغاء', cls: 'ghost' }] });
  },
  async loadDemo() { if (Store.list('products').some(p => p.demo)) { UI.toast('البيانات التجريبية موجودة بالفعل', 'err'); return; } await loadDemo(); UI.toast('تم إضافة البيانات التجريبية', 'ok'); },
  async clearDemo() {
    if (!(await UI.confirm('هتتمسح المنتجات والعملاء والفواتير التجريبية فقط. بياناتك الحقيقية ما بتتأثرش.', 'حذف التجريبي', 'danger'))) return;
    const ops = []; ['products', 'categories', 'customers', 'suppliers', 'sales', 'moves', 'ledger', 'sledger', 'plans', 'purchases', 'cash'].forEach(c => Store.list(c).forEach(d => { if (d.demo) ops.push({ coll: c, d, del: 1 }); }));
    for (let i = 0; i < ops.length; i += 500) await Store.write(ops.slice(i, i + 500)); POS.cart = POS.newCart(); POS.save(); UI.toast('تم حذف ' + ops.length + ' سجل تجريبي', 'ok');
  }
});

/* ====== بيانات تجريبية: محل عدد وأدوات ====== */
async function loadDemo() {
  const now = Date.now(); const D = d => Object.assign(d, { demo: 1 }); const ops = [];
  const cats = ['عدد يدوية', 'عدد كهربائية', 'سباكة', 'كهرباء', 'دهانات', 'مسامير وبراغي', 'أمان وسلامة'].map(n => D({ id: uid(), name: n })); cats.forEach(c => ops.push({ coll: 'categories', d: c }));
  const C = i => cats[i].id;
  const P = [
    ['مفتاح ربط مجوز', 0, 'ستانلي', '12مم', 45, 70, 62, 40, 6221000000011, 0, []], ['مطرقة حدادي', 0, 'تاتا', '500جم', 60, 95, 85, 25, 6221000000028, 0, []], ['كماشة عالمية', 0, 'ستانلي', '8 بوصة', 70, 110, 98, 18, 6221000000035, 0, []],
    ['طقم مفكات 6 قطع', 0, 'بوش', '', 85, 130, 115, 30, 6221000000042, 0, []], ['متر قياس', 0, 'ستانلي', '5م', 25, 45, 38, 50, 6221000000059, 0, []], ['منشار يد', 0, 'تاتا', '20 بوصة', 55, 90, 80, 14, 6221000000066, 0, []],
    ['دريل كهرباء', 1, 'بوش', '13مم 650وات', 1100, 1450, 1380, 9, 6221000000073, 12, []], ['صاروخ قطع', 1, 'ماكيتا', '4.5 بوصة', 1300, 1700, 1620, 7, 6221000000080, 12, []], ['شنيور شحن', 1, 'ديوالت', '18فولت', 2600, 3300, 3150, 4, 6221000000097, 24, []], ['ماكينة لحام', 1, 'جينوس', '200 أمبير', 1800, 2300, 2200, 3, 6221000000103, 12, []],
    ['خلاط حوض', 2, 'ايديال', '', 280, 420, 380, 15, 6221000000110, 24, []], ['خرطوم مياه', 2, 'محلي', '10م', 90, 140, 125, 22, 6221000000127, 0, []], ['وصلة PVC', 2, 'محلي', '1 بوصة', 6, 12, 9, 300, 6221000000134, 0, [{ name: 'كرتونة', f: 100, pr: 1000, pw: 800, bc: '6221000000134C' }]], ['شريط تفلون', 2, 'محلي', '', 3, 6, 5, 500, 6221000000141, 0, [{ name: 'علبة', f: 20, pr: 100, pw: 85 }]],
    ['كابل كهرباء', 3, 'السويدي', '3×1.5مم', 18, 28, 25, 400, 6221000000158, 0, []], ['مفتاح إنارة', 3, 'شنايدر', 'مفرد', 22, 38, 33, 120, 6221000000165, 0, [{ name: 'علبة', f: 10, pr: 340, pw: 300 }]], ['لمبة LED', 3, 'فيليبس', '12وات', 28, 45, 40, 200, 6221000000172, 12, [{ name: 'كرتونة', f: 24, pr: 1000, pw: 900 }]],
    ['دهان بلاستيك', 4, 'جوتن', '18لتر', 780, 950, 900, 11, 6221000000189, 0, []], ['رول دهان', 4, 'محلي', '9 بوصة', 20, 35, 30, 60, 6221000000196, 0, []],
    ['مسمار حديد', 5, 'محلي', '3 بوصة', 28, 40, 36, 80, 6221000000202, 0, [{ name: 'كيلو', f: 1, pr: 40, pw: 36 }]], ['براغي خشب', 5, 'محلي', '4×40', 15, 25, 22, 100, 6221000000219, 0, [{ name: 'علبة', f: 200, pr: 200, pw: 170 }]], ['جوانتي شغل', 6, 'محلي', '', 12, 22, 18, 90, 6221000000226, 0, [{ name: 'دستة', f: 12, pr: 240, pw: 200 }]], ['نضارة أمان', 6, 'محلي', '', 14, 25, 20, 2, 6221000000233, 0, []], ['خوذة أمان', 6, '3M', '', 55, 90, 78, 17, 6221000000240, 0, []]];
  const prods = P.map(r => D({ id: uid(), name: r[0], cat: C(r[1]), brand: r[2], size: r[3], unit: r[0] === 'مسمار حديد' ? 'كيلو' : 'قطعة', cost: r[4], price: r[5], price2: r[6], min: 5, warranty: r[9], bc: String(r[8]), units: r[10].map(u => Object.assign({}, u)), active: true, _q: r[7] }));
  prods.forEach(p => { const q = p._q; delete p._q; ops.push({ coll: 'products', d: p }); ops.push({ coll: 'moves', d: D({ id: uid(), pid: p.id, q, type: 'opening', ts: now - 12 * 86400000, note: 'رصيد افتتاحي' }) }); });
  const custs = [['شركة النور للمقاولات', '01001234567', 'w', 0, 5000], ['أحمد السباك', '01112345678', 'r', 0, 1500], ['م. محمود الكهربائي', '01223456789', 'w', 0, 3000], ['ورشة الأمانة', '01554321098', 'w', 0, 4000]].map(r => D({ id: uid(), name: r[0], phone: r[1], type: r[2], limit: r[4], addr: '' })); custs.forEach(c => ops.push({ coll: 'customers', d: c }));
  const sups = ['شركة الشرق للأدوات', 'مصنع النيل للكابلات'].map((n, i) => D({ id: uid(), name: n, phone: '0100000000' + i })); sups.forEach(s => ops.push({ coll: 'suppliers', d: s }));
  /* فواتير تجريبية على آخر 10 أيام */
  let n = Store.meta.cnt_s || 0; const pick = a => a[Math.floor(Math.random() * a.length)]; const dev = Store.meta.dev; const st = S();
  const bal = {};
  for (let day = 10; day >= 0; day--) {
    const cnt = 3 + Math.floor(Math.random() * 4);
    for (let k = 0; k < cnt; k++) {
      const ts = dayStart(now - day * 86400000) + (9 + Math.floor(Math.random() * 10)) * 3600000 + Math.floor(Math.random() * 3000000); if (ts > now) continue; n++;
      const cu = Math.random() < 0.3 ? pick(custs) : null; const lines = []; const m = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < m; i++) { const p = pick(prods); if (lines.some(l => l.pid === p.id)) continue; const q = p.unit === 'كيلو' ? 2 : 1 + Math.floor(Math.random() * 3); const price = cu && cu.type === 'w' ? p.price2 : p.price; lines.push({ pid: p.id, name: p.name + (p.size ? ' ' + p.size : ''), bc: p.bc, u: p.unit, f: 1, q, pl: cu && cu.type === 'w' ? 'w' : 'r', p: price, c: p.cost, d: 0, t: r2(q * price), w: p.warranty || 0, sn: '' }); }
      const sub = r2(lines.reduce((a, l) => a + l.t, 0)); const debt = cu && Math.random() < 0.5 ? r2(Math.round(sub * 0.6)) : 0; const paid = r2(sub - debt); const card = !cu && Math.random() < 0.25;
      const sale = D({ id: uid(), no: st.prefix + '-' + dev + '-' + pad(n, 5), ts, uid: CUR_USER ? CUR_USER.id : '', un: CUR_USER ? CUR_USER.name : '', dev, cid: cu ? cu.id : '', cn: cu ? cu.name : '', cp: cu ? cu.phone : '', lines, sub, disc: 0, total: sub, tax: 0, rate: 0, pay: { cash: card ? 0 : paid, card: card ? paid : 0, wallet: 0 }, tendered: paid, change: 0, debt, note: '', lvl: 'r', void: 0, prevBal: cu ? (bal[cu.id] || 0) : 0 });
      ops.push({ coll: 'sales', d: sale }); lines.forEach(l => ops.push({ coll: 'moves', d: D({ id: uid(), pid: l.pid, q: -l.q, type: 'sale', ref: sale.id, ts }) }));
      if (debt) { bal[cu.id] = (bal[cu.id] || 0) + debt; ops.push({ coll: 'ledger', d: D({ id: uid(), cid: cu.id, ts, type: 'sale', amt: debt, ref: sale.id, note: 'فاتورة ' + sale.no }) }); }
    }
  }
  /* قسط متأخر وقسط قادم للعرض */
  const c0 = custs[0]; const tsP = now - 40 * 86400000; const pid = uid(); const tot = 3000;
  ops.push({ coll: 'ledger', d: D({ id: uid(), cid: c0.id, ts: tsP, type: 'sale', amt: tot, ref: pid, note: 'فاتورة تقسيط تجريبية' }) });
  ops.push({ coll: 'plans', d: D({ id: uid(), cid: c0.id, sale: pid, no: 'DEMO-INST', ts: tsP, total: tot, items: [0, 1, 2].map(i => ({ due: dayStart(tsP + (i + 1) * 30 * 86400000), amt: 1000 })) }) });
  ops.push({ coll: 'ledger', d: D({ id: uid(), cid: c0.id, ts: now - 5 * 86400000, type: 'pay', amt: -1000, method: 'cash', plan: ops[ops.length - 1].d.id, note: 'قسط' }) });
  await Store.write(ops, { cnt_s: n });
}
