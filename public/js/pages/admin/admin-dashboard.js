// ============================================================
// ADMIN: Dashboard — statistik global (v_admin_stats)
// ============================================================
import { esc, icon, rupiah } from '../../utils.js';
import { sb, q } from '../../supabase-client.js';

export async function render() {
  let s = {};
  let recent = [];
  try { s = (await q(sb().from('v_admin_stats').select('*').limit(1)))[0] || {}; } catch (e) { s = { _err: e.message }; }
  try { recent = await q(sb().from('transactions').select('trxid,service_name,status,price,created_at').order('created_at', { ascending: false }).limit(8)); } catch (e) { recent = []; }

  const stat = (label, val, cls) =>
    '<div class="card-flat stat-card"><div class="tiny muted upper bold">' + label + '</div><div class="stat-num mono ' + (cls || '') + '">' + val + '</div></div>';

  return '<h2 style="margin:8px 0 12px">' + icon('layout-dashboard', 'i18') + ' Statistik Platform</h2>' +
    (s._err ? '<div class="banner-err">' + icon('alert-triangle', 'i16') + '<span>' + esc(s._err) + ' — pastikan schema.sql sudah dijalankan.</span></div>' :
    '<div class="stat-grid">' +
      stat('Total Pengguna', Number(s.total_users || 0).toLocaleString('id-ID')) +
      stat('Total Transaksi', Number(s.total_trx || 0).toLocaleString('id-ID')) +
      stat('Omzet Sukses', rupiah(s.omzet_total || 0), 'red') +
      stat('Total Deposit Masuk', rupiah(s.deposit_total || 0), 'teal') +
      stat('Trx Sukses', Number(s.trx_success || 0).toLocaleString('id-ID')) +
      stat('Trx Menunggu', Number(s.trx_waiting || 0).toLocaleString('id-ID'), s.trx_waiting ? 'red' : '') +
      stat('Trx Gagal', Number(s.trx_error || 0).toLocaleString('id-ID')) +
      stat('Deposit Menunggu', Number(s.deposits_waiting || 0).toLocaleString('id-ID'), s.deposits_waiting ? 'red' : '') +
    '</div>') +
    '<div class="section-gap"></div>' +
    '<div class="admin-table-wrap"><table class="admin-tbl"><thead><tr><th>TrxID</th><th>Produk</th><th>Status</th><th>Harga</th><th>Waktu</th></tr></thead><tbody>' +
    (recent.map((t) => '<tr><td class="mono">' + esc(t.trxid) + '</td><td>' + esc(t.service_name) + '</td>' +
      '<td>' + ({ waiting: '<span class="pill pending">Menunggu</span>', processing: '<span class="pill pending">Diproses</span>', success: '<span class="pill success">Sukses</span>', error: '<span class="pill error">Gagal</span>', partial: '<span class="pill pending">Sebagian</span>' }[t.status] || t.status) + '</td>' +
      '<td class="mono">' + rupiah(t.price) + '</td><td class="mono tiny">' + esc(String(t.created_at).slice(0, 16).replace('T', ' ')) + '</td></tr>').join('') ||
      '<tr><td colspan="5" style="text-align:center;color:var(--text-secondary)">Belum ada transaksi.</td></tr>') +
    '</tbody></table></div>';
}
