// ============================================================
// ADMIN: koordinator panel — layout gelap + tab sub-modul
// ============================================================
import { esc, icon } from '../../utils.js';
import { isAdmin, loadServices } from '../../store.js';
import { pageHead } from '../../router.js';

const TABS = [
  ['dashboard', 'Dashboard', 'layout-dashboard'],
  ['users', 'Pengguna', 'users'],
  ['services', 'Layanan', 'package'],
  ['transactions', 'Transaksi', 'receipt'],
  ['deposits', 'Deposit', 'wallet'],
  ['content', 'Konten', 'megaphone'],
  ['settings', 'Pengaturan', 'settings'],
];

export async function PageAdmin(path) {
  if (!isAdmin()) {
    return { chrome: 'app', html: pageHead('Akses Ditolak', 'Halaman ini hanya untuk admin.') };
  }
  const sub = (path.split('/')[2] || 'dashboard').split('?')[0];
  const valid = TABS.some((t) => t[0] === sub) ? sub : 'dashboard';
  const mod = await import('./admin-' + valid + '.js');
  const inner = await mod.render();

  return {
    chrome: 'app',
    html:
      '<div class="admin-top"><a href="#/" class="wordmark" style="color:var(--bg-canvas)">ANDRI STORE</a>' +
      '<span class="pill lime">MODE ADMIN</span>' +
      '<a href="#/" style="margin-left:auto" class="mini-btn">' + icon('log-out', 'i14') + ' Keluar Panel</a></div>' +
      '<div class="admin-tabs">' + TABS.map((t) =>
        '<button class="chip' + (valid === t[0] ? ' active' : '') + '" data-action="adm-tab" data-tab="' + t[0] + '">' + icon(t[2], 'i14') + ' ' + t[1] + '</button>').join('') + '</div>' +
      '<div style="padding:4px 16px 40px">' + inner + '</div>',
  };
}

export { esc, icon, loadServices };
