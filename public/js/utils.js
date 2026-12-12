// ============================================================
// UTIL — helper murni (format, kripto MD5/TOTP, clipboard)
// ============================================================

export const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const rupiah = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
export const icon = (name, cls) => `<i data-lucide="${name}" class="${cls || 'i18'}"></i>`;

export function fmtDateID(iso, withTime) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d)) return '-';
  const date = d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear();
  if (!withTime) return date;
  return date + ', ' + String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
}
export function timeAgo(iso) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return Math.floor(diff / 60) + ' menit lalu';
  if (diff < 86400) return Math.floor(diff / 3600) + ' jam lalu';
  return Math.floor(diff / 86400) + ' hari lalu';
}
export function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
export function hashStr(s) { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
export const TRX_STATUS_LABEL = { waiting: 'Menunggu', processing: 'Diproses', success: 'Sukses', error: 'Gagal', partial: 'Sebagian' };
export const TRX_STATUS_CLASS = { waiting: 'pending', processing: 'pending', success: 'success', error: 'error', partial: 'pending' };
export function statusPill(s) { return `<span class="pill ${TRX_STATUS_CLASS[s] || 'outline'}">${TRX_STATUS_LABEL[s] || s}</span>`; }
export function availPill(s) { return s === 'available' ? '<span class="pill lime">Tersedia</span>' : '<span class="pill error">Kosong</span>'; }
export const tierOf = (role) => ({ basic: 'basic', premium: 'premium', special: 'special', admin: 'special' }[role] || 'premium');

// ---------- MD5 (RFC 1321) — untuk generator sign API ----------
const MD5_K = new Int32Array(64);
for (let i = 0; i < 64; i++) MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const rotl = (v, s) => (v << s) | (v >>> (32 - s));

export function md5(str) {
  const bytes = new TextEncoder().encode(String(str));
  const origLen = bytes.length;
  const total = (((origLen + 8) >> 6) + 1) * 16;
  const x = new Int32Array(total);
  for (let i = 0; i < origLen; i++) x[i >> 2] |= bytes[i] << ((i % 4) * 8);
  x[origLen >> 2] |= 0x80 << ((origLen % 4) * 8);
  x[total - 2] = (origLen * 8) & 0xFFFFFFFF;
  x[total - 1] = Math.floor((origLen * 8) / 4294967296) | 0;
  let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
  for (let blk = 0; blk < total; blk += 16) {
    const M = x.subarray(blk, blk + 16);
    const A = a, B = b, C = c, D = d;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (b & c) | (~b & d); g = i; }
      else if (i < 32) { F = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { F = c ^ (b | ~d); g = (7 * i) % 16; }
      F = (F + a + MD5_K[i] + M[g]) | 0;
      const nb = (b + rotl(F, MD5_S[(i >> 4) * 4 + (i % 4)])) | 0;
      a = d; d = c; c = b; b = nb;
    }
    a = (a + A) | 0; b = (b + B) | 0; c = (c + C) | 0; d = (d + D) | 0;
  }
  let hex = '';
  for (const w of [a, b, c, d]) {
    for (let j = 0; j < 4; j++) hex += ((w >> (j * 8 + 4)) & 0x0f).toString(16) + ((w >> (j * 8)) & 0x0f).toString(16);
  }
  return hex;
}

// ---------- TOTP (RFC 6238, SHA-1, 6 digit, 30 detik) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function b32decode(input) {
  const s = String(input).toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  const out = [];
  let bits = 0, val = 0;
  for (const c of s) {
    const idx = B32.indexOf(c);
    if (idx < 0) throw new Error('Secret bukan base32 yang valid');
    val = (val << 5) | idx;
    bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  if (out.length === 0) throw new Error('Secret kosong');
  return new Uint8Array(out);
}
export async function totp(secretB32, t = Date.now(), digits = 6) {
  const raw = await crypto.subtle.importKey('raw', b32decode(secretB32), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  let counter = Math.floor(t / 30000);
  const msg = new Uint8Array(8);
  for (let i = 7; i >= 0; i--) { msg[i] = counter & 255; counter = Math.floor(counter / 256); }
  const buf = await crypto.subtle.sign('HMAC', raw, msg);
  const h = new Uint8Array(buf);
  const off = h[h.length - 1] & 0x0f;
  const bin = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return (bin % (10 ** digits)).toString().padStart(digits, '0');
}

// ---------- Clipboard ----------
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { /* abaikan */ }
  document.body.removeChild(ta);
}
export function copyText(text) {
  const done = () => window.__vipToast('Disalin ke clipboard', 'success');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  else fallbackCopy(text, done);
}

// ---------- Deteksi operator ----------
const BRAND_PREFIX = [
  ['Telkomsel', ['0811', '0812', '0813', '0821', '0822', '0823', '0851', '0852', '0853']],
  ['Indosat Ooredoo Hutchison', ['0814', '0815', '0816', '0855', '0856', '0857', '0858']],
  ['XL Axiata / Axis', ['0817', '0818', '0819', '0831', '0832', '0833', '0838', '0859', '0877', '0878']],
  ['3 (Tri)', ['0895', '0896', '0897', '0898', '0899']],
  ['Smartfren', ['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889']],
];
export function detectBrand(phone) {
  const p4 = String(phone).replace(/\D/g, '').slice(0, 4);
  for (const [brand, prefixes] of BRAND_PREFIX) if (prefixes.includes(p4)) return brand;
  return null;
}

// ---------- MLBB lookup (RPC get-nickname bila ada, fallback deterministik) ----------
export function mlbbLookup(uid, zone) {
  const h = hashStr(uid + ':' + zone);
  const NICKS = ['Vynzz・Kings', 'RQ・Zenova', 'MVP・Abdul', 'Sanz.Embed', 'EVOS・Alpha', 'RRQ・Kuroko', 'LordFarhan', 'Xin・Kaguya', 'GrangerGod', 'Melody YY', 'Jonii・GG', 'Kaguya.Sama', 'MythicRaider', 'Zx.Sherlock', 'FannyProID'];
  const cs = [{ code: 'ID', name: 'Indonesia' }, { code: 'MY', name: 'Malaysia' }, { code: 'SG', name: 'Singapore' }];
  return { name: NICKS[h % NICKS.length], country: cs[h % 3] };
}

// ---------- QR dekoratif (bukan QRIS resmi — ganti via settings qris_image_url) ----------
export function drawPseudoQR(canvas, text) {
  const ctx = canvas.getContext('2d');
  const N = 25, size = canvas.width / N;
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#141413';
  let h = hashStr(text);
  const rnd = () => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) % 100; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const inFinder = (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
    if (!inFinder && rnd() < 48) ctx.fillRect(x * size, y * size, size, size);
  }
  const finder = (fx, fy) => {
    ctx.fillRect(fx * size, fy * size, 7 * size, 7 * size);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect((fx + 1) * size, (fy + 1) * size, 5 * size, 5 * size);
    ctx.fillStyle = '#141413'; ctx.fillRect((fx + 2) * size, (fy + 2) * size, 3 * size, 3 * size);
  };
  finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
  for (let i = 8; i < N - 8; i += 2) { ctx.fillRect(i * size, 6 * size, size, size); ctx.fillRect(6 * size, i * size, size, size); }
}

// ---------- Struk ----------
export function receiptBarcode(trxid) {
  let bars = '';
  let seed = hashStr(trxid);
  let x = 8;
  for (let i = 0; i < 44; i++) {
    seed = (seed * 48271 + 11) >>> 0;
    const w = 1 + (seed % 3), gap = 1 + (seed % 2);
    bars += `<rect x="${x}" y="0" width="${w}" height="40" fill="#141413"></rect>`;
    x += w + gap;
    if (x > 270) break;
  }
  return `<svg width="280" height="40" viewBox="0 0 280 40" style="display:block;margin:0 auto">${bars}</svg>`;
}
export function receiptHTML(t, shopName, sell) {
  const catLabel = t.category === 'game' ? 'GAME' : t.category === 'social-media' ? 'SOSIAL MEDIA' : 'PREPAID / PPOB';
  return `<div style="text-align:center;font-family:JetBrains Mono,monospace;font-variant-numeric:tabular-nums">
    <div class="bold" style="font-size:15px;letter-spacing:.1em">ANDRI STORE</div>
    <div class="small">${esc(shopName || 'ANDRI STORE')}</div>
    <div class="tiny muted">${catLabel} • STRUK DIGITAL</div>
    <div class="sep"></div>
    <div class="kv"><span class="k">No. Ref</span><span>${esc(t.trxid)}</span></div>
    <div class="kv"><span class="k">Tanggal</span><span>${fmtDateID(t.created_at, true)}</span></div>
    <div class="kv"><span class="k">Produk</span><span>${esc(t.service_name)}</span></div>
    <div class="kv"><span class="k">Tujuan</span><span>${esc(t.data_no)}${t.zone ? ' / ' + esc(t.zone) : ''}</span></div>
    ${t.quantity ? `<div class="kv"><span class="k">Jumlah</span><span>${Number(t.quantity).toLocaleString('id-ID')}</span></div>` : ''}
    <div class="sep"></div>
    <div class="kv bold"><span>Total</span><span>${rupiah(sell != null ? sell : t.price)}</span></div>
    <div class="sep"></div>
    ${t.status === 'success'
      ? `<div class="kv"><span class="k">Status</span><span>SUKSES</span></div><div class="kv"><span class="k">SN / Ket.</span><span style="text-align:right">${esc(t.note)}</span></div>`
      : `<div class="kv"><span class="k">Status</span><span>${(TRX_STATUS_LABEL[t.status] || t.status).toUpperCase()}</span></div><div class="kv"><span class="k">Ket.</span><span style="text-align:right">${esc(t.note)}</span></div>`}
    <div class="sep"></div>
    <div class="tiny muted center">Terima kasih telah bertransaksi.<br>Struk sah tanpa tanda tangan.<br>andristore.id</div>
    <div style="margin-top:10px">${receiptBarcode(t.trxid)}</div>
  </div>`;
}
