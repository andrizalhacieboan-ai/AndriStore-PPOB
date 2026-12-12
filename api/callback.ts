// ============================================================
// Vercel Serverless — /api/callback
// Webhook provider (VIP Reseller) → update status transaksi di Supabase
// menggunakan service-role (bypass RLS, server-only).
//
// Keamanan (opsional tapi disarankan): set CALLBACK_SECRET di Vercel,
// lalu provider mengirim header X-Callback-Token dengan nilai yang sama.
//
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CALLBACK_SECRET (opsional)
// ============================================================
import { createClient } from '@supabase/supabase-js';

interface CallbackItem {
  trxid: string;
  data?: string;
  zone?: string;
  service?: string;
  status?: string;
  note?: string;
  price?: number;
}

function json(res: { writeHead: Function; end: Function }, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function admin() {
  return createClient(process.env.SUPABASE_URL as string, process.env.SUPABASE_SERVICE_ROLE_KEY as string, {
    auth: { persistSession: false },
  });
}

/** Status callback dipetakan ke status internal (waiting/processing/success/error/partial). */
function mapStatus(s?: string): string | null {
  const v = String(s || '').toLowerCase();
  if (['success', 'sukses'].includes(v)) return 'success';
  if (['error', 'gagal', 'failed'].includes(v)) return 'error';
  if (['processing', 'diproses'].includes(v)) return 'processing';
  if (['waiting', 'menunggu'].includes(v)) return 'waiting';
  if (['partial', 'sebagian'].includes(v)) return 'partial';
  return null;
}

export default function handler(req: { method?: string; headers: Record<string, string | string[] | undefined>; on: Function }, res: any): void {
  if (req.method !== 'POST') return json(res, 405, { result: false, message: 'Method Not Allowed' });

  if (process.env.CALLBACK_SECRET) {
    const token = req.headers['x-callback-token'];
    if (token !== process.env.CALLBACK_SECRET) return json(res, 401, { result: false, message: 'Token callback tidak valid' });
  }

  let raw = '';
  req.on('data', (c: Buffer) => { raw += c.toString('utf8'); });
  req.on('end', async () => {
    let payload: { data?: CallbackItem[] | CallbackItem };
    try { payload = JSON.parse(raw || '{}'); } catch { return json(res, 400, { result: false, message: 'JSON tidak valid' }); }

    const items: CallbackItem[] = Array.isArray(payload.data) ? payload.data : payload.data ? [payload.data] : [];
    if (!items.length) return json(res, 400, { result: false, message: 'Payload tanpa data transaksi' });

    const db = admin();
    let updated = 0;
    for (const item of items) {
      const status = mapStatus(item.status);
      if (!item.trxid || !status) continue;
      const { data: current } = await db.from('transactions').select('status, user_id, service_name, price, note').eq('trxid', item.trxid).limit(1);
      if (!current?.length || current[0].status === status) continue;

      // RPC security-definer: set status + REFUND otomatis saat gagal (+ jurnal mutasi & notifikasi)
      const { error: rpcErr } = await db.rpc('callback_set_trx_status', { p_trxid: item.trxid, p_status: status, p_note: item.note || '' });
      if (rpcErr) {
        // Fallback bila fungsi belum ada (schema lama): update langsung tanpa refund
        await db.from('transactions').update({
          status,
          note: item.note || (status === 'success' ? 'Sukses via callback provider' : current[0].note),
          updated_at: new Date().toISOString(),
        }).eq('trxid', item.trxid);
        console.error('callback_set_trx_status gagal, fallback langsung:', rpcErr.message);
      }
      updated++;
    }
    return json(res, 200, { result: true, message: `Callback processed (${updated} updated)` });
  });
}
