// ============================================================
// Vercel Serverless — /api/vip-proxy
// Proxy H2H ke VIP Reseller (kredensial HANYA di server).
//
// Mode:
// 1) Utilitas publik (tanpa login):
//      { action: "nickname", target, additional_target }      → cek nickname MLBB
//      { action: "pln-inquiry", target }                      → cek nama ID PLN
// 2) Order terotentikasi (header Authorization: Bearer <access_token>):
//      { action: "order", trxid }
//      → order ke provider lalu update transaksi di Supabase (service-role).
// 3) Passthrough mentah (dengan login): { raw: true, endpoint, form }
//
// Env Vercel: VIP_API_ID, VIP_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY,
//             SUPABASE_SERVICE_ROLE_KEY (mode order)
// ============================================================
import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

interface VipRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  on(event: 'data', listener: (chunk: Buffer) => void): void;
  on(event: 'end', listener: () => void): void;
}
interface VipResponse {
  writeHead(status: number, headers?: Record<string, string>): void;
  end(body?: string): void;
}
interface VipPayload {
  action?: string;
  raw?: boolean;
  endpoint?: string;
  form?: Record<string, string | number | undefined>;
  target?: string;
  additional_target?: string;
  code?: string;
  trxid?: string;
}

const VIP_BASE = 'https://vip-reseller.co.id/api';

function json(res: VipResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function sign(apiId: string, apiKey: string): string {
  return crypto.createHash('md5').update(`${apiId}${apiKey}`).digest('hex');
}

function providerConfigured(): boolean {
  return Boolean(process.env.VIP_API_ID && process.env.VIP_API_KEY);
}

async function callProvider(endpoint: string, extra: Record<string, string | number | undefined> = {}): Promise<unknown> {
  const apiKey = process.env.VIP_API_KEY as string;
  const body = new URLSearchParams({ key: apiKey, sign: sign(process.env.VIP_API_ID as string, apiKey) });
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && v !== '') body.append(k, String(v));
  }
  const res = await fetch(VIP_BASE + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function supaAdmin(): SupabaseClient {
  return createClient(
    process.env.SUPABASE_URL as string,
    process.env.SUPABASE_SERVICE_ROLE_KEY as string,
    { auth: { persistSession: false } },
  );
}

async function authenticate(req: VipRequest): Promise<{ id: string } | null> {
  const header = req.headers?.authorization;
  const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token || !process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return null;
  const client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data } = await client.auth.getUser();
  return data?.user ? { id: data.user.id } : null;
}

export default function handler(req: VipRequest, res: VipResponse): void {
  if (req.method !== 'POST') {
    json(res, 405, { result: false, message: 'Method Not Allowed' });
    return;
  }

  let raw = '';
  req.on('data', (chunk: Buffer) => { raw += chunk.toString('utf8'); });
  req.on('end', () => {
    void handle(req, res, raw);
  });
}

async function handle(req: VipRequest, res: VipResponse, raw: string): Promise<void> {
  let payload: VipPayload = {};
  try { payload = JSON.parse(raw || '{}') as VipPayload; } catch { json(res, 400, { result: false, message: 'JSON tidak valid' }); return; }

  // ---- 3) Passthrough terotentikasi ----
  if (payload.raw) {
    if (!providerConfigured()) { json(res, 200, { result: false, message: 'Provider belum dikonfigurasi' }); return; }
    const auth = await authenticate(req);
    if (!auth) { json(res, 401, { result: false, message: 'Tidak terautentikasi' }); return; }
    try {
      const data = await callProvider(payload.endpoint || '/profile', payload.form || {});
      json(res, 200, data);
    } catch (e) {
      json(res, 502, { result: false, message: 'Provider error: ' + (e instanceof Error ? e.message : String(e)) });
    }
    return;
  }

  const action = payload.action;

  // ---- 1) Utilitas publik ----
  if (action === 'nickname' || action === 'pln-inquiry') {
    if (!providerConfigured()) { json(res, 200, { result: false, message: 'Provider belum dikonfigurasi' }); return; }
    try {
      if (action === 'nickname') {
        const j = await callProvider('/game-feature', {
          type: 'get-nickname',
          code: payload.code || 'mobile-legends',
          target: payload.target,
          additional_target: payload.additional_target || '',
        });
        json(res, 200, j);
        return;
      }
      const j = await callProvider('/pln-inquiry', { customer_no: payload.target });
      json(res, 200, j);
      return;
    } catch (e) {
      json(res, 200, { result: false, message: 'Provider error: ' + (e instanceof Error ? e.message : String(e)) });
      return;
    }
  }

  // ---- 2) Order terotentikasi (auto-fulfillment) ----
  if (action === 'order') {
    if (!providerConfigured() || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      json(res, 200, { result: false, message: 'Auto-fulfillment belum dikonfigurasi — transaksi diproses admin' });
      return;
    }
    const auth = await authenticate(req);
    if (!auth) { json(res, 401, { result: false, message: 'Tidak terautentikasi' }); return; }

    const admin = supaAdmin();
    const { data: trxRows, error: e1 } = await admin
      .from('transactions').select('*').eq('trxid', payload.trxid || '').eq('user_id', auth.id).limit(1);
    if (e1 || !trxRows?.length) { json(res, 404, { result: false, message: 'Transaksi tidak ditemukan' }); return; }
    const t = trxRows[0] as { trxid: string; category: string; code: string; data_no: string; zone: string | null; additional_data: string | null; quantity: number | null; status: string };
    if (t.status !== 'waiting') { json(res, 409, { result: false, message: 'Transaksi sudah diproses' }); return; }

    try {
      const endpoint = t.category === 'social-media' ? '/social-media' : t.category === 'game' ? '/game-feature' : '/prepaid';
      const form = t.category === 'social-media'
        ? { type: 'order', service: t.code, data: t.data_no, quantity: t.quantity ?? undefined }
        : { type: 'order', service: t.code, data_no: t.data_no, data_zone: t.zone || '', additional_data: t.additional_data || '' };
      const j = await callProvider(endpoint, form) as { data?: { status?: string; note?: string } | Array<{ status?: string; note?: string }> };
      const item = Array.isArray(j?.data) ? j.data[0] : j?.data;
      const providerStatus = String(item?.status || 'waiting').toLowerCase();
      const mapped = providerStatus === 'success' ? 'success' : providerStatus === 'error' ? 'error' : 'processing';
      await admin.from('transactions').update({
        status: mapped,
        note: item?.note || 'Diteruskan ke provider',
        updated_at: new Date().toISOString(),
      }).eq('trxid', t.trxid);
      json(res, 200, { result: true, message: 'Diteruskan ke provider', data: item || null });
    } catch (e) {
      await admin.from('transactions')
        .update({ note: 'Proxy error: ' + (e instanceof Error ? e.message : String(e)), updated_at: new Date().toISOString() })
        .eq('trxid', t.trxid);
      json(res, 502, { result: false, message: 'Provider error: ' + (e instanceof Error ? e.message : String(e)) });
    }
    return;
  }

  json(res, 400, { result: false, message: 'Action tidak dikenal' });
}
