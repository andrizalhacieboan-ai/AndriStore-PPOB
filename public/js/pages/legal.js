// ============================================================
// PAGE: LEGAL — Syarat & Ketentuan + Kebijakan Privasi (teks penuh)
// ============================================================
import { icon } from '../utils.js';
import { publicPageHead } from '../router.js';

const UPDATED = 'Terakhir diperbarui: 11 Desember 2026';

function legalHead(title, jumpItems) {
  return '<div style="display:flex;align-items:center;gap:10px;margin-bottom:4px"><a href="#/" class="icon-btn back-btn" aria-label="Kembali">' + icon('chevron-left', 'i18') + '</a><div><h1>' + title + '</h1><p class="page-sub">' + UPDATED + '</p></div></div>' +
    '<div class="jump-box" style="margin:14px 0">' + jumpItems.map((j, i) => '<button class="faq-q" style="font-size:12.5px;border-bottom:1px solid var(--border-muted)" data-action="legal-jump" data-target="pasal-' + (i + 1) + '"><span>' + j + '</span>' + icon('chevron-down', 'i14') + '</button>').join('') + '</div>';
}

export async function PageTerms() {
  return {
    chrome: 'public',
    html:
      '<div class="legal">' + legalHead('Syarat dan Ketentuan', ['Pasal 1 — Ketentuan Umum & Penerimaan', 'Pasal 2 — Akun Pengguna & Keamanan', 'Pasal 3 — Ketentuan Transaksi', 'Pasal 4 — Deposit & Kebijakan Saldo', 'Pasal 5 — Penggunaan API H2H & Batasan Tanggung Jawab']) +
      '<p>Dokumen ini mengatur penggunaan platform <strong>ANDRI STORE</strong> — layanan reseller produk digital (Pulsa, Paket Data, Token PLN, E-Money, Top-Up Game, Joki Game, Voucher Digital, dan Social Media Marketing). Mohon baca seluruh pasal dengan saksama sebelum bertransaksi.</p>' +
      '<h2 id="pasal-1"><span class="pasal-no">Pasal 1</span> — Ketentuan Umum &amp; Penerimaan</h2>' +
      '<ul><li>Dengan mendaftar, mengakses, atau melakukan transaksi di platform <strong>ANDRI STORE</strong>, pengguna menyatakan telah membaca, memahami, dan menyetujui seluruh Syarat dan Ketentuan yang berlaku.</li>' +
      '<li>Pengguna wajib berusia minimal 17 tahun atau berada di bawah pengawasan orang tua/wali yang sah.</li>' +
      '<li>Pengelola berhak mengubah, menambah, atau memperbarui syarat dan ketentuan sewaktu-waktu demi peningkatan keamanan dan kualitas layanan.</li></ul>' +
      '<h2 id="pasal-2"><span class="pasal-no">Pasal 2</span> — Akun Pengguna &amp; Keamanan</h2>' +
      '<ul><li>Setiap pengguna bertanggung jawab penuh atas kerahasiaan <span class="mono">Password</span>, <span class="mono">PIN Transaksi</span>, <span class="mono">Secret Key 2FA</span>, serta kredensial integrasi miliknya.</li>' +
      '<li>Segala aktivitas transaksi yang terjadi melalui akun pengguna dianggap sah dilakukan oleh pemilik akun.</li>' +
      '<li>Pengelola berhak membekukan atau menonaktifkan akun secara sepihak tanpa pengembalian saldo apabila ditemukan indikasi pelanggaran hukum, penyalahgunaan bug sistem, <em>carding</em>, pencucian uang, atau penipuan kepada pembeli akhir.</li></ul>' +
      '<h2 id="pasal-3"><span class="pasal-no">Pasal 3</span> — Ketentuan Transaksi (PPOB, Game &amp; Sosial Media)</h2>' +
      '<ul><li>Pengguna wajib memastikan kebenaran nomor tujuan, ID Pelanggan PLN, User ID &amp; Zone ID Game, maupun tautan akun Sosial Media sebelum menekan tombol beli.</li>' +
      '<li>Transaksi yang berstatus <strong>Success</strong> akibat kesalahan input nomor/ID oleh pengguna <strong>tidak dapat dibatalkan atau direfund</strong>.</li>' +
      '<li>Untuk layanan <strong>Joki Game</strong>, pengguna wajib memastikan akun tidak login selama proses pengerjaan berlangsung (<em>tabrak login</em>) serta mematikan verifikasi dua langkah yang menghambat akses tim joki.</li>' +
      '<li>Untuk layanan <strong>Sosial Media (SMM)</strong>, akun target wajib bersifat <strong>Publik (Tidak Private)</strong> dan tidak mengubah username selama pesanan berstatus <span class="mono">waiting</span> atau <span class="mono">processing</span>.</li>' +
      '<li>Apabila transaksi berstatus <strong>Error / Gagal</strong> dari sistem pusat/provider, saldo akan dikembalikan (<em>refund</em>) secara otomatis ke saldo akun pengguna sebesar harga modal transaksi tersebut.</li></ul>' +
      '<h2 id="pasal-4"><span class="pasal-no">Pasal 4</span> — Deposit &amp; Kebijakan Saldo</h2>' +
      '<ul><li>Saldo akun <strong>ANDRI STORE</strong> hanya dapat digunakan untuk bertransaksi produk digital di dalam platform dan <strong>tidak dapat diuangkan kembali (withdraw/cash-out)</strong> ke rekening bank atau e-wallet dalam kondisi apa pun, kecuali terjadi penutupan layanan permanen oleh pihak pengelola.</li>' +
      '<li>Pengguna wajib mentransfer nominal deposit sesuai dengan jumlah tagihan (termasuk kode unik apabila menggunakan metode transfer bank manual) agar sistem dapat memverifikasi deposit secara otomatis.</li>' +
      '<li>Deposit yang tidak dibayarkan hingga melewati batas waktu kedaluwarsa (<em>expired</em>) akan dibatalkan otomatis oleh sistem.</li></ul>' +
      '<h2 id="pasal-5"><span class="pasal-no">Pasal 5</span> — Penggunaan API H2H &amp; Batasan Tanggung Jawab</h2>' +
      '<ul><li>Pengguna API H2H wajib mendaftarkan alamat IP server pada fitur <strong>Whitelist IP</strong> dan dilarang melakukan <em>spam request</em> atau <em>polling</em> status transaksi secara berlebihan (disarankan menggunakan fitur <strong>Webhook / Callback</strong>).</li>' +
      '<li>Pengelola bertindak sebagai penyedia jalur distribusi produk digital dan tidak bertanggung jawab atas gangguan teknis yang bersumber dari operator seluler, penerbit game, penyedia jaringan internet, maupun pemeliharaan (<em>maintenance</em>) server pihak ketiga.</li></ul>' +
      '<div class="banner-info" style="margin-top:16px">' + icon('help-circle', 'i16') + '<span>Pertanyaan mengenai ketentuan ini dapat diajukan melalui menu <a href="#/bantuan" class="bold">Panduan &amp; FAQ</a> atau kanal support resmi.</span></div></div>' };
}

export async function PagePrivacy() {
  return {
    chrome: 'public',
    html:
      '<div class="legal">' + legalHead('Kebijakan Privasi', ['Komitmen Privasi', 'Data yang Kami Kumpulkan', 'Tujuan Penggunaan Data', 'Penyimpanan & Keamanan Data', 'Pengungkapan Data ke Pihak Ketiga', 'Hak Pengguna & Kontak Privasi']) +
      '<p>Kebijakan ini menjelaskan bagaimana <strong>ANDRI STORE</strong> mengumpulkan, menggunakan, dan melindungi data Anda sebagai pengguna dan mitra reseller.</p>' +
      '<h2 id="pasal-1"><span class="pasal-no">1.</span> Komitmen Privasi</h2>' +
      '<ul><li><strong>ANDRI STORE</strong> menghormati dan melindungi privasi serta keamanan data pribadi setiap pengguna dan mitra reseller sesuai dengan peraturan perlindungan data pribadi yang berlaku di Indonesia.</li></ul>' +
      '<h2 id="pasal-2"><span class="pasal-no">2.</span> Data yang Kami Kumpulkan</h2>' +
      '<ul><li><strong>Data Identitas &amp; Kontak:</strong> Nama lengkap, username, alamat email, dan nomor WhatsApp yang didaftarkan saat pembuatan akun.</li>' +
      '<li><strong>Data Transaksi &amp; Teknis:</strong> Nomor tujuan pengisian (nomor HP, ID PLN, User ID Game, username target SMM), riwayat deposit, mutasi saldo, alamat IP akses, <em>User-Agent</em> perangkat, serta konfigurasi URL Webhook.</li>' +
      '<li><strong>Data Kredensial Joki (Khusus Layanan Joki):</strong> Data login game yang diinput secara sukarela pada kolom <span class="mono">additional_data</span> hanya digunakan sementara untuk menyelesaikan pesanan dan tidak disimpan secara permanen setelah pesanan selesai.</li></ul>' +
      '<h2 id="pasal-3"><span class="pasal-no">3.</span> Tujuan Penggunaan Data</h2>' +
      '<ul><li>Memproses dan meneruskan pesanan produk digital ke server operator/biller terkait secara akurat.</li>' +
      '<li>Mengirimkan notifikasi status transaksi, pembaruan layanan, kode verifikasi keamanan (OTP/2FA), dan bukti transaksi.</li>' +
      '<li>Mendeteksi serta mencegah aktivitas mencurigakan, akses tidak sah, dan penyalahgunaan API.</li></ul>' +
      '<h2 id="pasal-4"><span class="pasal-no">4.</span> Penyimpanan &amp; Keamanan Data</h2>' +
      '<ul><li>Kata sandi pengguna dikelola oleh Supabase Auth dan disimpan menggunakan algoritma hashing kriptografis satu arah yang kuat.</li>' +
      '<li>Komunikasi data antara perangkat pengguna, server <strong>ANDRI STORE</strong>, dan mitra H2H dilindungi menggunakan enkripsi <strong>HTTPS/TLS</strong>.</li>' +
      '<li>Semua tabel dilindungi <strong>Row Level Security (RLS)</strong>: pengguna hanya dapat mengakses data miliknya, dan hanya administrator yang dapat mengelola data global.</li></ul>' +
      '<h2 id="pasal-5"><span class="pasal-no">5.</span> Pengungkapan Data kepada Pihak Ketiga</h2>' +
      '<ul><li>Kami <strong>tidak pernah menjual, menyewakan, atau memperdagangkan</strong> data pribadi pengguna kepada pihak mana pun untuk kepentingan pemasaran pihak ketiga.</li>' +
      '<li>Data teknis transaksi (seperti nomor tujuan dan kode produk) hanya diteruskan secara terbatas kepada mitra penyedia layanan telekomunikasi, agregator pembayaran (<em>payment gateway</em>), dan server game resmi semata-mata untuk mengeksekusi transaksi yang diminta pengguna.</li></ul>' +
      '<h2 id="pasal-6"><span class="pasal-no">6.</span> Hak Pengguna &amp; Kontak Privasi</h2>' +
      '<ul><li>Pengguna berhak mengakses, memperbarui data profil, mengatur ulang kredensial integrasi, maupun mengajukan permohonan penonaktifan akun melalui halaman <a href="#/profile" class="bold">Profile</a> atau dengan menghubungi layanan <strong>Pusat Bantuan</strong> resmi kami.</li></ul></div>' };
}
