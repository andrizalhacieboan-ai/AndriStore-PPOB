// ============================================================
// ADMIN: Pengguna — daftar profile, ubah role, sesuaikan saldo
// ============================================================
import { esc, icon, rupiah } from '../../utils.js';
import { sb, q } from '../../supabase-client.js';

let search = '';
export function setSearch(v) { search = v; }

export async function render() {
  let query = sb().from('profiles').select('*').order('registered_at', { ascending: false }).limit(100);
  if (search) query = query.or('username.ilike.*' + search + '*,full_name.ilike.*' + search + '*,email.ilike.*' + search + '*');
  const rows = await q(query);
  return '<h2 style="margin:8px 0 12px">' + icon('users', 'i18') + ' Kelola Pengguna (' + rows.length + ')</h2>' +
    '<div class="input-wrap" style="margin-bottom:12px;max-width:420px"><input class="input" id="adm-user-search" placeholder="Cari username / nama / email…" value="' + esc(search) + '" data-input="adm-user-search"></div>' +
    '<div class="admin-table-wrap"><table class="admin-tbl"><thead><tr><th>Pengguna</th><th>Role</th><th>Saldo</th><th>Poin</th><th>Aksi Saldo</th></tr></thead><tbody>' +
    (rows.map((u) => '<tr><td><div class="bold">' + esc(u.full_name || '-') + '</div><div class="tiny muted mono">@' + esc(u.username) + ' • ' + esc(u.email) + '</div></td>' +
      '<td><select class="input" style="height:34px;font-size:12px;padding:0 8px" data-role-select="' + u.id + '">' +
        ['basic', 'premium', 'special', 'admin'].map((r) => '<option value="' + r + '"' + (u.role === r ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></td>' +
      '<td class="mono bold">' + rupiah(u.balance) + '</td>' +
      '<td class="mono">' + Number(u.point).toLocaleString('id-ID') + '</td>' +
      '<td><div class="actions">' +
        '<button class="mini-btn" data-action="adm-bal" data-user="' + u.id + '" data-dir="1">' + icon('plus', 'i12') + ' Tambah</button>' +
        '<button class="mini-btn" data-action="adm-bal" data-user="' + u.id + '" data-dir="-1">' + icon('minus', 'i12') + ' Kurangi</button>' +
      '</div></td></tr>').join('') ||
      '<tr><td colspan="5" style="text-align:center;color:var(--text-secondary)">Tidak ada pengguna cocok.</td></tr>') +
    '</tbody></table></div>';
}

export async function setRole(userId, role) {
  await q(sb().from('profiles').update({ role }).eq('id', userId));
}
