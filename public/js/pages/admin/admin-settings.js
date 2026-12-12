// ============================================================
// ADMIN: Pengaturan — editor key/value settings platform
// ============================================================
import { esc, icon } from '../../utils.js';
import { sb, q } from '../../supabase-client.js';
import { loadSettings } from '../../store.js';

export async function render() {
  const rows = await q(sb().from('settings').select('*').order('key'));
  return '<h2 style="margin:8px 0 12px">' + icon('settings', 'i18') + ' Pengaturan Platform</h2>' +
    '<div class="card row-gap">' + rows.map((s) =>
      '<div class="row-item" style="align-items:flex-start">' +
      '<div style="flex:1;min-width:0"><div class="bold small mono">' + esc(s.key) + '</div><div class="tiny muted">' + esc(s.label) + '</div>' +
      '<input class="input mono" style="height:36px;margin-top:6px" data-setting="' + esc(s.key) + '" value="' + esc(s.value) + '"></div>' +
      '<button class="mini-btn" data-action="adm-setting-save" data-key="' + esc(s.key) + '">' + icon('save', 'i12') + ' Simpan</button></div>').join('') + '</div>' +
    '<p class="tiny muted" style="margin-top:10px">Nilai di sini dipakai halaman Deposit (nomor rekening/e-wallet/QRIS), footer, dan kontak support. Bila <span class="mono">qris_image_url</span> diisi URL gambar, QR nyata akan ditampilkan alih-alih QR dekoratif.</p>';
}

export async function saveSetting(key, value) {
  await q(sb().from('settings').update({ value }).eq('key', key));
  await loadSettings();
}
