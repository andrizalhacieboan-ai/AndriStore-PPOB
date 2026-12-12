// ============================================================
// PAGE: DOKUMENTASI API — referensi H2H + generator sign + tester
// ============================================================
import { esc, icon, md5 } from '../utils.js';
import { session } from '../store.js';
import { pageHead } from '../router.js';

const API_ID_STUB = 'API_ID_ANDA';
const API_KEY_STUB = 'API_KEY_ANDA';

const ENDPOINTS = [
  { path: '/profile', desc: 'Mengambil profil akun: saldo, poin, level, dan tanggal registrasi.', params: [], sample: { result: true, message: 'SUCCESS', data: { full_name: 'Rizky Pratama', username: 'konterrizky', balance: 1250000, point: 12450, level: 'premium', registered: '12 Maret 2024' } } },
  { path: '/prepaid (type=order)', desc: 'Membuat order prepaid: pulsa, paket data, token PLN, e-money, voucher.', params: [['service', 'Kode layanan, contoh TSC10'], ['data_no', 'Nomor tujuan / ID pelanggan']], sample: { result: true, message: 'SUCCESS', data: { trxid: 'VP26121209301258210', data: '081234567890', code: 'TSC10', service: 'Telkomsel 10.000', status: 'waiting', note: 'Transaksi diterima', balance: 1239000, price: 11000 } } },
  { path: '/prepaid (type=status)', desc: 'Cek status transaksi prepaid terakhir atau berdasarkan trxid.', params: [['trxid', 'Opsional — ID transaksi'], ['limit', 'Opsional — jumlah data (maks 10)']], sample: { result: true, message: 'SUCCESS', data: [{ trxid: 'VP26121209301258210', data: '081234567890', code: 'TSC10', service: 'Telkomsel 10.000', status: 'success', note: 'SN: 8371 0029 4455 66', price: 11000 }] } },
  { path: '/prepaid (type=services)', desc: 'Daftar harga layanan prepaid dengan filter jenis, status, dan harga per level.', params: [['filter_type', 'brand / category / prepost / type'], ['filter_value', 'Nilai filter'], ['filter_status', 'available / empty']], sample: { result: true, message: 'SUCCESS', data: [{ brand: 'Telkomsel', code: 'TSC10', name: 'Telkomsel 10.000', note: 'Aktif 10 hari', price: { basic: 11200, premium: 11000, special: 10900 }, status: 'available' }] } },
  { path: '/social-media (type=order)', desc: 'Membuat order layanan SMM (followers, likes, views).', params: [['service', 'ID layanan SMM'], ['data', 'Link / username target'], ['quantity', 'Jumlah (di antara min & max)']], sample: { result: true, message: 'SUCCESS', data: { trxid: 'VP26121119554478120', data: 'instagram.com/konterrizky', service: 'Instagram Followers Indonesia — Real', quantity: 1000, status: 'waiting', note: 'Order masuk antrian provider', balance: 1236500, price: 12500 } } },
  { path: '/social-media (type=status)', desc: 'Cek progres order SMM: terkirim dan sisa (remain).', params: [['trxid', 'Opsional — ID transaksi']], sample: { result: true, message: 'SUCCESS', data: [{ trxid: 'VP26121119554478120', data: 'instagram.com/konterrizky', service: 'Instagram Followers Indonesia — Real', quantity: 1000, status: 'processing', remain: 240, count: 760, note: 'Progress: 760/1000 terkirim', price: 12500 }] } },
  { path: '/game-feature (type=order)', desc: 'Order top-up game (User ID + Zone) dan joki game (additional_data).', params: [['service', 'Kode layanan game'], ['data_no', 'User ID / email login joki'], ['data_zone', 'Zone ID (wajib untuk MLBB, AoV)'], ['additional_data', 'Joki: Login|Nickname|Hero|Catatan']], sample: { result: true, message: 'SUCCESS', data: { trxid: 'VP26121121150990320', data: '136216325', zone: '2685', service: '86 Diamonds (S14)', status: 'waiting', note: 'Transaksi diterima', balance: 1236500, price: 20350 } } },
  { path: '/game-feature (type=get-nickname)', desc: 'Validasi nickname akun game berdasarkan User ID & Zone ID.', params: [['code', 'Kode game, contoh mobile-legends'], ['target', 'User ID'], ['additional_target', 'Zone ID / server']], sample: { result: true, message: 'SUCCESS', data: 'RQ・Zenova', country: { code: 'ID', name: 'Indonesia' } } },
  { path: '/game-feature (type=stock)', desc: 'Cek stok layanan tertentu (hanya layanan terbatas/stok).', params: [['service', 'Kode layanan']], sample: { result: true, message: 'SUCCESS', data: { code: 'MLWDP', name: 'Weekly Diamond Pass', price: { basic: 28500, premium: 28000, special: 27800 }, description: '15 diamonds/hari selama 7 hari', stock: 148, status: 'available' } } },
];

const WEBHOOK_SAMPLE = { result: true, message: 'Callback prepaid', data: [{ trxid: 'VP26121209301258210', data: '081234567890', service: 'Telkomsel 10.000', status: 'success', note: 'SN: 8371 0029 4455 66', price: 11000 }] };

function codeBlock(obj) {
  const json = JSON.stringify(obj, null, 2)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"([^"]+)":/g, '<span class="c-key">"$1"</span>:')
    .replace(/: "([^"]*)"/g, ': <span class="c-str">"$1"</span>');
  return '<pre class="code">' + json + '</pre>';
}

export async function PageApiDocs() {
  const apiId = session.profile ? API_ID_STUB : API_ID_STUB;
  const endpointCards = ENDPOINTS.map((ep) =>
    '<div class="card">' +
      '<div class="card-pad" style="border-bottom:1px solid var(--border-muted);display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="pill dark">POST</span><span class="mono bold small">/api' + esc(ep.path) + '</span></div>' +
      '<div class="card-pad">' +
        '<p class="small muted" style="margin-bottom:10px">' + esc(ep.desc) + '</p>' +
        (ep.params.length ? '<table class="tbl" style="min-width:0"><thead><tr><th>Parameter</th><th>Keterangan</th></tr></thead><tbody>' +
          ep.params.map((p) => '<tr><td class="mono">' + esc(p[0]) + '</td><td>' + esc(p[1]) + '</td></tr>').join('') + '</tbody></table>' : '<p class="tiny muted">Tanpa parameter tambahan.</p>') +
        '<div class="tiny upper bold muted" style="margin:12px 0 6px">Contoh Response</div>' + codeBlock(ep.sample) +
      '</div></div>').join('');
  return {
    chrome: 'public',
    html:
      pageHead('Dokumentasi API H2H', 'Integrasi server-to-server dengan struktur endpoint VIP Reseller.') +
      '<div class="card card-pad">' +
        '<div style="display:flex;justify-content:space-between;padding:3px 0"><span class="muted small">Base URL</span><span class="mono small bold">https://andristore-ppob.vercel.app/api</span></div>' +
        '<div style="display:flex;justify-content:space-between;padding:3px 0"><span class="muted small">Method</span><span class="mono small bold">POST</span></div>' +
        '<div style="display:flex;justify-content:space-between;padding:3px 0"><span class="muted small">Content-Type</span><span class="mono small bold">application/x-www-form-urlencoded</span></div>' +
        '<div class="divider" style="margin:10px 0"></div>' +
        '<p class="small">Setiap request menyertakan <span class="mono bold">key</span> (API Key) dan <span class="mono bold">sign</span> — hasil <span class="mono">MD5(api_id + api_key)</span>. Client TypeScript siap pakai tersedia pada folder <span class="mono">src/</span> repositori ini, dan proxy otomatis pada <span class="mono">/api/vip-proxy</span> (Vercel) bila variabel lingkungan <span class="mono">VIP_API_ID/VIP_API_KEY</span> diatur.</p>' +
      '</div>' +
      '<div class="section-gap"></div>' +
      '<div class="card card-pad"><strong style="display:flex;gap:8px;align-items:center">' + icon('key-round', 'i16') + ' Generator Sign</strong>' +
        '<div class="field" style="margin-top:12px"><label class="label">API ID</label><input class="input mono" id="sign-id" value="' + esc(apiId) + '" data-input="sign-tool"></div>' +
        '<div class="field"><label class="label">API Key</label><input class="input mono" value="' + esc(API_KEY_STUB) + '" data-input="sign-tool"></div>' +
        '<div class="tiny upper bold muted">Hasil Sign (MD5)</div>' +
        '<div class="card-flat card-pad mono small" id="sign-out" style="word-break:break-all;margin-top:6px">—</div>' +
      '</div>' +
      '<div class="section-gap"></div>' +
      '<h2 style="margin-bottom:10px">' + icon('code', 'i18') + ' Referensi Endpoint</h2>' +
      endpointCards +
      '<div class="section-gap"></div>' +
      '<div class="card card-pad"><strong style="display:flex;gap:8px;align-items:center">' + icon('webhook', 'i16') + ' Webhook / Callback</strong>' +
        '<p class="small muted" style="margin:8px 0">Endpoint provider mengirim POST JSON ke <span class="mono">/api/callback</span> (serverless Vercel) — handler memperbarui status transaksi di Supabase via service-role.</p>' +
        codeBlock(WEBHOOK_SAMPLE) + '</div>' +
      '<div class="section-gap"></div>' +
      '<div class="card card-pad"><strong style="display:flex;gap:8px;align-items:center">' + icon('terminal', 'i16') + ' Payload Tester (Simulasi)</strong>' +
        '<form data-form="api-tester" style="margin-top:10px">' +
          '<select class="input" id="tester-ep">' + ENDPOINTS.map((ep, i) => '<option value="' + i + '">' + esc(ep.path) + '</option>').join('') + '</select>' +
          '<div class="field-row" style="margin-top:10px"><input class="input mono" id="tester-p1" placeholder="service / trxid"><input class="input mono" id="tester-p2" placeholder="data_no / target"></div>' +
          '<button class="btn dark wide" type="submit" style="margin-top:12px">' + icon('play', 'i16') + ' Kirim (Simulasi)</button>' +
        '</form>' +
        '<div id="tester-out" style="margin-top:12px"></div></div>' +
      '<p class="tiny muted" style="margin-top:12px">Catatan: simulator hanya menampilkan contoh payload — transaksi nyata memerlukan kredensial API valid dan Whitelist IP terdaftar.</p>',
    mount: mountApiDocs,
  };
}

function mountApiDocs() { updateSignTool(); }
function updateSignTool() {
  const out = document.getElementById('sign-out');
  if (!out) return;
  const idEl = document.getElementById('sign-id');
  const keyEls = document.querySelectorAll('[data-input="sign-tool"]');
  out.textContent = md5((idEl ? idEl.value : '') + (keyEls.length > 1 ? keyEls[1].value : ''));
}

export function apiTesterSubmit() {
  const epIdx = parseInt((document.getElementById('tester-ep') || {}).value || '0', 10);
  const ep = ENDPOINTS[epIdx] || ENDPOINTS[0];
  const out = document.getElementById('tester-out');
  if (!out) return;
  out.innerHTML = '<div class="skeleton-line" style="width:70%"></div><div class="skeleton-line" style="width:50%;margin-top:6px"></div>';
  setTimeout(() => {
    const p1 = (document.getElementById('tester-p1') || {}).value;
    const p2 = (document.getElementById('tester-p2') || {}).value;
    const sample = JSON.parse(JSON.stringify(ep.sample));
    if (Array.isArray(sample.data) && sample.data[0] && p1 && 'trxid' in sample.data[0]) sample.data[0].trxid = p1;
    else if (sample.data && typeof sample.data === 'object' && p1 && 'trxid' in sample.data) sample.data.trxid = p1;
    else if (sample.data && typeof sample.data === 'object' && p1 && 'code' in sample.data) sample.data.code = p1;
    if (ep.path.includes('get-nickname') && p1) sample.data = 'RQ・Zenova';
    out.innerHTML = '<div class="tiny upper bold muted" style="margin-bottom:6px">Response (simulasi)</div>' + codeBlock(sample);
  }, 600);
}
