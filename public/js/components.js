// ============================================================
// COMPONENTS — shell aplikasi (topbar, drawer, bottomnav, modal, toast)
// ============================================================
import { esc, icon } from './utils.js';
import { session, isAdmin, markNotificationsRead } from './store.js';
import { navigate, currentPath } from './router.js';

export function refreshIcons() {
  if (window.lucide && window.lucide.createIcons) { try { window.lucide.createIcons(); } catch (e) { /* abaikan */ } }
}

// ---------- Toast ----------
export function toast(msg, type) {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.innerHTML = icon(type === 'error' ? 'x-circle' : type === 'success' ? 'check-circle-2' : 'info', 'i16') + '<span>' + esc(msg) + '</span>';
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; }, 2400);
  setTimeout(() => el.remove(), 2700);
}
window.__vipToast = toast;

// ---------- Modal ----------
export function openModal(html, onMount) {
  const root = document.getElementById('modal-root');
  root.innerHTML = '<div class="modal-overlay" data-action="modal-overlay"><div class="modal-card">' + html + '</div></div>';
  if (onMount) onMount();
  refreshIcons();
}
export function closeModal() { document.getElementById('modal-root').innerHTML = ''; }

export function pinModal(onOk) {
  openModal(
    '<div class="modal-head"><strong>Konfirmasi PIN Transaksi</strong><button class="icon-btn" data-action="modal-close">' + icon('x', 'i16') + '</button></div>' +
    '<div class="modal-body"><form data-form="pin">' +
      '<p class="small muted" style="margin-bottom:12px">Masukkan PIN 6 digit Anda untuk memproses pemotongan saldo.</p>' +
      '<input class="input mono" id="pin-input" type="password" inputmode="numeric" maxlength="6" placeholder="••••••" style="text-align:center;font-size:22px;letter-spacing:.3em">' +
      '<div id="pin-err" class="tiny" style="color:var(--status-error-fg);margin-top:6px"></div>' +
      '<button class="btn wide" type="submit" style="margin-top:14px">' + icon('check', 'i16') + ' Proses Sekarang</button>' +
    '</form></div>',
    () => { const el = document.getElementById('pin-input'); el.focus(); pinOkCallback = onOk; },
  );
}
export let pinOkCallback = null;
export function takePinCallback() { const cb = pinOkCallback; pinOkCallback = null; return cb; }
export function restorePinCallback(cb) { pinOkCallback = cb; }

// ---------- Shell ----------
export function balanceDisplay() {
  if (session.hideBalance) return '<span class="mono">Rp ••••••</span>';
  return '<span class="mono xbold">' + (session.profile ? 'Rp ' + Number(session.profile.balance).toLocaleString('id-ID') : 'Rp —') + '</span>';
}

export function topbarHTML() {
  const initials = (session.profile?.full_name || session.user?.email || '?').split(/[\s@.]/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return '<header class="topbar">' +
    '<button class="icon-btn" data-action="drawer-open" aria-label="Menu">' + icon('menu', 'i20') + '</button>' +
    '<a href="#/" class="wordmark" style="margin-right:auto">ANDRI STORE</a>' +
    '<button class="icon-btn" data-action="open-search" aria-label="Cari">' + icon('search', 'i18') + '</button>' +
    '<button class="icon-btn" data-action="toggle-bell" aria-label="Notifikasi">' + icon('bell', 'i18') + '</button>' +
    '<a href="#/profile" class="avatar" aria-label="Profil">' + esc(initials) + '<span class="status"></span></a>' +
    '</header>';
}

export function bellPanelHTML(notifs) {
  const items = notifs || [];
  return '<div class="drop" id="bell-panel">' +
    '<div class="drop-head"><strong>Notifikasi</strong><button class="mini-btn" data-action="mark-read">Tandai dibaca</button></div>' +
    (items.length ? items.map((n) => '<div class="drop-item">' + icon(n.icon || 'bell', 'i16') + '<div><div class="bold small">' + esc(n.title) + '</div><div class="small muted">' + esc(n.body) + '</div><div class="tiny muted mono">' + esc(n.created_at ? n.created_at.slice(0, 16).replace('T', ' ') : '') + '</div></div></div>').join('')
      : '<div class="empty-state">Belum ada notifikasi</div>') +
    '</div>';
}

export function drawerHTML(activePath) {
  const links = [
    { group: null, items: [{ p: '/', label: 'Home', ic: 'home' }] },
    { group: 'MENU UTAMA', items: [
      { p: '/leaderboard', label: 'Papan Peringkat', ic: 'trophy' },
      { p: '/riwayat', label: 'Riwayat', ic: 'history' },
      { p: '/deposit', label: 'Deposit', ic: 'wallet' },
      { p: '/update-layanan', label: 'Update Layanan', ic: 'megaphone' },
      { p: '/daftar-harga', label: 'Daftar Harga', ic: 'receipt' },
      { p: '/laporan', label: 'Laporan Transaksi', ic: 'clipboard-list' },
    ]},
    { group: 'PUSAT BANTUAN', items: [
      { p: '/2fa-live', label: '2FA Live', ic: 'key-round' },
      { p: '/syarat-ketentuan', label: 'Syarat & Ketentuan', ic: 'file-text' },
      { p: '/kebijakan-privasi', label: 'Kebijakan Privasi', ic: 'shield-check' },
      { p: '/bantuan', label: 'Panduan & FAQ', ic: 'help-circle' },
      { p: '/monitoring', label: 'Monitoring', ic: 'activity' },
      { p: '/api-docs', label: 'Dokumentasi API', ic: 'code' },
      { p: '/check-mlbb', label: 'Check Region MLBB', ic: 'gamepad-2' },
      { p: '/pembuatan-website', label: 'Pembuatan Website', ic: 'globe' },
    ]},
  ];
  let body = '';
  for (const g of links) {
    if (g.group) body += '<div class="drawer-label">' + g.group + '</div>';
    for (const it of g.items) {
      const active = activePath === it.p;
      body += '<a class="drawer-link' + (active ? ' active' : '') + '" href="#' + it.p + '">' + icon(it.ic, 'i18') + '<span>' + it.label + '</span></a>';
    }
  }
  if (isAdmin()) {
    body += '<div class="drawer-label">ADMINISTRATOR</div>' +
      '<a class="drawer-link' + (activePath.startsWith('/admin') ? ' active' : '') + '" href="#/admin">' + icon('layout-dashboard', 'i18') + '<span>Panel Admin</span></a>';
  }
  const initials = (session.profile?.full_name || session.user?.email || '?').split(/[\s@.]/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return '<aside class="drawer" id="drawer">' +
    '<div class="drawer-head">' +
      '<div style="display:flex;align-items:center;justify-content:space-between"><a href="#/" class="wordmark">ANDRI STORE</a><button class="icon-btn" data-action="drawer-close" aria-label="Tutup">' + icon('x', 'i18') + '</button></div>' +
      '<div class="drawer-profile">' +
        '<div class="avatar" style="pointer-events:none">' + esc(initials) + '</div>' +
        '<div style="flex:1;min-width:0"><div class="bold small">' + esc(session.profile?.full_name || session.user?.email || '') + '</div><div class="tiny muted mono">@' + esc(session.profile?.username || '-') + '</div></div>' +
        '<span class="pill lime">' + esc(session.profile?.role || 'basic') + '</span>' +
      '</div>' +
      '<button class="btn secondary sm wide" data-action="logout">' + icon('log-out', 'i16') + ' Keluar dari akun</button>' +
    '</div>' +
    body + '</aside><div class="drawer-overlay" id="drawer-overlay" data-action="drawer-close"></div>';
}

export function bottomnavHTML(activePath) {
  const items = [
    { p: '/', label: 'Home', ic: 'home' },
    { p: '/riwayat', label: 'Riwayat', ic: 'history' },
    { deposit: true },
    { p: '/mutasi', label: 'Mutasi', ic: 'arrow-up-right' },
    { p: '/profile', label: 'Profile', ic: 'user' },
  ];
  let html = '<nav class="bottomnav"><div class="bottomnav-inner">';
  for (const it of items) {
    if (it.deposit) {
      html += '<div style="display:flex;align-items:center;justify-content:center"><a href="#/deposit" class="nav-deposit-btn">' + icon('wallet', 'i20') + '<span>DEPOSIT</span></a></div>';
      continue;
    }
    html += '<a href="#' + it.p + '" class="nav-item' + (activePath === it.p ? ' active' : '') + '"><span class="nav-ic">' + icon(it.ic, 'i20') + '</span><span>' + it.label + '</span><span class="nav-dot"></span></a>';
  }
  return html + '</div></nav>';
}

export function supportWidgetHTML() {
  return '<button class="support-fab" data-action="toggle-support" aria-label="Bantuan">' + icon('headphones', 'i20') + '</button>' +
    '<div class="support-pop hidden" id="support-pop"><div class="card">' +
      '<div class="card-pad" style="border-bottom:1.5px solid var(--text-primary)"><strong>Butuh bantuan?</strong><div class="small muted">CS online 08.00–22.00 WIB</div></div>' +
      '<div class="row-gap">' +
        '<button class="row-item card-flat" style="width:100%;border-radius:0;border:none" data-action="support-wa">' + icon('phone', 'i16') + '<span class="small bold">WhatsApp CS</span></button>' +
        '<button class="row-item card-flat" style="width:100%;border-radius:0;border:none" data-action="support-tg">' + icon('send', 'i16') + '<span class="small bold">Telegram Bot</span></button>' +
        '<button class="row-item card-flat" style="width:100%;border-radius:0;border:none" data-action="support-ticket">' + icon('ticket', 'i16') + '<span class="small bold">Tiket Bantuan</span></button>' +
      '</div></div></div>';
}

export function publicFooterHTML() {
  return '<footer class="footer">' +
    '<div class="wordmark" style="margin-bottom:8px">ANDRI STORE</div>' +
    '<div class="small muted" style="margin-bottom:10px">Platform reseller PPOB, top-up game, voucher digital & SMM dengan harga modal terbaik.</div>' +
    '<div class="small" style="display:flex;flex-wrap:wrap;gap:6px 14px">' +
      '<a href="#/syarat-ketentuan">Syarat & Ketentuan</a><a href="#/kebijakan-privasi">Kebijakan Privasi</a><a href="#/bantuan">Panduan & FAQ</a><a href="#/daftar-harga">Daftar Harga</a><a href="#/check-mlbb">Check Region MLBB</a>' +
    '</div>' +
    '<div class="tiny muted mono" style="margin-top:12px">' + esc(session.settings.site_footer || '© 2024–2026 ANDRI STORE') + '</div>' +
  '</footer>';
}

// ---------- Pencarian cepat (Ctrl+K) ----------
export const SEARCH_PAGES = [
  ['/', 'Dashboard', 'home'], ['/riwayat', 'Riwayat Transaksi', 'history'], ['/deposit', 'Deposit Saldo', 'wallet'],
  ['/mutasi', 'Mutasi Saldo', 'arrow-up-right'], ['/daftar-harga', 'Daftar Harga', 'receipt'], ['/laporan', 'Laporan Transaksi', 'clipboard-list'],
  ['/leaderboard', 'Papan Peringkat', 'trophy'], ['/update-layanan', 'Update Layanan', 'megaphone'], ['/2fa-live', '2FA Live', 'key-round'],
  ['/monitoring', 'Monitoring', 'activity'], ['/api-docs', 'Dokumentasi API', 'code'], ['/check-mlbb', 'Check Region MLBB', 'gamepad-2'],
  ['/pembuatan-website', 'Pembuatan Website', 'globe'], ['/profile', 'Profile Akun', 'user'],
];
export function fillSearch(qstr, services) {
  const box = document.getElementById('search-results');
  if (!box) return;
  const query = (qstr || '').toLowerCase();
  const svc = (services || []).filter((s) => !query || s.name.toLowerCase().includes(query) || s.code.toLowerCase().includes(query)).slice(0, 6);
  const pages = SEARCH_PAGES.filter((p) => p[1].toLowerCase().includes(query));
  let html = '';
  if (svc.length) html += '<div class="drawer-label">LAYANAN</div>' + svc.map((s) => '<a class="search-result" href="#/order/' + esc(s.category) + '?code=' + esc(s.code) + '"><span class="squircle sm">' + icon('package', 'i16') + '</span><div class="small bold">' + esc(s.name) + '</div></a>').join('');
  if (pages.length) html += '<div class="drawer-label">HALAMAN</div>' + pages.map((p) => '<a class="search-result" href="#' + p[0] + '"><span class="squircle sm">' + icon(p[2], 'i16') + '</span><div class="small bold">' + esc(p[1]) + '</div></a>').join('');
  if (!html) html = '<div class="empty-state">Tidak ada hasil untuk "' + esc(query) + '"</div>';
  box.innerHTML = html;
  refreshIcons();
}

// ---------- Drawer helpers ----------
export function openDrawer() {
  document.getElementById('drawer')?.classList.add('open');
  document.getElementById('drawer-overlay')?.classList.add('open');
}
export function closeDrawer() {
  document.getElementById('drawer')?.classList.remove('open');
  document.getElementById('drawer-overlay')?.classList.remove('open');
}

export { navigate, currentPath };
