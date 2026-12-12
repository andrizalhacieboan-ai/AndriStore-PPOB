// ============================================================
// ROUTER — hash router + guard auth/admin
// ============================================================
import { refreshIcons, toast, closeModal, closeDrawer } from './components.js';
import { session, isAdmin, restoreSession } from './store.js';
import { isConfigured } from './supabase-client.js';
import { esc, icon } from './utils.js';

export const PUBLIC_ROUTES = new Set(['/login', '/register', '/daftar-harga', '/check-mlbb', '/syarat-ketentuan', '/kebijakan-privasi', '/bantuan', '/pembuatan-website', '/api-docs', '/monitoring']);

export function currentPath() {
  let p = '';
  if (location.hash && location.hash.length > 1) p = location.hash.slice(1);
  else { p = location.pathname || '/'; if (/\/index\.html$/i.test(p)) p = '/'; }
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p.split('?')[0];
}
export function currentQuery() {
  return new URLSearchParams(location.hash.split('?')[1] || '');
}
export function navigate(path) {
  const target = '#' + path;
  if (location.hash === target) render();
  else location.hash = target;
}
export function rerenderIf(prefixes) {
  const p = currentPath();
  if (prefixes.some((l) => p === l || p.startsWith('/' + l))) render();
}

const pageBody = (inner) => '<div class="page-body">' + inner + '</div>';
const pageHead = (title, sub, right) =>
  '<div class="page-head"><div><h1>' + title + '</h1>' + (sub ? '<p class="page-sub">' + sub + '</p>' : '') + '</div>' + (right || '') + '</div>';
const publicPageHead = (title, sub) =>
  '<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px"><a href="#/" class="icon-btn back-btn" aria-label="Kembali">' + icon('chevron-left', 'i18') + '</a><div><h1>' + title + '</h1>' + (sub ? '<p class="page-sub">' + sub + '</p>' : '') + '</div></div>';

export { pageBody, pageHead, publicPageHead };

let lastPath = null;
let renderSeq = 0;

export async function render() {
  const seq = ++renderSeq;
  closeDrawer();
  closeModal();
  let p = currentPath();

  // Konfigurasi Supabase belum diisi → tampilkan wizard setup
  if (!isConfigured()) { paintSetup(p); return; }

  // Sinkronkan sesi (dengan batas waktu agar jaringan mati tidak membekukan UI)
  if (!session.user) {
    await Promise.race([restoreSession(), new Promise((res) => setTimeout(res, 6000))]);
  }
  if (seq !== renderSeq) return; // render lebih baru sudah berjalan

  const route = resolveRoute(p);
  if (route.needsAuth && !session.user) {
    toast('Silakan masuk terlebih dahulu', 'error');
    if (location.hash !== '#/login') history.replaceState(null, '', '#/login');
    return paint(await import('./pages/login.js').then((m) => m.PageLogin()), '/login');
  }
  if (route.needsAdmin && !isAdmin()) {
    toast('Halaman khusus administrator', 'error');
    return paint({ chrome: 'app', html: pageHead('Akses Ditolak', 'Halaman ini hanya untuk administrator.'), mount: null }, p);
  }
  if (!route.page) return paint({ chrome: 'public', html: pageHead('404 — Halaman tidak ditemukan', 'Periksa kembali tautan.') + '<a class="btn wide" style="margin-top:14px" href="#/">Kembali ke Beranda</a>', mount: null }, p);

  try {
    // Batas waktu muat halaman — database tidak terjangkau tidak boleh membekukan UI
    const out = await Promise.race([
      route.page(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Koneksi ke database lambat — periksa SUPABASE_URL/ANON_KEY di public/js/config.js dan koneksi internet, lalu coba lagi.')), 8000)),
    ]);
    if (seq !== renderSeq) return;
    paint(out, p);
  } catch (err) {
    if (seq !== renderSeq) return;
    paint({ chrome: session.user ? 'app' : 'public', html: pageHead('Gagal memuat', esc(err.message || String(err))) + '<button class="btn wide" style="margin-top:14px" data-action="retry-render">' + icon('refresh-cw', 'i16') + ' Coba Lagi</button>', mount: null }, p);
  }
}

function resolveRoute(p) {
  if (p.startsWith('/order/')) return { page: () => import('./pages/order.js').then((m) => m.PageOrder(p.split('/')[2], currentQuery())), needsAuth: true };
  if (p.startsWith('/admin')) return { page: () => import('./pages/admin/admin.js').then((m) => m.PageAdmin(p)), needsAuth: true, needsAdmin: true };
  const table = ROUTES[p];
  if (!table) return {};
  return table;
}

const ROUTES = {
  '/login': { page: () => import('./pages/login.js').then((m) => m.PageLogin()) },
  '/register': { page: () => import('./pages/register.js').then((m) => m.PageRegister()) },
  '/': { page: () => import('./pages/dashboard.js').then((m) => m.PageDashboard()), needsAuth: true },
  '/deposit': { page: () => import('./pages/deposit.js').then((m) => m.PageDeposit()), needsAuth: true },
  '/mutasi': { page: () => import('./pages/mutasi.js').then((m) => m.PageMutasi()), needsAuth: true },
  '/riwayat': { page: () => import('./pages/riwayat.js').then((m) => m.PageRiwayat()), needsAuth: true },
  '/daftar-harga': { page: () => import('./pages/harga.js').then((m) => m.PagePriceList()) },
  '/update-layanan': { page: () => import('./pages/updates.js').then((m) => m.PageUpdates()), needsAuth: true },
  '/leaderboard': { page: () => import('./pages/leaderboard.js').then((m) => m.PageLeaderboard()), needsAuth: true },
  '/laporan': { page: () => import('./pages/laporan.js').then((m) => m.PageLaporan()), needsAuth: true },
  '/2fa-live': { page: () => import('./pages/twofa.js').then((m) => m.Page2FA()), needsAuth: true },
  '/monitoring': { page: () => import('./pages/monitoring.js').then((m) => m.PageMonitoring()) },
  '/api-docs': { page: () => import('./pages/apidocs.js').then((m) => m.PageApiDocs()) },
  '/check-mlbb': { page: () => import('./pages/mlbb.js').then((m) => m.PageCheckMLBB()) },
  '/pembuatan-website': { page: () => import('./pages/website.js').then((m) => m.PageWebBuilder()) },
  '/profile': { page: () => import('./pages/profile.js').then((m) => m.PageProfile()), needsAuth: true },
  '/syarat-ketentuan': { page: () => import('./pages/legal.js').then((m) => m.PageTerms()) },
  '/kebijakan-privasi': { page: () => import('./pages/legal.js').then((m) => m.PagePrivacy()) },
  '/bantuan': { page: () => import('./pages/bantuan.js').then((m) => m.PageHelp()) },
};

function paintSetup(p) {
  const cfg = window.VIP_CONFIG || {};
  const app = document.getElementById('app');
  app.innerHTML =
    '<div class="app" style="justify-content:center">' + pageBody(
      pageHead('Setup Database Diperlukan', 'Aplikasi belum terhubung ke Supabase. Ikuti 4 langkah berikut (±10 menit).') +
      '<div class="setup-steps">' +
        '<div class="setup-step"><span class="num">1</span><div><strong>Buat project Supabase gratis</strong> di <span class="mono">supabase.com</span>, lalu buka <strong>SQL Editor</strong> dan jalankan seluruh isi file <span class="mono">supabase/schema.sql</span> dari repositori ini (membuat tabel, RLS, trigger admin, RPC, dan data awal).</div></div>' +
        '<div class="setup-step"><span class="num">2</span><div><strong>Ambil kredensial API</strong> di Project Settings → API: <em>Project URL</em> dan <em>anon public key</em>.</div></div>' +
        '<div class="setup-step"><span class="num">3</span><div><strong>Tempel kredensial</strong> ke file <span class="mono">public/js/config.js</span>:</div>' +
          '<div style="flex-basis:100%"><div class="setup-code">window.VIP_CONFIG = {\n  SUPABASE_URL: \'https://xxxxx.supabase.co\',\n  SUPABASE_ANON_KEY: \'eyJhbGciOi…\',\n  ADMIN_EMAIL: \'' + esc(cfg.ADMIN_EMAIL || 'andrizalhacieboan@gmail.com') + '\',\n};</div></div></div>' +
        '<div class="setup-step"><span class="num">4</span><div><strong>Buat akun admin</strong>: daftar melalui halaman <a href="#/register" class="bold">Register</a> menggunakan email <span class="mono">' + esc(cfg.ADMIN_EMAIL || 'andrizalhacieboan@gmail.com') + '</span> — trigger database otomatis menjadikannya administrator. (Nonaktifkan <em>Confirm email</em> di Supabase Auth agar bisa langsung masuk, atau buat user langsung di dashboard Supabase.)</div></div>' +
      '</div>' +
      '<div class="banner-info" style="margin-top:16px">' + icon('shield-check', 'i16') + '<span>anon key aman dipublikasikan — semua tabel dilindungi Row Level Security. Detail lengkap ada di README.md.</span></div>',
    ) + '</div>';
  refreshIcons();
}

function paint(out, p) {
  const app = document.getElementById('app');
  if (out.chrome === 'bare') {
    app.innerHTML = out.html;
  } else if (out.chrome === 'public') {
    app.innerHTML =
      '<div class="app">' +
      (session.user
        ? drawerHTMLWrapper(p)
        : drawerHTMLWrapper(p)) +
      pageBodyWrapper(out.html, false) +
      '</div>';
  } else {
    app.innerHTML =
      '<div class="app">' + drawerHTMLWrapper(p) + pageBodyWrapper(out.html, true) + '</div>' + bottomnavHTML(p);
  }
  window.scrollTo(0, 0);
  refreshIcons();
  if (out.mount) out.mount();
}

import { topbarHTML, drawerHTML, bottomnavHTML, publicFooterHTML } from './components.js';
const drawerHTMLWrapper = (p) => drawerHTML(p);
const pageBodyWrapper = (inner, withTopbar) =>
  (withTopbar ? topbarHTML() : topbarHTML()) + '<div class="page-body" style="' + (withTopbar ? '' : 'padding-bottom:40px') + '">' + inner + '</div>' + (withTopbar ? '' : publicFooterHTML());
