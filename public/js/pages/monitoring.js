// ============================================================
// PAGE: MONITORING — status provider (dikelola admin via DB)
// ============================================================
import { esc, icon } from '../utils.js';
import { sb, q } from '../supabase-client.js';
import { pageHead, publicPageHead } from '../router.js';

export async function PageMonitoring() {
  const rows = await q(sb().from('monitoring').select('*').order('name'));
  const maintenance = rows.some((m) => m.status === 'maintenance');
  const badge = (s) => s === 'operational' ? '<span class="pill success">Operational</span>' : s === 'degraded' ? '<span class="pill pending">Degraded</span>' : '<span class="pill error">Maintenance</span>';
  const dot = (s) => s === 'operational' ? 'ok' : s === 'degraded' ? 'warn' : 'err';
  return {
    chrome: 'public',
    html:
      publicPageHead('Monitoring Sistem', 'Status operasional provider & rata-rata waktu proses transaksi.') +
      '<div class="card card-pad" style="display:flex;gap:10px;align-items:center"><span class="status-dot ok led-pulse"></span><div><strong>' + (maintenance ? 'Semua sistem inti berjalan — ada provider dalam maintenance' : 'Semua sistem berjalan normal') + '</strong><div class="tiny muted mono">Terakhir dicek: <span id="monitor-lastcheck">baru saja</span></div></div></div>' +
      '<div class="section-gap"></div>' +
      '<div class="row-gap">' + (rows.map((m) => '<div class="card-flat"><div class="row-item">' +
        '<span class="status-dot ' + dot(m.status) + '"></span>' +
        '<div style="flex:1"><div class="bold small">' + esc(m.name) + '</div><div class="tiny muted mono">Uptime ' + m.uptime + '% • Rata-rata proses ' + (Number(m.avg_seconds) ? m.avg_seconds + ' dtk' : '—') + '</div></div>' +
        badge(m.status) + '</div></div>').join('') || '<div class="card"><div class="empty-state">Belum ada data monitoring.</div></div>') + '</div>' +
      '<div class="section-gap"></div>' +
      '<p class="tiny muted center">' + icon('info', 'i12') + ' Data status provider dikelola oleh tim ANDRI STORE melalui panel admin.</p>',
    mount: mountMonitoring,
  };
}

function mountMonitoring() {
  const t0 = Date.now();
  const timer = setInterval(() => {
    const el = document.getElementById('monitor-lastcheck');
    if (!el) { clearInterval(timer); return; }
    el.textContent = Math.floor((Date.now() - t0) / 1000) + ' detik lalu';
  }, 1000);
}
