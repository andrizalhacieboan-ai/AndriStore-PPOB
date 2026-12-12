// ============================================================
// PAGE: ORDER — form dinamis per tipe layanan + pilih produk
// ============================================================
import { esc, icon, rupiah, detectBrand, mlbbLookup, statusPill, availPill, tierOf } from '../utils.js';
import { session, loadServices, refreshBalance } from '../store.js';
import { supportWidgetHTML, refreshIcons } from '../components.js';
import { pageHead, currentPath } from '../router.js';

// State modul (dipakai controller app.js)
export const orderState = {
  sel: null,        // produk terpilih (baris services)
  ctx: {},          // input pengguna: data, zone, additional, quantity
  lastTrx: null,    // transaksi terakhir di kategori ini
  gameFilter: null,
  billInfo: null,
  plnOk: false,
};
export function resetOrderState() {
  Object.assign(orderState, { sel: null, ctx: {}, lastTrx: null, gameFilter: null, billInfo: null, plnOk: false });
}

const CATEGORY_TITLES = {
  'pulsa-reguler': ['Pulsa Reguler', 'smartphone'], 'pulsa-transfer': ['Pulsa Transfer', 'send'],
  'pulsa-internasional': ['Pulsa Internasional', 'globe'], 'paket-internet': ['Paket Internet', 'wifi'],
  'paket-sms-telpon': ['Paket SMS & Telepon', 'message-square'], 'token-pln': ['Token PLN', 'zap'],
  'e-money': ['Saldo E-Money', 'wallet'], 'streaming-tv': ['Streaming & TV', 'tv'],
  'game': ['Top-Up Game', 'gamepad-2'], 'joki': ['Joki Game', 'shield-check'],
  'voucher': ['Voucher Digital', 'gift'], 'sosial-media': ['Sosial Media', 'share-2'],
  'pascabayar': ['Pascabayar & Lainnya', 'building-2'],
};
export const DB_CATEGORY = { 'pulsa-reguler': 'prepaid', 'pulsa-transfer': 'prepaid', 'pulsa-internasional': 'prepaid', 'paket-internet': 'prepaid', 'paket-sms-telpon': 'prepaid', 'token-pln': 'prepaid', 'e-money': 'prepaid', 'streaming-tv': 'prepaid', 'voucher': 'prepaid', 'pascabayar': 'prepaid', 'game': 'game', 'joki': 'game', 'sosial-media': 'social-media' };
export const ORDER_CATEGORY_TITLES = CATEGORY_TITLES;

export function svcByCategory(slug) {
  return (session.services || []).filter((s) => s.category === slug);
}

export function productPrice(item) {
  const tier = tierOf(session.profile?.role);
  return item['price_' + tier] || 0;
}

export async function PageOrder(slug, query) {
  const services = await loadServices();
  const items = svcByCategory(slug);
  const meta = CATEGORY_TITLES[slug];
  if (!meta || !items.length) {
    return { chrome: 'app', html: pageHead('Kategori tidak ditemukan', 'Periksa kembali tautan Anda.') };
  }
  const [title, ic] = meta;
  const preselect = query && query.get ? query.get('code') : null;
  if (preselect) orderState.sel = items.find((i) => i.code === preselect) || null;

  const backLink = '<a href="#/" class="icon-btn back-btn" aria-label="Kembali">' + icon('chevron-left', 'i18') + '</a>';
  const type = items[0].type;
  let form = '';

  if (type === 'phone' || type === 'phone_intl') {
    form = '<div class="field"><label class="label">Nomor Tujuan</label><div class="input-wrap"><input class="input mono" inputmode="tel" placeholder="08xxxxxxxxxx" data-input="order-phone" id="order-target">' +
      '<button type="button" class="suffix mini-btn" data-action="recent-numbers">' + icon('history', 'i14') + ' Riwayat</button></div>' +
      '<div id="brand-detect" style="margin-top:8px"></div><div id="recent-list"></div></div>';
  } else if (type === 'pln') {
    form = '<div class="field"><label class="label">ID Pelanggan / Nomor Meter</label><div class="input-wrap"><input class="input mono" inputmode="numeric" placeholder="Contoh: 543211234567" data-input="order-phone" id="order-target" maxlength="14">' +
      '<button type="button" class="suffix mini-btn" data-action="cek-pln">Cek ID</button></div><div id="pln-info" style="margin-top:8px"></div></div>';
  } else if (type === 'game') {
    const games = [...new Set(items.map((i) => i.brand))];
    form = '<div class="chip-row" style="margin-bottom:14px">' + games.map((g, i) => {
      const on = orderState.gameFilter ? orderState.gameFilter === g : i === 0;
      return '<button class="chip' + (on ? ' active' : '') + '" data-action="game-filter" data-game="' + esc(g) + '">' + esc(g) + '</button>';
    }).join('') + '</div>' +
      '<div class="field"><label class="label">User ID</label><input class="input mono" inputmode="numeric" placeholder="Contoh: 136216325" data-input="order-target-input" id="order-target"></div>' +
      '<div class="field" id="zone-field"><label class="label">Zone ID</label><input class="input mono" inputmode="numeric" placeholder="Contoh: 2685" id="order-zone" data-input="order-zone-input"></div>' +
      '<button class="btn secondary wide" type="button" data-action="cek-nickname">' + icon('search', 'i16') + ' Cek Nickname</button><div id="nickname-box" style="margin-top:10px"></div>';
  } else if (type === 'joki') {
    form = '<div class="banner-warn" style="margin-bottom:14px">' + icon('alert-triangle', 'i16') + '<span>Jangan login ke akun selama pengerjaan (<em>tabrak login</em>) dan matikan verifikasi dua langkah yang menghambat tim joki.</span></div>' +
      '<div class="field"><label class="label">Email / Login Akun</label><input class="input mono" placeholder="email@akun.game" id="order-target" data-input="order-target-input"></div>' +
      '<div class="field"><label class="label">Password / Zone</label><input class="input" type="password" placeholder="Password akun game" id="order-zone" data-input="order-zone-input"></div>' +
      '<div class="field"><label class="label">Data Tambahan — format: Login|Nickname|Hero|Catatan</label><textarea class="input" rows="3" id="order-additional" placeholder="Contoh: moonton|rzkystore|Lancelot|Prioritas jam malam"></textarea></div>';
  } else if (type === 'smm') {
    form = '<div class="field"><label class="label">Link / Username Target</label><input class="input mono" placeholder="instagram.com/namaanda" id="order-target" data-input="order-target-input"></div>' +
      '<div class="field"><label class="label">Jumlah <span id="smm-range" class="muted">(rentang tampil di produk)</span></label><input class="input mono" inputmode="numeric" placeholder="Contoh: 1000" id="order-qty" data-input="order-qty"><div class="form-note" id="smm-calc"></div></div>' +
      '<div class="banner-warn">' + icon('alert-triangle', 'i16') + '<span>Akun target wajib <strong>publik</strong> dan tidak boleh mengganti username selama pesanan berstatus Menunggu/Diproses.</span></div>';
  } else if (type === 'postpaid') {
    form = '<div class="field"><label class="label">Nomor / ID Pelanggan</label><div class="input-wrap"><input class="input mono" placeholder="Nomor pelanggan" id="order-target" data-input="order-target-input">' +
      '<button type="button" class="suffix mini-btn" data-action="cek-tagihan">Cek Tagihan</button></div><div id="bill-box" style="margin-top:8px"></div></div>';
  } else {
    form = '<div class="banner-info">' + icon('info', 'i16') + '<span>Pilih produk di bawah. Kode voucher / detail pengiriman akan muncul pada Serial Number (SN) setelah transaksi sukses.</span></div>';
  }

  return {
    chrome: 'app',
    html:
      pageHead('<span style="display:inline-flex;align-items:center;gap:10px">' + backLink + esc(title) + '</span>', 'Harga modal level ' + esc(session.profile?.role || 'basic') + ' • diproses otomatis 24 jam') +
      '<div id="order-result-slot">' + (orderState.lastTrx ? orderResultHTML(orderState.lastTrx) : '') + '</div>' +
      '<div class="card card-pad">' + form + '</div>' +
      '<div class="section-gap"></div>' +
      '<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px"><strong>' + icon('package', 'i16') + ' Pilih Produk</strong><span class="tiny muted mono" id="product-count"></span></div>' +
      '<div id="product-list">' + productListHTML(slug, '') + '</div>' +
      '<div id="checkout-slot"></div>' +
      supportWidgetHTML(),
    mount: mountOrder,
  };
}

export function productListHTML(slug, q) {
  let items = svcByCategory(slug);
  if (orderState.gameFilter) items = items.filter((i) => i.brand === orderState.gameFilter);
  if (q) items = items.filter((i) => (i.name + ' ' + i.code).toLowerCase().includes(q.toLowerCase()));
  const type = items.length ? items[0].type : '';
  const rows = items.map((it) => {
    const price = productPrice(it);
    const priceTxt = type === 'smm' ? rupiah(price) + ' <span class="tiny muted">/ 1.000</span>' : rupiah(price);
    const note = type === 'smm' ? 'Min ' + Number(it.min_qty).toLocaleString('id-ID') + ' • Max ' + Number(it.max_qty).toLocaleString('id-ID') + ' • ' + esc(it.note) : esc(it.note);
    const selected = orderState.sel && orderState.sel.code === it.code;
    return '<button class="card-flat' + (selected ? ' selected' : '') + '" style="width:100%;text-align:left;margin-bottom:10px;display:block" data-action="select-product" data-code="' + esc(it.code) + '">' +
      '<div class="row-item" style="padding:12px 14px">' +
        '<span class="squircle sm' + (selected ? ' selected' : '') + '">' + icon('package', 'i16') + '</span>' +
        '<div style="flex:1;min-width:0">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div class="bold small">' + esc(it.name) + '</div>' + availPill(it.status) + '</div>' +
          '<div class="tiny muted mono">' + esc(it.code) + '</div>' +
          '<div class="tiny muted">' + note + '</div>' +
        '</div>' +
        '<div style="text-align:right;flex:none"><div class="mono bold small">' + priceTxt + '</div><div class="tiny muted">Harga ' + esc(session.profile?.role || 'basic') + '</div></div>' +
      '</div></button>';
  }).join('');
  return rows || '<div class="empty-state">Tidak ada produk yang cocok dengan pencarian.</div>';
}

export function checkoutBarHTML() {
  if (!orderState.sel) return '';
  return '<div class="checkout-bar" id="checkout-bar">' +
    '<div style="flex:1;min-width:0"><div class="tiny muted">Total harga (' + esc(session.profile?.role || 'basic') + ')</div><div class="mono xbold" style="font-size:16px">' + rupiah(orderTotalPrice()) + '</div></div>' +
    '<button class="btn" data-action="open-checkout" style="flex:none">Lanjut Bayar ' + icon('arrow-right', 'i16') + '</button></div>';
}
export function orderTotalPrice() {
  if (!orderState.sel) return 0;
  const it = orderState.sel;
  const base = productPrice(it);
  if (it.type === 'smm') {
    const qty = parseInt(orderState.ctx.quantity || '0', 10);
    return Math.ceil(base * qty / 1000);
  }
  return base;
}

export function orderResultHTML(trx) {
  return '<div class="card card-pad" style="margin-bottom:14px;background:var(--bg-surface)" id="order-result">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><strong>Transaksi Terakhir</strong>' + statusPill(trx.status) + '</div>' +
    '<div class="small muted mono" style="margin-bottom:4px">' + esc(trx.trxid) + '</div>' +
    '<div class="bold small">' + esc(trx.service_name) + ' • ' + esc(trx.data_no) + (trx.zone ? ' (' + esc(trx.zone) + ')' : '') + '</div>' +
    '<div class="small" style="margin-top:6px">' + esc(trx.note) + '</div>' +
    '<div style="display:flex;gap:8px;margin-top:10px"><a href="#/riwayat" class="mini-btn">' + icon('history', 'i14') + ' Lihat Riwayat</a><button class="mini-btn" data-action="copy" data-copy="' + esc(trx.trxid) + '">' + icon('copy', 'i14') + ' Salin TrxID</button></div>' +
  '</div>';
}

export function updateCheckoutBar() {
  const slot = document.getElementById('checkout-slot');
  if (!slot) return;
  slot.innerHTML = checkoutBarHTML();
  refreshIcons();
}

export function mountOrder() {
  updateCheckoutBar();
  // Polling status transaksi terakhir (nyata dari DB)
  if (orderState.lastTrx) {
    const trxid = orderState.lastTrx.trxid;
    const timer = setInterval(async () => {
      if (!document.getElementById('order-result')) { clearInterval(timer); return; }
      try {
        const { sb, q } = await import('../supabase-client.js');
        const rows = await q(sb().from('transactions').select('*').eq('trxid', trxid).limit(1));
        if (rows[0] && rows[0].status !== orderState.lastTrx.status) {
          orderState.lastTrx = rows[0];
          const slot = document.getElementById('order-result-slot');
          if (slot) { slot.innerHTML = orderResultHTML(orderState.lastTrx); refreshIcons(); }
          if (rows[0].status === 'success') window.__vipToast('Top-up berhasil!', 'success');
          if (rows[0].status === 'error') window.__vipToast('Transaksi gagal — saldo di-refund', 'error');
        }
      } catch (e) { clearInterval(timer); }
    }, 4000);
  }
}
