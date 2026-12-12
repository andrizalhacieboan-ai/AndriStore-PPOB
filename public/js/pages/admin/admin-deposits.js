// ============================================================
// ADMIN: Deposit — setujui / tolak permintaan deposit manual
// ============================================================
import { esc, icon, rupiah, fmtDateID } from '../../utils.js';
import { sb, q } from '../../supabase-client.js';

let depFilter = 'waiting';
export function setDepFilter(v) { depFilter = v; }

export async function render() {
  const rows = await q(sb().from('deposits').select('*').order('created_at', { ascending: false }).limit(100));
  const shown = depFilter === 'all' ? rows : rows.filter((d) => d.status === depFilter);
  return '<h2 style="margin:8px 0 12px">' + icon('wallet', 'i18') + ' Kelola Deposit (' + shown.length + ')</h2>' +
    '<div class="chip-row" style="margin-bottom:12px">' + [['waiting', 'Menunggu'], ['success', 'Berhasil'], ['rejected', 'Ditolak'], ['expired', 'Kedaluwarsa'], ['all', 'Semua']].map((s) =>
      '<button class="chip' + (depFilter === s[0] ? ' active' : '') + '" data-action="adm-dep-filter" data-status="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>' +
    '<div class="admin-table-wrap"><table class="admin-tbl"><thead><tr><th>ID / Waktu</th><th>Metode</th><th>Nominal</th><th>Total Bayar</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
    (shown.map((d) => '<tr><td><div class="mono bold small">' + esc(d.depid) + '</div><div class="tiny muted mono">' + fmtDateID(d.created_at, true) + '</div></td>' +
      '<td class="small">' + esc(d.method.toUpperCase()) + '</td>' +
      '<td class="mono">' + rupiah(d.amount) + '</td>' +
      '<td class="mono bold">' + rupiah(d.total) + (d.unique_code ? '<div class="tiny muted">kode unik +' + d.unique_code + '</div>' : '') + '</td>' +
      '<td>' + ({ waiting: '<span class="pill pending">Menunggu</span>', success: '<span class="pill success">Berhasil</span>', rejected: '<span class="pill error">Ditolak</span>', expired: '<span class="pill error">Kedaluwarsa</span>' }[d.status] || d.status) +
        (d.paid_at ? '<div class="tiny muted">ditandai bayar</div>' : '') + '</td>' +
      '<td>' + (d.status === 'waiting' ? '<div class="actions"><button class="mini-btn" data-action="adm-dep-approve" data-depid="' + esc(d.depid) + '" style="color:var(--status-success-fg)">' + icon('check', 'i12') + ' Setujui</button>' +
        '<button class="mini-btn" data-action="adm-dep-reject" data-depid="' + esc(d.depid) + '" style="color:var(--status-error-fg)">' + icon('x', 'i12') + ' Tolak</button></div>' : '<span class="tiny muted">—</span>') + '</td></tr>').join('') ||
      '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary)">Tidak ada deposit pada filter ini.</td></tr>') +
    '</tbody></table></div>' +
    '<p class="tiny muted" style="margin-top:8px">Menyetujui deposit mengkreditkan saldo pengguna sebesar nominal (bukan biaya admin) via RPC <span class="mono">admin_approve_deposit</span> — atomik dengan jurnal mutasi.</p>';
}

export async function approve(depid) {
  const { error } = await sb().rpc('admin_approve_deposit', { p_depid: depid });
  if (error) throw new Error(error.message);
}
export async function reject(depid) {
  const { error } = await sb().rpc('admin_reject_deposit', { p_depid: depid, p_note: 'Ditolak admin' });
  if (error) throw new Error(error.message);
}
