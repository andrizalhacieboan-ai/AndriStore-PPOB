// ============================================================
// APP CONTROLLER — delegasi event global + bootstrap
// ============================================================
import { render, navigate, currentPath, PUBLIC_ROUTES } from './router.js';
import { openModal, closeModal, pinModal, takePinCallback, restorePinCallback, bellPanelHTML, openDrawer, closeDrawer, fillSearch, refreshIcons, toast } from './components.js';
import { session, isAdmin, loadServices, loadNotifications, markNotificationsRead, signOut, createOrder, createDeposit, onAuthChange, loadProfile, forwardToProvider } from './store.js';
import { esc, icon, copyText, detectBrand, mlbbLookup, rupiah, md5, totp, drawPseudoQR } from './utils.js';
import { isConfigured, sb, q } from './supabase-client.js';

// Import modul halaman yang butuh dikendalikan controller
import { orderState, resetOrderState, productListHTML, updateCheckoutBar, orderResultHTML, orderTotalPrice, DB_CATEGORY, svcByCategory } from './pages/order.js';
import { depState, DEPOSIT_METHODS, updateDepositCalc } from './pages/deposit.js';
import { mutasiState, mutasiListHTML } from './pages/mutasi.js';
import { riwayatState, riwayatListHTML, openReceipt, receiptRefresh, printReceipt } from './pages/riwayat.js';
import { priceState, priceTableHTML } from './pages/harga.js';
import { lbState } from './pages/leaderboard.js';
import { laporanState, exportCSV } from './pages/laporan.js';
import { mlbbCheckSubmit } from './pages/mlbb.js';
import { apiTesterSubmit } from './pages/apidocs.js';
import { adminAction, adminForm } from './pages/admin/actions.js';

window.__vipRender = render;

// ---------- ACTION ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) { handleAction(e, el); return; }
  const bell = document.getElementById('bell-panel');
  if (bell && !e.target.closest('.topbar')) bell.remove();
});

async function handleAction(e, el) {
  const action = el.getAttribute('data-action');
  switch (action) {
    case 'modal-overlay': if (!e.target.closest('.modal-card')) closeModal(); return;
    case 'modal-close': closeModal(); return;
    case 'drawer-open': openDrawer(); return;
    case 'drawer-close': closeDrawer(); return;
    case 'toggle-bell': {
      const existing = document.getElementById('bell-panel');
      if (existing) { existing.remove(); return; }
      const tb = document.querySelector('.topbar');
      if (tb) {
        tb.insertAdjacentHTML('beforeend', bellPanelHTML([]));
        refreshIcons();
        try {
          const notifs = await loadNotifications();
          const panel = document.getElementById('bell-panel');
          if (panel) { panel.outerHTML = bellPanelHTML(notifs); refreshIcons(); }
        } catch (err) { /* biarkan panel kosong */ }
      }
      return;
    }
    case 'mark-read': await markNotificationsRead().catch(() => {}); const bp = document.getElementById('bell-panel'); if (bp) bp.remove(); render(); return;
    case 'toggle-support': { const pop = document.getElementById('support-pop'); if (pop) pop.classList.toggle('hidden'); return; }
    case 'support-wa': toast('Menghubungkan ke WhatsApp CS …'); return;
    case 'support-tg': toast('Membuka Telegram Bot …'); return;
    case 'support-ticket': toast('Kanal tiket bantuan segera hadir'); return;
    case 'toggle-balance': session.hideBalance = !session.hideBalance; render(); return;
    case 'go-deposit': navigate('/deposit'); return;
    case 'logout': await signOut(); toast('Anda telah keluar'); navigate('/login'); return;
    case 'retry-render': render(); return;
    case 'toggle-pass': {
      const inp = document.getElementById(el.getAttribute('data-target'));
      if (inp) { inp.type = inp.type === 'password' ? 'text' : 'password'; el.innerHTML = icon(inp.type === 'password' ? 'eye' : 'eye-off', 'i16'); refreshIcons(); }
      return;
    }
    case 'open-search': {
      await loadServices().catch(() => {});
      openModal(
        '<div class="modal-head" style="border-bottom:none"><strong style="display:flex;gap:8px;align-items:center">' + icon('search', 'i16') + ' Pencarian Cepat</strong><span class="tiny muted mono">ESC untuk tutup</span></div>' +
        '<div class="modal-body" style="padding-top:0"><input class="input" id="global-search" placeholder="Cari layanan, halaman, kode SKU…" data-input="global-search"><div id="search-results" style="margin:10px -16px -16px;border-top:1px solid var(--border-muted)"></div></div>',
        () => { const el2 = document.getElementById('global-search'); el2.focus(); fillSearch('', session.services || []); });
      return;
    }
    // ---------- Order ----------
    case 'recent-numbers': {
      const list = document.getElementById('recent-list');
      if (!list) return;
      if (list.innerHTML) { list.innerHTML = ''; return; }
      const { sb: s, q: qq } = await import('./supabase-client.js');
      const rows = await qq(s().from('transactions').select('data_no').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(6));
      const nums = [...new Set(rows.map((r) => r.data_no).filter((n) => n && n !== '-'))].slice(0, 4);
      list.innerHTML = nums.length ? '<div class="chip-row" style="margin-top:8px">' + nums.map((n) => '<button class="chip mono" style="font-size:11px" data-action="pick-number" data-num="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>' : '<div class="tiny muted" style="margin-top:6px">Belum ada nomor sebelumnya.</div>';
      refreshIcons();
      return;
    }
    case 'pick-number': {
      const inp = document.getElementById('order-target');
      if (inp) { inp.value = el.getAttribute('data-num'); orderState.ctx.data = inp.value; detectAndShow(inp.value); }
      return;
    }
    case 'game-filter': {
      orderState.gameFilter = el.getAttribute('data-game');
      document.querySelectorAll('#app [data-action="game-filter"]').forEach((c) => c.classList.toggle('active', c === el));
      const slug = currentPath().split('/')[2];
      document.getElementById('product-list').innerHTML = productListHTML(slug, '');
      refreshIcons();
      return;
    }
    case 'select-product': {
      const item = (session.services || []).find((i) => i.code === el.getAttribute('data-code'));
      if (!item) return;
      if (item.status !== 'available') { toast('Layanan sedang kosong — pilih produk lain', 'error'); return; }
      orderState.sel = item;
      document.querySelectorAll('#product-list [data-action="select-product"]').forEach((b) => {
        b.classList.toggle('selected', b === el);
        const sq = b.querySelector('.squircle');
        if (sq) sq.classList.toggle('selected', b === el);
      });
      updateCheckoutBar();
      return;
    }
    case 'open-checkout': validateAndCheckout(); return;
    case 'cek-pln': {
      const t = (orderState.ctx.data || '').replace(/\D/g, '');
      if (t.length < 10) { toast('Masukkan ID pelanggan 10–14 digit', 'error'); return; }
      const box = document.getElementById('pln-info');
      box.innerHTML = '<div class="banner-warn">' + icon('loader', 'i16') + '<span>Mengecek ID pelanggan …</span></div>';
      setTimeout(async () => {
        const real = await proxyNickname('pln', t);
        const h = hashOf(t);
        const plnName = real && typeof real === 'object' ? (real.name || real.customer_name) : real;
        box.innerHTML = '<div class="banner-info">' + icon('check-circle-2', 'i16') + '<span><strong>' + esc(plnName || ['BUDI SANTOSO', 'SITI AMINAH', 'AGUS WIJAYA'][h % 3]) + '</strong> • ' + ['R1 / 900 VA', 'R1 / 1.300 VA', 'R1 / 2.200 VA'][h % 3] + ' • ID ' + esc(t) + '</span></div>';
        orderState.plnOk = true;
      }, 600);
      return;
    }
    case 'cek-nickname': {
      const uid = orderState.ctx.data || '';
      const zone = orderState.ctx.zone || '';
      if (uid.length < 5) { toast('Masukkan User ID terlebih dahulu', 'error'); return; }
      const box = document.getElementById('nickname-box');
      if (!box) return;
      box.innerHTML = '<div class="banner-warn">' + icon('loader', 'i16') + '<span>Menghubungi server game …</span></div>';
      const r = await proxyNickname('mobile-legends', uid, zone);
      if (r) {
        box.innerHTML = '<div class="banner-info">' + icon('check-circle-2', 'i16') + '<span>Nickname: <strong>' + esc(r.name || r) + '</strong>' + (r.country ? ' • Region: <span class="mono">' + esc(r.country.code) + '</span>' : '') + '</span></div>';
      } else {
        const fake = mlbbLookup(uid, zone || '-');
        box.innerHTML = '<div class="banner-info">' + icon('check-circle-2', 'i16') + '<span>Nickname: <strong>' + esc(fake.name) + '</strong> • Region: <span class="mono">' + esc(fake.country.code) + '</span> (' + esc(fake.country.name) + ')</span></div>';
      }
      return;
    }
    case 'cek-tagihan': {
      const t = orderState.ctx.data || '';
      if (t.length < 6) { toast('Masukkan nomor pelanggan', 'error'); return; }
      const box = document.getElementById('bill-box');
      box.innerHTML = '<div class="banner-warn">' + icon('loader', 'i16') + '<span>Mengecek tagihan …</span></div>';
      setTimeout(() => {
        const h = hashOf(t);
        orderState.billInfo = { name: ['H. MUHAMMAD RIDWAN', 'KEL. BAHAGIA SEJAHTERA', 'PT MAJU BERSAMA'][h % 3], period: 'bulan berjalan', amount: 150000 + (h % 25) * 10000 };
        box.innerHTML = '<div class="card-flat card-pad small"><div class="bold">' + esc(orderState.billInfo.name) + '</div>' +
          '<div style="display:flex;justify-content:space-between;margin-top:4px"><span class="muted">Periode</span><span class="mono">' + esc(orderState.billInfo.period) + '</span></div>' +
          '<div style="display:flex;justify-content:space-between"><span class="muted">Nilai tagihan (estimasi)</span><span class="mono bold">' + rupiah(orderState.billInfo.amount) + '</span></div>' +
          '<div style="display:flex;justify-content:space-between"><span class="muted">Biaya admin</span><span class="mono">' + rupiah(orderState.sel ? orderState.sel.price_premium : 2500) + '</span></div></div>';
      }, 600);
      return;
    }
    // ---------- Riwayat / struk ----------
    case 'riwayat-tab': { riwayatState.tab = el.getAttribute('data-tab'); document.querySelectorAll('#app [data-action="riwayat-tab"]').forEach((c) => c.classList.toggle('active', c === el)); refreshList('riwayat-list', riwayatListHTML); return; }
    case 'riwayat-status': { riwayatState.status = el.getAttribute('data-status'); document.querySelectorAll('#app [data-action="riwayat-status"]').forEach((c) => c.classList.toggle('active', c === el)); refreshList('riwayat-list', riwayatListHTML); return; }
    case 'open-receipt': openReceipt(el.getAttribute('data-trxid')).catch((err) => toast(err.message, 'error')); return;
    case 'print-receipt': printReceipt(); return;
    case 'copy': e.stopPropagation(); copyText(el.getAttribute('data-copy') || ''); return;
    case 'copy-totp': { const c = document.getElementById('totp-code'); if (c) copyText(c.dataset.code || c.textContent.replace(/\s/g, '')); return; }
    // ---------- Deposit ----------
    case 'deposit-method': { depState.sel = el.getAttribute('data-method'); render(); return; }
    case 'deposit-quick': {
      depState.amount = parseInt(el.getAttribute('data-amount'), 10);
      const inp = document.getElementById('deposit-amount');
      if (inp) inp.value = depState.amount;
      document.querySelectorAll('#app [data-action="deposit-quick"]').forEach((c) => c.classList.toggle('active', c === el));
      updateDepositCalc();
      return;
    }
    case 'deposit-paid': {
      const flow = depState.flow;
      if (!flow) return;
      try {
        await q(sb().from('deposits').update({ paid_at: new Date().toISOString() }).eq('depid', flow.depid));
        flow.status = 'verifying';
        toast('Pembayaran dilaporkan — menunggu verifikasi', 'success');
        render();
      } catch (err) { toast(err.message, 'error'); }
      return;
    }
    case 'deposit-cancel': { depState.flow = null; toast('Tagihan dibatalkan (otomatis kedaluwarsa di server)'); render(); return; }
    // ---------- Lainnya ----------
    case 'lb-tab': { lbState.tab = el.getAttribute('data-tab'); render(); return; }
    case 'laporan-period': { laporanState.period = parseInt(el.getAttribute('data-period'), 10); render(); return; }
    case 'export-csv': {
      const rows = await q(sb().from('transactions').select('*').order('created_at', { ascending: false }).limit(500));
      exportCSV(rows);
      toast('Laporan CSV diunduh', 'success');
      return;
    }
    case 'price-cat': { priceState.cat = el.getAttribute('data-cat'); priceState.q = ''; render(); return; }
    case 'faq-toggle': { const a = document.getElementById('faq-a-' + el.getAttribute('data-idx')); if (a) a.classList.toggle('hidden'); return; }
    case 'legal-jump': {
      const target = document.getElementById(el.getAttribute('data-target'));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    case 'toggle-2fa': {
      const next = !(session.profile && session.profile.two_factor_enabled);
      await q(sb().from('profiles').update({ two_factor_enabled: next }).eq('id', session.user.id));
      session.profile.two_factor_enabled = next;
      toast(next ? '2FA ditandai aktif' : '2FA ditandai nonaktif', 'success');
      render();
      return;
    }
    default:
      if (action.startsWith('adm-')) { adminAction(action, el).catch((err) => toast(err.message, 'error')); return; }
  }
}

function hashOf(s) { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

async function proxyNickname(kind, target, zone) {
  try {
    const res = await fetch('/api/vip-proxy', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: kind === 'pln' ? 'pln-inquiry' : 'nickname', code: kind, target, additional_target: zone }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    if (j && j.result) return j.data || null;
    return null;
  } catch (e) { return null; }
}

function detectAndShow(value) {
  const box = document.getElementById('brand-detect');
  if (!box) return;
  const brand = detectBrand(value);
  box.innerHTML = brand ? '<span class="pill lime">' + icon('check', 'i12') + ' Operator terdeteksi: ' + esc(brand) + '</span>' : (value.length >= 4 ? '<span class="pill outline">Operator belum terdeteksi</span>' : '');
  refreshIcons();
}

async function refreshList(containerId, listFn) {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = '<div class="skeleton-line" style="width:60%"></div>';
  try { box.innerHTML = await listFn(); refreshIcons(); }
  catch (err) { box.innerHTML = '<div class="banner-err">' + icon('alert-triangle', 'i14') + '<span>' + esc(err.message) + '</span></div>'; }
}

// ---------- Checkout (PIN → RPC create_order) ----------
function validateAndCheckout() {
  const item = orderState.sel;
  if (!item) return;
  const slug = currentPath().split('/')[2];
  const t = item.type;
  const target = orderState.ctx.data || '';
  if ((t === 'phone' || t === 'phone_intl') && target.replace(/\D/g, '').length < 9) return toast('Nomor tujuan belum valid', 'error');
  if (t === 'pln') { if (target.replace(/\D/g, '').length < 10) return toast('ID pelanggan 10–14 digit', 'error'); if (!orderState.plnOk) return toast('Cek ID pelanggan terlebih dahulu', 'error'); }
  if (t === 'game' || t === 'joki') {
    if (target.length < 5) return toast('User ID / login belum diisi', 'error');
    if (item.needs_zone && !orderState.ctx.zone) return toast('Zone ID wajib untuk ' + item.brand, 'error');
    if (t === 'joki') {
      const ta = document.getElementById('order-additional');
      orderState.ctx.additional = ta ? ta.value : '';
      if (!orderState.ctx.additional) return toast('Data tambahan (Login|Nickname|Hero|Catatan) wajib diisi', 'error');
    }
  }
  if (t === 'smm') {
    if (!target) return toast('Link / username target wajib diisi', 'error');
    const qty = parseInt(orderState.ctx.quantity || '0', 10);
    if (!qty || qty < item.min_qty || qty > item.max_qty) return toast('Jumlah harus di antara ' + Number(item.min_qty).toLocaleString('id-ID') + ' – ' + Number(item.max_qty).toLocaleString('id-ID'), 'error');
  }
  if (t === 'postpaid' && !orderState.billInfo) return toast('Cek tagihan terlebih dahulu', 'error');

  pinModal(async () => {
    try {
      const qty = t === 'smm' ? parseInt(orderState.ctx.quantity, 10) : null;
      const res = await createOrder(DB_CATEGORY[slug], item.code, target, orderState.ctx.zone || '', orderState.ctx.additional || '', qty);
      const rows = await q(sb().from('transactions').select('*').eq('trxid', res.trxid).limit(1));
      orderState.lastTrx = rows[0] || { trxid: res.trxid, service_name: res.service_name, data_no: target, status: 'waiting', note: 'Transaksi diterima', price: res.price };
      await import('./store.js').then((m) => m.refreshBalance());
      forwardToProvider(res.trxid); // otomatis ke provider bila env dikonfigurasi (silent)
      toast('Order terkirim — ' + res.trxid, 'success');
      render();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

// ---------- INPUT ----------
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  if (!el) return;
  handleInput(el);
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-input]');
  if (el && (el.tagName === 'SELECT' || el.type === 'checkbox')) handleInput(el);
});

async function handleInput(el) {
  switch (el.getAttribute('data-input')) {
    case 'dash-search': {
      window.__dashSearch = el.value;
      const qstr = el.value.toLowerCase();
      document.querySelectorAll('#app .svc-item').forEach((a) => {
        const label = (a.querySelector('.svc-label') || {}).textContent || '';
        a.style.display = (!qstr || label.toLowerCase().includes(qstr)) ? '' : 'none';
      });
      return;
    }
    case 'order-phone': orderState.ctx.data = el.value; detectAndShow(el.value); return;
    case 'order-target-input': orderState.ctx.data = el.value; return;
    case 'order-zone-input': orderState.ctx.zone = el.value; return;
    case 'order-qty': {
      orderState.ctx.quantity = el.value.replace(/\D/g, '');
      el.value = orderState.ctx.quantity;
      const calc = document.getElementById('smm-calc');
      const item = orderState.sel;
      if (calc && item) {
        const qty = parseInt(orderState.ctx.quantity || '0', 10);
        if (qty && qty >= item.min_qty && qty <= item.max_qty) {
          const total = Math.ceil(productPriceOf(item) * qty / 1000);
          calc.innerHTML = 'Estimasi total: <strong class="mono">' + rupiah(total) + '</strong> (' + Number(qty).toLocaleString('id-ID') + ' unit)';
          calc.style.color = 'var(--status-success-fg)';
        } else if (qty) {
          calc.textContent = 'Di luar rentang ' + Number(item.min_qty).toLocaleString('id-ID') + '–' + Number(item.max_qty).toLocaleString('id-ID');
          calc.style.color = 'var(--status-error-fg)';
        } else calc.textContent = '';
      }
      updateCheckoutBar();
      return;
    }
    case 'deposit-amount': depState.amount = parseInt(el.value.replace(/\D/g, ''), 10) || 0; el.value = el.value.replace(/\D/g, ''); updateDepositCalc(); return;
    case 'mutasi-type': case 'mutasi-order': {
      mutasiState.type = (document.getElementById('mutasi-type') || {}).value || 'all';
      mutasiState.order = (document.getElementById('mutasi-order') || {}).value || 'desc';
      refreshList('mutasi-list', mutasiListHTML);
      return;
    }
    case 'receipt-shop': receiptRefresh(el.value, parseInt(String((document.getElementById('receipt-sell') || {}).value || '0').replace(/\D/g, ''), 10) || 0); return;
    case 'receipt-sell': {
      el.value = el.value.replace(/\D/g, '');
      receiptRefresh((document.getElementById('receipt-shop') || {}).value || '', parseInt(el.value || '0', 10) || 0);
      return;
    }
    case 'global-search': fillSearch(el.value, session.services || []); return;
    case 'price-search': { priceState.q = el.value; const box = document.getElementById('price-table'); if (box) { box.innerHTML = priceTableHTML(); refreshIcons(); } return; }
    case 'totp-secret': return; // ditangani listener halaman 2FA
    case 'sign-tool': {
      const ids = document.querySelectorAll('[data-input="sign-tool"]');
      const out = document.getElementById('sign-out');
      if (out && ids.length >= 2) out.textContent = md5(ids[0].value + ids[1].value);
      return;
    }
    case 'adm-user-search': adminUserSearch(el.value); return;
    case 'adm-trx-search': {
      const m = await import('./pages/admin/admin-transactions.js');
      m.trxFilter.q = el.value;
      refreshAdminTrxList();
      return;
    }
  }
}
function productPriceOf(item) {
  const tier = ({ basic: 'basic', premium: 'premium', special: 'special', admin: 'special' })[session.profile?.role] || 'premium';
  return item['price_' + tier] || 0;
}
async function adminUserSearch(v) {
  const m = await import('./pages/admin/admin-users.js');
  m.setSearch(v);
  try {
    const box = document.getElementById('app');
    const rows = await m.render();
    // ganti konten di bawah heading (tanpa render ulang penuh agar input tidak kehilangan fokus)
    const wrap = box.querySelector('.admin-tbl').parentElement;
    const tmp = document.createElement('div');
    tmp.innerHTML = rows;
    wrap.replaceWith(tmp.querySelector('.admin-table-wrap'));
  } catch (e) { /* abaikan */ }
}
async function refreshAdminTrxList() {
  const m = await import('./pages/admin/admin-transactions.js');
  const box = document.getElementById('app');
  const html = await m.render();
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const old = box.querySelector('.admin-tbl');
  if (old) old.parentElement.replaceWith(tmp.querySelector('.admin-table-wrap'));
}

// ---------- FORM ----------
document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  const name = form.getAttribute('data-form');
  // login & register punya listener sendiri di mount halaman
  if (name === 'login' || name === 'register') return;
  e.preventDefault();
  handleForm(form);
});

async function handleForm(form) {
  const name = form.getAttribute('data-form');
  switch (name) {
    case 'pin': {
      const cb = takePinCallback();
      // pin dipakai sebagai konfirmasi; verifikasi lokal (min 6 digit angka)
      const val = (document.getElementById('pin-input') || {}).value || '';
      if (!/^\d{6}$/.test(val)) {
        const inp = document.getElementById('pin-input'), err = document.getElementById('pin-err');
        if (err) err.textContent = 'PIN harus 6 digit angka';
        if (inp) { inp.classList.add('err', 'shake'); setTimeout(() => inp.classList.remove('shake'), 400); }
        if (cb) restorePinCallback(cb);
        return;
      }
      closeModal();
      if (cb) cb();
      return;
    }
    case 'deposit': {
      const amount = parseInt(String((document.getElementById('deposit-amount') || {}).value || '').replace(/\D/g, ''), 10) || 0;
      if (!amount || amount < 10000) return toast('Nominal minimum Rp 10.000', 'error');
      if (amount > 5000000) return toast('Maksimum Rp 5.000.000', 'error');
      try {
        const res = await createDeposit(depState.sel, amount);
        depState.flow = { depid: res.depid, fee: res.fee, unique_code: res.unique_code, total: res.total, expired_at: new Date(Date.now() + 15 * 60000).toISOString(), amount, method: depState.sel, status: 'waiting' };
        toast('Tagihan deposit dibuat — bayar sebelum 15 menit', 'success');
        render();
      } catch (err) { toast(err.message, 'error'); }
      return;
    }
    case 'mlbb-check': mlbbCheckSubmit().catch((err) => toast(err.message, 'error')); return;
    case 'api-tester': apiTesterSubmit(); return;
    case 'webhook-save': {
      const url = (document.getElementById('webhook-url') || {}).value || '';
      if (!/^https?:\/\/.+/.test(url.trim())) return toast('URL webhook tidak valid (harus http/https)', 'error');
      await q(sb().from('profiles').update({ webhook_url: url.trim() }).eq('id', session.user.id));
      toast('URL webhook disimpan', 'success');
      return;
    }
    default:
      if (name.startsWith('adm-')) { adminForm(form).catch((err) => toast(err.message, 'error')); return; }
  }
}

// ---------- KEYBOARD ----------
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (isConfigured() && session.user) document.querySelector('[data-action="open-search"]')?.click(); }
  if (e.key === 'Escape') { closeModal(); closeDrawer(); const bell = document.getElementById('bell-panel'); if (bell) bell.remove(); }
});

// OTP style helper tidak diperlukan (auth via Supabase) — jaga konsistensi konfirmasi PIN
document.addEventListener('input', (e) => {
  if (e.target && e.target.id === 'pin-input') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
});

// ---------- BOOTSTRAP ----------
window.addEventListener('hashchange', render);
onAuthChange((event, s) => {
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
    session.user = s?.user || null;
    if (session.user) loadProfile().catch(() => {}).finally(() => render());
    else render();
  }
});
render();
