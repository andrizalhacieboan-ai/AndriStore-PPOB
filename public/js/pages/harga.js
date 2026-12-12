// ============================================================
// PAGE: DAFTAR HARGA — tabel 3 tier publik + pencarian
// ============================================================
import { esc, icon, rupiah, availPill, tierOf } from '../utils.js';
import { loadServices, session } from '../store.js';
import { pageHead } from '../router.js';

export const priceState = { cat: null, q: '' };

const CAT_TITLES = {
  'pulsa-reguler': 'Pulsa Reguler', 'pulsa-transfer': 'Pulsa Transfer', 'pulsa-internasional': 'Pulsa Internasional',
  'paket-internet': 'Paket Internet', 'paket-sms-telpon': 'Paket SMS & Telepon', 'token-pln': 'Token PLN',
  'e-money': 'Saldo E-Money', 'streaming-tv': 'Streaming & TV', 'game': 'Top-Up Game', 'joki': 'Joki Game',
  'voucher': 'Voucher Digital', 'sosial-media': 'Sosial Media', 'pascabayar': 'Pascabayar & Lainnya',
};

export async function PagePriceList() {
  const services = await loadServices();
  if (!priceState.cat || !services.some((s) => s.category === priceState.cat)) priceState.cat = services[0]?.category || null;
  const cats = [...new Set(services.map((s) => s.category))];
  return {
    chrome: 'public',
    html:
      pageHead('Daftar Harga Lengkap', 'Perbandingan harga modal per level — diperbarui real-time dari database.') +
      '<div class="chip-row" style="margin-bottom:10px">' + cats.map((c) => '<button class="chip' + (priceState.cat === c ? ' active' : '') + '" data-action="price-cat" data-cat="' + esc(c) + '">' + esc(CAT_TITLES[c] || c) + '</button>').join('') + '</div>' +
      '<div class="input-wrap" style="margin-bottom:12px"><input class="input" placeholder="Cari produk / kode SKU…" value="' + esc(priceState.q) + '" data-input="price-search">' +
      '<span class="suffix" style="color:var(--text-secondary)">' + icon('search', 'i16') + '</span></div>' +
      '<div id="price-table">' + priceTableHTML() + '</div>',
  };
}

export function priceTableHTML() {
  const items = (session.services || []).filter((s) => s.category === priceState.cat)
    .filter((s) => !priceState.q || (s.name + ' ' + s.code).toLowerCase().includes(priceState.q.toLowerCase()));
  const tier = session.user ? tierOf(session.profile?.role) : null;
  const smm = items.length && items[0].type === 'smm';
  return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
    '<th>Produk</th><th>Kode</th>' +
    ['basic', 'premium', 'special'].map((t) => '<th' + (t === tier ? ' style="background:var(--accent-lime)"' : '') + '>' + t.toUpperCase() + (t === tier ? ' • ANDA' : '') + '</th>').join('') +
    '<th>Status</th></tr></thead><tbody>' +
    (items.map((it) =>
      '<tr><td><div class="bold">' + esc(it.name) + '</div><div class="tiny muted">' + esc(smm ? 'Min ' + Number(it.min_qty).toLocaleString('id-ID') + ' / Max ' + Number(it.max_qty).toLocaleString('id-ID') : it.note) + '</div></td>' +
      '<td class="mono">' + esc(it.code) + '</td>' +
      ['basic', 'premium', 'special'].map((t) => '<td class="num mono"' + (t === tier ? ' style="font-weight:700"' : '') + '>' + rupiah(it['price_' + t]) + (smm ? '<span class="tiny muted"> /rb</span>' : '') + '</td>').join('') +
      '<td>' + availPill(it.status) + '</td></tr>').join('') ||
      '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary)">Tidak ada produk cocok.</td></tr>') +
    '</tbody></table></div>' +
    (smm ? '<p class="tiny muted" style="margin-top:8px">Harga per 1.000 unit. Total dihitung proporsional sesuai jumlah order.</p>' : '');
}
