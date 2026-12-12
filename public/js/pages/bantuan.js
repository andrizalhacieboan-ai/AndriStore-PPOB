// ============================================================
// PAGE: BANTUAN — FAQ dari database + panduan singkat
// ============================================================
import { esc, icon } from '../utils.js';
import { sb, q } from '../supabase-client.js';
import { pageHead, publicPageHead } from '../router.js';

export async function PageHelp() {
  const faqs = await q(sb().from('faqs').select('*').order('sort_order'));
  return {
    chrome: 'public',
    html:
      publicPageHead('Panduan & FAQ', 'Cara cepat memakai ANDRI STORE — dari deposit sampai integrasi API.') +
      '<div class="row-gap">' + (faqs.map((f, i) =>
        '<div class="card-flat faq-item" style="border-radius:12px"><button class="faq-q" data-action="faq-toggle" data-idx="' + i + '"><span>' + esc(f.question) + '</span>' + icon('chevron-down', 'i16') + '</button><div class="faq-a hidden" id="faq-a-' + i + '">' + esc(f.answer) + '</div></div>').join('') || '<div class="card"><div class="empty-state">Belum ada FAQ.</div></div>') + '</div>' +
      '<div class="section-gap"></div>' +
      '<div class="card card-pad"><strong>Panduan Singkat</strong><div style="margin-top:10px;display:grid;gap:10px" class="small">' +
        [['1', 'Deposit', 'Isi saldo via QRIS/VA — masuk otomatis setelah verifikasi.'],
         ['2', 'Order', 'Pilih kategori, masukkan nomor/ID tujuan, cek nickname bila perlu, pilih produk, konfirmasi PIN.'],
         ['3', 'Struk', 'Riwayat → klik transaksi → atur harga jual → cetak struk untuk konsumen.'],
         ['4', 'API', 'Profile → salin kredensial → buat sign MD5 → daftarkan webhook callback.']].map((s) =>
        '<div style="display:flex;gap:10px"><span class="pill lime">' + s[0] + '</span><div><div class="bold">' + s[1] + '</div><div class="muted">' + s[2] + '</div></div></div>').join('') + '</div></div>' };
}
