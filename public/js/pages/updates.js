// ============================================================
// PAGE: UPDATE LAYANAN — log harga, gangguan, layanan baru
// ============================================================
import { esc, icon, fmtDateID, timeAgo } from '../utils.js';
import { sb, q } from '../supabase-client.js';
import { pageHead } from '../router.js';

const UPDATE_PILL = { baru: ['lime', 'Layanan Baru'], harga: ['pending', 'Perubahan Harga'], gangguan: ['error', 'Gangguan'], normal: ['success', 'Normal'], maintenance: ['pending', 'Maintenance'] };

export async function PageUpdates() {
  const rows = await q(sb().from('updates').select('*').order('created_at', { ascending: false }).limit(30));
  return {
    chrome: 'app',
    html:
      pageHead('Update Layanan', 'Log real-time perubahan harga, layanan baru, dan gangguan provider.') +
      '<div class="row-gap">' + (rows.map((u) => {
        const [cls, label] = UPDATE_PILL[u.type] || ['outline', u.type];
        return '<div class="card-flat"><div class="row-item" style="align-items:flex-start">' +
          '<span class="squircle sm">' + icon(u.type === 'gangguan' ? 'alert-triangle' : u.type === 'baru' ? 'sparkles' : u.type === 'harga' ? 'trending-up' : u.type === 'maintenance' ? 'clock' : 'check-circle-2', 'i16') + '</span>' +
          '<div style="flex:1"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="bold small">' + esc(u.title) + '</span><span class="pill ' + cls + '">' + label + '</span></div>' +
          '<div class="small muted" style="margin-top:4px">' + esc(u.detail) + '</div>' +
          '<div class="tiny muted mono" style="margin-top:5px">' + fmtDateID(u.created_at, true) + ' • ' + timeAgo(u.created_at) + '</div></div></div></div>';
      }).join('') || '<div class="card"><div class="empty-state">Belum ada update.</div></div>') + '</div>',
  };
}
