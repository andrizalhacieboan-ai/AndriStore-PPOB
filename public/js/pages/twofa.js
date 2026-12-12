// ============================================================
// PAGE: 2FA LIVE — generator TOTP RFC 6238 berbasis browser
// ============================================================
import { icon } from '../utils.js';
import { totp } from '../utils.js';
import { pageHead } from '../router.js';

let lastCounter = -1;

export async function Page2FA() {
  return {
    chrome: 'app',
    html:
      pageHead('2FA Live', 'Generator kode TOTP 6-digit berbasis browser — kode tidak pernah dikirim ke server mana pun.') +
      '<div class="card card-pad center">' +
        '<div style="display:flex;align-items:center;justify-content:center;gap:14px">' +
          '<div class="ring-wrap"><svg width="46" height="46"><circle cx="23" cy="23" r="20" fill="none" stroke="var(--bg-subtle)" stroke-width="4"></circle><circle id="totp-arc" cx="23" cy="23" r="20" fill="none" stroke="var(--accent-primary)" stroke-width="4" stroke-linecap="round" stroke-dasharray="125.6" stroke-dashoffset="0"></circle></svg><span class="ring-txt mono" id="totp-sec">30</span></div>' +
          '<div style="text-align:left"><div class="tiny muted upper bold">Kode Saat Ini</div><div class="mono xbold red" id="totp-code" style="font-size:32px;letter-spacing:.08em">······</div></div>' +
        '</div>' +
        '<button class="mini-btn" style="margin-top:10px" data-action="copy-totp">' + icon('copy', 'i14') + ' Salin Kode</button>' +
        '<div class="divider" style="margin:14px 0"></div>' +
        '<div style="text-align:left"><label class="label">Secret Base32 (dari provider / halaman keamanan akun)</label>' +
        '<input class="input mono" id="totp-secret" value="JBSWY3DPEHPK3PXP" data-input="totp-secret" spellcheck="false">' +
        '<div class="form-note" id="totp-msg">Kode berotasi otomatis setiap 30 detik sesuai standar RFC 6238 (TOTP-SHA1).</div></div>' +
        '<div class="divider" style="margin:14px 0"></div>' +
        '<div style="text-align:left;display:grid;gap:8px" class="small">' +
          '<div style="display:flex;gap:8px"><span class="pill lime">1</span><span>Ambil Secret dari menu <strong>Profile → Keamanan</strong> atau pihak yang mengaktifkan 2FA.</span></div>' +
          '<div style="display:flex;gap:8px"><span class="pill lime">2</span><span>Tempel secret di atas — kode langsung dihitung di browser Anda (Web Crypto, offline).</span></div>' +
          '<div style="display:flex;gap:8px"><span class="pill lime">3</span><span>Paste kode saat diminta pada langkah verifikasi login.</span></div>' +
        '</div></div>' +
      '<div class="section-gap"></div>' +
      '<div class="banner-warn">' + icon('alert-triangle', 'i16') + '<span>Jangan bagikan secret 2FA kepada siapa pun. ANDRI STORE tidak pernah meminta kode 2FA melalui chat atau telepon.</span></div>',
    mount: mount2FA,
  };
}

function mount2FA() {
  lastCounter = -1;
  tick2FA();
  const timer = setInterval(() => {
    if (!document.getElementById('totp-secret')) { clearInterval(timer); return; }
    tick2FA();
  }, 1000);
}

async function tick2FA() {
  const secretEl = document.getElementById('totp-secret');
  if (!secretEl) return;
  const sec = 30 - (Math.floor(Date.now() / 1000) % 30);
  const counter = Math.floor(Date.now() / 30000);
  const arc = document.getElementById('totp-arc');
  if (arc) arc.setAttribute('stroke-dashoffset', String(125.6 * (1 - sec / 30)));
  const secEl = document.getElementById('totp-sec');
  if (secEl) secEl.textContent = sec;
  const secret = secretEl.value.trim().replace(/\s+/g, '');
  if (!secret) return;
  if (counter !== lastCounter || document.getElementById('totp-code').textContent.includes('·')) {
    lastCounter = counter;
    try {
      const code = await totp(secret);
      const el = document.getElementById('totp-code');
      if (el) { el.textContent = code.slice(0, 3) + ' ' + code.slice(3); el.dataset.code = code; }
      const msg = document.getElementById('totp-msg');
      if (msg) { msg.textContent = 'Valid • base32 ' + secret.length + ' karakter • berotasi dalam ' + sec + ' detik'; msg.style.color = 'var(--status-success-fg)'; }
    } catch (err) {
      const msg = document.getElementById('totp-msg');
      if (msg) { msg.textContent = err.message; msg.style.color = 'var(--status-error-fg)'; }
    }
  }
}
