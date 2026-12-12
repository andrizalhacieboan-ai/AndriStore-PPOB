// ============================================================
// PAGE: MUTASI — buku besar saldo pengguna
// ============================================================
import { esc, icon, rupiah, fmtDateID } from '../utils.js';
import { icon as _ic } from '../utils.js';
import { sb, q } from '../supabase-client.js';
import { session } from '../store.js';
import { pageHead } from '../router.js';

export const mutasiState = { type: 'all', order: 'desc' };

export async function PageMutasi() {
  const list = await mutasiListHTML();
  return {
    chrome: 'app',
    html:
      pageHead('Mutasi Saldo', 'Buku besar arus masuk & keluar saldo akun Anda.') +
      '<div class="card card-pad"><div class="field-row"><div class="field" style="margin:0"><label class="label">Tipe</label><select class="input" data-input="mutasi-type" id="mutasi-type">' +
        [['all', 'Semua'], ['credit', 'Kredit (+)'], ['debit', 'Debit (−)']].map((o) => '<option value="' + o[0] + '"' + (mutasiState.type === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
      '</select></div>' +
      '<div class="field" style="margin:0"><label class="label">Urutan</label><select class="input" data-input="mutasi-order" id="mutasi-order">' +
        [['desc', 'Terbaru'], ['asc', 'Terlama']].map((o) => '<option value="' + o[0] + '"' + (mutasiState.order === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
      '</select></div></div></div>' +
      '<div class="section-gap"></div>' +
      '<div id="mutasi-list">' + list + '</div>',
  };
}

export async function mutasiListHTML() {
  let query = sb().from('mutations').select('*').order('created_at', { ascending: mutasiState.order === 'asc' }).limit(100);
  if (mutasiState.type !== 'all') query = query.eq('type', mutasiState.type);
  const rows = await q(query);
  if (!rows.length) return '<div class="card"><div class="empty-state">Tidak ada mutasi pada filter ini.</div></div>';
  return '<div class="card row-gap">' + rows.map((m) => {
    const credit = m.type === 'credit';
    return '<div class="row-item" style="align-items:flex-start">' +
      '<span class="squircle sm" style="' + (credit ? 'background:var(--status-success-bg);color:var(--status-success-fg)' : 'background:var(--status-error-bg);color:var(--status-error-fg)') + '">' + icon(credit ? 'arrow-down-left' : 'arrow-up-right', 'i16') + '</span>' +
      '<div style="flex:1;min-width:0"><div class="small bold">' + esc(m.description) + '</div>' +
      '<div class="tiny muted mono">' + (m.ref_trxid ? 'Ref ' + esc(m.ref_trxid) + ' • ' : '') + fmtDateID(m.created_at, true) + '</div>' +
      '<div class="tiny muted mono">Saldo: ' + rupiah(m.balance_before) + ' → ' + rupiah(m.balance_after) + '</div></div>' +
      '<div class="mono bold small" style="' + (credit ? 'color:var(--status-success-fg)' : 'color:var(--status-error-fg)') + '">' + (credit ? '+' : '−') + rupiah(m.amount) + '</div></div>';
  }).join('') + '</div>';
}
