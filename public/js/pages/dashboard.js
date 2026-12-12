// ============================================================
// PAGE: DASHBOARD — hero, ringkasan, grid layanan, berita
// ============================================================
import { esc, icon, fmtDateID } from '../utils.js';
import { session, loadServices, refreshBalance } from '../store.js';
import { balanceDisplay, supportWidgetHTML, refreshIcons } from '../components.js';
import { pageHead } from '../router.js';

const CATEGORY_TITLES = {
  'pulsa-reguler': ['Pulsa Reguler', 'smartphone'], 'pulsa-transfer': ['Pulsa Transfer', 'send'],
  'pulsa-internasional': ['Pulsa Internasional', 'globe'], 'paket-internet': ['Paket Internet', 'wifi'],
  'paket-sms-telpon': ['Paket SMS & Telepon', 'message-square'], 'token-pln': ['Token PLN', 'zap'],
  'e-money': ['Saldo E-Money', 'wallet'], 'streaming-tv': ['Streaming & TV', 'tv'],
  'game': ['Top-Up Game', 'gamepad-2'], 'joki': ['Joki Game', 'shield-check'],
  'voucher': ['Voucher Digital', 'gift'], 'sosial-media': ['Sosial Media', 'share-2'],
  'pascabayar': ['Pascabayar & Lainnya', 'building-2'],
};

export async function PageDashboard() {
  const [services, hero, news] = await Promise.all([
    loadServices(),
    refreshBalance().then(() => import('../supabase-client.js').then(({ sb, q }) => q(sb().from('hero_slides').select('*').order('sort_order')))),
    import('../supabase-client.js').then(({ sb, q }) => q(sb().from('updates').select('*').order('created_at', { ascending: false }).limit(3))),
  ]);
  const categories = [...new Set(services.map((s) => s.category))];

  const slides = hero.map((s) =>
    '<div class="hero-slide"><div><div class="hero-kicker">' + esc(s.kicker) + '</div></div><div class="hero-title">' + s.title + '</div><div class="hero-foot">' + esc(s.foot) + '</div></div>').join('');
  const heroDots = '<div class="hero-dots" style="position:absolute;bottom:10px;right:14px;z-index:2">' +
    hero.map((_, i) => '<span data-hero-dot="' + i + '" class="' + (i === 0 ? 'on' : '') + '"></span>').join('') + '</div>';

  const gridItems = categories.filter((c) => CATEGORY_TITLES[c]).map((slug) => {
    const [title, ic] = CATEGORY_TITLES[slug];
    return '<a href="#/order/' + esc(slug) + '" class="card-flat svc-item">' +
      '<span class="squircle">' + icon(ic, 'i24') + '</span><span class="svc-label">' + esc(title) + '</span></a>';
  }).join('');

  return {
    chrome: 'app',
    html:
      pageHead('Halo, ' + esc((session.profile?.full_name || session.user.email).split(' ')[0]), 'Panel reseller • Level ' + esc(session.profile?.role || 'basic') + ' • ' + fmtDateID(new Date().toISOString(), true),
        '<button class="icon-btn" data-action="toggle-bell" style="display:none"></button>') +
      '<div class="hero-frame" id="hero-frame">' + heroDots + '<div class="hero-track" id="hero-track">' + slides + '</div></div>' +
      '<div class="section-gap"></div>' +
      '<div class="card summary">' +
        '<div class="summary-cell">' +
          '<div style="display:flex;align-items:center;gap:7px" class="muted small bold">' + icon('wallet', 'i16') + ' Saldo</div>' +
          '<div class="balance-row" style="font-size:20px">' + balanceDisplay() +
            '<button class="mini-btn" data-action="toggle-balance" aria-label="Sembunyikan saldo">' + icon(session.hideBalance ? 'eye-off' : 'eye', 'i14') + '</button>' +
            '<button class="mini-btn" data-action="go-deposit" style="background:var(--accent-primary);color:#fff;border-color:var(--text-primary)">+ Topup</button>' +
          '</div>' +
          '<div class="tiny muted mono">Poin: <span class="mono">' + Number(session.profile?.point || 0).toLocaleString('id-ID') + '</span></div>' +
        '</div>' +
        '<div class="summary-cell dashed-v">' +
          '<div style="display:flex;align-items:center;gap:7px" class="muted small bold">' + icon('badge-check', 'i16') + ' Level Akun</div>' +
          '<div><span class="pill lime" style="font-size:13px">' + esc(session.profile?.role || 'basic') + '</span></div>' +
          '<a href="#/daftar-harga" class="tiny bold" style="color:var(--accent-primary)">Lihat harga level ini →</a>' +
        '</div>' +
      '</div>' +
      '<div class="section-gap"></div>' +
      '<div class="input-wrap"><input class="input" placeholder="Cari layanan: pulsa, PLN, diamond…" value="' + esc(window.__dashSearch || '') + '" data-input="dash-search" id="dash-search">' +
        '<span class="suffix" style="color:var(--text-secondary)">' + icon('search', 'i16') + '</span></div>' +
      '<div class="section-gap"></div>' +
      '<div class="svc-grid">' + gridItems + '</div>' +
      '<div class="section-gap"></div>' +
      '<div class="card">' +
        '<div class="card-pad" style="border-bottom:1.5px solid var(--text-primary);display:flex;justify-content:space-between;align-items:center"><strong>Info &amp; Berita Terbaru</strong><a href="#/update-layanan" class="tiny bold" style="color:var(--accent-primary)">Lihat semua</a></div>' +
        '<div class="row-gap">' + (news.map((n) => '<div class="row-item" style="align-items:flex-start"><span class="status-dot err" style="margin-top:6px"></span><div><div class="small bold">' + esc(n.title) + '</div><div class="small muted">' + esc(n.detail) + '</div><div class="tiny muted mono">' + fmtDateID(n.created_at, true) + '</div></div></div>').join('') || '<div class="empty-state">Belum ada berita.</div>') + '</div>' +
      '</div>' +
      supportWidgetHTML(),
    mount: mountDashboard(hero.length),
  };
}

function mountDashboard(count) {
  let idx = 0;
  const timer = setInterval(() => {
    const track = document.getElementById('hero-track');
    if (!track || count < 2) { clearInterval(timer); return; }
    idx = (idx + 1) % count;
    track.style.transform = 'translateX(-' + (idx * 100) + '%)';
    document.querySelectorAll('#hero-frame [data-hero-dot]').forEach((d, i) => d.classList.toggle('on', i === idx));
  }, 5000);
}
