// ============================================================
// ADMIN: ACTIONS — handler data-action="adm-*"
// ============================================================
import { toast } from '../../components.js';
import { render } from '../../router.js';

// POST ke /api/vip-proxy dengan token sesi (untuk aksi khusus admin)
async function vipPost(body) {
  const { sb } = await import('../../supabase-client.js');
  const { data } = await sb().auth.getSession();
  const token = data?.session?.access_token;
  const res = await fetch('/api/vip-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function adminAction(action, el) {
  const sub = action.replace('adm-', '');
  switch (sub) {
    case 'tab': {
      location.hash = '#/admin/' + el.getAttribute('data-tab');
      return;
    }
    // ---- Pengguna ----
    case 'bal': {
      const { openModal } = await import('../../components.js');
      const dir = el.getAttribute('data-dir');
      openModal(
        '<div class="modal-head"><strong>' + (dir === '1' ? 'Tambah' : 'Kurangi') + ' Saldo Pengguna</strong><button class="icon-btn" data-action="modal-close">x</button></div>' +
        '<div class="modal-body"><form data-form="adm-balance" data-user="' + el.getAttribute('data-user') + '" data-dir="' + dir + '">' +
          '<div class="field"><label class="label">Nominal (Rp)</label><input class="input mono" name="amount" inputmode="numeric" placeholder="Contoh: 50000"></div>' +
          '<div class="field"><label class="label">Keterangan jurnal</label><input class="input" name="note" placeholder="Bonus / koreksi deposit manual"></div>' +
          '<button class="btn wide" type="submit">' + (dir === '1' ? 'Tambahkan' : 'Kurangkan') + ' Saldo</button>' +
        '</form></div>');
      return;
    }
    // ---- Layanan ----
    case 'prov-test': {
      toast('Menguji koneksi ke VIP Reseller…', 'info');
      try {
        const j = await vipPost({ action: 'provider-check' });
        if (j?.result) toast('TERHUBUNG ✓ ' + (j.data?.username || '') + ' • level ' + (j.data?.level || '-') + ' • saldo Rp ' + Number(j.data?.balance || 0).toLocaleString('id-ID'), 'success');
        else toast(j?.message || 'Gagal terhubung — periksa VIP_API_ID / VIP_API_KEY di Vercel', 'error');
      } catch (e) { toast('Provider error: ' + (e?.message || e), 'error'); }
      return;
    }
    case 'prov-sync': {
      if (!confirm('Sinkron katalog dari VIP Reseller?\n\nKatalog layanan saat ini akan DIGANTI seluruhnya dengan daftar layanan + harga modal dari provider.')) return;
      toast('Menarik katalog dari provider (prepaid + game + SMM)…', 'info');
      try {
        const j = await vipPost({ action: 'sync-services' });
        if (j?.result) {
          const d = j.data || {};
          toast('Sinkron sukses: ' + (d.total || 0) + ' layanan — prepaid ' + (d.prepaid || 0) + ', game ' + (d.game || 0) + ', SMM ' + (d.social || 0), 'success');
          render();
        } else toast(j?.message || 'Sinkron gagal', 'error');
      } catch (e) { toast('Provider error: ' + (e?.message || e), 'error'); }
      return;
    }
    case 'svc-save': {
      const { saveService } = await import('./admin-services.js');
      const row = el.closest('tr');
      await saveService(el.getAttribute('data-id'), row);
      toast('Layanan tersimpan', 'success');
      render();
      return;
    }
    case 'svc-del': {
      if (!confirm('Hapus layanan ini?')) return;
      const { deleteService } = await import('./admin-services.js');
      await deleteService(el.getAttribute('data-id'));
      toast('Layanan dihapus', 'success');
      render();
      return;
    }
    // ---- Transaksi ----
    case 'trx-filter': {
      const m = await import('./admin-transactions.js');
      m.trxFilter.status = el.getAttribute('data-status');
      render();
      return;
    }
    case 'trx-set': {
      const { openSetStatusModal } = await import('./admin-transactions.js');
      openSetStatusModal(el.getAttribute('data-trxid'), el.getAttribute('data-status'), el.getAttribute('data-note'));
      return;
    }
    // ---- Deposit ----
    case 'dep-filter': {
      const m = await import('./admin-deposits.js');
      m.setDepFilter(el.getAttribute('data-status'));
      render();
      return;
    }
    case 'dep-approve': {
      const { approve } = await import('./admin-deposits.js');
      try { await approve(el.getAttribute('data-depid')); toast('Deposit disetujui — saldo pengguna masuk', 'success'); render(); }
      catch (e) { toast(e.message, 'error'); }
      return;
    }
    case 'dep-reject': {
      const { reject } = await import('./admin-deposits.js');
      try { await reject(el.getAttribute('data-depid')); toast('Deposit ditolak', 'success'); render(); }
      catch (e) { toast(e.message, 'error'); }
      return;
    }
    // ---- Konten ----
    case 'del-row': {
      const table = el.getAttribute('data-table');
      const { deleteRow } = await import('./admin-content.js');
      await deleteRow(table, el.getAttribute('data-id'));
      toast('Dihapus', 'success');
      render();
      return;
    }
    case 'mon-save': {
      const { saveMonitor } = await import('./admin-content.js');
      const sel = el.parentElement.querySelector('[data-mon-status]');
      await saveMonitor(el.getAttribute('data-id'), sel.value);
      toast('Status monitoring tersimpan', 'success');
      render();
      return;
    }
    // ---- Pengaturan ----
    case 'setting-save': {
      const { saveSetting } = await import('./admin-settings.js');
      const input = el.parentElement.querySelector('[data-setting]');
      await saveSetting(el.getAttribute('data-key'), input.value);
      toast('Pengaturan tersimpan', 'success');
      return;
    }
  }
}

export async function adminForm(form) {
  const name = form.getAttribute('data-form');
  if (name === 'adm-balance') {
    const { sb } = await import('../../supabase-client.js');
    const amount = parseInt(form.amount.value.replace(/\D/g, ''), 10) || 0;
    if (!amount) { toast('Nominal tidak valid', 'error'); return; }
    const delta = Number(form.getAttribute('data-dir')) * amount;
    try {
      const { error } = await sb().rpc('admin_adjust_balance', { p_user: form.getAttribute('data-user'), p_delta: delta, p_description: form.note.value || 'Penyesuaian saldo oleh admin' });
      if (error) throw new Error(error.message);
      toast('Saldo disesuaikan', 'success');
      const { closeModal } = await import('../../components.js');
      const { render: r } = await import('../../router.js');
      closeModal(); r();
    } catch (e) { toast(e.message, 'error'); }
    return;
  }
  if (name === 'adm-service-add') {
    const { addService } = await import('./admin-services.js');
    try { await addService(form.elements); toast('Layanan baru ditambahkan', 'success'); form.reset(); render(); }
    catch (e) { toast(e.message, 'error'); }
    return;
  }
  if (name === 'adm-hero-add') {
    const { addHero } = await import('./admin-content.js');
    await addHero(form); toast('Hero ditambahkan', 'success'); form.reset(); render();
    return;
  }
  if (name === 'adm-update-add') {
    const { addUpdate } = await import('./admin-content.js');
    await addUpdate(form); toast('Update ditambahkan', 'success'); form.reset(); render();
    return;
  }
  if (name === 'adm-faq-add') {
    const { addFaq } = await import('./admin-content.js');
    await addFaq(form); toast('FAQ ditambahkan', 'success'); form.reset(); render();
    return;
  }
  if (name === 'adm-trx-status') {
    const { setStatus } = await import('./admin-transactions.js');
    try {
      await setStatus(form.getAttribute('data-trxid'), form.status.value, form.note.value);
      toast('Status transaksi diperbarui', 'success');
      const { closeModal } = await import('../../components.js');
      const { render: r } = await import('../../router.js');
      closeModal(); r();
    } catch (e) { toast(e.message, 'error'); }
    return;
  }
}
