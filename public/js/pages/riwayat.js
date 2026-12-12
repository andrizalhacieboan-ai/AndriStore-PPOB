// ============================================================
// PAGE: RIWAYAT — filter tab/status, struk, cetak
// ============================================================
import { esc, icon, rupiah, fmtDateID, statusPill, receiptHTML } from '../utils.js';
import { sb, q } from '../supabase-client.js';
import { session } from '../store.js';
import { openModal, supportWidgetHTML } from '../components.js';
import { pageHead } from '../router.js';

export const riwayatState = { tab: 'all', status: 'all' };
let currentReceipt = null;

export async function PageRiwayat() {
  const list = await riwayatListHTML();
  return {
    chrome: 'app',
    html:
      pageHead('Riwayat Transaksi', 'Kelola order, salin SN, dan cetak struk untuk konsumen.') +
      '<div class="chip-row" style="margin-bottom:10px">' +
        [['all', 'Semua'], ['prepaid', 'Prepaid'], ['game', 'Game'], ['social-media', 'Sosial Media']].map((t) => '<button class="chip' + (riwayatState.tab === t[0] ? ' active' : '') + '" data-action="riwayat-tab" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div class="chip-row" style="margin-bottom:14px">' +
        [['all', 'Semua Status'], ['success', 'Sukses'], ['waiting', 'Menunggu'], ['processing', 'Diproses'], ['error', 'Gagal']].map((t) => '<button class="chip' + (riwayatState.status === t[0] ? ' active' : '') + '" data-action="riwayat-status" data-status="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div id="riwayat-list">' + list + '</div>' +
      supportWidgetHTML(),
  };
}

export async function riwayatListHTML() {
  let query = sb().from('transactions').select('*').order('created_at', { ascending: false }).limit(60);
  if (riwayatState.tab !== 'all') query = query.eq('category', riwayatState.tab);
  if (riwayatState.status !== 'all') query = query.eq('status', riwayatState.status);
  const rows = await q(query);
  if (!rows.length) return '<div class="card"><div class="empty-state">' + icon('history', 'i28') + '<div style="margin-top:8px">Belum ada transaksi pada filter ini.</div></div></div>';
  return '<div class="row-gap">' + rows.map((t) => {
    const catIcon = t.category === 'game' ? 'gamepad-2' : t.category === 'social-media' ? 'share-2' : 'smartphone';
    return '<div class="card-flat" style="cursor:pointer" data-action="open-receipt" data-trxid="' + esc(t.trxid) + '"><div class="row-item" style="align-items:flex-start">' +
      '<span class="squircle sm">' + icon(catIcon, 'i16') + '</span>' +
      '<div style="flex:1;min-width:0">' +
        '<div style="display:flex;justify-content:space-between;gap:8px"><div class="bold small">' + esc(t.service_name) + '</div>' + statusPill(t.status) + '</div>' +
        '<div class="tiny muted mono">' + esc(t.trxid) + ' • ' + fmtDateID(t.created_at, true) + '</div>' +
        '<div class="small mono">' + esc(t.data_no) + (t.zone ? ' <span class="muted">(' + esc(t.zone) + ')</span>' : '') + '</div>' +
        (t.quantity ? '<div class="tiny muted mono">Qty: ' + Number(t.quantity).toLocaleString('id-ID') + '</div>' : '') +
        '<div class="small" style="margin-top:5px;color:var(--text-secondary)">' + esc(t.note) + '</div>' +
      '</div>' +
      '<div style="text-align:right;flex:none"><div class="mono bold small">' + rupiah(t.price) + '</div>' +
      (t.status === 'success' ? '<button class="mini-btn" style="margin-top:6px" data-action="copy" data-copy="' + esc(t.note) + '">' + icon('copy', 'i12') + ' SN</button>' : '') +
      '</div></div></div>';
  }).join('') + '</div>';
}

export async function openReceipt(trxid) {
  const rows = await q(sb().from('transactions').select('*').eq('trxid', trxid).limit(1));
  const t = rows[0];
  if (!t) return;
  currentReceipt = t;
  const sellDefault = t.price + (t.price >= 100000 ? 2000 : t.price >= 20000 ? 1000 : 500);
  window.__receiptSell = sellDefault;
  openModal(
    '<div class="modal-head"><strong>Cetak Struk Digital</strong><button class="icon-btn" data-action="modal-close">' + icon('x', 'i16') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="banner-info" style="margin-bottom:12px">' + icon('info', 'i16') + '<span>Atur harga jual agar struk menampilkan harga Anda ke pembeli akhir (harga modal tidak tercetak).</span></div>' +
      '<div class="field"><label class="label">Nama Toko pada Struk</label><input class="input" id="receipt-shop" value="' + esc(session.profile?.full_name ? session.profile.full_name + ' Store' : 'ANDRI STORE') + '" data-input="receipt-shop"></div>' +
      '<div class="field"><label class="label">Harga Jual ke Pembeli</label><input class="input mono" id="receipt-sell" inputmode="numeric" value="' + sellDefault + '" data-input="receipt-sell"><div class="form-note" id="receipt-laba">Laba: ' + rupiah(sellDefault - t.price) + '</div></div>' +
      '<div class="card-flat receipt" id="receipt-view">' + receiptHTML(t, session.profile?.full_name ? session.profile.full_name + ' Store' : 'ANDRI STORE', sellDefault) + '</div>' +
      '<button class="btn wide" style="margin-top:14px" data-action="print-receipt">' + icon('printer', 'i16') + ' Cetak / Simpan Struk</button>' +
    '</div>',
  );
}

export function receiptRefresh(shop, sell) {
  const card = document.getElementById('receipt-view');
  if (card && currentReceipt) card.innerHTML = receiptHTML(currentReceipt, shop, sell || undefined);
  const laba = document.getElementById('receipt-laba');
  if (laba && currentReceipt) laba.textContent = 'Laba: ' + rupiah(Math.max(0, (sell || 0) - currentReceipt.price));
}

export function printReceipt() {
  const shop = (document.getElementById('receipt-shop') || {}).value || 'ANDRI STORE';
  const sell = parseInt(String((document.getElementById('receipt-sell') || {}).value || '').replace(/\D/g, ''), 10) || currentReceipt.price;
  window.__receiptShop = shop;
  document.getElementById('print-area').innerHTML = receiptHTML(currentReceipt, shop, sell);
  window.print();
}
