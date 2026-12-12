// ============================================================
// ADMIN: Konten — CRUD hero, update layanan, FAQ, monitoring
// ============================================================
import { esc, icon } from '../../utils.js';
import { sb, q } from '../../supabase-client.js';

export async function render() {
  const [hero, updates, faqs, monitor] = await Promise.all([
    q(sb().from('hero_slides').select('*').order('sort_order')),
    q(sb().from('updates').select('*').order('created_at', { ascending: false }).limit(20)),
    q(sb().from('faqs').select('*').order('sort_order')),
    q(sb().from('monitoring').select('*').order('name')),
  ]);
  const inputDel = (id) => '<button class="mini-btn" data-action="adm-del-row" data-table="" data-id="' + id + '" style="color:var(--status-error-fg)">' + icon('trash-2', 'i12') + '</button>';

  return '<h2 style="margin:8px 0 12px">' + icon('megaphone', 'i18') + ' Kelola Konten</h2>' +

    '<div class="card card-pad" style="margin-bottom:14px"><strong>Hero Carousel</strong>' +
    '<form data-form="adm-hero-add" style="margin-top:10px"><div class="field-row"><input class="input" name="kicker" placeholder="Kicker (PROMO…)" required><input class="input" name="title" placeholder="Judul (boleh <span class=hl>…</span>)" required></div><div class="field-row" style="margin-top:8px"><input class="input" name="foot" placeholder="Keterangan kaki"><button class="btn dark" type="submit">' + icon('plus', 'i14') + ' Tambah</button></div></form>' +
    '<div class="row-gap" style="margin-top:10px">' + hero.map((h) => '<div class="row-item" style="align-items:flex-start"><div style="flex:1"><div class="tiny bold muted upper">' + esc(h.kicker) + '</div><div class="small">' + esc(h.title) + '</div><div class="tiny muted">' + esc(h.foot) + '</div></div>' + inputDel(h.id) + '</div>').join('') + '</div></div>' +

    '<div class="card card-pad" style="margin-bottom:14px"><strong>Update Layanan</strong>' +
    '<form data-form="adm-update-add" style="margin-top:10px"><div class="field-row"><select class="input" name="type"><option>baru</option><option>harga</option><option>gangguan</option><option>normal</option><option>maintenance</option></select><input class="input" name="title" placeholder="Judul" required></div><div class="field-row" style="margin-top:8px"><input class="input" name="detail" placeholder="Detail" required><button class="btn dark" type="submit">' + icon('plus', 'i14') + ' Tambah</button></div></form>' +
    '<div class="row-gap" style="margin-top:10px">' + updates.map((u) => '<div class="row-item" style="align-items:flex-start"><span class="pill outline">' + esc(u.type) + '</span><div style="flex:1"><div class="small bold">' + esc(u.title) + '</div><div class="tiny muted">' + esc(u.detail) + '</div></div>' + inputDel(u.id) + '</div>').join('') + '</div></div>' +

    '<div class="card card-pad" style="margin-bottom:14px"><strong>FAQ</strong>' +
    '<form data-form="adm-faq-add" style="margin-top:10px"><div class="field-row"><input class="input" name="q" placeholder="Pertanyaan" required><input class="input" name="a" placeholder="Jawaban" required></div><button class="btn dark wide" type="submit" style="margin-top:8px">' + icon('plus', 'i14') + ' Tambah FAQ</button></form>' +
    '<div class="row-gap" style="margin-top:10px">' + faqs.map((f) => '<div class="row-item" style="align-items:flex-start"><div style="flex:1"><div class="small bold">' + esc(f.question) + '</div><div class="tiny muted">' + esc(f.answer) + '</div></div>' + inputDel(f.id) + '</div>').join('') + '</div></div>' +

    '<div class="card card-pad"><strong>Monitoring Provider</strong>' +
    '<div class="row-gap" style="margin-top:10px">' + monitor.map((m) => '<div class="row-item" style="align-items:center"><div style="flex:1"><div class="small bold">' + esc(m.name) + '</div><div class="tiny muted mono">uptime ' + m.uptime + '% • avg ' + m.avg_seconds + 's</div></div>' +
      '<select class="input" style="height:32px;font-size:12px;padding:0 6px;width:140px" data-mon-status="' + m.id + '">' +
        ['operational', 'degraded', 'maintenance'].map((s) => '<option value="' + s + '"' + (m.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>' +
      '<button class="mini-btn" data-action="adm-mon-save" data-id="' + m.id + '">' + icon('save', 'i12') + '</button></div>').join('') + '</div></div>';
}

export async function deleteRow(table, id) {
  const allowed = { hero_slides: true, updates: true, faqs: true };
  if (!allowed[table]) throw new Error('Tabel tidak diizinkan');
  await q(sb().from(table).delete().eq('id', id));
}
export async function addHero(f) {
  await q(sb().from('hero_slides').insert({ kicker: f.kicker.value, title: f.title.value, foot: f.foot.value || '', sort_order: 99 }));
}
export async function addUpdate(f) {
  await q(sb().from('updates').insert({ type: f.type.value, title: f.title.value, detail: f.detail.value }));
}
export async function addFaq(f) {
  await q(sb().from('faqs').insert({ question: f.q.value, answer: f.a.value, sort_order: 99 }));
}
export async function saveMonitor(id, status) {
  await q(sb().from('monitoring').update({ status }).eq('id', id));
}
