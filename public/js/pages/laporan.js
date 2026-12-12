// ============================================================
// PAGE: LAPORAN — agregat transaksi pengguna + export CSV
// ============================================================
import { esc, icon, rupiah, fmtDateID } from '../utils.js';
import { sb, q } from '../supabase-client.js';
import { pageHead } from '../router.js';
import { BULAN } from '../utils.js';

export const laporanState = { period: 7 };

export async function PageLaporan() {
  const rows = await q(sb().from('transactions').select('*').order('created_at', { ascending: false }).limit(500));
  const from = laporanState.period === 0 ? new Date(Date.now() - 30 * 86400000) : new Date(Date.now() - laporanState.period * 86400000);
  const filtered = rows.filter((t) => new Date(t.created_at) >= from);
  const ok = filtered.filter((t) => t.status === 'success');
  const omzet = ok.reduce((a, t) => a + Number(t.price), 0);
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    days.push({ key, label: d.getDate() + ' ' + BULAN[d.getMonth()], cnt: filtered.filter((t) => String(t.created_at).slice(0, 10) === key).length });
  }
  const maxCnt = Math.max(1, ...days.map((x) => x.cnt));
  const perCat = ['prepaid', 'game', 'social-media'].map((c) => ({ c, n: filtered.filter((t) => t.category === c).length }));
  const ratio = filtered.length ? Math.round(ok.length / filtered.length * 100) : 0;

  return {
    chrome: 'app',
    html:
      pageHead('Laporan Transaksi', 'Ringkasan omzet, pengeluaran modal, dan rasio keberhasilan.',
        '<button class="btn secondary sm" data-action="export-csv">' + icon('download', 'i14') + ' CSV</button>') +
      '<div class="chip-row" style="margin-bottom:12px">' +
        [[7, '7 Hari'], [30, '30 Hari'], [0, 'Bulan Ini']].map((p) => '<button class="chip' + (laporanState.period === p[0] ? ' active' : '') + '" data-action="laporan-period" data-period="' + p[0] + '">' + p[1] + '</button>').join('') + '</div>' +
      '<div class="stat-grid">' +
        '<div class="card-flat stat-card"><div class="tiny muted upper bold">Omzet (Modal Sukses)</div><div class="stat-num mono red">' + rupiah(omzet) + '</div></div>' +
        '<div class="card-flat stat-card"><div class="tiny muted upper bold">Rasio Sukses</div><div class="stat-num mono teal">' + ratio + '%</div></div>' +
        '<div class="card-flat stat-card"><div class="tiny muted upper bold">Transaksi Sukses</div><div class="stat-num mono">' + ok.length + '</div></div>' +
        '<div class="card-flat stat-card"><div class="tiny muted upper bold">Total Transaksi</div><div class="stat-num mono">' + filtered.length + '</div></div>' +
      '</div>' +
      '<div class="section-gap"></div>' +
      '<div class="card card-pad"><strong>Transaksi 7 Hari Terakhir</strong><div class="bar-chart" style="margin-top:14px">' +
        days.map((x) => '<div class="bar-col"><div class="bar' + (x.key === days[6].key ? ' acc' : '') + '" style="height:' + Math.round(x.cnt / maxCnt * 100) + '%"></div><div class="bar-label mono">' + x.cnt + '</div><div class="bar-label">' + x.label + '</div></div>').join('') + '</div></div>' +
      '<div class="section-gap"></div>' +
      '<div class="card card-pad"><strong style="display:block;margin-bottom:10px">Distribusi Kategori</strong>' +
        perCat.map((x) => '<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between" class="small bold"><span>' + ({ prepaid: 'Prepaid / PPOB', game: 'Game & Joki', 'social-media': 'Sosial Media' })[x.c] + '</span><span class="mono">' + x.n + '</span></div><div class="progress"><div style="width:' + (filtered.length ? Math.round(x.n / filtered.length * 100) : 0) + '%"></div></div></div>').join('') + '</div>',
    _rows: filtered,
  };
}

export function exportCSV(rows) {
  const head = 'trxid,category,code,service,data,status,price,created_at';
  const lines = rows.map((t) => [t.trxid, t.category, t.code, '"' + t.service_name.replace(/"/g, "'") + '"', '"' + t.data_no + '"', t.status, t.price, t.created_at].join(','));
  const blob = new Blob(['\uFEFF' + head + '\n' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'laporan-vipayment.csv';
  a.click();
}
