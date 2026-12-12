-- ============================================================
-- VIPAYMENT — Skema Supabase (PostgreSQL 15)
-- Jalankan SELURUH file ini di Supabase Dashboard → SQL Editor.
-- Urutan: tabel → fungsi/trigger → RLS → views → seed data.
-- ============================================================

-- ========== 1. TABEL ==========
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text not null default '',
  email text not null default '',
  whatsapp text not null default '',
  role text not null default 'basic' check (role in ('basic','premium','special','admin')),
  balance bigint not null default 0,
  point bigint not null default 0,
  two_factor_enabled boolean not null default false,
  registered_at timestamptz not null default now()
);

create table if not exists public.services (
  id bigint generated always as identity primary key,
  category text not null,                -- slug: pulsa-reguler, game, dst.
  code text not null unique,
  name text not null,
  note text not null default '',
  brand text not null default '',
  type text not null default 'phone',    -- phone|phone_intl|pln|game|joki|smm|voucher|postpaid
  needs_zone boolean not null default false,
  price_basic bigint not null default 0,
  price_premium bigint not null default 0,
  price_special bigint not null default 0,
  min_qty bigint not null default 0,
  max_qty bigint not null default 0,
  status text not null default 'available' check (status in ('available','empty')),
  sort_order bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id bigint generated always as identity primary key,
  trxid text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,                -- prepaid|game|social-media
  code text not null,
  service_name text not null,
  data_no text not null default '-',
  zone text,
  additional_data text,
  quantity bigint,
  price bigint not null default 0,
  status text not null default 'waiting' check (status in ('waiting','processing','success','error','partial')),
  note text not null default 'Transaksi diterima, menunggu diproses provider',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mutations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('credit','debit')),
  amount bigint not null,
  balance_before bigint not null,
  balance_after bigint not null,
  description text not null,
  ref_trxid text,
  created_at timestamptz not null default now()
);

create table if not exists public.deposits (
  id bigint generated always as identity primary key,
  depid text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  method text not null,
  amount bigint not null,
  fee bigint not null default 0,
  unique_code bigint not null default 0,
  total bigint not null,
  status text not null default 'waiting' check (status in ('waiting','success','expired','rejected')),
  note text not null default '',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  expired_at timestamptz not null
);

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade,  -- null = broadcast semua user
  icon text not null default 'bell',
  title text not null,
  body text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.hero_slides (
  id bigint generated always as identity primary key,
  kicker text not null default '',
  title text not null,          -- boleh mengandung <span class="hl">…
  foot text not null default '',
  sort_order bigint not null default 0
);

create table if not exists public.updates (
  id bigint generated always as identity primary key,
  type text not null default 'baru' check (type in ('baru','harga','gangguan','normal','maintenance')),
  title text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.faqs (
  id bigint generated always as identity primary key,
  question text not null,
  answer text not null,
  sort_order bigint not null default 0
);

create table if not exists public.monitoring (
  id bigint generated always as identity primary key,
  name text not null,
  status text not null default 'operational' check (status in ('operational','degraded','maintenance')),
  uptime numeric(5,2) not null default 99.9,
  avg_seconds numeric(6,1) not null default 0
);

create table if not exists public.settings (
  key text primary key,
  value text not null default '',
  label text not null default ''
);

create index if not exists idx_trx_user     on public.transactions(user_id, created_at desc);
create index if not exists idx_trx_status   on public.transactions(status, created_at desc);
create index if not exists idx_mut_user     on public.mutations(user_id, created_at desc);
create index if not exists idx_dep_user     on public.deposits(user_id, created_at desc);
create index if not exists idx_notif_user   on public.notifications(user_id, created_at desc);
create index if not exists idx_serv_cat     on public.services(category, sort_order);

-- ========== 2. FUNGSI & TRIGGER ==========

-- Penanda admin (security definer agar bisa dibaca kebijakan RLS)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Buat profile otomatis saat signup; email admin otomatis jadi role admin
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, full_name, email, whatsapp, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)) ||
      case when exists (select 1 from public.profiles where username = coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)))
           then '_' || substr(new.id::text, 1, 4) else '' end,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    coalesce(new.raw_user_meta_data->>'whatsapp', ''),
    case when lower(new.email) = 'andrizalhacieboan@gmail.com' then 'admin' else 'basic' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Promosikan admin bila email admin belum ada di profiles saat ini (idempotent)
create or replace function public.promote_admin_by_email()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set role = 'admin' where lower(email) = 'andrizalhacieboan@gmail.com';
end;
$$;

-- Pengguna biasa tidak boleh mengubah role/balance/point sendiri
create or replace function public.guard_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    if new.role is distinct from old.role
       or new.balance is distinct from old.balance
       or new.point is distinct from old.point then
      raise exception 'Perubahan role/balance/point hanya melalui admin atau transaksi resmi';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile_columns();

-- Pengguna hanya boleh menandai "sudah bayar" pada deposit waiting miliknya
create or replace function public.guard_deposit_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    if new.status is distinct from old.status
       or new.amount is distinct from old.amount
       or new.fee is distinct from old.fee
       or new.total is distinct from old.total then
      raise exception 'Perubahan status/nominal deposit hanya oleh admin';
    end if;
    if new.paid_at is not null and old.paid_at is not null then
      raise exception 'Deposit sudah ditandai dibayar';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_deposit on public.deposits;
create trigger guard_deposit before update on public.deposits
  for each row execute function public.guard_deposit_columns();

-- ---------- Mesin transaksi (atomic, server-side) ----------

create or replace function public.create_order(
  p_category text, p_code text, p_data_no text,
  p_zone text default null, p_additional text default null, p_quantity bigint default null
)
returns table (trxid text, price bigint, service_name text, balance_after bigint)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_svc public.services%rowtype;
  v_price bigint;
  v_bal bigint;
  v_bal_after bigint;
  v_trxid text;
begin
  if v_user is null then raise exception 'Harus login'; end if;
  if p_data_no is null or length(trim(p_data_no)) < 3 then
    raise exception 'Nomor / ID tujuan tidak valid';
  end if;

  select * into v_svc from public.services where code = upper(p_code);
  if not found then raise exception 'Layanan % tidak ditemukan', p_code; end if;
  if v_svc.status <> 'available' then raise exception 'Layanan sedang kosong'; end if;

  select role into v_role from public.profiles where id = v_user;
  v_price := case v_role
    when 'basic' then v_svc.price_basic
    when 'special' then v_svc.price_special
    else v_svc.price_premium end;

  if v_svc.type = 'smm' then
    if p_quantity is null or p_quantity < v_svc.min_qty or p_quantity > v_svc.max_qty then
      raise exception 'Jumlah harus di antara % dan %', v_svc.min_qty, v_svc.max_qty;
    end if;
    v_price := ceil(v_price * p_quantity::numeric / 1000)::bigint;
  end if;

  -- Kunci baris profile agar atomic
  select balance into v_bal from public.profiles where id = v_user for update;
  if v_bal < v_price then raise exception 'Saldo tidak mencukupi — deposit terlebih dahulu'; end if;
  v_bal_after := v_bal - v_price;

  v_trxid := 'AS' || to_char(now(), 'YYMMDDHH24MISS') || floor(random() * 900 + 100)::int::text;

  update public.profiles set balance = v_bal_after, point = point + ceil(v_price / 1000.0)::bigint
    where id = v_user;

  insert into public.transactions (trxid, user_id, category, code, service_name, data_no, zone, additional_data, quantity, price, status, note)
  values (v_trxid, v_user, p_category, v_svc.code, v_svc.name, trim(p_data_no), nullif(p_zone, ''), nullif(p_additional, ''),
          p_quantity, v_price, 'waiting', 'Transaksi diterima, menunggu diproses provider');

  insert into public.mutations (user_id, type, amount, balance_before, balance_after, description, ref_trxid)
  values (v_user, 'debit', v_price, v_bal, v_bal_after, 'Pembelian ' || v_svc.name, v_trxid);

  insert into public.notifications (user_id, icon, title, body)
  values (v_user, 'package', 'Order diterima', v_svc.name || ' • ' || v_trxid);

  return query select v_trxid, v_price, v_svc.name, v_bal_after;
end;
$$;

create or replace function public.create_deposit(p_method text, p_amount bigint)
returns table (depid text, fee bigint, unique_code bigint, total bigint, expired_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_fee bigint;
  v_uniq bigint;
  v_depid text;
begin
  if v_user is null then raise exception 'Harus login'; end if;
  if p_amount < 10000 then raise exception 'Nominal minimum Rp 10.000'; end if;
  if p_amount > 5000000 then raise exception 'Maksimum Rp 5.000.000 per deposit'; end if;

  if p_method = 'qris' then v_fee := ceil(p_amount * 0.007)::bigint;
  elsif p_method = 'va' then v_fee := 4000;
  elsif p_method = 'ewallet' then v_fee := ceil(p_amount * 0.005)::bigint;
  elsif p_method = 'bank' then v_fee := 0;
  else raise exception 'Metode deposit tidak dikenal';
  end if;
  v_uniq := case when p_method in ('va','bank') then 100 + floor(random() * 899)::int else 0 end;
  v_depid := 'DEP-' || to_char(now(), 'YYMMDD') || '-' || floor(random() * 90000 + 10000)::int::text;

  insert into public.deposits (depid, user_id, method, amount, fee, unique_code, total, status, expired_at)
  values (v_depid, v_user, p_method, p_amount, v_fee, v_uniq, p_amount + v_fee + v_uniq, 'waiting', now() + interval '15 minutes');

  return query select v_depid, v_fee, v_uniq, p_amount + v_fee + v_uniq, now() + interval '15 minutes';
end;
$$;

-- Penyesuaian saldo inti (dipakai admin & deposit)
create or replace function public._apply_balance(p_user uuid, p_delta bigint, p_description text, p_ref text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_before bigint; v_after bigint;
begin
  if p_delta = 0 then raise exception 'Delta saldo tidak boleh nol'; end if;
  select balance into v_before from public.profiles where id = p_user for update;
  if not found then raise exception 'Pengguna tidak ditemukan'; end if;
  v_after := v_before + p_delta;
  if v_after < 0 then raise exception 'Saldo tidak mencukupi'; end if;
  update public.profiles set balance = v_after where id = p_user;
  insert into public.mutations (user_id, type, amount, balance_before, balance_after, description, ref_trxid)
  values (p_user, case when p_delta > 0 then 'credit' else 'debit' end, abs(p_delta), v_before, v_after, p_description, p_ref);
  return v_after;
end;
$$;

create or replace function public.admin_approve_deposit(p_depid text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_dep public.deposits%rowtype; v_bal bigint;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  select * into v_dep from public.deposits where depid = p_depid for update;
  if not found then raise exception 'Deposit tidak ditemukan'; end if;
  if v_dep.status <> 'waiting' then raise exception 'Deposit sudah diproses'; end if;
  update public.deposits set status = 'success', note = 'Disetujui admin' where depid = p_depid;
  v_bal := public._apply_balance(v_dep.user_id, v_dep.amount, 'Deposit ' || v_dep.method, p_depid);
  insert into public.notifications (user_id, icon, title, body)
    values (v_dep.user_id, 'wallet', 'Deposit masuk', 'Rp ' || v_dep.amount::text || ' • ' || v_dep.method);
  return v_bal;
end;
$$;

create or replace function public.admin_reject_deposit(p_depid text, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  update public.deposits set status = 'rejected', note = coalesce(nullif(p_note, ''), 'Ditolak admin')
    where depid = p_depid and status = 'waiting';
  if not found then raise exception 'Deposit tidak ditemukan / sudah diproses'; end if;
end;
$$;

create or replace function public.admin_adjust_balance(p_user uuid, p_delta bigint, p_description text)
returns bigint language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  return public._apply_balance(p_user, p_delta, coalesce(nullif(p_description,''), 'Penyesuaian saldo oleh admin'), null);
end;
$$;

create or replace function public.admin_set_trx_status(p_trxid text, p_status text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_trx public.transactions%rowtype;
begin
  if not public.is_admin() then raise exception 'Hanya admin'; end if;
  if p_status not in ('waiting','processing','success','error','partial') then
    raise exception 'Status tidak valid';
  end if;
  select * into v_trx from public.transactions where trxid = p_trxid for update;
  if not found then raise exception 'Transaksi tidak ditemukan'; end if;
  if v_trx.status = p_status then raise exception 'Status sudah %', p_status; end if;

  -- Refund saat gagal; tarik kembali bila dari error → sukses
  if p_status = 'error' and v_trx.status <> 'error' then
    perform public._apply_balance(v_trx.user_id, v_trx.price, 'Refund otomatis — transaksi gagal ' || v_trx.service_name, p_trxid);
  elsif v_trx.status = 'error' and p_status in ('success','processing','partial') then
    perform public._apply_balance(v_trx.user_id, -v_trx.price, 'Pembelian ' || v_trx.service_name, p_trxid);
  end if;

  update public.transactions
    set status = p_status, note = coalesce(nullif(p_note,''), v_trx.note), updated_at = now()
    where trxid = p_trxid;
  insert into public.notifications (user_id, icon, title, body)
    values (v_trx.user_id,
      case when p_status = 'success' then 'check' when p_status = 'error' then 'x-circle' else 'package' end,
      'Update transaksi ' || p_trxid, v_trx.service_name || ' → ' || p_status);
end;
$$;

-- Ekspired deposit otomatis (jalankan via pg_cron bila aktif; aman di-skip)
create or replace function public.expire_deposits()
returns void language sql security definer set search_path = public as $$
  update public.deposits set status = 'expired', note = 'Kedaluwarsa otomatis'
    where status = 'waiting' and expired_at < now();
$$;

-- ========== 3. ROW LEVEL SECURITY ==========

alter table public.profiles      enable row level security;
alter table public.services      enable row level security;
alter table public.transactions  enable row level security;
alter table public.mutations     enable row level security;
alter table public.deposits      enable row level security;
alter table public.notifications enable row level security;
alter table public.hero_slides   enable row level security;
alter table public.updates       enable row level security;
alter table public.faqs          enable row level security;
alter table public.monitoring    enable row level security;
alter table public.settings      enable row level security;

-- profiles
create policy "profiles_select_self_or_admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- services: publik bisa baca, admin boleh tulis
create policy "services_select_all" on public.services for select using (true);
create policy "services_write_admin" on public.services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- transaksi: milik sendiri, admin semua
create policy "trx_select_own_or_admin" on public.transactions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- mutasi
create policy "mut_select_own_or_admin" on public.mutations
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- deposits: baca milik sendiri; update terbatas (tandai paid_at) via policy + trigger
create policy "dep_select_own_or_admin" on public.deposits
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "dep_update_own_waiting" on public.deposits
  for update to authenticated
  using (user_id = auth.uid() and status = 'waiting')
  with check (user_id = auth.uid());
create policy "dep_update_admin" on public.deposits
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- notifications: milik sendiri atau broadcast
create policy "notif_select" on public.notifications
  for select to authenticated using (user_id = auth.uid() or user_id is null or public.is_admin());
create policy "notif_mark_read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notif_write_admin" on public.notifications
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- konten publik: semua bisa baca, admin boleh tulis
create policy "hero_select" on public.hero_slides for select using (true);
create policy "hero_write_admin" on public.hero_slides for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "updates_select" on public.updates for select using (true);
create policy "updates_write_admin" on public.updates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "faqs_select" on public.faqs for select using (true);
create policy "faqs_write_admin" on public.faqs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "monitor_select" on public.monitoring for select using (true);
create policy "monitor_write_admin" on public.monitoring for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "settings_select" on public.settings for select using (true);
create policy "settings_write_admin" on public.settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Izin eksekusi RPC
revoke execute on function public.create_order(text,text,text,text,text,bigint) from anon;
revoke execute on function public.create_deposit(text,bigint) from anon;
revoke execute on function public.admin_approve_deposit(text) from anon;
revoke execute on function public.admin_reject_deposit(text,text) from anon;
revoke execute on function public.admin_adjust_balance(uuid,bigint,text) from anon;
revoke execute on function public.admin_set_trx_status(text,text,text) from anon;
grant execute on function public.create_order(text,text,text,text,text,bigint) to authenticated;
grant execute on function public.create_deposit(text,bigint) to authenticated;
grant execute on function public.admin_approve_deposit(text) to authenticated;
grant execute on function public.admin_reject_deposit(text,text) to authenticated;
grant execute on function public.admin_adjust_balance(uuid,bigint,text) to authenticated;
grant execute on function public.admin_set_trx_status(text,text,text) to authenticated;

-- ========== 4. VIEWS & FUNGSI AGREGAT ==========
-- Catatan keamanan (Supabase Security Advisor):
-- • View tanpa security_invoker berjalan dengan hak pemilik (setara SECURITY DEFINER)
--   dan melewati RLS tabel di baliknya. View agregat lintas-pengguna (leaderboard)
--   dipindah ke FUNGSI security definer agar tidak memicu peringatan view.
-- • v_admin_stats memakai security_invoker = true: baris mengikuti RLS pemanggil —
--   admin melihat statistik global, pengguna biasa mendapat 0 baris (is_admin() false).

-- Papan peringkat: fungsi security definer (melewati RLS, hanya data agregat publik)
create or replace function public.get_leaderboard_daily()
returns table (user_id uuid, name text, trx bigint, omzet bigint)
language sql security definer set search_path = public as
$$
select p.id as user_id, p.username as name,
       count(*)::bigint as trx,
       coalesce(sum(t.price), 0)::bigint as omzet
from public.transactions t join public.profiles p on p.id = t.user_id
where t.status = 'success' and t.created_at >= date_trunc('day', now())
group by p.id, p.username order by omzet desc;
$$;

create or replace function public.get_leaderboard_monthly()
returns table (user_id uuid, name text, trx bigint, omzet bigint)
language sql security definer set search_path = public as
$$
select p.id as user_id, p.username as name,
       count(*)::bigint as trx,
       coalesce(sum(t.price), 0)::bigint as omzet
from public.transactions t join public.profiles p on p.id = t.user_id
where t.status = 'success' and t.created_at >= date_trunc('month', now())
group by p.id, p.username order by omzet desc;
$$;

revoke all on function public.get_leaderboard_daily() from public, anon;
revoke all on function public.get_leaderboard_monthly() from public, anon;
grant execute on function public.get_leaderboard_daily() to authenticated;
grant execute on function public.get_leaderboard_monthly() to authenticated;

-- Statistik admin: hanya mengembalikan baris untuk admin (security_invoker → RLS pemanggil)
create or replace view public.v_admin_stats with (security_invoker = true) as
select s.total_users, s.total_trx, s.trx_waiting, s.trx_success, s.trx_error,
       s.omzet_total, s.deposits_waiting, s.deposit_total
from (
  select
    (select count(*) from public.profiles) as total_users,
    (select count(*) from public.transactions) as total_trx,
    (select count(*) from public.transactions where status = 'waiting') as trx_waiting,
    (select count(*) from public.transactions where status = 'success') as trx_success,
    (select count(*) from public.transactions where status = 'error') as trx_error,
    (select coalesce(sum(price),0) from public.transactions where status = 'success') as omzet_total,
    (select count(*) from public.deposits where status = 'waiting') as deposits_waiting,
    (select coalesce(sum(amount),0) from public.deposits where status = 'success') as deposit_total
) s
where public.is_admin();

grant select on public.v_admin_stats to authenticated;

-- ========== 5. SEED DATA ==========

insert into public.settings (key, value, label) values
  ('support_wa', '0851-6761-9535 (CV ANDRI STORE DIGITAL)', 'Kontak WhatsApp CS'),
  ('support_tg', '@andristore_csbot', 'Telegram Bot'),
  ('bank_bca', '8450 1234 5678 • CV ANDRI STORE DIGITAL', 'Rekening BCA — edit di Pengaturan'),
  ('bank_bni', '988 0011 2233 • CV ANDRI STORE DIGITAL', 'Rekening BNI — edit di Pengaturan'),
  ('bank_bri', '0084 0100 2233 44 • CV ANDRI STORE DIGITAL', 'Rekening BRI — edit di Pengaturan'),
  ('ewallet_target', '0819-3487-4758 (DANA / OVO / ShopeePay)', 'Tujuan E-Wallet'),
  ('qris_image_url', '', 'URL Gambar QRIS (opsional, kosong = QR digambar lokal)'),
  ('site_footer', '© 2026 ANDRI STORE • Hak Cipta Dilindungi', 'Footer')
  on conflict (key) do nothing;

insert into public.hero_slides (kicker, title, foot, sort_order) values
  ('PROMO DESEMBER 2026', 'Deposit via QRIS — <span class="hl"> GRATIS BIAYA ADMIN</span> selama 7 hari', 'Berlaku 12–19 Desember 2026 • Min. deposit Rp 10.000', 1),
  ('KEUNTUNGAN RESELLER', 'Komisi Top-Up Game hingga <span class="hl">12%</span> untuk level Premium', 'Naik level dengan akumulasi transaksi • Tanpa syarat volume', 2),
  ('LAYANAN 24 JAM', 'Semua transaksi diproses <span class="hl">otomatis</span> &amp; terpantau real-time', 'Refund otomatis untuk transaksi gagal provider', 3)
on conflict do nothing;

insert into public.updates (type, title, detail, created_at) values
  ('baru', 'Layanan baru: Joki PUBG Mobile Push Rank', 'Ditambahkan paket Joki PUBG Mobile (Emblem ke Crown) dengan estimasi pengerjaan 3 hari dan laporan statistik harian.', now() - interval '2 hours'),
  ('normal', 'Provider SMM normal kembali', 'Antrian Instagram Followers Indonesia — Real sudah kembali normal (0-1 jam).', now() - interval '9 hours'),
  ('maintenance', 'Jadwal maintenance Token PLN', 'Server PLN terjadwal maintenance 13 Desember 2026 pukul 23.00–23.30 WIB. Mohon hindari transaksi pada jam tersebut.', now() - interval '1 day'),
  ('harga', 'Penyesuaian harga XL Xtra Kuota', 'Harga basic turun 3% untuk semua level mengikuti biller.', now() - interval '2 days')
on conflict do nothing;

insert into public.faqs (question, answer, sort_order) values
  ('Bagaimana cara menjadi reseller ANDRI STORE?', 'Klik Daftar, lengkapi nama, username, email, dan nomor WhatsApp aktif, lalu setujui Syarat & Ketentuan. Akun langsung aktif di level Basic dan dapat menaikkan level melalui akumulasi transaksi.', 1),
  ('Bagaimana cara melakukan deposit saldo?', 'Buka menu Deposit, pilih metode (QRIS Instan, Virtual Account, E-Wallet, atau Transfer Bank), masukkan nominal, lalu bayar sebelum batas waktu kedaluwarsa. Saldo masuk otomatis setelah pembayaran diverifikasi.', 2),
  ('Apakah saldo bisa ditarik ke rekening bank?', 'Tidak. Saldo ANDRI STORE hanya dapat digunakan untuk bertransaksi di dalam platform dan tidak dapat diuangkan kembali, sesuai Pasal 4 Syarat & Ketentuan.', 3),
  ('Transaksi gagal, apakah saldo kembali?', 'Ya. Transaksi berstatus Gagal dari sistem pusat akan di-refund otomatis ke saldo Anda sebesar harga modal transaksi.', 4),
  ('Kenapa transaksi Sosial Media saya lambat diproses?', 'Layanan SMM diproses oleh provider eksternal dengan waktu start 0-6 jam tergantung layanan. Pastikan akun target publik dan tidak mengganti username selama pesanan berjalan.', 5),
  ('Bagaimana keamanan akun untuk layanan Joki Game?', 'Jangan login ke akun game selama pengerjaan (hindari tabrak login) dan matikan verifikasi dua langkah yang menghambat tim joki. Data login Anda hanya dipakai sementara dan tidak disimpan setelah pesanan selesai.', 6),
  ('Apa itu Sign pada API H2H dan bagaimana membuatnya?', 'Sign adalah MD5(api_id + api_key) yang wajib dilampirkan pada setiap request API. Anda dapat membuatnya pada halaman Dokumentasi API atau halaman Profile.', 7),
  ('Bagaimana menerima status transaksi secara otomatis?', 'Daftarkan URL Callback/Webhook Anda di halaman Profile. Setiap perubahan status transaksi akan dikirim sebagai POST JSON ke URL tersebut.', 8)
on conflict do nothing;

insert into public.monitoring (name, status, uptime, avg_seconds) values
  ('Telkomsel (Pulsa & Data)', 'operational', 99.8, 3.2),
  ('Indosat Ooredoo Hutchison', 'degraded', 97.4, 12.8),
  ('XL Axiata / Axis', 'operational', 99.5, 4.1),
  ('PLN Prabayar & Pascabayar', 'operational', 99.9, 2.9),
  ('Mobile Legends (Moonton)', 'operational', 99.9, 1.8),
  ('Free Fire (Garena)', 'maintenance', 98.2, 0),
  ('Provider SMM', 'operational', 99.9, 6.5),
  ('Payment Gateway (QRIS/VA)', 'operational', 100.0, 0.9)
on conflict do nothing;

-- Katalog layanan TIDAK diisi statis — katalog & harga modal diambil OTOMATIS
-- dari VIP Reseller: panel Admin → Layanan → "Sinkron dari Provider"
-- (POST /api/vip-proxy, action=sync-services). Layanan manual tetap bisa
-- ditambah/diedit dari panel yang sama.

-- ============================================================
-- 6. RPC CALLBACK PROVIDER (service-role only)
-- Set status transaksi + REFUND otomatis saat gagal — dipanggil /api/callback
-- ============================================================
create or replace function public.callback_set_trx_status(p_trxid text, p_status text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_trx public.transactions%rowtype;
  v_claims text;
begin
  v_claims := coalesce(current_setting('request.jwt.claims', true), '{}');
  if (v_claims::json->>'role') <> 'service_role' then
    raise exception 'Hanya service role yang boleh memanggil fungsi ini';
  end if;
  if p_status not in ('waiting','processing','success','error','partial') then
    raise exception 'Status tidak valid';
  end if;

  select * into v_trx from public.transactions where trxid = p_trxid for update;
  if not found then raise exception 'Transaksi tidak ditemukan'; end if;
  if v_trx.status = p_status then return; end if;  -- idempotent

  -- Refund saat gagal; tarik kembali bila dari error -> sukses
  if p_status = 'error' and v_trx.status <> 'error' then
    perform public._apply_balance(v_trx.user_id, v_trx.price, 'Refund otomatis — transaksi gagal ' || v_trx.service_name, p_trxid);
  elsif v_trx.status = 'error' and p_status in ('success','processing','partial') then
    perform public._apply_balance(v_trx.user_id, -v_trx.price, 'Pembelian ' || v_trx.service_name, p_trxid);
  end if;

  update public.transactions
    set status = p_status, note = coalesce(nullif(p_note,''), v_trx.note), updated_at = now()
    where trxid = p_trxid;
  insert into public.notifications (user_id, icon, title, body)
    values (v_trx.user_id,
      case when p_status = 'success' then 'check' when p_status = 'error' then 'x-circle' else 'package' end,
      'Update transaksi ' || p_trxid, v_trx.service_name || ' → ' || p_status);
end;
$$;

revoke execute on function public.callback_set_trx_status(text,text,text) from public, anon, authenticated;
grant execute on function public.callback_set_trx_status(text,text,text) to service_role;
