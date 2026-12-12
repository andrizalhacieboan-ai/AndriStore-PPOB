// ============================================================
// PAGE: DEPOSIT — metode pembayaran + instruksi + polling approval
// ============================================================
import { esc, icon, rupiah, fmtDateID, fmtCountdown, drawPseudoQR, hashStr } from '../utils.js';
import { session, createDeposit, refreshBalance } from '../store.js';
import { refreshIcons } from '../components.js';
import { pageHead } from '../router.js';

export const depState = { sel: 'qris', amount: 0, flow: null };

export const DEPOSIT_METHODS = [
  { id: 'qris', name: 'QRIS Instan', desc: 'Semua e-wallet & m-banking • 0,7% • Otomatis', icon: 'qr-code' },
  { id: 'va', name: 'Virtual Account', desc: 'BNI / BCA / BRI • Flat Rp 4.000 • Kode unik', icon: 'credit-card' },
  { id: 'ewallet', name: 'E-Wallet', desc: 'DANA / OVO / ShopeePay • 0,5% • Otomatis', icon: 'wallet' },
  { id: 'bank', name: 'Transfer Bank', desc: 'BCA / BRI manual • Kode unik • Verifikasi admin', icon: 'banknote' },
];

export async function PageDeposit() {
  if (depState.flow && depState.flow.status === 'waiting') return depositInstructionPage();
  if (depState.flow && depState.flow.status === 'verifying') return depositVerifyPage();
  const history = await depositHistory();
  return {
    chrome: 'app',
    html:
      pageHead('Deposit Saldo', 'Tambah saldo dengan metode instan — diverifikasi otomatis atau oleh admin.') +
      '<div class="card">' +
        '<div class="row-gap">' + DEPOSIT_METHODS.map((m) =>
          '<button class="row-item card-flat' + (depState.sel === m.id ? ' selected' : '') + '" style="width:100%;border-radius:0;border:none" data-action="deposit-method" data-method="' + m.id + '">' +
          '<span class="squircle sm' + (depState.sel === m.id ? ' selected' : '') + '">' + icon(m.icon, 'i16') + '</span>' +
          '<div style="flex:1"><div class="bold small">' + m.name + '</div><div class="tiny muted">' + m.desc + '</div></div>' +
          (depState.sel === m.id ? '<span class="pill dark">Dipilih</span>' : '') + '</button>').join('') + '</div>' +
      '</div>' +
      '<div class="section-gap"></div>' +
      '<div class="card card-pad"><form data-form="deposit">' +
        '<label class="label">Nominal Deposit <span class="muted">(min Rp 10.000 — maks Rp 5.000.000)</span></label>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px">' +
          [10000, 50000, 100000, 250000, 500000, 1000000].map((v) => '<button type="button" class="chip' + (depState.amount === v ? ' active' : '') + '" data-action="deposit-quick" data-amount="' + v + '" style="text-align:center"><span class="mono">' + (v / 1000) + 'rb</span></button>').join('') + '</div>' +
        '<input class="input mono" id="deposit-amount" inputmode="numeric" placeholder="Nominal custom" value="' + (depState.amount || '') + '" data-input="deposit-amount">' +
        '<div id="deposit-calc" style="margin-top:12px"></div>' +
        '<button class="btn wide" type="submit" style="margin-top:14px">' + icon('wallet', 'i16') + ' Buat Tagihan Deposit</button>' +
      '</form></div>' +
      '<div class="section-gap"></div>' +
      '<h3 style="margin-bottom:10px">' + icon('history', 'i16') + ' Riwayat Deposit</h3>' + history,
    mount: mountDeposit,
  };
}

export async function depositHistory() {
  const { sb, q } = await import('../supabase-client.js');
  const rows = await q(sb().from('deposits').select('*').order('created_at', { ascending: false }).limit(10));
  if (!rows.length) return '<div class="card"><div class="empty-state">Belum ada deposit.</div></div>';
  return '<div class="card row-gap">' + rows.map((d) => '<div class="row-item" style="align-items:flex-start">' +
    '<span class="squircle sm">' + icon('qr-code', 'i16') + '</span>' +
    '<div style="flex:1"><div class="bold small">' + esc(d.method.toUpperCase()) + '</div>' +
    '<div class="tiny muted mono">' + esc(d.depid) + ' • ' + fmtDateID(d.created_at, true) + '</div>' +
    (d.status === 'success' ? '<div class="tiny muted">Biaya admin <span class="mono">' + rupiah(d.fee) + '</span></div>' : d.note ? '<div class="tiny muted">' + esc(d.note) + '</div>' : '') + '</div>' +
    '<div style="text-align:right"><div class="mono bold small">' + rupiah(d.amount) + '</div>' +
    (d.status === 'success' ? '<span class="pill success">Berhasil</span>' : d.status === 'waiting' ? '<span class="pill pending">Menunggu</span>' : d.status === 'rejected' ? '<span class="pill error">Ditolak</span>' : '<span class="pill error">Kedaluwarsa</span>') + '</div></div>').join('') + '</div>';
}

function paymentTargets(flow) {
  const s = session.settings || {};
  if (flow.method === 'qris') {
    return '<div id="qr-box">' +
      (s.qris_image_url ? '<img src="' + esc(s.qris_image_url) + '" alt="QRIS" style="width:220px;max-width:100%;height:auto;border:1.5px solid var(--text-primary);border-radius:10px">' :
        '<canvas id="qr-canvas" width="220" height="220" style="max-width:100%;height:auto;border:1.5px solid var(--text-primary);border-radius:10px"></canvas><div class="tiny muted mono" style="margin-top:6px">QRIS • ANDRI STORE</div>') + '</div>';
  }
  if (flow.method === 'va') {
    return '<div class="label" style="margin-top:4px">Nomor Virtual Account</div><div class="mono xbold" style="font-size:22px;letter-spacing:.06em">' + esc(s.bank_bni || '988 0000 0000') + '</div>' +
      '<button class="mini-btn" style="margin-top:8px" data-action="copy" data-copy="' + esc(s.bank_bni || '') + '">' + icon('copy', 'i14') + ' Salin</button>';
  }
  if (flow.method === 'ewallet') {
    return '<div class="label" style="margin-top:4px">Tujuan E-Wallet</div><div class="mono xbold" style="font-size:20px">' + esc(s.ewallet_target || '-') + '</div>';
  }
  return '<div class="label" style="margin-top:4px">Rekening Tujuan</div><div class="mono xbold" style="font-size:18px">' + esc(s.bank_bca || '-') + '</div><div class="tiny muted">BCA • Transfer <strong>tepat</strong> sesuai nominal berikut (termasuk kode unik)</div>';
}

export function depositInstructionHTML(flow) {
  return pageHead('Instruksi Pembayaran', 'Bayar sebelum waktu habis — saldo masuk otomatis setelah verifikasi.') +
    '<div class="card card-pad center">' +
      paymentTargets(flow) +
      '<div class="divider" style="margin:14px 0"></div>' +
      '<div class="tiny muted upper bold">Total Tagihan</div>' +
      '<div class="mono xbold red" style="font-size:26px">' + rupiah(flow.total) + '</div>' +
      '<div class="tiny muted mono">Nominal: ' + rupiah(flow.amount) + ' • Admin: ' + rupiah(flow.fee) + (flow.unique_code ? ' • Kode unik: ' + flow.unique_code : '') + '</div>' +
      '<div style="margin-top:12px;display:flex;align-items:center;justify-content:center;gap:8px" class="small bold">' + icon('timer', 'i16') + ' Bayar dalam <span class="mono red" id="deposit-countdown">' + fmtCountdown(new Date(flow.expired_at).getTime() - Date.now()) + '</span></div>' +
      '<button class="btn wide" style="margin-top:14px" data-action="deposit-paid">' + icon('check-circle-2', 'i16') + ' Saya Sudah Bayar</button>' +
      '<button class="btn secondary wide" style="margin-top:8px" data-action="deposit-cancel">Batalkan Deposit</button>' +
    '</div>' +
    '<div class="section-gap"></div>' +
    '<div class="banner-info">' + icon('info', 'i16') + '<span>Untuk metode QRIS/VA/E-Wallet verifikasi otomatis berjalan; transfer bank manual diverifikasi admin. Deposit kedaluwarsa dibatalkan otomatis (Pasal 4 S&amp;K).</span></div>';
}

function depositInstructionPage() {
  return { chrome: 'app', html: depositInstructionHTML(depState.flow), mount: mountDeposit };
}
function depositVerifyPage() {
  return { chrome: 'app', html:
    pageHead('Menunggu Verifikasi', 'ID: ' + esc(depState.flow.depid)) +
    '<div class="card card-pad center"><div class="skeleton-line" style="width:60%;margin:6px auto"></div><div class="skeleton-line" style="width:40%;margin:6px auto"></div>' +
    '<p class="small muted" style="margin-top:12px">Pembayaran <span class="mono">' + rupiah(depState.flow.total) + '</span> sedang diverifikasi…</p>' +
    '<p class="tiny muted" style="margin-top:6px">Halaman ini otomatis berpindah ke saldo masuk begitu pembayaran disetujui.</p></div>',
    mount: mountDeposit };
}

export function mountDeposit() {
  const flow = depState.flow;
  if (flow && flow.status === 'waiting') {
    const qr = document.getElementById('qr-canvas');
    if (qr) drawPseudoQR(qr, 'ANDRI STORE|' + flow.depid + '|' + flow.total);
    const timer = setInterval(async () => {
      const el = document.getElementById('deposit-countdown');
      const left = new Date(flow.expired_at).getTime() - Date.now();
      if (!el && !document.getElementById('deposit-calc')) { clearInterval(timer); return; }
      if (el) {
        el.textContent = fmtCountdown(left);
        if (left <= 0) { flow.status = 'expired'; clearInterval(timer); window.__vipToast('Deposit kedaluwarsa — dibatalkan', 'error'); window.__vipRender(); }
      }
      // Polling status deposit nyata
      try {
        const { sb, q } = await import('../supabase-client.js');
        const rows = await q(sb().from('deposits').select('status').eq('depid', flow.depid).limit(1));
        if (rows[0] && rows[0].status !== 'waiting') {
          clearInterval(timer);
          if (rows[0].status === 'success') {
            await refreshBalance();
            window.__vipToast('Deposit ' + rupiah(flow.amount) + ' berhasil masuk', 'success');
          } else {
            window.__vipToast('Deposit ' + (rows[0].status === 'rejected' ? 'ditolak admin' : 'kedaluwarsa'), 'error');
          }
          depState.flow = null;
          window.__vipRender();
        }
      } catch (e) { clearInterval(timer); }
    }, 5000);
  }
  updateDepositCalc();
}

export function updateDepositCalc() {
  const box = document.getElementById('deposit-calc');
  if (!box) return;
  const amount = parseInt(String((document.getElementById('deposit-amount') || {}).value || '').replace(/\D/g, ''), 10) || 0;
  if (!amount || amount < 10000) { box.innerHTML = '<div class="tiny muted">' + (amount ? 'Nominal minimum Rp 10.000.' : 'Pilih nominal cepat atau ketik nominal custom.') + '</div>'; return; }
  if (amount > 5000000) { box.innerHTML = '<div class="banner-err">' + icon('alert-triangle', 'i14') + '<span>Maksimum Rp 5.000.000 per deposit.</span></div>'; return; }
  const m = DEPOSIT_METHODS.find((x) => x.id === depState.sel);
  const fee = m.id === 'qris' ? Math.ceil(amount * 0.007) : m.id === 'va' ? 4000 : m.id === 'ewallet' ? Math.ceil(amount * 0.005) : 0;
  const unique = m.id === 'va' || m.id === 'bank' ? 100 + (hashStr(m.id + ':' + amount) % 899) : 0;
  box.innerHTML = '<div class="card-flat card-pad small"><div style="display:flex;justify-content:space-between;padding:2px 0"><span class="muted">Nominal</span><span class="mono">' + rupiah(amount) + '</span></div>' +
    '<div style="display:flex;justify-content:space-between;padding:2px 0"><span class="muted">Biaya ' + esc(m.name) + '</span><span class="mono">' + rupiah(fee) + '</span></div>' +
    (unique ? '<div style="display:flex;justify-content:space-between;padding:2px 0"><span class="muted">Kode unik</span><span class="mono">+' + unique + '</span></div>' : '') +
    '<div class="divider" style="margin:6px 0"></div>' +
    '<div style="display:flex;justify-content:space-between"><strong>Total bayar</strong><strong class="mono red">' + rupiah(amount + fee + unique) + '</strong></div></div>';
}
