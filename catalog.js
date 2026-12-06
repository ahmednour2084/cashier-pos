'use strict';
/* ====== المنتجات والعملاء والموردين والمشتريات ====== */
function planRows(plan) {
  let paid = Store.list('ledger').filter(l => l.type === 'pay' && l.plan === plan.id).reduce((a, l) => a + -l.amt, 0);
  const today = dayStart(Date.now());
  return plan.items.map(it => {
    const p = Math.min(it.amt, Math.max(0, paid)); paid -= p; const rem = r2(it.amt - p);
    return { due: it.due, amt: it.amt, paid: r2(p), rem, st: rem <= 0.004 ? 'paid' : it.due < today ? 'late' : 'due' };
  });
}
const PM_NAMES = { cash: 'نقدي', card: 'بطاقة', wallet: 'محفظة' };

const Catalog = {
  /* ---------- المنتجات ---------- */
  pq: '', pcat: '', pf: '',
  renderProducts(el) {
    const cost = can('viewCost');
    el.innerHTML = `<h2>المنتجات والمخزون</h2><div id="pstats" class="stats"></div>
    <div class="flex"><input id="pq" type="text" placeholder="بحث بالاسم / الباركود / الماركة / المقاس" class="grow" style="max-width:380px"><select id="pcat" style="width:auto">${UI.catOptions(this.pcat).replace('بدون تصنيف', 'كل التصنيفات')}</select>
    <select id="pf" style="width:auto"><option value="">كل المنتجات</option><option value="low">المخزون منخفض</option><option value="out">خلصت</option></select>
    <span class="grow"></span>${can('products') ? `<button class="btn" data-act="pNew">+ منتج جديد</button><button class="btn ghost" data-act="pCats">التصنيفات</button><button class="btn ghost" data-act="pCount">جرد المخزون</button><button class="btn ghost" data-act="pImport">استيراد</button>` : ''}<button class="btn ghost" data-act="pExport">تصدير CSV</button><button class="btn ghost" data-act="pLabels">ملصقات باركود</button></div>
    <div class="tablewrap mt"><table><thead><tr><th>المنتج</th><th>التصنيف</th><th>الماركة / المقاس</th><th>الباركود</th>${cost ? '<th class="n">التكلفة</th>' : ''}<th class="n">قطاعي</th><th class="n">جملة</th><th class="n">المخزون</th><th></th></tr></thead><tbody id="pbody"></tbody></table></div>`;
    $('#pq').value = this.pq; $('#pf').value = this.pf;
    $('#pq').oninput = e => { this.pq = e.target.value; this.drawProducts(); }; $('#pcat').onchange = e => { this.pcat = e.target.value; this.drawProducts(); }; $('#pf').onchange = e => { this.pf = e.target.value; this.drawProducts(); };
    this.drawProducts();
  },
  drawProducts() {
    const cost = can('viewCost'), edit = can('products'); let all = Store.list('products');
    let l = searchProducts(this.pq, all); if (this.pcat) l = l.filter(p => p.cat === this.pcat);
    const lowOf = p => stockOf(p.id) <= (p.min != null ? p.min : S().lowDefault);
    if (this.pf === 'low') l = l.filter(lowOf); if (this.pf === 'out') l = l.filter(p => stockOf(p.id) <= 0);
    l.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    const val = all.reduce((a, p) => a + Math.max(0, stockOf(p.id)) * (p.cost || 0), 0);
    $('#pstats').innerHTML = `<div class="stat"><b>${all.length}</b><span>عدد المنتجات</span></div><div class="stat warn"><b>${all.filter(lowOf).length}</b><span>مخزون منخفض</span></div><div class="stat danger"><b>${all.filter(p => stockOf(p.id) <= 0).length}</b><span>خلصت</span></div>${cost ? `<div class="stat ok"><b>${money(val)}</b><span>قيمة المخزون بالتكلفة</span></div>` : ''}`;
    $('#pbody').innerHTML = l.slice(0, 300).map(p => { const st = stockOf(p.id); const c = Store.get('categories', p.cat);
      return `<tr><td><b>${esc(p.name)}</b>${p.warranty ? ` <span class="tag ok">ضمان ${p.warranty} شهر</span>` : ''}${(p.units || []).length ? ` <span class="tag">${p.units.map(u => esc(u.name) + '=' + u.f).join(' ، ')}</span>` : ''}${p.active === false ? ' <span class="tag danger">موقوف</span>' : ''}</td><td>${c ? esc(c.name) : ''}</td><td>${esc([p.brand, p.size].filter(Boolean).join(' / '))}</td><td dir="ltr">${esc(p.bc || '')}</td>${cost ? `<td class="n">${fmt(p.cost || 0)}</td>` : ''}<td class="n">${fmt(p.price || 0)}</td><td class="n">${p.price2 ? fmt(p.price2) : ''}</td><td class="n ${st <= 0 ? 'danger-t' : lowOf(p) ? 'warn-t' : ''}"><b>${fq(st)}</b> ${esc(p.unit || 'قطعة')}</td><td>${edit ? `<button class="btn small ghost" data-act="pEdit" data-id="${p.id}">تعديل</button> <button class="btn small ghost" data-act="pAdj" data-id="${p.id}">مخزون</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">مفيش منتجات</td></tr>';
  },
  productForm(p, preset, cb) {
    const isNew = !p; p = p || Object.assign({ unit: 'قطعة', active: true, units: [], min: S().lowDefault }, preset || {});
    const cost = can('viewCost') || isNew; const us = (p.units || []).slice(0, 3); while (us.length < 3) us.push({});
    const m = UI.modal({
      title: isNew ? 'منتج جديد' : 'تعديل منتج', size: 'wide', body: `
      <div class="row">${fld('اسم المنتج *', inp('f_name', p.name, 'text', 'autofocus'))}${fld('الباركود', inp('f_bc', p.bc, 'text', 'dir="ltr"'))}${fld('التصنيف', `<select id="f_cat">${UI.catOptions(p.cat)}</select>`)}</div>
      <div class="row">${fld('الماركة', inp('f_brand', p.brand))}${fld('المقاس / الموديل', inp('f_size', p.size))}${fld('وحدة البيع الأساسية', inp('f_unit', p.unit, 'text', 'placeholder="قطعة / متر / كيلو"'))}</div>
      <div class="row">${cost ? fld('سعر التكلفة', inp('f_cost', p.cost || '', 'number', 'step="any" min="0"')) : ''}${fld('سعر القطاعي *', inp('f_price', p.price || '', 'number', 'step="any" min="0"'))}${fld('سعر الجملة', inp('f_price2', p.price2 || '', 'number', 'step="any" min="0"'))}</div>
      <div class="row">${isNew ? fld('الكمية الحالية بالمخزن', inp('f_qty', '', 'number', 'step="any"')) : ''}${fld('حد التنبيه (مخزون منخفض)', inp('f_min', p.min, 'number', 'step="any" min="0"'))}${fld('الضمان (شهور، 0 = بدون)', inp('f_war', p.warranty || '', 'number', 'min="0"'))}</div>
      <h3>وحدات أكبر (اختياري): علبة / كرتونة / دستة</h3><div class="hint">اكتب اسم الوحدة وكام قطعة فيها، وسعرها لو مختلف عن (السعر × العدد). المخزون بيتحسب دايماً بالوحدة الأساسية.</div>
      <table><thead><tr><th>الوحدة</th><th>عدد الأساسي</th><th>سعر قطاعي</th><th>سعر جملة</th><th>باركود الوحدة</th></tr></thead><tbody>${us.map((u, i) => `<tr><td><input data-u="${i}n" value="${esc(u.name || '')}" placeholder="كرتونة"></td><td><input data-u="${i}f" type="number" step="any" min="0" value="${u.f || ''}"></td><td><input data-u="${i}r" type="number" step="any" value="${u.pr || ''}"></td><td><input data-u="${i}w" type="number" step="any" value="${u.pw || ''}"></td><td><input data-u="${i}b" value="${esc(u.bc || '')}" dir="ltr"></td></tr>`).join('')}</tbody></table>
      <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="f_act" style="width:auto" ${p.active === false ? '' : 'checked'}> المنتج نشط (يظهر في البيع)</label>`,
      buttons: [{
        t: 'حفظ', async fn() {
          const v = id => { const e = $('#' + id, m.el); return e ? e.value.trim() : ''; };
          const name = v('f_name'); if (!name) { UI.toast('اكتب اسم المنتج', 'err'); return false; }
          const bc = v('f_bc'); if (bc) { const dup = Store.list('products').find(x => x.id !== p.id && x.bc === bc); if (dup) { UI.toast('الباركود ده مستخدم في: ' + dup.name, 'err'); return false; } }
          const units = []; for (let i = 0; i < 3; i++) { const n = $(`[data-u="${i}n"]`, m.el).value.trim(), f = num($(`[data-u="${i}f"]`, m.el).value); if (n && f > 0) units.push({ name: n, f, pr: num($(`[data-u="${i}r"]`, m.el).value) || 0, pw: num($(`[data-u="${i}w"]`, m.el).value) || 0, bc: $(`[data-u="${i}b"]`, m.el).value.trim() }); }
          const d = Object.assign({}, p, { name, bc, cat: v('f_cat'), brand: v('f_brand'), size: v('f_size'), unit: v('f_unit') || 'قطعة', price: num(v('f_price')), price2: num(v('f_price2')), min: v('f_min') === '' ? S().lowDefault : num(v('f_min')), warranty: Math.round(num(v('f_war'))), units, active: $('#f_act', m.el).checked });
          if (cost) d.cost = num(v('f_cost')); else if (d.cost == null) d.cost = 0;
          const ops = [{ coll: 'products', d }]; if (!d.id) d.id = uid();
          if (isNew && num(v('f_qty'))) ops.push({ coll: 'moves', d: { id: uid(), pid: d.id, q: num(v('f_qty')), type: 'opening', ts: Date.now(), note: 'رصيد افتتاحي' } });
          ops.push(logOp(isNew ? 'product+' : 'product~', (isNew ? 'إضافة منتج ' : 'تعديل منتج ') + name));
          await Store.write(ops); UI.toast('تم الحفظ', 'ok'); if (App.cur === 'products') Catalog.drawProducts(); if (cb) cb(d);
        }
      }, { t: 'إلغاء', cls: 'ghost' }].concat(isNew ? [] : [{ t: 'حذف المنتج', cls: 'danger', async fn() { if (await UI.confirm('تحذف "' + p.name + '"؟ الفواتير القديمة هتفضل زي ما هي.', 'حذف', 'danger')) { await Store.write([{ coll: 'products', d: p, del: 1 }, logOp('product-', 'حذف منتج ' + p.name)]); Catalog.drawProducts(); } else return false; } }])
    });
  },
  stockAdjust(p) {
    const cur = stockOf(p.id);
    const m = UI.modal({
      title: 'تسوية مخزون: ' + p.name, body: `<p>المخزون الحالي في النظام: <b>${fq(cur)} ${esc(p.unit || 'قطعة')}</b></p><div class="row">${fld('الكمية الفعلية (بعد الجرد)', inp('adjq', cur, 'number', 'step="any" autofocus'))}${fld('السبب', inp('adjn', '', 'text', 'placeholder="جرد / تالف / هدية..."'))}</div>`,
      buttons: [{ t: 'حفظ', async fn() { const nq = num($('#adjq', m.el).value); const dlt = r3(nq - cur); if (!dlt) return; await Store.write([{ coll: 'moves', d: { id: uid(), pid: p.id, q: dlt, type: 'adjust', ts: Date.now(), note: $('#adjn', m.el).value.trim() || 'تسوية' } }, logOp('stock', 'تسوية مخزون ' + p.name + ' من ' + fq(cur) + ' إلى ' + fq(nq))]); UI.toast('تم تعديل المخزون', 'ok'); Catalog.drawProducts(); } }, { t: 'إلغاء', cls: 'ghost' }]
    });
  },
  stocktake() {
    const all = Store.list('products').sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    const m = UI.modal({
      title: 'جرد المخزون', size: 'xl', body: `<div class="hint">اكتب الكمية الفعلية اللي عدّيتها لكل منتج. الخانات الفاضية بتتساب زي ما هي. بعد الاعتماد بيتسجل الفرق كتسوية.</div><input id="stq" type="text" placeholder="بحث"><div class="tablewrap mt" style="max-height:52vh"><table><thead><tr><th>المنتج</th><th>الباركود</th><th class="n">في النظام</th><th>الفعلي</th><th class="n">الفرق</th></tr></thead><tbody id="stb"></tbody></table></div>`,
      buttons: [{ t: 'اعتماد الجرد', async fn() { const ops = []; let n = 0; $$('#stb input', m.el).forEach(i => { if (i.value === '') return; const p = Store.get('products', i.dataset.id); const d = r3(num(i.value) - stockOf(p.id)); if (d) { n++; ops.push({ coll: 'moves', d: { id: uid(), pid: p.id, q: d, type: 'count', ts: Date.now(), note: 'جرد' } }); } }); if (!ops.length) { UI.toast('مفيش فروق'); return; } ops.push(logOp('stocktake', 'اعتماد جرد: ' + n + ' منتج')); await Store.write(ops); UI.toast('تم اعتماد الجرد (' + n + ' منتج)', 'ok'); Catalog.drawProducts(); } }, { t: 'إلغاء', cls: 'ghost' }]
    });
    const draw = () => {
      const keep = {}; $$('#stb input', m.el).forEach(i => { keep[i.dataset.id] = i.value; });
      const l = searchProducts($('#stq', m.el).value, all).slice(0, 200);
      $('#stb', m.el).innerHTML = l.map(p => `<tr><td>${esc(p.name)} ${esc(p.size || '')}</td><td dir="ltr">${esc(p.bc || '')}</td><td class="n">${fq(stockOf(p.id))}</td><td><input type="number" step="any" data-id="${p.id}" value="${keep[p.id] || ''}" style="width:90px"></td><td class="n" data-diff="${p.id}"></td></tr>`).join('');
    };
    $('#stq', m.el).oninput = draw; draw();
    m.el.addEventListener('input', e => { const i = e.target; if (i.dataset && i.dataset.id) { const p = Store.get('products', i.dataset.id); const c = $('[data-diff="' + i.dataset.id + '"]', m.el); c.textContent = i.value === '' ? '' : fq(num(i.value) - stockOf(p.id)); } });
  },
  categories() {
    const draw = () => { const l = Store.list('categories').sort((a, b) => a.name.localeCompare(b.name, 'ar')); $('#catl', m.el).innerHTML = l.map(c => `<tr><td>${esc(c.name)}</td><td class="n">${Store.list('products').filter(p => p.cat === c.id).length}</td><td><button class="btn small ghost" data-ren="${c.id}">تعديل الاسم</button> <button class="btn small danger" data-del="${c.id}">حذف</button></td></tr>`).join('') || '<tr><td class="empty" colspan="3">مفيش تصنيفات</td></tr>'; };
    const m = UI.modal({ title: 'التصنيفات', body: `<div class="flex"><input id="catn" type="text" class="grow" placeholder="اسم تصنيف جديد" autofocus><button class="btn" id="cata">إضافة</button></div><table class="mt"><thead><tr><th>التصنيف</th><th class="n">المنتجات</th><th></th></tr></thead><tbody id="catl"></tbody></table>`, buttons: [{ t: 'إغلاق', cls: 'ghost' }], onClose() { if (App.cur === 'products') App.go('products'); } });
    const add = async () => { const n = $('#catn', m.el).value.trim(); if (!n) return; if (Store.list('categories').some(c => c.name === n)) { UI.toast('التصنيف موجود', 'err'); return; } await Store.put('categories', { id: uid(), name: n }); $('#catn', m.el).value = ''; draw(); };
    $('#cata', m.el).onclick = add; $('#catn', m.el).onkeydown = e => { if (e.key === 'Enter') add(); };
    m.el.addEventListener('click', async e => {
      const r = e.target.closest('[data-ren]'), d = e.target.closest('[data-del]');
      if (r) { const c = Store.get('categories', r.dataset.ren); const n = prompt('الاسم الجديد', c.name); if (n && n.trim()) { c.name = n.trim(); await Store.put('categories', c); draw(); } }
      if (d) { if (await UI.confirm('تحذف التصنيف؟ المنتجات هتفضل بدون تصنيف.')) { const c = Store.get('categories', d.dataset.del); const ops = [{ coll: 'categories', d: c, del: 1 }]; Store.list('products').filter(p => p.cat === c.id).forEach(p => ops.push({ coll: 'products', d: Object.assign({}, p, { cat: '' }) })); await Store.write(ops); draw(); } }
    });
    draw();
  },
  /* ---------- استيراد وتصدير ---------- */
  parseCSV(text) {
    text = text.replace(/^\ufeff/, ''); const first = text.split('\n')[0]; const delim = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true; else if (ch === delim) { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (ch !== '\r') cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); } return rows.filter(r => r.some(c => c.trim() !== ''));
  },
  exportProducts() {
    const rows = [['الاسم', 'الباركود', 'التصنيف', 'الماركة', 'المقاس', 'الوحدة', 'سعر التكلفة', 'سعر القطاعي', 'سعر الجملة', 'الكمية', 'حد التنبيه', 'الضمان بالشهور']];
    Store.list('products').forEach(p => { const c = Store.get('categories', p.cat); rows.push([p.name, p.bc || '', c ? c.name : '', p.brand || '', p.size || '', p.unit || '', can('viewCost') ? p.cost || 0 : '', p.price || 0, p.price2 || '', stockOf(p.id), p.min == null ? '' : p.min, p.warranty || '']); });
    UI.csv(rows, 'products-' + isoDay(Date.now()) + '.csv');
  },
  importProducts() {
    const m = UI.modal({
      title: 'استيراد منتجات', size: 'wide', body: `<div class="hint">الصق صفوف من Excel (أو اختار ملف CSV). أول صف لازم يكون عناوين الأعمدة: <b>الاسم، الباركود، التصنيف، الماركة، المقاس، الوحدة، سعر التكلفة، سعر القطاعي، سعر الجملة، الكمية، حد التنبيه، الضمان بالشهور</b>. المنتج الموجود (بنفس الباركود أو الاسم) بيتحدث سعره من غير ما يتغير مخزونه، والجديد بيتضاف بالكمية المكتوبة.</div><div class="flex"><button class="btn ghost" id="impf">اختيار ملف CSV</button><button class="btn ghost" id="impt">تنزيل نموذج</button></div><textarea id="impx" rows="8" class="mt" dir="auto" placeholder="الصق هنا..."></textarea><div id="impp" class="mt muted"></div>`,
      buttons: [{ t: 'استيراد', id: 'impgo', async fn() { return await go(); } }, { t: 'إلغاء', cls: 'ghost' }]
    });
    const al = { name: ['الاسم', 'اسم المنتج', 'name', 'المنتج'], bc: ['الباركود', 'باركود', 'barcode', 'bc'], cat: ['التصنيف', 'category', 'القسم'], brand: ['الماركة', 'brand', 'الشركة'], size: ['المقاس', 'size', 'الموديل'], unit: ['الوحدة', 'unit'], cost: ['سعر التكلفة', 'التكلفة', 'cost'], price: ['سعر القطاعي', 'سعر البيع', 'السعر', 'price', 'القطاعي'], price2: ['سعر الجملة', 'الجملة', 'wholesale'], qty: ['الكمية', 'المخزون', 'qty', 'stock'], min: ['حد التنبيه', 'min'], war: ['الضمان بالشهور', 'الضمان', 'warranty'] };
    const parse = () => {
      const rows = Catalog.parseCSV($('#impx', m.el).value); if (rows.length < 2) return { items: [], err: 'مفيش بيانات' };
      const head = rows[0].map(h => normAr(h)); const col = {}; Object.keys(al).forEach(k => { const i = head.findIndex(h => al[k].some(a => normAr(a) === h)); if (i >= 0) col[k] = i; });
      if (col.name == null) return { items: [], err: 'مش لاقي عمود "الاسم"' };
      const g = (r, k) => col[k] == null ? '' : (r[col[k]] || '').trim();
      return { items: rows.slice(1).map(r => ({ name: g(r, 'name'), bc: g(r, 'bc'), cat: g(r, 'cat'), brand: g(r, 'brand'), size: g(r, 'size'), unit: g(r, 'unit'), cost: g(r, 'cost'), price: g(r, 'price'), price2: g(r, 'price2'), qty: g(r, 'qty'), min: g(r, 'min'), war: g(r, 'war') })).filter(x => x.name) };
    };
    const prev = () => { const r = parse(); $('#impp', m.el).textContent = r.err ? (($('#impx', m.el).value.trim()) ? r.err : '') : 'جاهز لاستيراد ' + r.items.length + ' منتج'; };
    $('#impx', m.el).oninput = prev;
    $('#impf', m.el).onclick = async () => { const f = await UI.pickFile('.csv,.txt,.tsv'); if (f) { $('#impx', m.el).value = await UI.readText(f); prev(); } };
    $('#impt', m.el).onclick = () => UI.csv([['الاسم', 'الباركود', 'التصنيف', 'الماركة', 'المقاس', 'الوحدة', 'سعر التكلفة', 'سعر القطاعي', 'سعر الجملة', 'الكمية', 'حد التنبيه', 'الضمان بالشهور'], ['مفتاح ربط 12مم', '6220000000012', 'عدد يدوية', 'ستانلي', '12مم', 'قطعة', 80, 120, 105, 20, 5, '']], 'products-template.csv');
    const go = async () => {
      const r = parse(); if (r.err || !r.items.length) { UI.toast(r.err || 'مفيش بيانات', 'err'); return false; }
      const prods = Store.list('products'); const cats = Store.list('categories'); const ops = []; const catMap = {}; cats.forEach(c => { catMap[c.name] = c.id; }); let added = 0, upd = 0; const seen = new Set();
      for (const x of r.items) {
        let catId = ''; if (x.cat) { if (!catMap[x.cat]) { const c = { id: uid(), name: x.cat }; ops.push({ coll: 'categories', d: c }); catMap[x.cat] = c.id; } catId = catMap[x.cat]; }
        const ex = prods.find(p => (x.bc && p.bc === x.bc) || (!x.bc && p.name === x.name));
        if (ex) { const d = Object.assign({}, ex); d.name = x.name; if (x.cat) d.cat = catId; ['brand', 'size', 'unit'].forEach(k => { if (x[k]) d[k] = x[k]; }); if (x.cost !== '') d.cost = num(x.cost); if (x.price !== '') d.price = num(x.price); if (x.price2 !== '') d.price2 = num(x.price2); if (x.min !== '') d.min = num(x.min); if (x.war !== '') d.warranty = Math.round(num(x.war)); ops.push({ coll: 'products', d }); upd++; }
        else { if (x.bc && seen.has(x.bc)) continue; seen.add(x.bc); const d = { id: uid(), name: x.name, bc: x.bc, cat: catId, brand: x.brand, size: x.size, unit: x.unit || 'قطعة', cost: num(x.cost), price: num(x.price), price2: num(x.price2), min: x.min === '' ? S().lowDefault : num(x.min), warranty: Math.round(num(x.war)), units: [], active: true }; ops.push({ coll: 'products', d }); if (num(x.qty)) ops.push({ coll: 'moves', d: { id: uid(), pid: d.id, q: num(x.qty), type: 'opening', ts: Date.now(), note: 'استيراد' } }); added++; }
      }
      ops.push(logOp('import', 'استيراد منتجات: ' + added + ' جديد، ' + upd + ' محدّث'));
      for (let i = 0; i < ops.length; i += 500) await Store.write(ops.slice(i, i + 500));
      UI.toast('تم: ' + added + ' منتج جديد و ' + upd + ' محدّث', 'ok'); Catalog.drawProducts();
    };
  },
  labels() {
    const m = UI.modal({
      title: 'طباعة ملصقات باركود', size: 'wide', body: `<div class="hint">حدد المنتجات وعدد الملصقات لكل منتج. الباركود بصيغة Code39 (تقرأه كل الماسحات تقريباً) وبيحتوي على نفس رقم الباركود المسجل (أرقام وحروف إنجليزية فقط).</div><input id="lbq" type="text" placeholder="بحث"><div class="tablewrap mt" style="max-height:48vh"><table><tbody id="lbb"></tbody></table></div>`,
      buttons: [{ t: 'معاينة وطباعة', fn() { const items = []; $$('#lbb input', m.el).forEach(i => { const n = Math.round(num(i.value)); if (n > 0) items.push([Store.get('products', i.dataset.id), n]); }); if (!items.length) { UI.toast('اكتب عدد الملصقات', 'err'); return false; } const cells = []; items.forEach(([p, n]) => { for (let k = 0; k < n; k++) cells.push(`<div class="lab"><b>${esc(p.name)}</b>${code39svg(p.bc || p.id, 34)}<div dir="ltr">${esc(p.bc)}</div><div><b>${fmt(p.price || 0)} ${esc(S().cur)}</b></div></div>`); }); UI.preview(`<div class="labels">${cells.join('')}</div>`, 'A4', 'معاينة الملصقات'); return false; } }, { t: 'إغلاق', cls: 'ghost' }]
    });
    const all = Store.list('products').filter(p => p.bc).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const draw = () => { const keep = {}; $$('#lbb input', m.el).forEach(i => { keep[i.dataset.id] = i.value; }); $('#lbb', m.el).innerHTML = searchProducts($('#lbq', m.el).value, all).slice(0, 150).map(p => `<tr><td>${esc(p.name)} ${esc(p.size || '')}</td><td dir="ltr">${esc(p.bc)}</td><td><input type="number" min="0" data-id="${p.id}" value="${keep[p.id] || ''}" style="width:80px" placeholder="العدد"></td></tr>`).join('') || '<tr><td class="empty">مفيش منتجات بباركود</td></tr>'; };
    $('#lbq', m.el).oninput = draw; draw();
  },

  /* ---------- العملاء ---------- */
  cq: '', cf: '', ctab: 'list',
  renderCustomers(el) {
    el.innerHTML = `<h2>العملاء والديون</h2><div class="tabs"><button data-act="cTab" data-t="list" class="${this.ctab === 'list' ? 'on' : ''}">العملاء</button><button data-act="cTab" data-t="inst" class="${this.ctab === 'inst' ? 'on' : ''}">الأقساط</button></div><div id="cbody"></div>`;
    this.ctab === 'list' ? this.drawCustomers() : this.drawInstallments();
  },
  drawCustomers() {
    const all = Store.list('customers'); const debts = all.reduce((a, c) => a + Math.max(0, custBal(c.id)), 0);
    $('#cbody').innerHTML = `<div class="stats"><div class="stat"><b>${all.length}</b><span>عدد العملاء</span></div><div class="stat danger"><b>${money(debts)}</b><span>إجمالي الديون عند العملاء</span></div><div class="stat warn"><b>${all.filter(c => custBal(c.id) > 0).length}</b><span>عملاء عليهم مديونية</span></div></div>
    <div class="flex"><input id="cq" type="text" placeholder="بحث بالاسم أو التليفون" class="grow" style="max-width:340px" value="${esc(this.cq)}"><label style="margin:0;display:flex;gap:6px;align-items:center;font-weight:500"><input type="checkbox" id="cf" style="width:auto" ${this.cf ? 'checked' : ''}> المدينون فقط</label><span class="grow"></span>${can('customers') ? '<button class="btn" data-act="cNew">+ عميل جديد</button>' : ''}<button class="btn ghost" data-act="cExport">تصدير CSV</button></div>
    <div class="tablewrap mt"><table><thead><tr><th>العميل</th><th>التليفون</th><th>النوع</th><th class="n">حد الائتمان</th><th class="n">الرصيد (عليه)</th><th></th></tr></thead><tbody id="cb"></tbody></table></div>`;
    $('#cq').oninput = e => { this.cq = e.target.value; this.drawCustRows(); }; $('#cf').onchange = e => { this.cf = e.target.checked; this.drawCustRows(); }; this.drawCustRows();
  },
  drawCustRows() {
    let l = Store.list('customers').filter(c => !this.cq || matchQ(c.name + ' ' + (c.phone || ''), this.cq)); if (this.cf) l = l.filter(c => custBal(c.id) > 0.004);
    l.sort((a, b) => custBal(b.id) - custBal(a.id) || a.name.localeCompare(b.name, 'ar'));
    $('#cb').innerHTML = l.map(c => { const b = custBal(c.id); return `<tr><td><b>${esc(c.name)}</b></td><td dir="ltr">${esc(c.phone || '')}</td><td>${c.type === 'w' ? '<span class="tag">جملة</span>' : 'قطاعي'}</td><td class="n">${c.limit ? fmt(c.limit) : ''}</td><td class="n ${b > 0 ? 'danger-t' : b < 0 ? 'ok-t' : ''}"><b>${fmt(b)}</b></td><td><button class="btn small" data-act="cLedger" data-id="${c.id}">كشف الحساب</button> <button class="btn small ok" data-act="cPay" data-id="${c.id}">تحصيل</button> ${can('customers') ? `<button class="btn small ghost" data-act="cEdit" data-id="${c.id}">تعديل</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">مفيش عملاء</td></tr>';
  },
  customerForm(c, cb) {
    const isNew = !c; c = c || { type: 'r' };
    const m = UI.modal({
      title: isNew ? 'عميل جديد' : 'تعديل عميل', body: `<div class="row">${fld('الاسم *', inp('c_name', c.name, 'text', 'autofocus'))}${fld('التليفون', inp('c_phone', c.phone, 'tel', 'dir="ltr"'))}</div><div class="row">${fld('العنوان', inp('c_addr', c.addr))}${fld('نوع العميل', `<select id="c_type"><option value="r" ${c.type !== 'w' ? 'selected' : ''}>قطاعي</option><option value="w" ${c.type === 'w' ? 'selected' : ''}>جملة (يتسعّر بسعر الجملة تلقائياً)</option></select>`)}</div><div class="row">${fld('حد الائتمان (0 = بدون حد)', inp('c_lim', c.limit || '', 'number', 'min="0" step="any"'))}${isNew ? fld('رصيد سابق عليه (مديونية قديمة)', inp('c_open', '', 'number', 'step="any"')) : ''}</div>${fld('ملاحظات', `<textarea id="c_note" rows="2">${esc(c.note || '')}</textarea>`)}`,
      buttons: [{
        t: 'حفظ', async fn() {
          const v = id => $('#' + id, m.el).value.trim(); if (!v('c_name')) { UI.toast('اكتب اسم العميل', 'err'); return false; }
          const ph = v('c_phone'); if (ph) { const dup = Store.list('customers').find(x => x.id !== c.id && x.phone === ph); if (dup && !(await UI.confirm('الرقم ده مسجل للعميل "' + dup.name + '". تكمل؟'))) return false; }
          const d = Object.assign({}, c, { name: v('c_name'), phone: ph, addr: v('c_addr'), type: v('c_type'), limit: num(v('c_lim')), note: v('c_note') }); if (!d.id) d.id = uid();
          const ops = [{ coll: 'customers', d }]; if (isNew && num(v('c_open'))) ops.push({ coll: 'ledger', d: { id: uid(), cid: d.id, ts: Date.now(), type: 'adj', amt: num(v('c_open')), note: 'رصيد سابق', uid: CUR_USER.id } });
          ops.push(logOp('customer', (isNew ? 'إضافة عميل ' : 'تعديل عميل ') + d.name)); await Store.write(ops); UI.toast('تم الحفظ', 'ok'); if (App.cur === 'customers') Catalog.renderCustomers($('#view')); if (cb) cb(d);
        }
      }, { t: 'إلغاء', cls: 'ghost' }]
    });
  },
  payDialog(c, preplan) {
    const plans = Store.list('plans').filter(p => p.cid === c.id && planRows(p).some(r => r.rem > 0.004)).sort((a, b) => a.ts - b.ts); const bal = custBal(c.id);
    const m = UI.modal({
      title: 'تحصيل من ' + c.name, body: `<p>الرصيد الحالي عليه: <b class="${bal > 0 ? 'danger-t' : ''}">${money(bal)}</b></p><div class="row">${fld('المبلغ *', inp('pm_a', preplan ? preplan.amt : '', 'number', 'step="any" min="0" autofocus'))}${fld('طريقة الدفع', '<select id="pm_m"><option value="cash">نقدي</option><option value="card">بطاقة</option><option value="wallet">محفظة</option></select>')}</div>${plans.length ? fld('تسديد على خطة تقسيط', `<select id="pm_p"><option value="">بدون (دفعة عامة)</option>${plans.map(p => `<option value="${p.id}" ${(preplan && preplan.id === p.id) || (!preplan && p === plans[0]) ? 'selected' : ''}>فاتورة ${esc(p.no)}</option>`).join('')}</select>`) : ''}${fld('ملاحظة', inp('pm_n', ''))}`,
      buttons: [{
        t: 'تسجيل الدفعة', async fn() {
          const a = r2(num($('#pm_a', m.el).value)); if (a <= 0) { UI.toast('اكتب المبلغ', 'err'); return false; }
          if (a > bal + 0.004 && !(await UI.confirm('المبلغ أكبر من المديونية (' + fmt(bal) + '). هيبقى للعميل رصيد دائن. تكمل؟'))) return false;
          const e = { id: uid(), cid: c.id, ts: Date.now(), type: 'pay', amt: -a, method: $('#pm_m', m.el).value, plan: $('#pm_p', m.el) ? $('#pm_p', m.el).value : '', note: $('#pm_n', m.el).value.trim() || 'دفعة', uid: CUR_USER.id, un: CUR_USER.name, dev: Store.meta.dev };
          await Store.write([{ coll: 'ledger', d: e }, logOp('collect', 'تحصيل ' + fmt(a) + ' من ' + c.name)]); UI.toast('تم تسجيل الدفعة', 'ok');
          if (App.cur === 'customers') Catalog.renderCustomers($('#view')); UI.confirm('طباعة إيصال الدفعة؟', 'طباعة').then(ok => { if (ok) UI.preview(payReceiptHTML(c, e), S().paper, 'إيصال دفعة'); });
        }
      }, { t: 'إلغاء', cls: 'ghost' }]
    });
  },
  ledger(c) {
    const rows = Store.list('ledger').filter(l => l.cid === c.id).sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1)); let bal = 0;
    const plans = Store.list('plans').filter(p => p.cid === c.id).sort((a, b) => b.ts - a.ts);
    const trs = rows.map(l => { bal = r2(bal + l.amt); const k = { sale: 'فاتورة', pay: 'دفعة', adj: 'تسوية', void: 'إلغاء فاتورة' }[l.type] || l.type; return `<tr><td>${fmtDT(l.ts)}</td><td>${k}${PM_NAMES[l.method] ? ' (' + PM_NAMES[l.method] + ')' : ''} ${esc(l.note || '')}</td><td class="n dr">${l.amt > 0 ? fmt(l.amt) : ''}</td><td class="n cr">${l.amt < 0 ? fmt(-l.amt) : ''}</td><td class="n"><b>${fmt(bal)}</b></td></tr>`; }).join('');
    const m = UI.modal({
      title: 'كشف حساب: ' + c.name, size: 'wide', body: `<div class="flex"><span>${esc(c.phone || '')}</span><span class="grow"></span><b>الرصيد الحالي: <span class="${bal > 0 ? 'danger-t' : 'ok-t'}">${money(bal)}</span></b></div>
      <div class="tablewrap mt" style="max-height:40vh"><table class="ledger"><thead><tr><th>التاريخ</th><th>البيان</th><th class="n">عليه (مدين)</th><th class="n">له (دائن)</th><th class="n">الرصيد</th></tr></thead><tbody>${trs || '<tr><td colspan="5" class="empty">مفيش حركات</td></tr>'}</tbody></table></div>
      ${plans.length ? `<h3>خطط التقسيط</h3>${plans.map(p => `<div class="card mt"><b>فاتورة ${esc(p.no)}</b> بإجمالي ${fmt(p.total)}<table><thead><tr><th>الاستحقاق</th><th class="n">القسط</th><th class="n">المسدد</th><th>الحالة</th></tr></thead><tbody>${planRows(p).map(r => `<tr><td>${fmtDate(r.due)}</td><td class="n">${fmt(r.amt)}</td><td class="n">${fmt(r.paid)}</td><td><span class="tag ${r.st === 'paid' ? 'ok' : r.st === 'late' ? 'danger' : 'warn'}">${r.st === 'paid' ? 'مدفوع' : r.st === 'late' ? 'متأخر' : 'قادم'}</span></td></tr>`).join('')}</tbody></table></div>`).join('')}` : ''}`,
      buttons: [{ t: 'تحصيل دفعة', cls: 'ok', fn() { m.close(); Catalog.payDialog(c); return false; } }, { t: 'طباعة الكشف', cls: 'ghost', fn() { UI.printHTML(statementHTML(c, rows), 'A4'); return false; } }, { t: 'إغلاق', cls: 'ghost' }]
    });
  },
  drawInstallments() {
    const today = dayStart(Date.now()); const items = [];
    Store.list('plans').forEach(p => { const c = Store.get('customers', p.cid); planRows(p).forEach(r => { if (r.rem > 0.004) items.push(Object.assign({ plan: p, cust: c }, r)); }); });
    items.sort((a, b) => a.due - b.due); const late = items.filter(i => i.st === 'late');
    $('#cbody').innerHTML = `<div class="stats"><div class="stat danger"><b>${late.length}</b><span>أقساط متأخرة</span></div><div class="stat danger"><b>${money(late.reduce((a, i) => a + i.rem, 0))}</b><span>قيمة المتأخر</span></div><div class="stat warn"><b>${money(items.reduce((a, i) => a + i.rem, 0))}</b><span>إجمالي الأقساط المتبقية</span></div></div>
    <div class="tablewrap"><table><thead><tr><th>العميل</th><th>التليفون</th><th>الفاتورة</th><th>الاستحقاق</th><th class="n">المتبقي من القسط</th><th>الحالة</th><th></th></tr></thead><tbody>${items.map(i => `<tr><td>${esc(i.cust ? i.cust.name : '')}</td><td dir="ltr">${esc(i.cust ? i.cust.phone || '' : '')}</td><td>${esc(i.plan.no)}</td><td>${fmtDate(i.due)}</td><td class="n">${fmt(i.rem)}</td><td><span class="tag ${i.st === 'late' ? 'danger' : 'warn'}">${i.st === 'late' ? 'متأخر ' + Math.floor((today - i.due) / 86400000) + ' يوم' : 'قادم'}</span></td><td>${i.cust ? `<button class="btn small ok" data-act="cPayPlan" data-id="${i.cust.id}" data-plan="${i.plan.id}" data-amt="${i.rem}">تحصيل</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">مفيش أقساط مفتوحة</td></tr>'}</tbody></table></div>`;
  },

  /* ---------- الموردون والمشتريات ---------- */
  stab: 'sup',
  renderSuppliers(el) {
    el.innerHTML = `<h2>الموردون والمشتريات</h2><div class="tabs"><button data-act="sTab" data-t="sup" class="${this.stab === 'sup' ? 'on' : ''}">الموردون</button><button data-act="sTab" data-t="pur" class="${this.stab === 'pur' ? 'on' : ''}">فواتير الشراء</button></div><div id="sbody"></div>`;
    this.stab === 'sup' ? this.drawSup() : this.drawPur();
  },
  drawSup() {
    const l = Store.list('suppliers').sort((a, b) => a.name.localeCompare(b.name, 'ar')); const tot = l.reduce((a, s) => a + Math.max(0, suppBal(s.id)), 0);
    $('#sbody').innerHTML = `<div class="stats"><div class="stat"><b>${l.length}</b><span>الموردين</span></div><div class="stat warn"><b>${money(tot)}</b><span>مستحق للموردين</span></div></div><div class="flex"><button class="btn" data-act="sNew">+ مورد جديد</button><button class="btn ghost" data-act="purNew">+ فاتورة شراء</button></div>
    <div class="tablewrap mt"><table><thead><tr><th>المورد</th><th>التليفون</th><th class="n">مستحق له</th><th></th></tr></thead><tbody>${l.map(s => `<tr><td><b>${esc(s.name)}</b></td><td dir="ltr">${esc(s.phone || '')}</td><td class="n ${suppBal(s.id) > 0 ? 'warn-t' : ''}"><b>${fmt(suppBal(s.id))}</b></td><td><button class="btn small" data-act="sLedger" data-id="${s.id}">كشف الحساب</button> <button class="btn small ok" data-act="sPay" data-id="${s.id}">سداد</button> <button class="btn small ghost" data-act="sEdit" data-id="${s.id}">تعديل</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty">مفيش موردين</td></tr>'}</tbody></table></div>`;
  },
  supplierForm(s, cb) {
    const isNew = !s; s = s || {};
    const m = UI.modal({
      title: isNew ? 'مورد جديد' : 'تعديل مورد', body: `<div class="row">${fld('الاسم *', inp('s_name', s.name, 'text', 'autofocus'))}${fld('التليفون', inp('s_phone', s.phone, 'tel', 'dir="ltr"'))}</div>${fld('العنوان', inp('s_addr', s.addr))}${isNew ? fld('رصيد سابق مستحق له', inp('s_open', '', 'number', 'step="any"')) : ''}`,
      buttons: [{ t: 'حفظ', async fn() { const v = id => $('#' + id, m.el).value.trim(); if (!v('s_name')) { UI.toast('اكتب الاسم', 'err'); return false; } const d = Object.assign({}, s, { name: v('s_name'), phone: v('s_phone'), addr: v('s_addr') }); if (!d.id) d.id = uid(); const ops = [{ coll: 'suppliers', d }]; if (isNew && num(v('s_open'))) ops.push({ coll: 'sledger', d: { id: uid(), sid: d.id, ts: Date.now(), type: 'adj', amt: num(v('s_open')), note: 'رصيد سابق' } }); await Store.write(ops); UI.toast('تم الحفظ', 'ok'); if (App.cur === 'suppliers') Catalog.renderSuppliers($('#view')); if (cb) cb(d); } }, { t: 'إلغاء', cls: 'ghost' }]
    });
  },
  supLedger(s) {
    const rows = Store.list('sledger').filter(l => l.sid === s.id).sort((a, b) => a.ts - b.ts); let bal = 0;
    UI.modal({ title: 'كشف حساب المورد: ' + s.name, size: 'wide', body: `<div class="tablewrap" style="max-height:60vh"><table class="ledger"><thead><tr><th>التاريخ</th><th>البيان</th><th class="n">مشتريات (علينا)</th><th class="n">سداد (لنا)</th><th class="n">المستحق</th></tr></thead><tbody>${rows.map(l => { bal = r2(bal + l.amt); return `<tr><td>${fmtDT(l.ts)}</td><td>${{ purchase: 'فاتورة شراء', pay: 'سداد', adj: 'تسوية', void: 'إلغاء شراء' }[l.type] || ''} ${esc(l.note || '')}</td><td class="n dr">${l.amt > 0 ? fmt(l.amt) : ''}</td><td class="n cr">${l.amt < 0 ? fmt(-l.amt) : ''}</td><td class="n"><b>${fmt(bal)}</b></td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">مفيش حركات</td></tr>'}</tbody></table></div>`, buttons: [{ t: 'إغلاق', cls: 'ghost' }] });
  },
  supPay(s) {
    const bal = suppBal(s.id);
    const m = UI.modal({
      title: 'سداد للمورد ' + s.name, body: `<p>المستحق له: <b>${money(bal)}</b></p><div class="row">${fld('المبلغ *', inp('sp_a', bal > 0 ? bal : '', 'number', 'step="any" min="0" autofocus'))}${fld('طريقة الدفع', '<select id="sp_m"><option value="cash">نقدي (من الخزنة)</option><option value="card">بطاقة / تحويل</option><option value="wallet">محفظة</option></select>')}</div>${fld('ملاحظة', inp('sp_n', ''))}`,
      buttons: [{ t: 'تسجيل السداد', async fn() { const a = r2(num($('#sp_a', m.el).value)); if (a <= 0) { UI.toast('اكتب المبلغ', 'err'); return false; } await Store.write([{ coll: 'sledger', d: { id: uid(), sid: s.id, ts: Date.now(), type: 'pay', amt: -a, method: $('#sp_m', m.el).value, note: $('#sp_n', m.el).value.trim() || 'سداد' } }, logOp('suppay', 'سداد ' + fmt(a) + ' للمورد ' + s.name)]); UI.toast('تم', 'ok'); if (App.cur === 'suppliers') Catalog.renderSuppliers($('#view')); } }, { t: 'إلغاء', cls: 'ghost' }]
    });
  },
  drawPur() {
    const l = Store.list('purchases').sort((a, b) => b.ts - a.ts).slice(0, 200);
    $('#sbody').innerHTML = `<div class="flex"><button class="btn" data-act="purNew">+ فاتورة شراء جديدة</button></div><div class="tablewrap mt"><table><thead><tr><th>الرقم</th><th>التاريخ</th><th>المورد</th><th>فاتورة المورد</th><th class="n">الإجمالي</th><th class="n">المدفوع</th><th></th></tr></thead><tbody>${l.map(p => `<tr><td>${esc(p.no)}</td><td>${fmtDT(p.ts)}</td><td>${esc(p.sname || '')}</td><td>${esc(p.ref || '')}</td><td class="n">${fmt(p.total)}</td><td class="n">${fmt(p.paid)}</td><td>${p.void ? '<span class="tag danger">ملغاة</span>' : `<button class="btn small ghost" data-act="purView" data-id="${p.id}">عرض</button>${can('void') ? ` <button class="btn small danger" data-act="purVoid" data-id="${p.id}">إلغاء</button>` : ''}`}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">مفيش فواتير شراء</td></tr>'}</tbody></table></div>`;
  },
  purchaseForm() {
    const lines = []; const sups = Store.list('suppliers').sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const m = UI.modal({
      title: 'فاتورة شراء جديدة', size: 'xl', noFocus: true, body: `<div class="row">${fld('المورد', `<select id="pu_s"><option value="">بدون مورد (شراء نقدي)</option>${sups.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>`)}${fld('رقم فاتورة المورد', inp('pu_ref', ''))}${fld('التاريخ', inp('pu_d', isoDay(Date.now()), 'date'))}</div>
      <label>إضافة صنف (بحث بالاسم أو الباركود)</label><div style="position:relative"><input id="pu_q" type="text" autocomplete="off" autofocus><div id="pu_r" class="card" style="position:absolute;z-index:5;right:0;left:0;display:none;max-height:240px;overflow:auto;padding:4px"></div></div>
      <div class="tablewrap mt" style="max-height:34vh"><table><thead><tr><th>الصنف</th><th>الوحدة</th><th>الكمية</th><th>التكلفة للوحدة</th><th>سعر البيع (قطاعي للأساسية)</th><th class="n">الإجمالي</th><th></th></tr></thead><tbody id="pu_b"></tbody></table></div>
      <div class="row mt">${fld('المدفوع الآن', inp('pu_paid', '', 'number', 'step="any" min="0"'))}${fld('طريقة الدفع', '<select id="pu_m"><option value="cash">نقدي (من الخزنة)</option><option value="card">بطاقة / تحويل</option><option value="wallet">محفظة</option></select>')}<div class="stat"><b id="pu_tot">0</b><span>إجمالي الفاتورة</span></div></div><div class="hint">المتبقي بيتسجل مستحق للمورد. سعر التكلفة الجديد بيحدّث تكلفة الصنف، والكمية بتتضاف للمخزون.</div>`,
      buttons: [{
        t: 'حفظ الفاتورة', async fn(mm, btn) {
          if (!lines.length) { UI.toast('ضيف أصناف الأول', 'err'); return false; } if (lines.some(l => !(l.q > 0))) { UI.toast('في صنف كميته صفر', 'err'); return false; }
          const sid = $('#pu_s', m.el).value, sup = sid ? Store.get('suppliers', sid) : null; const total = r2(lines.reduce((a, l) => a + l.q * l.c, 0)); let paid = r2(num($('#pu_paid', m.el).value)); if (paid > total) paid = total;
          if (total - paid > 0.004 && !sup) { UI.toast('اختار مورد عشان تسجل المتبقي عليه، أو ادفع كامل المبلغ', 'err'); return false; }
          btn.disabled = true; const now = Date.now(); const nn = nextNo('p'); const d0 = $('#pu_d', m.el).value; const ts = d0 && d0 !== isoDay(now) ? new Date(d0 + 'T12:00:00').getTime() : now;
          const pur = { id: uid(), no: nn.no, ts, sid: sid, sname: sup ? sup.name : '', ref: $('#pu_ref', m.el).value.trim(), lines: lines.map(l => ({ pid: l.pid, name: l.name, u: l.u, f: l.f, q: l.q, c: l.c })), total, paid, method: $('#pu_m', m.el).value, void: 0, uid: CUR_USER.id };
          const ops = [{ coll: 'purchases', d: pur }];
          lines.forEach(l => { const p = Object.assign({}, Store.get('products', l.pid)); p.cost = r2(l.c / l.f); if (l.sp > 0) p.price = l.sp; ops.push({ coll: 'products', d: p }); ops.push({ coll: 'moves', d: { id: uid(), pid: l.pid, q: r3(l.q * l.f), type: 'purchase', ref: pur.id, ts } }); });
          if (sup) { ops.push({ coll: 'sledger', d: { id: uid(), sid, ts, type: 'purchase', amt: total, ref: pur.id, note: pur.no } }); if (paid > 0) ops.push({ coll: 'sledger', d: { id: uid(), sid, ts, type: 'pay', amt: -paid, method: pur.method, ref: pur.id, note: 'دفعة على ' + pur.no } }); }
          else if (paid > 0) ops.push({ coll: 'sledger', d: { id: uid(), sid: '', ts, type: 'pay', amt: -paid, method: pur.method, ref: pur.id, note: 'شراء نقدي ' + pur.no } });
          ops.push(logOp('purchase', 'فاتورة شراء ' + pur.no + ' بإجمالي ' + fmt(total)));
          try { await Store.write(ops, { [nn.key]: nn.n }); UI.toast('تم حفظ فاتورة الشراء وتحديث المخزن', 'ok'); if (App.cur === 'suppliers') Catalog.renderSuppliers($('#view')); } catch (e) { btn.disabled = false; UI.toast('تعذر الحفظ: ' + e.message, 'err'); return false; }
        }
      }, { t: 'إلغاء', cls: 'ghost' }]
    });
    const draw = () => {
      $('#pu_b', m.el).innerHTML = lines.map((l, i) => { const p = Store.get('products', l.pid); const units = [{ name: p.unit || 'قطعة', f: 1 }].concat(p.units || []); return `<tr><td>${esc(l.name)}</td><td><select data-i="${i}" data-k="u">${units.map(u => `<option ${u.name === l.u ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></td><td><input type="number" step="any" min="0" data-i="${i}" data-k="q" value="${l.q}" style="width:80px"></td><td><input type="number" step="any" min="0" data-i="${i}" data-k="c" value="${l.c}" style="width:90px"></td><td><input type="number" step="any" min="0" data-i="${i}" data-k="sp" value="${l.sp || ''}" style="width:90px" placeholder="بدون تغيير"></td><td class="n" id="pu_t${i}">${fmt(l.q * l.c)}</td><td><button class="rm" data-rm="${i}">&times;</button></td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">ضيف أصناف من خانة البحث</td></tr>'; tot();
    };
    const tot = () => { $('#pu_tot', m.el).textContent = fmt(lines.reduce((a, l) => a + l.q * l.c, 0)); };
    const add = p => { const ex = lines.find(l => l.pid === p.id && l.f === 1); if (ex) ex.q = r3(ex.q + 1); else lines.push({ pid: p.id, name: p.name + (p.size ? ' ' + p.size : ''), u: p.unit || 'قطعة', f: 1, q: 1, c: p.cost || 0, sp: 0 }); draw(); };
    const q = $('#pu_q', m.el), box = $('#pu_r', m.el);
    q.oninput = () => { const l = searchProducts(q.value, Store.list('products')).slice(0, 8); box.style.display = q.value && l.length ? 'block' : 'none'; box.innerHTML = l.map(p => `<div style="padding:6px 8px;cursor:pointer;border-bottom:1px solid #eee" data-pid="${p.id}">${esc(p.name)} ${esc(p.size || '')} <span class="muted">${esc(p.bc || '')}</span></div>`).join(''); };
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const h = findByBarcode(q.value); if (h) { add(h.p); q.value = ''; box.style.display = 'none'; } else { const f = $('[data-pid]', box); if (f) { add(Store.get('products', f.dataset.pid)); q.value = ''; box.style.display = 'none'; } } } };
    m.el.addEventListener('click', e => { const r = e.target.closest('[data-pid]'); if (r) { add(Store.get('products', r.dataset.pid)); q.value = ''; box.style.display = 'none'; q.focus(); } const x = e.target.closest('[data-rm]'); if (x) { lines.splice(+x.dataset.rm, 1); draw(); } });
    m.el.addEventListener('input', e => { const i = e.target.dataset && e.target.dataset.i; if (i == null) return; const l = lines[+i]; const k = e.target.dataset.k; l[k] = num(e.target.value); const t = $('#pu_t' + i, m.el); if (t) t.textContent = fmt(l.q * l.c); tot(); });
    m.el.addEventListener('change', e => { const i = e.target.dataset && e.target.dataset.i; if (i == null || e.target.dataset.k !== 'u') return; const l = lines[+i], p = Store.get('products', l.pid); const un = (p.units || []).find(u => u.name === e.target.value); const oldF = l.f; l.u = e.target.value; l.f = un ? un.f : 1; l.c = r2(l.c / oldF * l.f); draw(); });
    draw();
  }
};
App.views.products = { render: el => Catalog.renderProducts(el), onData() { Catalog.drawProducts(); } };
App.views.customers = { render: el => Catalog.renderCustomers(el), onData() { Catalog.ctab === 'list' ? Catalog.drawCustRows() : Catalog.drawInstallments(); } };
App.views.suppliers = { render: el => Catalog.renderSuppliers(el) };

Object.assign(ACT, {
  pNew() { Catalog.productForm(null); }, pEdit(a) { Catalog.productForm(Store.get('products', a.dataset.id)); }, pAdj(a) { Catalog.stockAdjust(Store.get('products', a.dataset.id)); },
  pCats() { Catalog.categories(); }, pCount() { Catalog.stocktake(); }, pImport() { Catalog.importProducts(); }, pExport() { Catalog.exportProducts(); }, pLabels() { Catalog.labels(); },
  cTab(a) { Catalog.ctab = a.dataset.t; Catalog.renderCustomers($('#view')); },
  cNew() { Catalog.customerForm(null); }, cEdit(a) { Catalog.customerForm(Store.get('customers', a.dataset.id)); },
  cLedger(a) { Catalog.ledger(Store.get('customers', a.dataset.id)); }, cPay(a) { Catalog.payDialog(Store.get('customers', a.dataset.id)); },
  cPayPlan(a) { Catalog.payDialog(Store.get('customers', a.dataset.id), { id: a.dataset.plan, amt: a.dataset.amt }); },
  cExport() { const rows = [['الاسم', 'التليفون', 'النوع', 'الرصيد']]; Store.list('customers').forEach(c => rows.push([c.name, c.phone || '', c.type === 'w' ? 'جملة' : 'قطاعي', custBal(c.id)])); UI.csv(rows, 'customers.csv'); },
  sTab(a) { Catalog.stab = a.dataset.t; Catalog.renderSuppliers($('#view')); },
  sNew() { Catalog.supplierForm(null); }, sEdit(a) { Catalog.supplierForm(Store.get('suppliers', a.dataset.id)); }, sLedger(a) { Catalog.supLedger(Store.get('suppliers', a.dataset.id)); }, sPay(a) { Catalog.supPay(Store.get('suppliers', a.dataset.id)); },
  purNew() { Catalog.purchaseForm(); },
  purView(a) { const p = Store.get('purchases', a.dataset.id); UI.modal({ title: 'فاتورة شراء ' + p.no, body: `<p>${esc(p.sname || 'شراء نقدي')} | ${fmtDT(p.ts)} ${p.ref ? '| فاتورة المورد: ' + esc(p.ref) : ''}</p><table><thead><tr><th>الصنف</th><th>الوحدة</th><th class="n">الكمية</th><th class="n">التكلفة</th><th class="n">الإجمالي</th></tr></thead><tbody>${p.lines.map(l => `<tr><td>${esc(l.name)}</td><td>${esc(l.u)}</td><td class="n">${fq(l.q)}</td><td class="n">${fmt(l.c)}</td><td class="n">${fmt(l.q * l.c)}</td></tr>`).join('')}</tbody></table><p><b>الإجمالي ${money(p.total)}</b> | المدفوع ${money(p.paid)}</p>`, buttons: [{ t: 'إغلاق', cls: 'ghost' }] }); },
  async purVoid(a) {
    const p = Store.get('purchases', a.dataset.id); if (!(await UI.confirm('تلغي فاتورة الشراء ' + p.no + '؟ هيتخصم الكميات من المخزن وتتعدل حسابات المورد.', 'إلغاء الفاتورة', 'danger'))) return;
    const now = Date.now(); const ops = [{ coll: 'purchases', d: Object.assign({}, p, { void: 1, voidTs: now }) }];
    p.lines.forEach(l => ops.push({ coll: 'moves', d: { id: uid(), pid: l.pid, q: -r3(l.q * l.f), type: 'void', ref: p.id, ts: now } }));
    if (p.sid) { ops.push({ coll: 'sledger', d: { id: uid(), sid: p.sid, ts: now, type: 'void', amt: -p.total, ref: p.id, note: 'إلغاء ' + p.no } }); if (p.paid > 0) ops.push({ coll: 'sledger', d: { id: uid(), sid: p.sid, ts: now, type: 'adj', amt: p.paid, method: p.method, ref: p.id, note: 'استرداد مدفوع ' + p.no } }); }
    else if (p.paid > 0) ops.push({ coll: 'sledger', d: { id: uid(), sid: '', ts: now, type: 'adj', amt: p.paid, method: p.method, ref: p.id, note: 'استرداد ' + p.no } });
    ops.push(logOp('purchase-void', 'إلغاء فاتورة شراء ' + p.no)); await Store.write(ops); Catalog.drawPur(); UI.toast('تم الإلغاء', 'ok');
  }
});
