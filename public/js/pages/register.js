// ============================================================
// PAGE: REGISTER — pendaftaran via Supabase Auth
// ============================================================
import { icon } from '../utils.js';
import { signUp, loadProfile } from '../store.js';
import { toast } from '../components.js';
import { navigate } from '../router.js';

export async function PageRegister() {
  const html =
    '<div class="login-wrap"><div class="login-left">' +
      '<div style="max-width:440px;margin:0 auto;padding:32px 20px">' +
        '<a href="#/" class="wordmark" style="display:inline-flex;margin-bottom:22px;font-size:20px">ANDRI STORE</a>' +
        '<div class="card card-pad" style="padding:22px">' +
          '<h1 style="font-size:22px;margin-bottom:4px">Buat Akun Reseller</h1>' +
          '<p class="muted small" style="margin-bottom:18px">Gratis, langsung level Basic, dan bisa order setelah deposit.</p>' +
          '<form data-form="register" novalidate>' +
            '<div class="field"><label class="label">Nama Lengkap</label><input class="input" name="full" placeholder="Rizky Pratama" required></div>' +
            '<div class="field"><label class="label">Username</label><input class="input" name="username" placeholder="konternamaanda" required></div>' +
            '<div class="field-row"><div class="field"><label class="label">Email</label><input class="input" name="email" type="email" placeholder="nama@email.com" required></div><div class="field"><label class="label">Nomor WhatsApp</label><input class="input" name="wa" inputmode="tel" placeholder="08xxxxxxxxxx"></div></div>' +
            '<div class="field-row"><div class="field"><label class="label">Password</label><input class="input" name="pass" type="password" placeholder="Min. 6 karakter" required></div><div class="field"><label class="label">Konfirmasi Password</label><input class="input" name="pass2" type="password" placeholder="Ulangi password"></div></div>' +
            '<label class="checkbox-row" style="margin-bottom:16px"><input type="checkbox" name="agree"><span>Saya menyetujui <a href="#/syarat-ketentuan" class="bold" style="color:var(--accent-primary)">Syarat &amp; Ketentuan</a> dan <a href="#/kebijakan-privasi" class="bold" style="color:var(--accent-primary)">Kebijakan Privasi</a> ANDRI STORE.</span></label>' +
            '<button class="btn wide" type="submit" id="reg-btn">Buat Akun ' + icon('arrow-right', 'i16') + '</button>' +
            '<div id="reg-msg" class="small" style="margin-top:10px"></div>' +
          '</form>' +
          '<p class="small center" style="margin-top:16px">Sudah punya akun? <a href="#/login" class="bold" style="color:var(--accent-primary)">Masuk di sini</a></p>' +
        '</div></div></div>' +
      '<div class="login-panel"><div class="upper tiny" style="color:var(--accent-lime);letter-spacing:.18em;font-weight:800;margin-bottom:10px">Kenapa ANDRI STORE?</div>' +
      '<h2 style="color:var(--bg-canvas);font-size:clamp(20px,3vw,26px);margin-bottom:18px">Satu akun untuk <span style="color:var(--accent-lime)">semua produk digital.</span></h2>' +
      '<div style="display:grid;gap:12px">' +
        ['PPOB lengkap: pulsa, data, PLN, e-money', 'Top-up game & joki dengan harga tier', 'SMM panel: followers, likes, views', 'API H2H + webhook siap integrasi']
          .map((t) => '<div style="display:flex;gap:9px;align-items:center;color:rgba(244,242,236,.85)" class="small">' + icon('check', 'i14') + '<span>' + t + '</span></div>').join('') +
      '</div></div></div>';

  return {
    chrome: 'bare',
    html,
    mount: () => {
      const form = document.querySelector('form[data-form="register"]');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('reg-btn');
        const msg = document.getElementById('reg-msg');
        msg.style.color = 'var(--status-error-fg)';
        const full = form.full.value.trim();
        const username = form.username.value.trim().replace(/\s+/g, '');
        const email = form.email.value.trim();
        const pass = form.pass.value;
        if (!full || !username || !email) { msg.textContent = 'Nama, username, dan email wajib diisi.'; return; }
        if (pass.length < 6) { msg.textContent = 'Password minimal 6 karakter.'; return; }
        if (pass !== form.pass2.value) { msg.textContent = 'Konfirmasi password tidak cocok.'; return; }
        if (!form.agree.checked) { msg.textContent = 'Centang persetujuan Syarat & Ketentuan dahulu.'; return; }
        btn.disabled = true;
        try {
          const res = await signUp({ email, password: pass, username, full_name: full, whatsapp: form.wa.value.trim() });
          if (res.data.session) {
            await loadProfile();
            toast('Akun berhasil dibuat — selamat datang!', 'success');
            navigate('/');
          } else {
            msg.style.color = 'var(--status-success-fg)';
            msg.textContent = 'Akun dibuat. Jika konfirmasi email aktif, cek kotak masuk Anda sebelum masuk.';
            toast('Akun dibuat — silakan masuk', 'success');
          }
        } catch (ex) {
          msg.textContent = ex.message;
        }
        btn.disabled = false;
      });
    },
  };
}
