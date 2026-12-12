// ============================================================
// PAGE: PEMBUATAN WEBSITE — paket white-label H2H
// ============================================================
import { icon, rupiah } from '../utils.js';
import { pageHead, publicPageHead } from '../router.js';

const PACKAGES = [
  { name: 'Starter', price: 750000, desc: 'Untuk reseller yang baru memulai bisnis digital.', features: ['Landing page katalog harga', 'Halaman daftar harga real-time', 'Form order via WhatsApp', 'Domain my.id 1 tahun', 'Revisi desain 2x'] },
  { name: 'Pro', price: 1500000, desc: 'Untuk reseller yang ingin order mandiri via website.', features: ['Semua fitur Starter', 'Sistem order & login member', 'Integrasi API H2H ANDRI STORE', 'Webhook callback status transaksi', 'Halaman riwayat & cetak struk', 'Domain .com + hosting 1 tahun'] },
  { name: 'Enterprise', price: 3500000, desc: 'White-label penuh dengan aplikasi Android.', features: ['Semua fitur Pro', 'Branding white-label penuh (logo, nama, warna)', 'Aplikasi Android reseller sendiri', 'Panel admin deposit manual', 'Prioritas support 24/7', 'Pendampingan onboarding'] },
];
const STEPS = [
  ['Konsultasi', 'Ceritakan brand, katalog, dan kebutuhan H2H Anda via WhatsApp.'],
  ['Desain', 'Tim kami menyusun desain bertema pilihan Anda, revisi terbuka.'],
  ['Deploy', 'Website & API di-deploy ke server, domain diarahkan, SSL aktif.'],
  ['Handover', 'Panduan admin, credential API, dan support purna jual.'],
];

export async function PageWebBuilder() {
  return {
    chrome: 'public',
    html:
      publicPageHead('Pembuatan Website Reseller', 'Website & aplikasi H2H white-label — berjalan dengan mesin distribusi yang sama.') +
      '<div class="hero-frame"><div class="hero-slide"><div><div class="hero-kicker">WHITE-LABEL H2H</div></div><div class="hero-title">Punya <span class="hl">brand sendiri</span>, mesin transaksi milik kami.</div><div class="hero-foot">Selesai 7–14 hari kerja • Domain &amp; SSL termasuk</div></div></div>' +
      '<div class="section-gap"></div>' +
      '<div class="row-gap">' + PACKAGES.map((p) =>
        '<div class="card card-flat" style="padding:16px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center"><strong style="font-size:16px">' + p.name + '</strong>' + (p.name === 'Pro' ? '<span class="pill lime">Terpopuler</span>' : '') + '</div>' +
          '<div class="mono xbold red" style="font-size:22px;margin-top:6px">' + rupiah(p.price) + '</div>' +
          '<div class="small muted" style="margin-bottom:10px">' + p.desc + '</div>' +
          p.features.map((f) => '<div class="small" style="display:flex;gap:8px;margin-bottom:6px">' + icon('check', 'i14') + '<span>' + f + '</span></div>').join('') +
          '<button class="btn ' + (p.name === 'Pro' ? '' : 'secondary') + ' wide" style="margin-top:12px" data-action="support-wa">Konsultasi Paket ' + p.name + '</button>' +
        '</div>').join('') + '</div>' +
      '<div class="section-gap"></div>' +
      '<div class="card"><div class="card-pad" style="border-bottom:1.5px solid var(--text-primary)"><strong>Alur Pengerjaan</strong></div>' +
      '<div class="row-gap">' + STEPS.map((s, i) => '<div class="row-item"><span class="pill lime">' + (i + 1) + '</span><div><div class="bold small">' + s[0] + '</div><div class="small muted">' + s[1] + '</div></div></div>').join('') + '</div></div>' };
}
