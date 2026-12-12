// ============================================================
// ADMIN: Transaksi — pantau & set status semua transaksi
// ============================================================
import { esc, icon, rupiah, fmtDateID, statusPill } from '../../utils.js';
import { sb, q } from '../../supabase-client.js';

export const trxFilter = { status: 'all', q: '' };

export async function render() {
  let query = sb().from('transactions').select('*').order('created_at', { ascending: false }).limit(120);
  if (trxFilter.status !== 'all') query = query.eq('status', trxFilter.status);
  const rows = await q(query);
  const filtered = trxFilter.q ? rows.filter((t) => (t.trxid + t.service_name + t.data_no).toLowerCase().includes(trxFilter.q.toLowerCase())) : rows;
  return '<h2 style="margin:8px 0 12px">' + icon('receipt', 'i18') + ' Kelola Transaksi (' + filtered.length + ')</h2>' +
    '<div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;align-items:center">' +
      '<div class="chip-row">' + [['all', 'Semua'], ['waiting', 'Menunggu'], ['processing', 'Diproses'], ['success', 'Sukses'], ['error', 'Gagal']].map((s) =>
        '<button class="chip' + (trxFilter.status === s[0] ? ' active' : '') + '" data-action="adm-trx-filter" data-status="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>' +
      '<div class="input-wrap" style="flex:1;min-width:180px"><input class="input" id="adm-trx-search" placeholder="Cari trxid / produk / tujuan…" value="' + esc(trxFilter.q) + '" data-input="adm-trx-search"></div></div>' +
    '<div class="admin-table-wrap"><table class="admin-tbl"><thead><tr><th>TrxID / Waktu</th><th>Pengguna → Tujuan</th><th>Produk</th><th>Status</th><th>Keterangan</th><th>Aksi</th></tr></thead><tbody>' +
    (filtered.map((t) => '<tr><td><div class="mono bold small">' + esc(t.trxid) + '</div><div class="tiny muted mono">' + fmtDateID(t.created_at, true) + '</div></td>' +
      '<td><div class="mono small">' + esc(t.data_no) + (t.zone ? ' (' + esc(t.zone) + ')' : '') + '</div><div class="tiny muted">' + esc(t.category) + '</div></td>' +
      '<td><div class="bold small">' + esc(t.service_name) + '</div><div class="tiny mono muted">' + rupiah(t.price) + '</div></td>' +
      '<td>' + statusPill(t.status) + '</td>' +
      '<td style="max-width:220px"><div class="tiny">' + esc(t.note) + '</div></td>' +
      '<td><button class="mini-btn" data-action="adm-trx-set" data-trxid="' + esc(t.trxid) + '" data-status="' + esc(t.status) + '" data-note="' + esc(t.note) + '">' + icon('settings-2', 'i12') + ' Set Status</button></td></tr>').join('') ||
      '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary)">Tidak ada transaksi.</td></tr>') +
    '</tbody></table></div>' +
    '<p class="tiny muted" style="margin-top:8px">Mengubah status ke <strong>Gagal</strong> otomatis mengembalikan saldo pengguna (dan menariknya kembali bila diubah ke Sukses) — ditangani RPC <span class="mono">admin_set_trx_status</span>.</p>';
}

export function openSetStatusModal(trxid, status, note) {
  import('../../components.js').then(({ openModal }) => {
    import('../../utils.js').then(({ icon: ic }) => {
      openModal(
        '<div class="modal-head"><strong>Set Status — ' + esc(trxid) + '</strong><button class="icon-btn" data-action="modal-close">' + ic('x', 'i16') + '</button></div>' +
        '<div class="modal-body"><form data-form="adm-trx-status">' +
          '<div class="field"><label class="label">Status Baru</label><select class="input" name="status">' +
            [['waiting', 'Menunggu'], ['processing', 'Diproses'], ['success', 'Sukses'], ['error', 'Gagal (refund otomatis)'], ['partial', 'Sebagian']].map((s) => '<option value="' + s[0] + '"' + (status === s[0] ? ' selected' : '') + '>' + s[1] + '</option>').join('') + '</select></div>' +
          '<div class="field"><label class="label">Keterangan / SN</label><textarea class="input" name="note" rows="3" placeholder="Contoh: SN: 8371 0029 4455 66">' + esc(note || '') + '</textarea></div>' +
          '<button class="btn wide" type="submit" data-trxid="' + esc(trxid) + '">' + ic('check', 'i16') + ' Terapkan</button>' +
        '</form></div>');
    });
  });
}

export async function setStatus(trxid, status, note) {
  const { error } = await sb().rpc('admin_set_trx_status', { p_trxid: trxid, p_status: status, p_note: note });
  if (error) throw new Error(error.message);
}
