// ============================================================
// PAGE: PAPAN PERINGKAT — agregat transaksi sukses (RPC get_leaderboard_*)
// ============================================================
import { esc, icon } from '../utils.js';
import { sb, q } from '../supabase-client.js';
import { pageHead } from '../router.js';

export const lbState = { tab: 'daily' };

export async function PageLeaderboard() {
  // RPC security-definer (get_leaderboard_daily/monthly) — SQL sudah ORDER BY omzet DESC
  const fn = lbState.tab === 'daily' ? 'get_leaderboard_daily' : 'get_leaderboard_monthly';
  const data = (await q(sb().rpc(fn))).slice(0, 10);
  if (!data.length) {
    return { chrome: 'app', html:
      pageHead('Papan Peringkat', 'Top transaksi reseller — dihitung dari transaksi sukses nyata.') +
      '<div class="card"><div class="empty-state">' + icon('trophy', 'i28') + '<div style="margin-top:8px">Belum ada transaksi sukses periode ini.<br>Jadilah yang pertama muncul di papan peringkat!</div></div></div>' };
  }
  const medal = ['trophy', 'medal', 'award'];
  const top3 = data.slice(0, 3).map((u, i) =>
    '<div class="card card-pad" style="' + (i === 0 ? 'background:var(--text-primary);color:var(--bg-canvas)' : '') + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><span class="pill' + (i === 0 ? ' lime' : ' dark') + '">RANK ' + (i + 1) + '</span>' + icon(medal[i], 'i20') + '</div>' +
      '<div class="bold" style="font-size:16px;margin-top:8px">' + esc(u.name) + '</div>' +
      '<div class="mono' + (i === 0 ? '' : ' muted') + '" style="font-size:13px;margin-top:2px">' + Number(u.omzet).toLocaleString('id-ID') + '</div>' +
      '<div class="tiny ' + (i === 0 ? '' : 'muted') + '">' + Number(u.trx).toLocaleString('id-ID') + ' transaksi • omzet</div>' +
    '</div>').join('');
  const rest = data.slice(3).map((u, i) =>
    '<div class="row-item"><span class="mono bold" style="width:26px;color:var(--text-secondary)">' + (i + 4) + '</span>' +
    '<span class="squircle sm">' + icon('user', 'i16') + '</span>' +
    '<div style="flex:1"><div class="bold small">' + esc(u.name) + '</div><div class="tiny muted">' + Number(u.trx).toLocaleString('id-ID') + ' transaksi</div></div>' +
    '<div class="mono bold small">' + Number(u.omzet).toLocaleString('id-ID') + '</div></div>').join('');
  return { chrome: 'app', html:
    pageHead('Papan Peringkat', 'Top transaksi reseller — diperbarui real-time dari database.') +
    '<div class="chip-row" style="margin-bottom:12px">' +
      '<button class="chip' + (lbState.tab === 'daily' ? ' active' : '') + '" data-action="lb-tab" data-tab="daily">Harian</button>' +
      '<button class="chip' + (lbState.tab === 'monthly' ? ' active' : '') + '" data-action="lb-tab" data-tab="monthly">Bulanan</button></div>' +
    '<div class="stat-grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">' + top3 + '</div>' +
    '<div class="section-gap"></div>' +
    '<div class="card row-gap">' + rest + '</div>' +
    '<p class="tiny muted center" style="margin-top:10px">' + icon('info', 'i12') + ' Omzet dihitung dari harga modal transaksi berstatus Sukses.</p>' };
}
