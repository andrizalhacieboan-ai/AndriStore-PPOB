// ============================================================
// PAGE: CHECK REGION MLBB — utilitas publik
// ============================================================
import { esc, icon, fmtDateID } from '../utils.js';
import { mlbbLookup } from '../utils.js';
import { sb, q } from '../supabase-client.js';
import { pageHead, publicPageHead } from '../router.js';

const recent = [];

export async function PageCheckMLBB() {
  return {
    chrome: 'public',
    html:
      publicPageHead('Check Region MLBB', 'Utilitas publik — cek nickname & region server Mobile Legends tanpa login.') +
      '<div class="card card-pad"><form data-form="mlbb-check">' +
        '<div class="field"><label class="label">User ID</label><input class="input mono" id="mlbb-uid" inputmode="numeric" placeholder="Contoh: 136216325"></div>' +
        '<div class="field"><label class="label">Zone ID</label><input class="input mono" id="mlbb-zone" inputmode="numeric" placeholder="Contoh: 2685"></div>' +
        '<button class="btn wide" type="submit">' + icon('search', 'i16') + ' Cek Nickname</button>' +
      '</form><div id="mlbb-result" style="margin-top:14px"></div></div>' +
      (recent.length ? '<div class="section-gap"></div><h3 style="margin-bottom:8px">Pengecekan Terakhir (sesi ini)</h3><div class="card row-gap">' +
        recent.map((r) => '<div class="row-item"><span class="squircle sm">' + icon('gamepad-2', 'i16') + '</span><div style="flex:1"><div class="bold small">' + esc(r.uid) + ' (' + esc(r.zone) + ')</div><div class="tiny muted mono">' + esc(r.time) + '</div></div><div class="bold small">' + esc(r.name) + '</div></div>').join('') + '</div>' : '') +
      '<div class="section-gap"></div>' +
      '<div class="banner-info">' + icon('info', 'i16') + '<span>Pada produksi, form ini memanggil <span class="mono">POST /game-feature (type=get-nickname)</span> melalui <span class="mono">/api/vip-proxy</span>. Tanpa kredensial provider, hasil bersifat simulasi deterministik.</span></div>',
  };
}

export async function mlbbCheckSubmit() {
  const uid = (document.getElementById('mlbb-uid') || {}).value || '';
  const zone = (document.getElementById('mlbb-zone') || {}).value || '';
  const box = document.getElementById('mlbb-result');
  if (!box) return;
  if (uid.length < 5 || !zone) { window.__vipToast('Isi User ID dan Zone ID', 'error'); return; }
  box.innerHTML = '<div class="banner-warn">' + icon('loader', 'i16') + '<span>Menghubungi server Moonton …</span></div>';
  // Coba proxy provider nyata bila dikonfigurasi; fallback ke simulasi deterministik
  try {
    const res = await fetch('/api/vip-proxy', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'nickname', code: 'mobile-legends', target: uid, additional_target: zone }),
    });
    if (res.ok) {
      const j = await res.json();
      if (j && j.result && j.data) {
        const name = typeof j.data === 'string' ? j.data : (j.data.nickname || '—');
        showMlbbResult(box, uid, zone, name, j.country || { code: 'ID', name: 'Indonesia' });
        return;
      }
    }
  } catch (e) { /* proxy belum di-deploy / belum dikonfigurasi */ }
  await new Promise((r) => setTimeout(r, 700));
  const r = mlbbLookup(uid, zone);
  showMlbbResult(box, uid, zone, r.name, r.country);
}

function showMlbbResult(box, uid, zone, name, country) {
  box.innerHTML = '<div class="banner-info">' + icon('check-circle-2', 'i16') + '<span>Nickname: <strong>' + esc(name) + '</strong> • Region: <span class="mono">' + esc(country.code) + '</span> (' + esc(country.name) + ') • ID ' + esc(uid) + '(' + esc(zone) + ')</span></div>';
  recent.unshift({ uid, zone, name, time: fmtDateID(new Date().toISOString(), true) });
  if (recent.length > 4) recent.pop();
}
