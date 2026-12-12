// ============================================================
// PAGE: PROFILE — data akun, keamanan, konfigurasi API & webhook
// ============================================================
import { esc, icon } from '../utils.js';
import { session, isAdmin, refreshBalance } from '../store.js';
import { pageHead } from '../router.js';

export async function PageProfile() {
  await refreshBalance();
  const p = session.profile || {};
  const initials = (p.full_name || session.user.email).split(/[\s@.]/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const { SUPABASE_ANON_KEY } = window.VIP_CONFIG || {};
  const apiKeyShort = (SUPABASE_ANON_KEY || '').slice(0, 12) + '••••••••••••••••';

  return {
    chrome: 'app',
    html:
      pageHead('Profile Akun', 'Data akun, keamanan, dan konfigurasi integrasi.') +
      '<div class="card">' +
        '<div class="card-pad" style="display:flex;gap:12px;align-items:center;border-bottom:1.5px solid var(--text-primary)">' +
          '<div class="avatar" style="width:52px;height:52px;pointer-events:none;font-size:18px">' + esc(initials) + '</div>' +
          '<div style="flex:1"><div class="bold" style="font-size:16px">' + esc(p.full_name || session.user.email) + '</div><div class="small muted mono">@' + esc(p.username || '-') + '</div></div>' +
          '<span class="pill lime">' + esc(p.role || 'basic') + '</span>' +
        '</div>' +
        '<div class="row-gap">' +
          '<div class="row-item"><span class="squircle sm">' + icon('mail', 'i16') + '</span><div style="flex:1;min-width:0"><div class="tiny muted">Email</div><div class="small mono" style="word-break:break-all">' + esc(session.user.email) + '</div></div></div>' +
          '<div class="row-item"><span class="squircle sm">' + icon('phone', 'i16') + '</span><div style="flex:1"><div class="tiny muted">WhatsApp</div><div class="small mono">' + esc(p.whatsapp || '-') + '</div></div></div>' +
          '<div class="row-item"><span class="squircle sm">' + icon('badge-check', 'i16') + '</span><div style="flex:1"><div class="tiny muted">Terdaftar Sejak</div><div class="small">' + esc((p.registered_at || '').slice(0, 10)) + ' • ' + Number(p.point || 0).toLocaleString('id-ID') + ' poin</div></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="section-gap"></div>' +
      '<h2 style="margin-bottom:10px">' + icon('shield-check', 'i18') + ' Keamanan</h2>' +
      '<div class="card">' +
        '<div class="row-item"><span class="squircle sm">' + icon('key-round', 'i16') + '</span>' +
          '<div style="flex:1"><div class="bold small">Autentikasi Dua Faktor (TOTP)</div><div class="tiny muted">Lapisan keamanan login dengan kode 6 digit</div></div>' +
          '<button class="chip' + (p.two_factor_enabled ? ' active' : '') + '" data-action="toggle-2fa">' + (p.two_factor_enabled ? 'Aktif' : 'Nonaktif') + '</button></div>' +
        '<div class="row-item" style="border-top:1px solid var(--border-muted)"><span class="squircle sm">' + icon('timer', 'i16') + '</span>' +
          '<div style="flex:1"><div class="bold small">2FA Live Generator</div><div class="tiny muted">Hitung kode TOTP langsung di browser</div></div>' +
          '<a class="mini-btn" href="#/2fa-live">Buka</a></div>' +
      '</div>' +
      '<div class="section-gap"></div>' +
      '<h2 style="margin-bottom:10px">' + icon('code', 'i18') + ' Integrasi</h2>' +
      '<div class="card">' +
        '<div class="row-item"><span class="squircle sm">' + icon('database', 'i16') + '</span>' +
          '<div style="flex:1;min-width:0"><div class="tiny muted">Supabase Anon Key (publik, dilindungi RLS)</div><div class="small mono" style="word-break:break-all">' + esc(apiKeyShort) + '</div></div>' +
          '<button class="mini-btn" data-action="copy" data-copy="' + esc(SUPABASE_ANON_KEY || '') + '">' + icon('copy', 'i14') + '</button></div>' +
        '<div class="row-item" style="border-top:1px solid var(--border-muted)"><span class="squircle sm">' + icon('webhook', 'i16') + '</span>' +
          '<div style="flex:1;min-width:0"><div class="bold small">URL Callback / Webhook</div><div class="tiny muted" style="margin-bottom:8px">Status transaksi dikirim POST JSON ke URL ini</div>' +
          '<form data-form="webhook-save"><input class="input mono" id="webhook-url" value="' + esc(p.webhook_url || '') + '" placeholder="https://api.domainanda.com/callback" style="height:38px"><button class="mini-btn" type="submit" style="height:38px;margin-top:8px">' + icon('save', 'i14') + ' Simpan URL</button></form></div></div>' +
        '<div class="row-item" style="border-top:1px solid var(--border-muted)"><span class="squircle sm">' + icon('book-open', 'i16') + '</span>' +
          '<div style="flex:1"><div class="bold small">Referensi Endpoint &amp; Tester</div><div class="tiny muted">Spesifikasi lengkap + simulasi payload</div></div>' +
          '<a class="mini-btn" href="#/api-docs">Buka</a></div>' +
      '</div>' +
      '<div class="section-gap"></div>' +
      (isAdmin() ? '<a class="btn dark wide" href="#/admin" style="margin-bottom:8px">' + icon('layout-dashboard', 'i16') + ' Buka Panel Admin</a><div style="height:8px"></div>' : '') +
      '<button class="btn secondary wide" data-action="logout">' + icon('log-out', 'i16') + ' Keluar</button>',
  };
}
