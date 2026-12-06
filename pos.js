'use strict';
/* ====== نقطة البيع ====== */
const POS = {
  cart: null, q: '', cat: '', results: [],
  /* على الموبايل مبنفتحش الكيبورد تلقائياً عشان ما يغطيش الشاشة */
  coarse: !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches),
  focusQ() { const q = $('#posq'); if (q && !this.coarse) q.focus(); },
  newCart() { return { lines: [], cid: '', lvl: 'r', dv: 0, dt: 'a', note: '' }; },
  load() { try { const c = JSON.parse(localStorage.getItem('pos-cart') || 'null'); if (c && Array.isArray(c.lines)) return c; } catch (e) { } return this.newCart(); },
  save() { try { localStorage.setItem('pos-cart', JSON.stringify(this.cart)); } catch (e) { } },
  baseUnit(p) { return p.unit || 'قطعة'; },
  unitPrice(p, unit, lvl) {
    const r = p.price || 0, w = p.price2 || r;
    if (!unit) return lvl === 'w' ? w : r;
    return lvl === 'w' ? (unit.pw || w * unit.f) : (unit.pr || r * unit.f);
  },
  lineAmt(l) { const g = r2(l.q * l.p); const d = l.dt === 'p' ? r2(g * Math.min(100, l.dv || 0) / 100) : Math.min(g, l.dv || 0); return { g, d: r2(d), t: r2(g - d) }; },
  totals() {
    const c = this.cart; let sub = 0; c.lines.forEach(l => { sub += this.lineAmt(l).t; }); sub = r2(sub);
    const disc = c.dt === 'p' ? r2(sub * Math.min(100, c.dv || 0) / 100) : Math.min(sub, c.dv || 0);
    const total = r2(sub - disc); const rate = S().taxRate || 0; const tax = rate ? r2(total * rate / (100 + rate)) : 0;
    return { sub, disc: r2(disc), total, tax, items: r3(c.lines.reduce((a, l) => a + l.q, 0)) };
  },
  qtyBase(pid, exceptKey) { return this.cart.lines.filter(l => l.pid === pid && l.key !== exceptKey).reduce((a, l) => a + l.q * l.f, 0); },
  add(p, unit, qty) {
    qty = qty || 1; const f = unit ? unit.f : 1; const s = S();
    if (!s.negStock && stockOf(p.id) - this.qtyBase(p.id) - qty * f < 0) { UI.toast('الكمية المتاحة في المخزن مش كفاية: ' + fq(stockOf(p.id)), 'err'); return; }
    const uname = unit ? unit.name : this.baseUnit(p); const lvl = this.cart.lvl;
    let l = this.cart.lines.find(x => x.pid === p.id && x.u === uname && x.pl === lvl);
    if (l) l.q = r3(l.q + qty);
    else { l = { key: uid(), pid: p.id, name: p.name + (p.size ? ' ' + p.size : ''), bc: p.bc || '', u: uname, f, q: qty, pl: lvl, p: this.unitPrice(p, unit, lvl), c: r2((p.cost || 0) * f), dv: 0, dt: 'a', w: p.warranty || 0, sn: '' }; this.cart.lines.push(l); }
    this.save(); this.renderCart(); this.flash(l.key);
    const warnLow = stockOf(p.id) - this.qtyBase(p.id) <= 0; if (warnLow) UI.toast('تنبيه: ' + p.name + ' مخزونه خلص أو هيبقى بالسالب', 'err');
  },
  flash(key) { const el = $('[data-line="' + key + '"]'); if (el) { el.scrollIntoView({ block: 'nearest' }); el.style.background = '#eff6ff'; setTimeout(() => { el.style.background = ''; }, 500); } },
  render(el) {
    this.cart = this.cart || this.load();
    el.innerHTML = `<div class="pos"><div class="pos-l"><div class="pos-search"><input id="posq" type="text" placeholder="ابحث بالاسم أو الماركة أو المقاس أو امسح الباركود... (F2)" autocomplete="off" enterkeyhint="search"><button class="btn ghost" data-act="posClear" title="مسح البحث">مسح</button></div><div class="chips" id="poschips"></div><div class="grid" id="posgrid"></div></div>
    <div class="cart" id="poscart"><div class="cart-h"><div class="flex grow"><button class="btn ghost small grow" data-act="posCust" id="custBtn">عميل: نقدي</button><select id="lvlSel" title="مستوى السعر" style="width:auto"><option value="r">قطاعي</option><option value="w">جملة</option></select></div><button class="cart-x" data-act="posCartClose" title="إغلاق الفاتورة">&times;</button></div>
    <div class="cart-l" id="cartl"></div>
    <div class="cart-f"><div id="cartsum"></div><div class="btns"><button class="btn ghost small" data-act="posDisc">خصم</button><button class="btn ghost small" data-act="posHold">تعليق</button><button class="btn ghost small" data-act="posHeld" id="heldBtn">المعلّقة</button><button class="btn ghost small" data-act="posNote">ملاحظة</button><button class="btn danger small" data-act="posCancel" style="grid-column:span 2">إلغاء الفاتورة</button></div><button class="btn ok big" style="width:100%" data-act="posPay" id="payBtn">الدفع (F9)</button></div></div><div class="cart-back" data-act="posCartClose"></div><div class="cartbar" data-act="posCartOpen"><span class="cb-n"><b id="cbarN">0</b> صنف</span><span class="cb-t" id="cbarT">0</span><span class="cb-go">عرض الفاتورة &lsaquo;</span></div></div>`;
    const q = $('#posq'); q.value = this.q;
    q.oninput = () => { this.q = q.value; this.renderGrid(); };
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); this.enter(); } };
    $('#lvlSel').value = this.cart.lvl; $('#lvlSel').onchange = e => this.setLevel(e.target.value);
    this.renderChips(); this.renderGrid(); this.renderCart(); this.focusQ();
  },
  onData() { if (App.cur === 'pos') { this.renderChips(); this.renderGrid(); this.renderCart(); } },
  setLevel(lvl) {
    this.cart.lvl = lvl;
    this.cart.lines.forEach(l => { const p = Store.get('products', l.pid); if (!p) return; const unit = (p.units || []).find(u => u.name === l.u); l.pl = lvl; l.p = this.unitPrice(p, unit, lvl); });
    this.save(); const s = $('#lvlSel'); if (s) s.value = lvl; this.renderCart();
  },
  renderChips() {
    const cats = Store.list('categories').sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    $('#poschips').innerHTML = `<button data-act="posCat" data-id="" class="${!this.cat ? 'on' : ''}">الكل</button>` + cats.map(c => `<button data-act="posCat" data-id="${c.id}" class="${this.cat === c.id ? 'on' : ''}">${esc(c.name)}</button>`).join('');
  },
  renderGrid() {
    let list = Store.list('products').filter(p => p.active !== false);
    if (this.cat) list = list.filter(p => p.cat === this.cat);
    list = searchProducts(this.q, list); list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    this.results = list; const lvl = this.cart.lvl;
    const show = list.slice(0, 80);
    $('#posgrid').innerHTML = show.length ? show.map(p => {
      const st = stockOf(p.id), low = st <= (p.min != null ? p.min : S().lowDefault);
      return `<button class="pcard ${st <= 0 ? 'out' : low ? 'low' : ''}" data-act="posAdd" data-id="${p.id}"><span class="nm">${esc(p.name)}${p.size ? ' <small class="muted">' + esc(p.size) + '</small>' : ''}</span>${p.brand ? `<span class="br">${esc(p.brand)}</span>` : ''}<span class="pr">${fmt(this.unitPrice(p, null, lvl))}</span><span class="st">${st <= 0 ? 'خلص' : 'متاح: ' + fq(st) + ' ' + esc(this.baseUnit(p))}</span></button>`;
    }).join('') + (list.length > 80 ? `<div class="empty" style="grid-column:1/-1">و ${list.length - 80} منتج كمان، اكتب في البحث لتضييق النتائج</div>` : '') : `<div class="empty" style="grid-column:1/-1">${Store.list('products').length ? 'مفيش نتائج' : 'مفيش منتجات لسه. ضيف منتجات من شاشة المنتجات.'}</div>`;
  },
  enter() {
    const q = this.q.trim(); if (!q) return;
    const hit = findByBarcode(q);
    if (hit) { this.add(hit.p, hit.unit, 1); this.q = ''; $('#posq').value = ''; this.renderGrid(); return; }
    if (this.results.length === 1 || (this.results.length && this.results[0].bc !== q && !/^\d{6,}$/.test(q))) { this.add(this.results[0], null, 1); this.q = ''; $('#posq').value = ''; this.renderGrid(); return; }
    if (/^[\w\-]{5,}$/.test(q) && !this.results.length) {
      if (can('products')) { UI.toast('الباركود ده مش مسجل، ضيف المنتج', 'err'); Catalog.productForm(null, { bc: q }, p => { this.add(p, null, 1); }); }
      else UI.toast('الباركود ده مش مسجل في المنتجات', 'err');
      this.q = ''; $('#posq').value = '';
    }
  },
  renderCart() {
    if (App.cur !== 'pos') return;
    const c = this.cart, L = $('#cartl'); if (!L) return;
    const cu = c.cid ? Store.get('customers', c.cid) : null;
    $('#custBtn').textContent = cu ? 'عميل: ' + cu.name + (custBal(cu.id) > 0 ? ' (عليه ' + fmt(custBal(cu.id)) + ')' : '') : 'عميل: نقدي (اضغط للاختيار)';
    const pf = can('price'), df = can('discount');
    L.innerHTML = c.lines.length ? c.lines.map(l => {
      const a = this.lineAmt(l); const p = Store.get('products', l.pid);
      const units = p ? [{ name: this.baseUnit(p), f: 1 }].concat((p.units || []).filter(u => u.name)) : [{ name: l.u, f: l.f }];
      return `<div class="cline" data-line="${l.key}"><div class="t">${esc(l.name)}${l.w ? ` <span class="tag ok">ضمان ${l.w} شهر</span>` : ''}</div><div class="tot">${fmt(a.t)}</div>
      <div class="ctl"><button class="qbtn" data-act="lQ" data-k="${l.key}" data-d="-1">−</button><input type="number" step="any" min="0" value="${l.q}" data-in="lq" data-k="${l.key}" inputmode="decimal"><button class="qbtn" data-act="lQ" data-k="${l.key}" data-d="1">+</button>
      <select data-in="lu" data-k="${l.key}" title="الوحدة">${units.map(u => `<option ${u.name === l.u ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
      <span class="muted">×</span><input type="number" step="any" value="${l.p}" data-in="lp" data-k="${l.key}" ${pf ? '' : 'disabled'} title="سعر الوحدة" style="width:80px">
      <select data-in="ll" data-k="${l.key}" title="قطاعي/جملة"><option value="r" ${l.pl === 'r' ? 'selected' : ''}>قطاعي</option><option value="w" ${l.pl === 'w' ? 'selected' : ''}>جملة</option></select>
      ${a.d ? `<span class="tag warn">خصم ${fmt(a.d)}</span>` : ''}${df ? `<button class="qbtn" data-act="lDisc" data-k="${l.key}" title="خصم على البند">%</button>` : ''}${l.w ? `<button class="qbtn" data-act="lSn" data-k="${l.key}" title="رقم تسلسلي">#</button>` : ''}
      <button class="rm" data-act="lRm" data-k="${l.key}" title="حذف">&times;</button></div></div>`;
    }).join('') : '<div class="empty">الفاتورة فاضية. اختار منتج أو امسح باركود.</div>';
    const t = this.totals();
    $('#cartsum').innerHTML = `<div class="sumr"><span>عدد البنود</span><b>${fq(t.items)}</b></div><div class="sumr"><span>المجموع</span><b>${fmt(t.sub)}</b></div>${t.disc ? `<div class="sumr"><span>خصم</span><b>- ${fmt(t.disc)}</b></div>` : ''}${t.tax && S().showTaxLine ? `<div class="sumr muted"><span>منها ضريبة ${S().taxRate}%</span><span>${fmt(t.tax)}</span></div>` : ''}<div class="sumr tot"><span>الإجمالي</span><span>${money(t.total)}</span></div>`;
    $('#payBtn').disabled = !c.lines.length;
    const held = Store.list('held').length; $('#heldBtn').textContent = 'المعلّقة' + (held ? ' (' + held + ')' : '');
    const cbN = $('#cbarN'), cbT = $('#cbarT'); if (cbN) cbN.textContent = c.lines.length; if (cbT) cbT.textContent = money(t.total);
  },
  line(k) { return this.cart.lines.find(l => l.key === k); },
  changeUnit(l, uname) {
    const p = Store.get('products', l.pid); if (!p) return;
    const unit = (p.units || []).find(u => u.name === uname); l.u = uname; l.f = unit ? unit.f : 1; l.p = this.unitPrice(p, unit, l.pl); l.c = r2((p.cost || 0) * l.f);
  },
  async pay() {
    const t = this.totals(); const c = this.cart; if (!c.lines.length) return;
    if (c.lines.some(l => !(l.q > 0))) { UI.toast('في بند كميته صفر', 'err'); return; }
    const cu = c.cid ? Store.get('customers', c.cid) : null;
    const m = UI.modal({
      title: 'الدفع', noFocus: true, body: `<div class="paybig" id="pyTot">${money(t.total)}</div>
      <div class="paybtns"><button class="btn ghost" data-pm="cash">نقدي بالكامل</button><button class="btn ghost" data-pm="card">بطاقة</button><button class="btn ghost" data-pm="wallet">محفظة</button><button class="btn ghost" data-pm="credit">آجل</button></div>
      <div class="row row3">${fld('نقدي (المستلم)', '<input id="pyCash" type="number" step="any" min="0" inputmode="decimal">')}${fld('بطاقة', '<input id="pyCard" type="number" step="any" min="0" inputmode="decimal">')}${fld('محفظة إلكترونية', '<input id="pyWal" type="number" step="any" min="0" inputmode="decimal">')}</div>
      <div class="flex mt" id="pyQuick">${[20, 50, 100, 200, 500].map(v => `<button class="btn ghost small" data-q="${v}">${v}</button>`).join('')}</div>
      <div class="stats mt" style="margin-bottom:0"><div class="stat ok"><b id="pyChg">0</b><span>الباقي للعميل</span></div><div class="stat danger"><b id="pyDebt">0</b><span>متبقي على العميل (آجل)</span></div></div>
      <div id="pyCust" class="hint" style="display:none"></div>
      <div id="pyPlan" style="display:none" class="card mt"><label style="display:flex;gap:8px;align-items:center;margin:0"><input type="checkbox" id="pyInst" style="width:auto"> تقسيط المبلغ المتبقي</label>
      <div id="pyInstF" class="row" style="display:none">${fld('عدد الأقساط', '<input id="pyN" type="number" min="2" max="60" value="3">')}${fld('أول قسط', '<input id="pyFirst" type="date">')}${fld('كل', '<select id="pyInt"><option value="m">شهر</option><option value="w">أسبوع</option><option value="15">15 يوم</option></select>')}</div><div id="pyPrev" class="muted" style="font-size:13px"></div></div>`,
      buttons: [{ t: 'تأكيد وحفظ الفاتورة (Enter)', cls: 'ok', id: 'pyOk', async fn(mm, btn) { return await doPay(mm, btn); } }, { t: 'رجوع', cls: 'ghost' }]
    });
    const g = id => $('#' + id, m.el); const val = id => Math.max(0, num(g(id).value));
    const nextMonth = new Date(); nextMonth.setMonth(nextMonth.getMonth() + 1); g('pyFirst').value = isoDay(nextMonth.getTime());
    const calc = () => {
      const card = val('pyCard'), wal = val('pyWal'), cash = val('pyCash'); const cashDue = Math.max(0, r2(t.total - card - wal));
      const applied = Math.min(cash, cashDue), chg = r2(Math.max(0, cash - cashDue)), debt = r2(Math.max(0, cashDue - cash));
      const over = card + wal > t.total + 0.001;
      g('pyChg').textContent = fmt(chg); g('pyDebt').textContent = fmt(debt);
      const cb = g('pyCust'); cb.style.display = debt > 0 ? 'block' : 'none';
      if (debt > 0) {
        if (!cu) { cb.innerHTML = 'لازم تختار عميل عشان تبيع بالآجل. <button class="btn small" data-pick>اختيار عميل</button>'; }
        else { const nb = custBal(cu.id) + debt; cb.innerHTML = `العميل: <b>${esc(cu.name)}</b> | رصيده الحالي ${fmt(custBal(cu.id))} ← بعد الفاتورة ${fmt(nb)}${cu.limit && nb > cu.limit ? ` <span class="danger-t">(تجاوز حد الائتمان ${fmt(cu.limit)})</span>` : ''}`; }
      }
      g('pyPlan').style.display = debt > 0 && cu ? 'block' : 'none';
      g('pyInstF').style.display = g('pyInst').checked ? 'grid' : 'none';
      if (g('pyInst').checked && debt > 0) { const n = Math.max(2, Math.min(60, Math.round(num(g('pyN').value)))); g('pyPrev').textContent = n + ' أقساط ' + fmt(r2(debt / n)) + ' ' + S().cur + ' تقريباً'; }
      g('pyOk').disabled = over || (debt > 0 && !cu);
      return { card, wal, cash: applied, tendered: cash, chg, debt, over };
    };
    m.el.addEventListener('input', calc); m.el.addEventListener('change', calc);
    m.el.addEventListener('click', e => {
      const pm = e.target.closest('[data-pm]'), q = e.target.closest('[data-q]');
      if (pm) { ['pyCash', 'pyCard', 'pyWal'].forEach(i => { g(i).value = ''; }); const k = pm.dataset.pm; if (k === 'cash') g('pyCash').value = t.total; if (k === 'card') g('pyCard').value = t.total; if (k === 'wallet') g('pyWal').value = t.total; calc(); }
      if (q) { g('pyCash').value = num(g('pyCash').value) + Number(q.dataset.q); calc(); }
      if (e.target.closest('[data-pick]')) { UI.confirm('ستغلق نافذة الدفع لاختيار العميل. تكمل؟').then(ok => { if (ok) { m.close(); this.pickCustomer(() => this.pay()); } }); }
    });
    m.el.addEventListener('keydown', e => { if (e.key === 'Enter' && !g('pyOk').disabled && e.target.tagName !== 'BUTTON') { e.preventDefault(); g('pyOk').click(); } });
    g('pyCash').value = t.total; calc(); g('pyCash').focus(); g('pyCash').select();
    const doPay = async (mm, btn) => {
      const r = calc(); if (r.over) { UI.toast('مبلغ البطاقة والمحفظة أكبر من الإجمالي', 'err'); return false; }
      if (r.debt > 0 && !cu) return false;
      if (r.debt > 0 && cu.limit && custBal(cu.id) + r.debt > cu.limit) { if (!(await UI.confirm('العميل هيتخطى حد الائتمان (' + fmt(cu.limit) + '). تكمل البيع؟'))) return false; }
      let plan = null;
      if (r.debt > 0 && g('pyInst').checked) {
        const n = Math.max(2, Math.min(60, Math.round(num(g('pyN').value)))); const first = g('pyFirst').value; if (!first) { UI.toast('اختار تاريخ أول قسط', 'err'); return false; }
        plan = { n, first, every: g('pyInt').value };
      }
      btn.disabled = true;
      try { await this.complete(r, cu, plan); } catch (e) { console.error(e); btn.disabled = false; UI.toast('تعذر حفظ الفاتورة، ماتخسرش حاجة. جرب تاني: ' + (e.message || ''), 'err'); return false; }
    };
  },
  async complete(r, cu, plan) {
    const c = this.cart, t = this.totals(), now = Date.now(); const nn = nextNo('s');
    const sale = {
      id: uid(), no: nn.no, ts: now, uid: CUR_USER.id, un: CUR_USER.name, dev: Store.meta.dev, cid: cu ? cu.id : '', cn: cu ? cu.name : '', cp: cu ? cu.phone || '' : '',
      lines: c.lines.map(l => { const a = this.lineAmt(l); return { pid: l.pid, name: l.name, bc: l.bc, u: l.u, f: l.f, q: l.q, pl: l.pl, p: l.p, c: l.c, d: a.d, t: a.t, w: l.w || 0, sn: l.sn || '' }; }),
      sub: t.sub, disc: t.disc, total: t.total, tax: t.tax, rate: S().taxRate || 0,
      pay: { cash: r2(r.cash), card: r2(r.card), wallet: r2(r.wal) }, tendered: r2(r.tendered), change: r2(r.chg), debt: r2(r.debt), note: c.note || '', lvl: c.lvl, void: 0,
      prevBal: cu ? custBal(cu.id) : 0
    };
    const ops = [{ coll: 'sales', d: sale }];
    sale.lines.forEach(l => ops.push({ coll: 'moves', d: { id: uid(), pid: l.pid, q: -r3(l.q * l.f), type: 'sale', ref: sale.id, ts: now } }));
    if (sale.debt > 0) ops.push({ coll: 'ledger', d: { id: uid(), cid: sale.cid, ts: now, type: 'sale', amt: sale.debt, ref: sale.id, note: 'فاتورة ' + sale.no, uid: CUR_USER.id } });
    if (plan && sale.debt > 0) {
      const items = []; const base = Math.floor(sale.debt * 100 / plan.n) / 100; const d0 = new Date(plan.first + 'T12:00:00');
      for (let i = 0; i < plan.n; i++) {
        const d = new Date(d0); if (plan.every === 'm') d.setMonth(d0.getMonth() + i); else d.setDate(d0.getDate() + i * (plan.every === 'w' ? 7 : 15));
        items.push({ due: dayStart(d.getTime()), amt: i === plan.n - 1 ? r2(sale.debt - base * (plan.n - 1)) : base });
      }
      ops.push({ coll: 'plans', d: { id: uid(), cid: sale.cid, sale: sale.id, no: sale.no, ts: now, total: sale.debt, items } });
    }
    ops.push(logOp('sale', 'فاتورة ' + sale.no + ' بإجمالي ' + fmt(sale.total)));
    await Store.write(ops, { [nn.key]: nn.n });
    this.cart = this.newCart(); this.save(); this.q = '';
    if (App.cur === 'pos') { $('#lvlSel').value = 'r'; $('#posq').value = ''; this.renderGrid(); this.renderCart(); ACT.posCartClose(); this.focusQ(); }
    UI.toast('تم حفظ الفاتورة ' + sale.no, 'ok');
    if (S().autoPrint) UI.printHTML(receiptHTML(sale, S().paper), S().paper); else Sales.showReceipt(sale);
  },
  pickCustomer(cb) {
    const m = UI.modal({
      title: 'اختيار العميل', body: `<input id="cpq" type="text" placeholder="ابحث بالاسم أو التليفون" autofocus><div id="cpl" class="tablewrap mt" style="max-height:50vh"></div>`,
      buttons: [{ t: 'عميل جديد', cls: 'ghost', fn() { Catalog.customerForm(null, c => { POS.setCustomer(c.id); if (cb) cb(); }); } }, { t: 'عميل نقدي (بدون عميل)', cls: 'ghost', fn() { POS.setCustomer(''); if (cb) cb(); } }, { t: 'إغلاق', cls: 'ghost' }]
    });
    const draw = () => {
      const q = $('#cpq', m.el).value; const l = Store.list('customers').filter(c => !q || matchQ(c.name + ' ' + (c.phone || ''), q)).sort((a, b) => a.name.localeCompare(b.name, 'ar')).slice(0, 60);
      $('#cpl', m.el).innerHTML = `<table><tbody>${l.map(c => `<tr style="cursor:pointer" data-cid="${c.id}"><td>${esc(c.name)} ${c.type === 'w' ? '<span class="tag">جملة</span>' : ''}</td><td dir="ltr">${esc(c.phone || '')}</td><td class="n ${custBal(c.id) > 0 ? 'danger-t' : ''}">${custBal(c.id) ? fmt(custBal(c.id)) : ''}</td></tr>`).join('') || '<tr><td class="empty">مفيش عملاء</td></tr>'}</tbody></table>`;
    };
    $('#cpq', m.el).oninput = draw; draw();
    m.el.addEventListener('click', e => { const r = e.target.closest('[data-cid]'); if (r) { POS.setCustomer(r.dataset.cid); m.close(); if (cb) cb(); } });
  },
  setCustomer(id) {
    this.cart.cid = id; const c = id ? Store.get('customers', id) : null;
    this.save(); if (c && c.type === 'w' && this.cart.lvl !== 'w') this.setLevel('w'); else if (!c && this.cart.lvl === 'w' && !this.cart.lines.length) this.setLevel('r'); this.renderCart();
  }
};
App.views.pos = POS;

Object.assign(ACT, {
  posClear() { POS.q = ''; $('#posq').value = ''; POS.cat = ''; POS.renderChips(); POS.renderGrid(); POS.focusQ(); },
  posCat(a) { POS.cat = a.dataset.id; POS.renderChips(); POS.renderGrid(); POS.focusQ(); },
  posAdd(a) { const p = Store.get('products', a.dataset.id); if (p) POS.add(p, null, 1); POS.focusQ(); },
  posCust() { POS.pickCustomer(); },
  posPay() { POS.pay(); },
  posCartOpen() { const p = $('.pos'); if (p) p.classList.add('cart-open'); },
  posCartClose() { const p = $('.pos'); if (p) p.classList.remove('cart-open'); },
  lQ(a) { const l = POS.line(a.dataset.k); if (!l) return; const nq = r3(Math.max(0, l.q + Number(a.dataset.d))); if (nq <= 0) { POS.cart.lines = POS.cart.lines.filter(x => x !== l); } else { l.q = nq; } POS.save(); POS.renderCart(); },
  lRm(a) { POS.cart.lines = POS.cart.lines.filter(x => x.key !== a.dataset.k); POS.save(); POS.renderCart(); },
  lDisc(a) { const l = POS.line(a.dataset.k); discountDialog('خصم على البند', l.dv, l.dt, (v, t) => { l.dv = v; l.dt = t; POS.save(); POS.renderCart(); }); },
  lSn(a) { const l = POS.line(a.dataset.k); const m = UI.modal({ title: 'رقم تسلسلي / ملاحظة الضمان', body: `<input id="snv" type="text" value="${esc(l.sn)}" autofocus>`, buttons: [{ t: 'حفظ', fn() { l.sn = $('#snv', m.el).value.trim(); POS.save(); } }, { t: 'إلغاء', cls: 'ghost' }] }); },
  posDisc() { if (!can('discount')) { UI.toast('مفيش صلاحية خصم', 'err'); return; } const c = POS.cart; discountDialog('خصم على الفاتورة', c.dv, c.dt, (v, t) => { c.dv = v; c.dt = t; POS.save(); POS.renderCart(); }); },
  posNote() {
    const c = POS.cart; const qn = S().quickNotes || [];
    const m = UI.modal({ title: 'ملاحظة على الفاتورة', body: `<textarea id="pnote" rows="3" autofocus>${esc(c.note)}</textarea><div class="flex mt">${qn.map(n => `<button class="btn ghost small" data-qn="${esc(n)}">${esc(n)}</button>`).join('')}</div>`, buttons: [{ t: 'حفظ', fn() { c.note = $('#pnote', m.el).value.trim(); POS.save(); } }, { t: 'إلغاء', cls: 'ghost' }] });
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-qn]'); if (b) { const t = $('#pnote', m.el); t.value = (t.value ? t.value + '، ' : '') + b.dataset.qn; } });
  },
  async posCancel() { if (!POS.cart.lines.length) return; if (await UI.confirm('تلغي الفاتورة الحالية وتفضي السلة؟', 'إلغاء الفاتورة', 'danger')) { POS.cart = POS.newCart(); POS.save(); POS.renderCart(); $('#lvlSel').value = 'r'; } },
  async posHold() {
    const c = POS.cart; if (!c.lines.length) return;
    await Store.put('held', { id: uid(), ts: Date.now(), cart: JSON.parse(JSON.stringify(c)), un: CUR_USER.name, label: (c.cid && Store.get('customers', c.cid) ? Store.get('customers', c.cid).name : '') });
    POS.cart = POS.newCart(); POS.save(); POS.renderCart(); $('#lvlSel').value = 'r'; UI.toast('تم تعليق الفاتورة', 'ok');
  },
  posHeld() {
    const list = Store.list('held').sort((a, b) => b.ts - a.ts);
    const m = UI.modal({
      title: 'الفواتير المعلّقة', size: 'wide', body: list.length ? `<table><thead><tr><th>الوقت</th><th>الكاشير</th><th>العميل</th><th>البنود</th><th class="n">الإجمالي</th><th></th></tr></thead><tbody>${list.map(h => { const tt = h.cart.lines.reduce((a, l) => a + POS.lineAmt(l).t, 0); return `<tr><td>${fmtDT(h.ts)}</td><td>${esc(h.un)}</td><td>${esc(h.label)}</td><td>${h.cart.lines.length}</td><td class="n">${fmt(tt)}</td><td><button class="btn small" data-res="${h.id}">استرجاع</button> <button class="btn small danger" data-del="${h.id}">حذف</button></td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">مفيش فواتير معلّقة</div>', buttons: [{ t: 'إغلاق', cls: 'ghost' }]
    });
    m.el.addEventListener('click', async e => {
      const r = e.target.closest('[data-res]'), d = e.target.closest('[data-del]');
      if (r) { const h = Store.get('held', r.dataset.res); if (!h) return; if (POS.cart.lines.length && !(await UI.confirm('في فاتورة شغالة دلوقتي، هتتعلّق تلقائياً. تكمل؟'))) return; if (POS.cart.lines.length) await ACT.posHold(); POS.cart = h.cart; POS.save(); await Store.remove('held', h.id); m.close(); POS.render($('#view')); }
      if (d) { if (await UI.confirm('تحذف الفاتورة المعلّقة؟')) { await Store.remove('held', d.dataset.del); m.close(); ACT.posHeld(); POS.renderCart(); } }
    });
  }
});
function discountDialog(title, v, t, cb) {
  const m = UI.modal({
    title, body: `<div class="row">${fld('قيمة الخصم', `<input id="dv" type="number" step="any" min="0" value="${v || ''}" autofocus>`)}${fld('النوع', `<select id="dt"><option value="a" ${t !== 'p' ? 'selected' : ''}>مبلغ (${esc(S().cur)})</option><option value="p" ${t === 'p' ? 'selected' : ''}>نسبة %</option></select>`)}</div>`,
    buttons: [{ t: 'تطبيق', fn() { cb(Math.max(0, num($('#dv', m.el).value)), $('#dt', m.el).value); } }, { t: 'إلغاء', cls: 'ghost' }]
  });
  $('#dv', m.el).onkeydown = e => { if (e.key === 'Enter') $('.mf .btn', m.el).click(); };
}
document.addEventListener('input', e => {
  const el = e.target; const k = el.dataset && el.dataset.in; if (!k || App.cur !== 'pos') return;
  const l = POS.line(el.dataset.k); if (!l) return;
  if (k === 'lq') { l.q = Math.max(0, r3(num(el.value))); }
  if (k === 'lp') { l.p = Math.max(0, num(el.value)); }
  POS.save(); const t = POS.totals();
  const row = el.closest('.cline'); if (row) row.querySelector('.tot').textContent = fmt(POS.lineAmt(l).t);
  const sum = $('#cartsum'); POS.renderCartSumOnly && POS.renderCartSumOnly();
});
POS.renderCartSumOnly = function () { const t = this.totals(); const s = $('#cartsum'); if (!s) return; s.querySelector('.sumr.tot span:last-child').textContent = money(t.total); };
document.addEventListener('change', e => {
  const el = e.target; const k = el.dataset && el.dataset.in; if (!k || App.cur !== 'pos') return;
  const l = POS.line(el.dataset.k); if (!l) return;
  if (k === 'lu') POS.changeUnit(l, el.value);
  if (k === 'll') { const p = Store.get('products', l.pid); l.pl = el.value; const unit = p && (p.units || []).find(u => u.name === l.u); if (p) l.p = POS.unitPrice(p, unit, l.pl); }
  if (k === 'lq' && l.q <= 0) POS.cart.lines = POS.cart.lines.filter(x => x !== l);
  POS.save(); POS.renderCart();
});
document.addEventListener('keydown', e => {
  if (e.key === 'F2' && App.cur === 'pos') { e.preventDefault(); const q = $('#posq'); if (q) q.focus(); }
  if (e.key === 'F9' && App.cur === 'pos' && !UI.stack.length) { e.preventDefault(); POS.pay(); }
  if (e.key === 'Escape' && UI.stack.length) UI.stack[UI.stack.length - 1].close();
  /* لو الماسح كتب والتركيز مش على خانة، نرجّعه لخانة البحث */
  if (App.cur === 'pos' && !UI.stack.length && e.target === document.body && e.key.length === 1 && !e.ctrlKey && !e.altKey) { const q = $('#posq'); if (q) q.focus(); }
});
