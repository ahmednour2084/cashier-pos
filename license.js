'use strict';
/* نظام ترخيص بسيط وغير متصل: ملف/كود موقّع بمفتاح خاص عند البائع، والتحقق بالمفتاح العام داخل config.js.
   ملاحظة: الحماية على جهاز العميل لا يمكن أن تكون مطلقة، الهدف منع الاستخدام العادي بدون ترخيص. */
const License = {
  b64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; },
  installId() { return Store.meta.iid || ''; },
  async verify(code) {
    const pk = window.PRODUCT.LICENSE_PUBLIC_KEY; if (!pk) throw new Error('هذه النسخة غير مجهزة لقبول التراخيص');
    const parts = String(code || '').replace(/\s+/g, '').split('.'); if (parts.length !== 2) throw new Error('كود التفعيل غير صحيح');
    const key = await crypto.subtle.importKey('jwk', pk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, this.b64u(parts[1]), this.b64u(parts[0]));
    if (!ok) throw new Error('كود التفعيل غير صحيح');
    const p = JSON.parse(new TextDecoder().decode(this.b64u(parts[0])));
    if (p.iid && p.iid !== '*' && p.iid !== this.installId()) throw new Error('كود التفعيل ده لجهاز تاني');
    if (p.exp && p.exp < Date.now()) throw new Error('كود التفعيل منتهي');
    return p;
  },
  async status() {
    const P = window.PRODUCT; if (!P.LICENSE_REQUIRED) return { ok: true, mode: 'off' };
    const now = Date.now(), last = Store.meta.lastSeen || 0;
    const tamper = last && now < last - 86400000;
    if (!tamper && now > last) Store.setMeta('lastSeen', now);
    if (Store.meta.license) {
      try { const p = await this.verify(Store.meta.license); if (!tamper) return { ok: true, mode: 'licensed', info: p, daysLeft: p.exp ? Math.ceil((p.exp - now) / 86400000) : null }; } catch (e) { }
    }
    if (!Store.meta.trialStart) { await Store.setMeta('trialStart', now); }
    const left = Math.ceil((Store.meta.trialStart + P.TRIAL_DAYS * 86400000 - now) / 86400000);
    if (!tamper && left > 0) return { ok: true, mode: 'trial', daysLeft: left };
    return { ok: false, mode: 'expired', tamper };
  },
  async activate(code) { const p = await this.verify(code); await Store.setMeta('license', code.replace(/\s+/g, '')); return p; }
};
