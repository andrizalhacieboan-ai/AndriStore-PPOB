// ============================================================
// STORE — sesi auth, profil, cache layanan & pengaturan
// ============================================================
import { sb, q, isConfigured } from './supabase-client.js';

export const session = {
  user: null,        // auth.users row (id, email)
  profile: null,     // profiles row (role, balance, ...)
  services: null,    // cache services table
  settings: {},      // cache settings key/value
  hideBalance: false,
};

export const isAdmin = () => Boolean(session.profile && session.profile.role === 'admin');
export const tierOfProfile = () => ({ basic: 'basic', premium: 'premium', special: 'special', admin: 'special' }[session.profile?.role] || 'premium');

export async function restoreSession() {
  if (!isConfigured()) return null;
  try {
    const { data: { user } } = await sb().auth.getUser();
    session.user = user || null;
    if (user) await loadProfile();
  } catch (e) {
    session.user = null;
    session.profile = null;
  }
  return session.user;
}

export async function loadProfile() {
  if (!session.user) return;
  try {
    const rows = await q(sb().from('profiles').select('*').eq('id', session.user.id).limit(1));
    session.profile = rows[0] || null;
    if (!session.profile) {
      // Profil belum ada (trigger belum jalan) — buat minimal agar sesi tetap berfungsi
      session.profile = {
        id: session.user.id,
        username: (session.user.email || 'user').split('@')[0],
        full_name: (session.user.user_metadata && session.user.user_metadata.full_name) || '',
        email: session.user.email || '',
        whatsapp: '',
        role: 'basic',
        balance: 0,
        point: 0,
        two_factor_enabled: false,
        registered_at: new Date().toISOString(),
      };
    }
  } catch (e) {
    session.profile = null;
  }
}

export async function refreshBalance() {
  await loadProfile();
}

export function onAuthChange(cb) {
  if (!isConfigured()) return () => {};
  const { data } = sb().auth.onAuthStateChange((event, s) => cb(event, s));
  return () => data.subscription.unsubscribe();
}

// ---------- Auth ----------
export async function signIn(email, password) {
  const res = await sb().auth.signInWithPassword({ email, password });
  if (res.error) throw new Error(translateAuthError(res.error.message));
  session.user = res.data.user;
  await loadProfile();
  return session.user;
}

export async function signUp(payload) {
  const res = await sb().auth.signUp({
    email: payload.email,
    password: payload.password,
    options: { data: { username: payload.username, full_name: payload.full_name, whatsapp: payload.whatsapp } },
  });
  if (res.error) throw new Error(translateAuthError(res.error.message));
  return res; // res.data.session null bila konfirmasi email aktif
}

export async function signOut() {
  await sb().auth.signOut();
  session.user = null;
  session.profile = null;
}

function translateAuthError(msg) {
  if (/Invalid login credentials/i.test(msg)) return 'Email atau password salah.';
  if (/Email not confirmed/i.test(msg)) return 'Email belum dikonfirmasi. Cek kotak masuk Anda, atau nonaktifkan "Confirm email" di Supabase Auth.';
  if (/already registered/i.test(msg)) return 'Email sudah terdaftar. Silakan masuk.';
  if (/Password should be/i.test(msg)) return 'Password terlalu lemah (minimal 6 karakter).';
  if (/rate limit/i.test(msg)) return 'Terlalu banyak percobaan — tunggu sebentar.';
  return msg;
}

// ---------- Data loaders ----------
export async function loadServices(force) {
  if (session.services && !force) return session.services;
  session.services = await q(
    sb().from('services').select('*').order('category').order('sort_order'),
  );
  return session.services;
}

export async function loadSettings() {
  const rows = await q(sb().from('settings').select('*'));
  session.settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return session.settings;
}

export async function loadNotifications() {
  return (await q(
    sb().from('notifications').select('*')
      .or('user_id.is.null,user_id.eq.' + session.user.id)
      .order('created_at', { ascending: false }).limit(12),
  )) || [];
}

export async function markNotificationsRead() {
  if (!session.user) return;
  await q(sb().from('notifications').update({ read: true }).eq('user_id', session.user.id).eq('read', false));
}

// ---------- Order & deposit RPC ----------
export async function createOrder(category, code, dataNo, zone, additional, quantity) {
  const { data, error } = await sb().rpc('create_order', {
    p_category: category, p_code: code, p_data_no: dataNo,
    p_zone: zone || null, p_additional: additional || null,
    p_quantity: quantity ? Number(quantity) : null,
  });
  if (error) throw new Error(rpcErrorText(error));
  return data[0];
}

export async function createDeposit(method, amount) {
  const { data, error } = await sb().rpc('create_deposit', { p_method: method, p_amount: Number(amount) });
  if (error) throw new Error(rpcErrorText(error));
  return data[0];
}

function rpcErrorText(error) {
  const m = error.message || '';
  if (/Saldo tidak mencukupi/.test(m)) return 'Saldo tidak mencukupi — deposit terlebih dahulu.';
  if (/Layanan sedang kosong/.test(m)) return 'Layanan sedang kosong — pilih produk lain.';
  if (/Layanan .* tidak ditemukan/.test(m)) return m;
  if (/Jumlah harus di antara/.test(m)) return m;
  if (/Harus login/.test(m)) return 'Sesi berakhir — masuk kembali.';
  if (/Nominal minimum/.test(m) || /Maksimum/.test(m) || /Metode deposit/.test(m)) return m;
  return m.replace(/^POPSTGRES\s*/i, '');
}


// ---------- Auto-fulfillment: teruskan order ke provider via serverless ----------
export async function forwardToProvider(trxid) {
  try {
    const sess = await sb().auth.getSession();
    const token = sess?.data?.session?.access_token;
    if (!token) return;
    await fetch('/api/vip-proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ action: 'order', trxid }),
    });
  } catch (e) { /* tanpa env provider: transaksi tetap waiting untuk admin */ }
}
