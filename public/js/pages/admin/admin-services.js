// ============================================================
// ADMIN: Layanan — CRUD katalog produk & harga per level
// ============================================================
import { esc, icon, availPill } from '../../utils.js';
import { sb, q } from '../../supabase-client.js';
import { loadServices } from '../../store.js';

const CATS = ['pulsa-reguler', 'pulsa-transfer', 'pulsa-internasional', 'paket-internet', 'paket-sms-telpon', 'token-pln', 'e-money', 'streaming-tv', 'game', 'joki', 'voucher', 'sosial-media', 'pascabayar'];
const TYPES = ['phone', 'phone_intl', 'pln', 'game', 'joki', 'smm', 'voucher', 'postpaid'];

export async function render() {
  const rows = await q(sb().from('services').select('*').order('category').order('sort_order'));
  return '<h2 style="margin:8px 0 12px">' + icon('package', 'i18') + ' Kelola Layanan (' + rows.length + ')</h2>' +
    '<div class="card card-pad" style="margin-bottom:14px"><strong style="display:block;margin-bottom:10px">' + icon('plus', 'i16') + ' Tambah Layanan Baru</strong>' +
    '<form data-form="adm-service-add"><div class="field-row">' +
      '<div class="field" style="margin:0"><label class="label">Kategori</label><select class="input" name="cat">' + CATS.map((c) => '<option>' + c + '</option>').join('') + '</select></div>' +
      '<div class="field" style="margin:0"><label class="label">Tipe</label><select class="input" name="type">' + TYPES.map((t) => '<option>' + t + '</option>').join('') + '</select></div></div>' +
    '<div class="field-row">' +
      '<div class="field" style="margin:0"><label class="label">Kode (unik)</label><input class="input mono" name="code" placeholder="TSC150" required></div>' +
      '<div class="field" style="margin:0"><label class="label">Nama</label><input class="input" name="name" placeholder="Telkomsel 150.000" required></div></div>' +
    '<div class="field-row"><div class="field" style="margin:0"><label class="label">Harga Basic</label><input class="input mono" name="pb" inputmode="numeric" value="0"></div><div class="field" style="margin:0"><label class="label">Harga Premium</label><input class="input mono" name="pp" inputmode="numeric" value="0"></div></div>' +
    '<div class="field-row"><div class="field" style="margin:0"><label class="label">Harga Special</label><input class="input mono" name="ps" inputmode="numeric" value="0"></div><div class="field" style="margin:0"><label class="label">Catatan</label><input class="input" name="note" placeholder="Aktif 30 hari"></div></div>' +
    '<button class="btn dark wide" type="submit" style="margin-top:12px">' + icon('save', 'i16') + ' Simpan Layanan</button></form></div>' +
    '<div class="admin-table-wrap"><table class="admin-tbl"><thead><tr><th>Produk</th><th>Basic</th><th>Premium</th><th>Special</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
    rows.map((s) => '<tr data-svc-row="' + s.id + '"><td><div class="bold">' + esc(s.name) + '</div><div class="tiny muted mono">' + esc(s.code) + ' • ' + esc(s.category) + ' • ' + esc(s.type) + (s.needs_zone ? ' • zone' : '') + '</div></td>' +
      ['price_basic', 'price_premium', 'price_special'].map((f) => '<td><input class="input mono" style="height:32px;width:96px;font-size:12px" data-svc-price="' + s.id + '" data-field="' + f + '" value="' + s[f] + '"></td>').join('') +
      '<td><select class="input" style="height:32px;font-size:12px;padding:0 6px" data-svc-status="' + s.id + '"><option value="available"' + (s.status === 'available' ? ' selected' : '') + '>Tersedia</option><option value="empty"' + (s.status === 'empty' ? ' selected' : '') + '>Kosong</option></select></td>' +
      '<td><div class="actions"><button class="mini-btn" data-action="adm-svc-save" data-id="' + s.id + '">' + icon('save', 'i12') + ' Simpan</button><button class="mini-btn" data-action="adm-svc-del" data-id="' + s.id + '" style="color:var(--status-error-fg)">' + icon('trash-2', 'i12') + '</button></div></td></tr>').join('') +
    '</tbody></table></div>' +
    '<p class="tiny muted" style="margin-top:8px">Perubahan langsung mempengaruhi harga yang dilihat & dibayar pengguna (RPC create_order membaca tabel ini).</p>';
}

export async function saveService(id, row) {
  const patch = {};
  const priceCells = row.querySelectorAll('[data-svc-price]');
  for (const c of priceCells) patch[c.dataset.field] = parseInt(c.value.replace(/\D/g, ''), 10) || 0;
  patch.status = row.querySelector('[data-svc-status]').value;
  await q(sb().from('services').update(patch).eq('id', id));
  await loadServices(true);
}

export async function addService(f) {
  const val = (n) => parseInt(f[n].value.replace(/\D/g, ''), 10) || 0;
  await q(sb().from('services').insert({
    category: f.cat.value, type: f.type.value, code: f.code.value.trim().toUpperCase(),
    name: f.name.value.trim(), note: f.note.value || '', brand: '',
    price_basic: val('pb'), price_premium: val('pp'), price_special: val('ps'),
    status: 'available', sort_order: 99,
  }));
  await loadServices(true);
}

export async function deleteService(id) {
  await q(sb().from('services').delete().eq('id', id));
  await loadServices(true);
}
