'use strict';
/* ====== قوالب الطباعة ====== */
function receiptHTML(s, paper) {
  const st = S(), w = paper === '58' ? 'w58' : 'w80'; const pm = [];
  if (s.pay.cash) pm.push(['نقدي', s.pay.cash]); if (s.pay.card) pm.push(['بطاقة', s.pay.card]); if (s.pay.wallet) pm.push(['محفظة', s.pay.wallet]);
  const wl = s.lines.filter(l => l.w);
  return `<div class="rc ${w}">${st.logo ? `<img class="lg" src="${esc(st.logo)}">` : ''}<div class="c"><b style="font-size:1.35em">${esc(st.name)}</b></div>${st.header ? `<div class="c">${esc(st.header)}</div>` : ''}${st.address ? `<div class="c">${esc(st.address)}</div>` : ''}${st.phone ? `<div class="c">تليفون: <span class="ltr" dir="ltr">${esc(st.phone)}</span></div>` : ''}${st.taxNo ? `<div class="c">الرقم الضريبي: <span dir="ltr">${esc(st.taxNo)}</span></div>` : ''}<hr>
  <table style="width:100%"><tr><td>فاتورة رقم</td><td class="ltr"><b>${esc(s.no)}</b></td></tr><tr><td>التاريخ</td><td class="ltr">${fmtDT(s.ts)}</td></tr><tr><td>الكاشير</td><td>${esc(s.un || '')}</td></tr>${s.cn ? `<tr><td>العميل</td><td>${esc(s.cn)}</td></tr>` : ''}</table><hr>
  <table style="width:100%"><thead><tr><th style="text-align:right">الصنف</th><th>كمية</th><th style="text-align:left">إجمالي</th></tr></thead><tbody>${s.lines.map(l => `<tr><td style="padding-top:3px">${esc(l.name)}</td><td style="text-align:center">${fq(l.q)} ${esc(l.u)}</td><td class="ltr" style="text-align:left">${fmt(l.t)}</td></tr><tr><td colspan="3" style="font-size:.85em;color:#333">${fmt(l.p)} × ${fq(l.q)}${l.d ? ' - خصم ' + fmt(l.d) : ''}${l.w ? ' | ضمان ' + l.w + ' شهر' : ''}${l.sn ? ' | س/ن: ' + esc(l.sn) : ''}</td></tr>`).join('')}</tbody></table><hr>
  <table style="width:100%"><tr><td>المجموع</td><td class="ltr" style="text-align:left">${fmt(s.sub)}</td></tr>${s.disc ? `<tr><td>الخصم</td><td class="ltr" style="text-align:left">- ${fmt(s.disc)}</td></tr>` : ''}${s.tax && st.showTaxLine ? `<tr><td>منها ضريبة ${s.rate}%</td><td class="ltr" style="text-align:left">${fmt(s.tax)}</td></tr>` : ''}<tr class="tt"><td>الإجمالي</td><td class="ltr" style="text-align:left">${fmt(s.total)} ${esc(st.cur)}</td></tr>${pm.map(x => `<tr><td>${x[0]}</td><td class="ltr" style="text-align:left">${fmt(x[1])}</td></tr>`).join('')}${s.change ? `<tr><td>الباقي</td><td class="ltr" style="text-align:left">${fmt(s.change)}</td></tr>` : ''}${s.debt ? `<tr><td><b>آجل (متبقي)</b></td><td class="ltr" style="text-align:left"><b>${fmt(s.debt)}</b></td></tr><tr><td>رصيد العميل بعد الفاتورة</td><td class="ltr" style="text-align:left">${fmt((s.prevBal || 0) + s.debt)}</td></tr>` : ''}</table>
  ${s.note ? `<hr><div>ملاحظة: ${esc(s.note)}</div>` : ''}${wl.length ? `<hr><div class="c" style="font-size:.9em">الضمان يبدأ من تاريخ الفاتورة، واحتفظ بالفاتورة.</div>` : ''}${s.void ? '<hr><div class="c"><b>*** فاتورة ملغاة ***</b></div>' : ''}<hr>${st.footer ? `<div class="c">${esc(st.footer)}</div>` : ''}${st.showBarcodeOnReceipt ? `<div style="margin:6px auto 0;width:80%">${code39svg(s.no, 28)}</div><div class="c ltr" style="font-size:.8em" dir="ltr">${esc(s.no)}</div>` : ''}</div>`;
}
function a4HTML(s) {
  const st = S();
  return `<div class="a4"><div class="hd"><div style="display:flex;gap:12px;align-items:center">${st.logo ? `<img src="${esc(st.logo)}" style="max-height:70px;max-width:130px">` : ''}<div><b style="font-size:22px">${esc(st.name)}</b><div>${esc(st.header || '')}</div><div>${esc(st.address || '')}</div><div>${st.phone ? 'تليفون: <span dir="ltr">' + esc(st.phone) + '</span>' : ''} ${st.taxNo ? ' | الرقم الضريبي: ' + esc(st.taxNo) : ''}</div></div></div><div style="text-align:left"><b style="font-size:20px">فاتورة بيع</b><div>رقم: <b dir="ltr">${esc(s.no)}</b></div><div>التاريخ: ${fmtDT(s.ts)}</div>${s.void ? '<div><b>ملغاة</b></div>' : ''}</div></div>
  <table class="tb" style="margin-top:8px"><tr><td>العميل: <b>${esc(s.cn || 'عميل نقدي')}</b></td><td>تليفون: <span dir="ltr">${esc(s.cp || '')}</span></td><td>الكاشير: ${esc(s.un || '')}</td></tr></table>
  <table class="it" style="width:100%"><thead><tr><th>#</th><th>الصنف</th><th>الوحدة</th><th>الكمية</th><th>السعر</th><th>الخصم</th><th>الإجمالي</th><th>الضمان</th></tr></thead><tbody>${s.lines.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.name)}${l.sn ? '<br><small>س/ن: ' + esc(l.sn) + '</small>' : ''}</td><td>${esc(l.u)}</td><td>${fq(l.q)}</td><td dir="ltr">${fmt(l.p)}</td><td dir="ltr">${l.d ? fmt(l.d) : ''}</td><td dir="ltr">${fmt(l.t)}</td><td>${l.w ? l.w + ' شهر' : ''}</td></tr>`).join('')}</tbody></table>
  <table class="tb" style="width:50%;margin-right:auto;margin-left:0"><tr><td>المجموع</td><td dir="ltr">${fmt(s.sub)}</td></tr>${s.disc ? `<tr><td>الخصم</td><td dir="ltr">- ${fmt(s.disc)}</td></tr>` : ''}${s.tax ? `<tr><td>منها ضريبة ${s.rate}%</td><td dir="ltr">${fmt(s.tax)}</td></tr>` : ''}<tr><td><b>الإجمالي</b></td><td dir="ltr"><b>${fmt(s.total)} ${esc(st.cur)}</b></td></tr><tr><td>المدفوع</td><td dir="ltr">${fmt(s.pay.cash + s.pay.card + s.pay.wallet)}</td></tr>${s.debt ? `<tr><td><b>المتبقي (آجل)</b></td><td dir="ltr"><b>${fmt(s.debt)}</b></td></tr>` : ''}</table>
  ${s.note ? `<p>ملاحظة: ${esc(s.note)}</p>` : ''}<p style="margin-top:20px">${esc(st.footer || '')}</p><div style="display:flex;justify-content:space-between;margin-top:30px"><div>توقيع المستلم: ........................</div><div>توقيع البائع: ........................</div></div></div>`;
}
function statementHTML(c, rows) {
  const st = S(); let bal = 0;
  return `<div class="a4"><div class="hd"><div><b style="font-size:20px">${esc(st.name)}</b><div>${esc(st.phone || '')}</div></div><div style="text-align:left"><b style="font-size:18px">كشف حساب عميل</b><div>${fmtDT(Date.now())}</div></div></div><p>العميل: <b>${esc(c.name)}</b> ${esc(c.phone || '')}</p>
  <table class="it" style="width:100%"><thead><tr><th>التاريخ</th><th>البيان</th><th>عليه</th><th>له</th><th>الرصيد</th></tr></thead><tbody>${rows.map(l => { bal = r2(bal + l.amt); return `<tr><td>${fmtDT(l.ts)}</td><td>${esc(l.note || '')}</td><td dir="ltr">${l.amt > 0 ? fmt(l.amt) : ''}</td><td dir="ltr">${l.amt < 0 ? fmt(-l.amt) : ''}</td><td dir="ltr">${fmt(bal)}</td></tr>`; }).join('')}</tbody></table><p><b>الرصيد المستحق: ${fmt(bal)} ${esc(st.cur)}</b></p></div>`;
}
function payReceiptHTML(c, e) {
  const st = S();
  return `<div class="rc ${S().paper === '58' ? 'w58' : 'w80'}"><div class="c"><b style="font-size:1.3em">${esc(st.name)}</b></div><div class="c">إيصال استلام نقدية</div><hr><table style="width:100%"><tr><td>العميل</td><td>${esc(c.name)}</td></tr><tr><td>التاريخ</td><td class="ltr">${fmtDT(e.ts)}</td></tr><tr><td>المبلغ</td><td class="ltr"><b>${fmt(-e.amt)} ${esc(st.cur)}</b></td></tr><tr><td>الطريقة</td><td>${PM_NAMES[e.method] || ''}</td></tr><tr><td>الرصيد المتبقي</td><td class="ltr">${fmt(custBal(c.id))}</td></tr></table><hr><div class="c">${esc(st.footer || '')}</div></div>`;
}

/* ====== الفواتير والضمان ====== */
const Sales = {
  tab: 'inv', q: '', from: '', to: '',
  render(el) {
    if (!this.from) { this.from = this.to = isoDay(Date.now()); }
    el.innerHTML = `<h2>الفواتير والضمان</h2><div class="tabs"><button data-act="sTabS" data-t="inv" class="${this.tab === 'inv' ? 'on' : ''}">سجل الفواتير</button><button data-act="sTabS" data-t="war" class="${this.tab === 'war' ? 'on' : ''}">الضمان</button></div>
    <div class="flex"><input id="sq" type="text" placeholder="${this.tab === 'inv' ? 'رقم الفاتورة / العميل / تليفون / صنف' : 'العميل / تليفون / صنف / رقم تسلسلي / رقم فاتورة'}" class="grow" style="max-width:380px" value="${esc(this.q)}">
    ${this.tab === 'inv' ? `<label style="margin:0">من</label><input id="sfrom" type="date" value="${this.from}" style="width:auto"><label style="margin:0">إلى</label><input id="sto" type="date" value="${this.to}" style="width:auto"><button class="btn ghost small" data-act="sAll">كل الفترة</button>` : '<label style="margin:0;display:flex;gap:6px;align-items:center;font-weight:500"><input type="checkbox" id="swa" style="width:auto"> السارية فقط</label>'}</div><div id="sbodyS" class="mt"></div>`;
    $('#sq').oninput = e => { this.q = e.target.value; this.draw(); };
    if (this.tab === 'inv') { $('#sfrom').onchange = e => { this.from = e.target.value; this.draw(); }; $('#sto').onchange = e => { this.to = e.target.value; this.draw(); }; } else $('#swa').onchange = () => this.draw();
    this.draw(); const q = $('#sq'); q.focus();
  },
  onData() { this.draw(); },
  visible() { let l = Store.list('sales'); if (!can('salesAll')) l = l.filter(s => s.uid === CUR_USER.id); return l; },
  draw() {
    const b = $('#sbodyS'); if (!b) return;
    if (this.tab === 'war') { b.innerHTML = this.warHTML(); return; }
    let l = this.visible(); const f = this.from ? new Date(this.from + 'T00:00:00').getTime() : 0, t = this.to ? new Date(this.to + 'T23:59:59.999').getTime() : Infinity;
    l = l.filter(s => s.ts >= f && s.ts <= t);
    if (this.q.trim()) { const q = this.q.trim(); l = l.filter(s => matchQ(s.no + ' ' + (s.cn || '') + ' ' + (s.cp || '') + ' ' + s.lines.map(x => x.name).join(' '), q)); }
    l.sort((a, b2) => b2.ts - a.ts); const live = l.filter(s => !s.void); const tot = live.reduce((a, s) => a + s.total, 0);
    b.innerHTML = `<div class="stats"><div class="stat"><b>${live.length}</b><span>عدد الفواتير</span></div><div class="stat ok"><b>${money(tot)}</b><span>إجمالي المبيعات</span></div></div><div class="tablewrap"><table><thead><tr><th>الرقم</th><th>الوقت</th><th>العميل</th><th>الكاشير</th><th class="n">الإجمالي</th><th>الدفع</th><th class="n">آجل</th><th></th></tr></thead><tbody>${l.slice(0, 300).map(s => `<tr ${s.void ? 'style="opacity:.55;text-decoration:line-through"' : ''}><td dir="ltr">${esc(s.no)}</td><td>${fmtDT(s.ts)}</td><td>${esc(s.cn || 'نقدي')}</td><td>${esc(s.un || '')}</td><td class="n"><b>${fmt(s.total)}</b></td><td>${[s.pay.cash ? 'نقدي' : '', s.pay.card ? 'بطاقة' : '', s.pay.wallet ? 'محفظة' : ''].filter(Boolean).join(' + ')}</td><td class="n ${s.debt ? 'danger-t' : ''}">${s.debt ? fmt(s.debt) : ''}</td><td>${s.void ? '<span class="tag danger">ملغاة</span>' : ''} <button class="btn small ghost" data-act="sView" data-id="${s.id}">عرض / طباعة</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">مفيش فواتير في الفترة دي</td></tr>'}</tbody></table></div>`;
  },
  addMonths(ts, m) { const d = new Date(ts); const day = d.getDate(); d.setMonth(d.getMonth() + m); if (d.getDate() < day) d.setDate(0); return d.getTime(); },
  warHTML() {
    const rows = []; const now = Date.now();
    this.visible().filter(s => !s.void).forEach(s => s.lines.forEach(l => { if (l.w > 0) rows.push({ s, l, exp: this.addMonths(s.ts, l.w) }); }));
    let l = rows; if (this.q.trim()) l = l.filter(r => matchQ(r.l.name + ' ' + (r.s.cn || '') + ' ' + (r.s.cp || '') + ' ' + (r.l.sn || '') + ' ' + r.s.no, this.q)); const act = $('#swa') && $('#swa').checked; if (act) l = l.filter(r => r.exp >= now);
    l.sort((a, b) => b.s.ts - a.s.ts);
    return `<div class="tablewrap"><table><thead><tr><th>الصنف</th><th>الرقم التسلسلي</th><th>العميل</th><th>التليفون</th><th>الفاتورة</th><th>تاريخ البيع</th><th>ينتهي</th><th>الحالة</th></tr></thead><tbody>${l.slice(0, 300).map(r => { const left = Math.ceil((r.exp - now) / 86400000); return `<tr><td>${esc(r.l.name)}</td><td dir="ltr">${esc(r.l.sn || '')}</td><td>${esc(r.s.cn || 'نقدي')}</td><td dir="ltr">${esc(r.s.cp || '')}</td><td dir="ltr">${esc(r.s.no)}</td><td>${fmtDate(r.s.ts)}</td><td>${fmtDate(r.exp)}</td><td><span class="tag ${left < 0 ? 'danger' : left < 30 ? 'warn' : 'ok'}">${left < 0 ? 'منتهي' : 'ساري (باقي ' + left + ' يوم)'}</span></td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">مفيش أصناف بضمان</td></tr>'}</tbody></table></div>`;
  },
  showReceipt(s) {
    const paper = S().paper;
    UI.preview(paper === 'A4' ? a4HTML(s) : receiptHTML(s, paper), paper, 'فاتورة ' + s.no, [
      { t: paper === 'A4' ? 'إيصال 80مم' : 'فاتورة A4', cls: 'ghost', fn() { const other = paper === 'A4' ? '80' : 'A4'; UI.preview(other === 'A4' ? a4HTML(s) : receiptHTML(s, other), other, 'فاتورة ' + s.no); return false; } },
      { t: 'إيصال 58مم', cls: 'ghost', fn() { UI.preview(receiptHTML(s, '58'), '58', 'فاتورة ' + s.no); return false; } }
    ].concat(can('void') && !s.void ? [{ t: 'إلغاء الفاتورة', cls: 'danger', async fn(m) { m.close(); Sales.voidSale(s); return false; } }] : []));
  },
  async voidSale(s) {
    const m = UI.modal({ title: 'إلغاء الفاتورة ' + s.no, body: `<p>هيتم إرجاع الكميات للمخزن${s.debt ? ' وإلغاء المديونية على العميل' : ''}. الفاتورة هتفضل ظاهرة كـ "ملغاة".</p>${fld('سبب الإلغاء', '<input id="vr" type="text" autofocus>')}`, buttons: [{ t: 'تأكيد الإلغاء', cls: 'danger', async fn() { await Sales.doVoid(s, $('#vr', m.el).value.trim()); } }, { t: 'رجوع', cls: 'ghost' }] });
  },
  async doVoid(s, reason) {
    const cur = Store.get('sales', s.id); if (!cur || cur.void) { UI.toast('الفاتورة ملغاة بالفعل', 'err'); return; }
    const now = Date.now(); const ops = [{ coll: 'sales', d: Object.assign({}, cur, { void: 1, voidTs: now, voidBy: CUR_USER.name, voidReason: reason }) }];
    cur.lines.forEach(l => ops.push({ coll: 'moves', d: { id: uid(), pid: l.pid, q: r3(l.q * l.f), type: 'void', ref: cur.id, ts: now } }));
    if (cur.debt > 0) ops.push({ coll: 'ledger', d: { id: uid(), cid: cur.cid, ts: now, type: 'void', amt: -cur.debt, ref: cur.id, note: 'إلغاء فاتورة ' + cur.no, uid: CUR_USER.id } });
    Store.list('plans').filter(p => p.sale === cur.id).forEach(p => ops.push({ coll: 'plans', d: p, del: 1 }));
    ops.push(logOp('void', 'إلغاء فاتورة ' + cur.no + (reason ? ' - ' + reason : ''))); await Store.write(ops); UI.toast('تم إلغاء الفاتورة', 'ok'); this.draw();
  }
};
App.views.sales = Sales;
Object.assign(ACT, {
  sTabS(a) { Sales.tab = a.dataset.t; Sales.q = ''; Sales.render($('#view')); },
  sAll() { Sales.from = ''; Sales.to = ''; $('#sfrom').value = ''; $('#sto').value = ''; Sales.draw(); },
  sView(a) { Sales.showReceipt(Store.get('sales', a.dataset.id)); }
});

/* ====== الخزنة والمصروفات ====== */
const CASH_T = { open: ['رصيد افتتاح', 1], in: ['إيداع', 1], expense: ['مصروف', -1], withdraw: ['سحب', -1] };
function cashFlow(f, t) {
  const sales = Store.list('sales').filter(s => !s.void && s.ts >= f && s.ts <= t);
  const cashSales = sales.reduce((a, s) => a + s.pay.cash, 0);
  const coll = Store.list('ledger').filter(l => l.type === 'pay' && l.ts >= f && l.ts <= t); const collCash = coll.filter(l => l.method === 'cash').reduce((a, l) => a - l.amt, 0);
  const supCash = Store.list('sledger').filter(l => l.method === 'cash' && l.ts >= f && l.ts <= t).reduce((a, l) => a - l.amt, 0);
  const cash = Store.list('cash').filter(c => c.ts >= f && c.ts <= t);
  const sum = k => cash.filter(c => c.type === k).reduce((a, c) => a + c.amt, 0);
  const o = { cashSales, collCash, supCash, open: sum('open'), dep: sum('in'), exp: sum('expense'), wd: sum('withdraw'), cashRows: cash,
    cardSales: sales.reduce((a, s) => a + s.pay.card, 0), walSales: sales.reduce((a, s) => a + s.pay.wallet, 0), collOther: coll.filter(l => l.method !== 'cash').reduce((a, l) => a - l.amt, 0) };
  o.expected = r2(o.open + o.dep + cashSales + collCash - supCash - o.exp - o.wd); return o;
}
const Drawer = {
  from: '', to: '',
  render(el) {
    if (!this.from) this.from = this.to = isoDay(Date.now());
    el.innerHTML = `<h2>الخزنة والمصروفات</h2><div class="flex"><label style="margin:0">من</label><input id="dfrom" type="date" value="${this.from}" style="width:auto"><label style="margin:0">إلى</label><input id="dto" type="date" value="${this.to}" style="width:auto"><span class="grow"></span>${Object.keys(CASH_T).map(k => `<button class="btn ${k === 'expense' ? 'warn' : 'ghost'}" data-act="cashAdd" data-t="${k}">+ ${CASH_T[k][0]}</button>`).join('')}</div><div id="dbody" class="mt"></div>`;
    $('#dfrom').onchange = e => { this.from = e.target.value; this.draw(); }; $('#dto').onchange = e => { this.to = e.target.value; this.draw(); }; this.draw();
  },
  onData() { this.draw(); },
  range() { return [new Date(this.from + 'T00:00:00').getTime(), new Date(this.to + 'T23:59:59.999').getTime()]; },
  draw() {
    const [f, t] = this.range(); const c = cashFlow(f, t);
    $('#dbody').innerHTML = `<div class="stats"><div class="stat ok"><b>${money(c.expected)}</b><span>المفروض يكون في الدرج (نقدي)</span></div><div class="stat"><b>${money(c.cashSales)}</b><span>مبيعات نقدية</span></div><div class="stat"><b>${money(c.collCash)}</b><span>تحصيل ديون نقدي</span></div><div class="stat warn"><b>${money(c.supCash)}</b><span>مدفوع لموردين نقدي</span></div><div class="stat warn"><b>${money(c.exp)}</b><span>مصروفات</span></div><div class="stat"><b>${money(c.wd)}</b><span>سحب</span></div></div>
    <div class="hint">المعادلة: افتتاح (${fmt(c.open)}) + إيداع (${fmt(c.dep)}) + مبيعات نقدية + تحصيل نقدي − سداد موردين − مصروفات − سحب. غير النقدي (بطاقة ${fmt(c.cardSales)} / محفظة ${fmt(c.walSales + c.collOther)}) لا يدخل الدرج.</div>
    <div class="tablewrap"><table><thead><tr><th>الوقت</th><th>النوع</th><th>البيان</th><th>بواسطة</th><th class="n">المبلغ</th></tr></thead><tbody>${c.cashRows.sort((a, b) => b.ts - a.ts).map(r => `<tr><td>${fmtDT(r.ts)}</td><td>${CASH_T[r.type][0]}</td><td>${esc(r.note || '')}</td><td>${esc(r.un || '')}</td><td class="n ${CASH_T[r.type][1] < 0 ? 'danger-t' : 'ok-t'}">${CASH_T[r.type][1] < 0 ? '-' : '+'}${fmt(r.amt)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">مفيش حركات يدوية في الفترة دي</td></tr>'}</tbody></table></div>`;
  }
};
App.views.drawer = Drawer;
ACT.cashAdd = a => {
  const k = a.dataset.t;
  const m = UI.modal({
    title: CASH_T[k][0], body: `<div class="row">${fld('المبلغ *', inp('ca_a', '', 'number', 'step="any" min="0" autofocus'))}${fld('البيان', inp('ca_n', '', 'text', k === 'expense' ? 'placeholder="كهرباء / إيجار / مواصلات..."' : ''))}</div>`,
    buttons: [{ t: 'حفظ', async fn() { const a2 = r2(num($('#ca_a', m.el).value)); if (a2 <= 0) { UI.toast('اكتب المبلغ', 'err'); return false; } await Store.write([{ coll: 'cash', d: { id: uid(), type: k, amt: a2, note: $('#ca_n', m.el).value.trim(), ts: Date.now(), uid: CUR_USER.id, un: CUR_USER.name } }, logOp('cash', CASH_T[k][0] + ' ' + fmt(a2))]); UI.toast('تم', 'ok'); Drawer.draw(); } }, { t: 'إلغاء', cls: 'ghost' }]
  });
};

/* ====== التقارير ====== */
const Reports = {
  preset: 'today', from: '', to: '',
  setPreset(p) {
    const now = Date.now(), d = new Date(); this.preset = p; const day = 86400000;
    if (p === 'today') { this.from = this.to = isoDay(now); } else if (p === 'yesterday') { this.from = this.to = isoDay(now - day); }
    else if (p === '7') { this.from = isoDay(now - 6 * day); this.to = isoDay(now); } else if (p === 'month') { this.from = isoDay(new Date(d.getFullYear(), d.getMonth(), 1).getTime()); this.to = isoDay(now); }
    else if (p === 'lastmonth') { this.from = isoDay(new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime()); this.to = isoDay(new Date(d.getFullYear(), d.getMonth(), 0).getTime()); }
  },
  render(el) {
    if (!this.from) this.setPreset('today');
    const P = [['today', 'اليوم'], ['yesterday', 'أمس'], ['7', 'آخر 7 أيام'], ['month', 'هذا الشهر'], ['lastmonth', 'الشهر الماضي']];
    el.innerHTML = `<h2>التقارير</h2><div class="tabs">${P.map(p => `<button data-act="rPre" data-p="${p[0]}" class="${this.preset === p[0] ? 'on' : ''}">${p[1]}</button>`).join('')}</div>
    <div class="flex"><label style="margin:0">من</label><input id="rfrom" type="date" value="${this.from}" style="width:auto"><label style="margin:0">إلى</label><input id="rto" type="date" value="${this.to}" style="width:auto"><span class="grow"></span><button class="btn ghost" data-act="rCsv">تصدير CSV</button><button class="btn" data-act="rPrint">طباعة التقرير</button></div><div id="rbody" class="mt"></div>`;
    $('#rfrom').onchange = e => { this.from = e.target.value; this.preset = ''; this.render($('#view')); }; $('#rto').onchange = e => { this.to = e.target.value; this.preset = ''; this.render($('#view')); };
    this.draw();
  },
  onData() { this.draw(); },
  calc() {
    const f = new Date(this.from + 'T00:00:00').getTime(), t = new Date(this.to + 'T23:59:59.999').getTime();
    const sales = Store.list('sales').filter(s => !s.void && s.ts >= f && s.ts <= t); const cf = cashFlow(f, t);
    const r = { f, t, n: sales.length, gross: 0, disc: 0, tax: 0, total: 0, cost: 0, debt: 0, cash: 0, card: 0, wal: 0, prods: {}, users: {}, days: {} };
    sales.forEach(s => {
      const cost = s.lines.reduce((a, l) => a + l.q * l.c, 0); const k = s.sub ? s.total / s.sub : 1;
      r.gross += s.sub; r.disc += s.disc + s.lines.reduce((a, l) => a + l.d, 0); r.tax += s.tax; r.total += s.total; r.cost += cost; r.debt += s.debt; r.cash += s.pay.cash; r.card += s.pay.card; r.wal += s.pay.wallet;
      s.lines.forEach(l => { const p = r.prods[l.pid] || (r.prods[l.pid] = { name: l.name, q: 0, rev: 0, prof: 0 }); p.q += l.q * l.f; p.rev += l.t * k; p.prof += l.t * k - l.q * l.c; });
      const u = r.users[s.un] || (r.users[s.un] = { n: 0, total: 0 }); u.n++; u.total += s.total;
      const dk = isoDay(s.ts); const d = r.days[dk] || (r.days[dk] = { n: 0, total: 0, profit: 0 }); d.n++; d.total += s.total; d.profit += s.total - s.tax - cost;
    });
    r.net = r2(r.total - r.tax); r.profit = r2(r.net - r.cost); r.exp = cf.exp; r.netProfit = r2(r.profit - cf.exp); r.cf = cf;
    r.collected = Store.list('ledger').filter(l => l.type === 'pay' && l.ts >= f && l.ts <= t).reduce((a, l) => a - l.amt, 0);
    return r;
  },
  draw() {
    if (!$('#rbody')) return; const r = this.calc(); this.last = r; const vc = can('viewCost');
    const best = Object.values(r.prods).sort((a, b) => b.q - a.q).slice(0, 15); const mx = Math.max(1, ...best.map(b => b.q));
    const days = Object.keys(r.days).sort();
    $('#rbody').innerHTML = `<div class="stats"><div class="stat ok"><b>${money(r.total)}</b><span>صافي المبيعات (${r.n} فاتورة)</span></div>${vc ? `<div class="stat ok"><b>${money(r.profit)}</b><span>إجمالي الربح</span></div><div class="stat ${r.netProfit >= 0 ? 'ok' : 'danger'}"><b>${money(r.netProfit)}</b><span>صافي الربح بعد المصروفات (${fmt(r.exp)})</span></div>` : ''}<div class="stat"><b>${money(r.n ? r.total / r.n : 0)}</b><span>متوسط الفاتورة</span></div><div class="stat warn"><b>${money(r.debt)}</b><span>مبيعات آجلة</span></div><div class="stat"><b>${money(r.collected)}</b><span>تحصيل ديون</span></div><div class="stat"><b>${money(r.discAll = r.disc)}</b><span>إجمالي الخصومات</span></div></div>
    <div class="row"><div class="card"><h3 style="margin-top:0">طرق الدفع</h3><table><tr><td>نقدي</td><td class="n">${fmt(r.cash)}</td></tr><tr><td>بطاقة</td><td class="n">${fmt(r.card)}</td></tr><tr><td>محفظة</td><td class="n">${fmt(r.wal)}</td></tr><tr><td>آجل</td><td class="n">${fmt(r.debt)}</td></tr></table></div>
    <div class="card"><h3 style="margin-top:0">الخزنة (نقدي)</h3><table><tr><td>المفروض في الدرج</td><td class="n"><b>${fmt(r.cf.expected)}</b></td></tr><tr><td>مبيعات نقدية</td><td class="n">${fmt(r.cf.cashSales)}</td></tr><tr><td>تحصيل نقدي</td><td class="n">${fmt(r.cf.collCash)}</td></tr><tr><td>سداد موردين نقدي</td><td class="n">- ${fmt(r.cf.supCash)}</td></tr><tr><td>مصروفات وسحب</td><td class="n">- ${fmt(r.cf.exp + r.cf.wd)}</td></tr></table></div>
    <div class="card"><h3 style="margin-top:0">حسب الكاشير</h3><table>${Object.keys(r.users).map(u => `<tr><td>${esc(u)}</td><td class="n">${r.users[u].n} فاتورة</td><td class="n">${fmt(r.users[u].total)}</td></tr>`).join('') || '<tr><td class="muted">لا يوجد</td></tr>'}</table></div></div>
    <h3>الأكثر مبيعاً</h3><div class="tablewrap"><table><thead><tr><th>الصنف</th><th class="n">الكمية (وحدة أساسية)</th><th class="n">المبيعات</th>${vc ? '<th class="n">الربح</th>' : ''}<th style="width:25%"></th></tr></thead><tbody>${best.map(b => `<tr><td>${esc(b.name)}</td><td class="n">${fq(b.q)}</td><td class="n">${fmt(b.rev)}</td>${vc ? `<td class="n">${fmt(b.prof)}</td>` : ''}<td><div class="bars"><div class="bar"><i style="width:${Math.round(b.q / mx * 100)}%"></i></div></div></td></tr>`).join('') || '<tr><td colspan="5" class="empty">مفيش مبيعات في الفترة دي</td></tr>'}</tbody></table></div>
    ${days.length > 1 ? `<h3>يوم بيوم</h3><div class="tablewrap"><table><thead><tr><th>اليوم</th><th class="n">الفواتير</th><th class="n">المبيعات</th>${vc ? '<th class="n">الربح</th>' : ''}</tr></thead><tbody>${days.map(d => `<tr><td>${d.split('-').reverse().join('/')}</td><td class="n">${r.days[d].n}</td><td class="n">${fmt(r.days[d].total)}</td>${vc ? `<td class="n">${fmt(r.days[d].profit)}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : ''}
    <h3>أصناف مخزونها منخفض</h3>${this.lowHTML()}`;
  },
  lowHTML() { const l = Store.list('products').filter(p => p.active !== false && stockOf(p.id) <= (p.min != null ? p.min : S().lowDefault)).sort((a, b) => stockOf(a.id) - stockOf(b.id)).slice(0, 40); return `<div class="tablewrap"><table><thead><tr><th>الصنف</th><th class="n">المتاح</th><th class="n">حد التنبيه</th></tr></thead><tbody>${l.map(p => `<tr><td>${esc(p.name)} ${esc(p.size || '')}</td><td class="n ${stockOf(p.id) <= 0 ? 'danger-t' : 'warn-t'}">${fq(stockOf(p.id))}</td><td class="n">${p.min != null ? p.min : S().lowDefault}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">كل الأصناف مخزونها كويس</td></tr>'}</tbody></table></div>`; }
};
App.views.reports = Reports;
Object.assign(ACT, {
  rPre(a) { Reports.setPreset(a.dataset.p); Reports.render($('#view')); },
  rPrint() { const body = $('#rbody').innerHTML; UI.printHTML(`<div class="a4"><div class="hd"><b style="font-size:20px">${esc(S().name)}</b><div>تقرير من ${Reports.from.split('-').reverse().join('/')} إلى ${Reports.to.split('-').reverse().join('/')}</div></div>${body}</div>`, 'A4'); },
  rCsv() {
    const r = Reports.last || Reports.calc(); const rows = [['البند', 'القيمة'], ['عدد الفواتير', r.n], ['صافي المبيعات', r2(r.total)], ['الخصومات', r2(r.disc)], ['مبيعات آجلة', r2(r.debt)], ['نقدي', r2(r.cash)], ['بطاقة', r2(r.card)], ['محفظة', r2(r.wal)], ['تحصيل ديون', r2(r.collected)]];
    if (can('viewCost')) rows.push(['إجمالي الربح', r.profit], ['المصروفات', r2(r.exp)], ['صافي الربح', r.netProfit]); rows.push([], ['الصنف', 'الكمية', 'المبيعات', can('viewCost') ? 'الربح' : '']);
    Object.values(r.prods).sort((a, b) => b.q - a.q).forEach(p => rows.push([p.name, r3(p.q), r2(p.rev), can('viewCost') ? r2(p.prof) : ''])); UI.csv(rows, 'report-' + Reports.from + '_' + Reports.to + '.csv');
  }
});
