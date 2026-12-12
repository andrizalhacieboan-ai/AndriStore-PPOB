// ============================================================
// SUPABASE CLIENT — inisialisasi + guard konfigurasi
// ============================================================
import { VipConfigError } from './errors.js';

export const isConfigured = () =>
  Boolean(window.VIP_CONFIG && window.VIP_CONFIG.SUPABASE_URL && window.VIP_CONFIG.SUPABASE_ANON_KEY);

let client = null;

export function sb() {
  if (!isConfigured()) {
    throw new VipConfigError('SUPABASE_URL / SUPABASE_ANON_KEY belum diisi di public/js/config.js');
  }
  if (!client) {
    client = window.supabase.createClient(window.VIP_CONFIG.SUPABASE_URL, window.VIP_CONFIG.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}

/** Bungkus query supabase → pesan error berbahasa Indonesia yang rapi. */
export async function q(promise) {
  const { data, error } = await promise;
  if (error) {
    const map = {
      'JWT': 'Sesi berakhir — silakan masuk kembali.',
      'duplicate key': 'Data sudah ada (kode/nama duplikat).',
      'violates foreign key': 'Data terkait tidak ditemukan.',
      'row-level security': 'Tidak diizinkan oleh keamanan (RLS).',
    };
    let msg = error.message || 'Terjadi kesalahan pada database.';
    for (const [k, v] of Object.entries(map)) if (msg.includes(k)) { msg = v; break; }
    const err = new Error(msg);
    err.raw = error;
    throw err;
  }
  return data;
}
