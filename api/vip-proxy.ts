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
// 4) Admin — koneksi & sinkron katalog otomatis dari provider:
//      { action: "provider-check" }  → cek profil & saldo akun provider (tes koneksi)
//      { action: "sync-services" }   → tarik katalog prepaid + game + SMM,
//                                      ganti total isi tabel services di Supabase
//
// Env Vercel: VIP_API_ID, VIP_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY,
//             SUPABASE_SERVICE_ROLE_KEY (mode order & sinkron)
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

// Guard aksi khusus admin (cek koneksi & sinkron katalog)
async function requireAdmin(req: VipRequest): Promise<{ ok: boolean; code: number; message: string }> {
  if (!providerConfigured()) return { ok: false, code: 200, message: 'VIP_API_ID / VIP_API_KEY belum diatur di Environment Variables Vercel' };
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, code: 200, message: 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diatur di Environment Variables Vercel' };
  const auth = await authenticate(req);
  if (!auth) return { ok: false, code: 401, message: 'Tidak terautentikasi' };
  const admin = supaAdmin();
  const { data, error } = await admin.from('profiles').select('role').eq('id', auth.id).limit(1);
  if (error || !data?.length || (data[0] as { role?: string }).role !== 'admin') {
    return { ok: false, code: 403, message: 'Khusus admin' };
  }
  return { ok: true, code: 200, message: '' };
}

// Pemetaan kategori/tipe provider → slug & tipe yang dipakai aplikasi
function mapPrepaidType(s: string): string {
  const t = s.toLowerCase();
  if (/pln/.test(t)) return 'pln';
  if (/voucher/.test(t)) return 'voucher';
  if (/game|topup/.test(t)) return 'game';
  if (/smm|sosial|social/.test(t)) return 'smm';
  if (/pasca/.test(t)) return 'postpaid';
  return 'phone';
}
function mapPrepaidCat(catRaw: string, typeRaw: string): string {
  const s = (catRaw + ' ' + typeRaw).toLowerCase();
  if (/data|kuota|internet/.test(s)) return 'paket-internet';
  if (/pln/.test(s)) return 'token-pln';
  if (/e-?money|dompet|wallet/.test(s)) return 'e-money';
  if (/voucher/.test(s)) return 'voucher';
  if (/smm|sosial|social/.test(s)) return 'sosial-media';
  if (/pasca/.test(s)) return 'pascabayar';
  if (/sms|telpon|telepon/.test(s)) return 'paket-sms-telpon';
  return 'pulsa-reguler';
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

  // ---- 4) Admin: tes koneksi & sinkron katalog dari provider ----
  if (action === 'provider-check' || action === 'sync-services') {
    const guard = await requireAdmin(req);
    if (!guard.ok) { json(res, guard.code, { result: false, message: guard.message }); return; }
    try {
      if (action === 'provider-check') {
        const j = await callProvider('/profile') as { result?: boolean; data?: { username?: string; level?: string; balance?: number; point?: number } };
        json(res, 200, j);
        return;
      }
      // sync-services — tarik 3 katalog lalu GANTI seluruh isi tabel services
      type SyncRow = { category: string; code: string; name: string; note: string; brand: string; type: string; needs_zone: boolean; price_basic: number; price_premium: number; price_special: number; min_qty: number; max_qty: number; status: string; sort_order: number };
      const rows: SyncRow[] = [];
      const out: { prepaid: number; game: number; social: number; total: number; warnings: string[] } = { prepaid: 0, game: 0, social: 0, total: 0, warnings: [] };
      const tier = (p: unknown): { basic: number; premium: number; special: number } => {
        const o = (p || {}) as Record<string, unknown>;
        const basic = Number(o.basic) || 0;
        return { basic, premium: Number(o.premium) || basic, special: Number(o.special) || basic };
      };
      const statusOf = (s: unknown): string => (String(s).toLowerCase() === 'empty' ? 'empty' : 'available');

      // Prepaid — pulsa, paket data, token PLN, e-money, voucher
      try {
        const j = await callProvider('/prepaid', { type: 'services' }) as { data?: unknown };
        const arr = Array.isArray(j?.data) ? (j.data as Record<string, unknown>[]) : [];
        for (const it of arr) {
          const code = String(it.code || ''); if (!code) continue;
          const pr = tier(it.price);
          rows.push({
            category: mapPrepaidCat(String(it.category || ''), String(it.type || it.category || '')),
            code, name: String(it.name || code), note: String(it.note || ''), brand: String(it.brand || ''),
            type: mapPrepaidType(String(it.type || it.category || '')), needs_zone: false,
            price_basic: pr.basic, price_premium: pr.premium, price_special: pr.special,
            min_qty: 0, max_qty: 0, status: statusOf(it.status), sort_order: rows.length + 1,
          });
        }
        out.prepaid = arr.length;
      } catch (e) { out.warnings.push('prepaid: ' + (e instanceof Error ? e.message : String(e))); }

      // Game — top-up & joki
      try {
        const j = await callProvider('/game-feature', { type: 'services' }) as { data?: unknown };
        const arr = Array.isArray(j?.data) ? (j.data as Record<string, unknown>[]) : [];
        for (const it of arr) {
          const code = String(it.code || ''); if (!code) continue;
          const pr = tier(it.price);
          rows.push({
            category: 'game', code, name: String(it.name || code), note: String(it.description || ''), brand: String(it.game || ''),
            type: 'game', needs_zone: /yes|true|1/i.test(String(it.server || '')),
            price_basic: pr.basic, price_premium: pr.premium, price_special: pr.special,
            min_qty: 0, max_qty: 0, status: statusOf(it.status), sort_order: rows.length + 1,
          });
        }
        out.game = arr.length;
      } catch (e) { out.warnings.push('game: ' + (e instanceof Error ? e.message : String(e))); }

      // Sosial media (SMM)
      try {
        const j = await callProvider('/social-media', { type: 'services' }) as { data?: unknown };
        const arr = Array.isArray(j?.data) ? (j.data as Record<string, unknown>[]) : [];
        for (const it of arr) {
          const code = String(it.id || ''); if (!code) continue;
          const pr = tier(it.price);
          rows.push({
            category: 'sosial-media', code, name: String(it.name || code), note: String(it.note || ''), brand: String(it.category || ''),
            type: 'smm', needs_zone: false,
            price_basic: pr.basic, price_premium: pr.premium, price_special: pr.special,
            min_qty: Number(it.min) || 0, max_qty: Number(it.max) || 0, status: statusOf(it.status), sort_order: rows.length + 1,
          });
        }
        out.social = arr.length;
      } catch (e) { out.warnings.push('social: ' + (e instanceof Error ? e.message : String(e))); }

      if (!rows.length) {
        json(res, 200, { result: false, message: 'Tidak ada layanan tertarik dari provider' + (out.warnings.length ? ' — ' + out.warnings.join('; ') : ''), data: out });
        return;
      }
      const admin = supaAdmin();
      const del = await admin.from('services').delete().neq('id', 0);
      if (del.error) { json(res, 500, { result: false, message: 'Gagal mengosongkan katalog: ' + del.error.message }); return; }
      for (let i = 0; i < rows.length; i += 200) {
        const ins = await admin.from('services').insert(rows.slice(i, i + 200));
        if (ins.error) { json(res, 500, { result: false, message: 'Gagal menyimpan katalog: ' + ins.error.message, data: out }); return; }
      }
      out.total = rows.length;
      json(res, 200, { result: true, message: 'Sinkron sukses — katalog diperbarui dari provider', data: out });
    } catch (e) {
      json(res, 502, { result: false, message: 'Provider error: ' + (e instanceof Error ? e.message : String(e)) });
    }
    return;
  }

  json(res, 400, { result: false, message: 'Action tidak dikenal' });
}
