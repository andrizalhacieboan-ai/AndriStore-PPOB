// ============================================================
// PAGE: LOGIN — split screen + live ticker dari transaksi nyata
// ============================================================
import { esc, icon } from '../utils.js';
import { signIn } from '../store.js';
import { toast, refreshIcons } from '../components.js';
import { navigate } from '../router.js';

export async function PageLogin() {
  let tickerItems = '<div class="small muted" style="padding:10px 0">Belum ada transaksi terbaru.</div>';
  try {
    const { sb, q } = await import('../supabase-client.js');
    const trx = await q(sb().from('transactions').select('trxid,service_name').eq('status', 'success').order('created_at', { ascending: false }).limit(6));
    if (trx.length) {
      tickerItems = trx.map((t) =>
        '<div style="display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid rgba(244,242,236,.14)"><span class="mono small" style="color:rgba(244,242,236,.75)">' + esc(t.trxid) + '</span><span class="small bold" style="color:var(--accent-lime)">' + esc(t.service_name) + '</span></div>').join('');
    }
  } catch (e) { tickerItems = '<div class="small" style="color:rgba(244,242,236,.6);padding:10px 0">' + esc(e.message) + '</div>'; }

  const html =
    '<div class="login-wrap"><div class="login-left">' +
      '<div style="max-width:440px;margin:0 auto;padding:32px 20px">' +
        '<a href="#/" class="wordmark" style="display:inline-flex;margin-bottom:22px;font-size:20px">ANDRI STORE</a>' +
        '<div class="card card-pad" style="padding:22px">' +
          '<div class="mono" style="display:inline-flex;align-items:center;gap:7px;background:var(--status-success-bg);color:var(--status-success-fg);padding:5px 12px;border-radius:999px;font-size:10.5px;font-weight:800;letter-spacing:.08em">SYSTEM OPERATIONAL • 99.9% UPTIME</div>' +
          '<h1 style="font-size:24px;margin:14px 0 4px">Masuk ke Dashboard</h1>' +
          '<p class="muted small" style="margin-bottom:18px">Kelola pulsa, game, dan SMM dari satu panel.</p>' +
          '<form data-form="login" novalidate>' +
            '<div class="field"><label class="label" for="lg-user">Email</label><input class="input" id="lg-user" name="user" type="email" placeholder="nama@gmail.com" autocomplete="username"></div>' +
            '<div class="field"><label class="label" for="lg-pass">Password</label><div class="input-wrap"><input class="input" id="lg-pass" name="pass" type="password" placeholder="••••••••" autocomplete="current-password"><button type="button" class="suffix icon-btn" style="width:34px;height:34px;border:none;box-shadow:none" data-action="toggle-pass" data-target="lg-pass">' + icon('eye', 'i16') + '</button></div></div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 16px"><label class="checkbox-row" style="color:var(--text-primary)"><input type="checkbox" checked><span>Ingat sesi saya</span></label><a href="#/bantuan" class="small bold" style="color:var(--accent-primary)">Lupa password?</a></div>' +
            '<button class="btn wide" type="submit" id="login-btn">Masuk ke Dashboard ' + icon('arrow-right', 'i16') + '</button>' +
            '<div id="login-err" class="small" style="color:var(--status-error-fg);margin-top:10px"></div>' +
          '</form>' +
          '<div style="margin-top:16px;padding:12px;border:1px dashed var(--border-muted);border-radius:10px">' +
            '<div class="tiny upper bold muted" style="margin-bottom:8px">Quick Public Access</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
              '<a class="chip" href="#/daftar-harga" style="font-size:11px">Daftar Harga</a>' +
              '<a class="chip" href="#/check-mlbb" style="font-size:11px">Check Region MLBB</a>' +
              '<a class="chip" href="#/syarat-ketentuan" style="font-size:11px">Syarat & Ketentuan</a>' +
              '<a class="chip" href="#/kebijakan-privasi" style="font-size:11px">Kebijakan Privasi</a>' +
            '</div></div>' +
          '<p class="small center" style="margin-top:16px">Belum punya akun? <a href="#/register" class="bold" style="color:var(--accent-primary)">Daftar sekarang</a></p>' +
        '</div>' +
        '<p class="tiny muted center mono" style="margin-top:18px">Autentikasi terenkripsi via Supabase Auth</p>' +
      '</div></div>' +
      '<div class="login-panel">' +
        '<div class="upper tiny" style="color:var(--accent-lime);letter-spacing:.18em;font-weight:800;margin-bottom:10px">Live Transaction Ticker</div>' +
        '<h2 style="color:var(--bg-canvas);font-size:clamp(20px,3vw,26px);margin-bottom:18px">Mesin distribusi produk digital yang <span style="color:var(--accent-lime)">tidak pernah tidur.</span></h2>' +
        '<div class="ticker-wrap" style="max-height:220px;overflow:hidden"><div class="ticker">' + tickerItems + tickerItems + '</div></div>' +
        '<div style="margin-top:22px;display:grid;gap:10px">' +
          ['Harga modal Basic, Premium & Special transparan', 'Refund otomatis untuk transaksi gagal', 'API H2H + webhook callback siap pakai', 'Support CS manusia 08.00–22.00 WIB']
            .map((t) => '<div style="display:flex;gap:9px;align-items:center;color:rgba(244,242,236,.85)" class="small">' + icon('check', 'i14') + '<span>' + t + '</span></div>').join('') +
        '</div></div></div>';

  return {
    chrome: 'bare',
    html,
    mount: () => {
      const form = document.querySelector('form[data-form="login"]');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('login-btn');
        const err = document.getElementById('login-err');
        err.textContent = '';
        btn.disabled = true;
        try {
          await signIn(form.querySelector('[name=user]').value.trim(), form.querySelector('[name=pass]').value);
          toast('Selamat datang kembali!', 'success');
          navigate('/');
        } catch (ex) {
          err.textContent = ex.message;
          btn.disabled = false;
        }
      });
    },
  };
}
