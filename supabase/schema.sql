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

-- ========== 4. VIEWS ==========

-- Papan peringkat (security definer → melewati RLS, hanya data agregat)
create or replace view public.v_leaderboard_daily with (security_barrier = false) as
select p.id as user_id, p.username as name,
       count(*)::bigint as trx,
       coalesce(sum(t.price), 0)::bigint as omzet
from public.transactions t join public.profiles p on p.id = t.user_id
where t.status = 'success' and t.created_at >= date_trunc('day', now())
group by p.id, p.username order by omzet desc;

create or replace view public.v_leaderboard_monthly as
select p.id as user_id, p.username as name,
       count(*)::bigint as trx,
       coalesce(sum(t.price), 0)::bigint as omzet
from public.transactions t join public.profiles p on p.id = t.user_id
where t.status = 'success' and t.created_at >= date_trunc('month', now())
group by p.id, p.username order by omzet desc;

-- Statistik admin (hanya terlihat oleh admin)
create or replace view public.v_admin_stats as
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

grant select on public.v_leaderboard_daily, public.v_leaderboard_monthly to authenticated;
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

-- Katalog layanan (harga modal per level)
insert into public.services (category, code, name, note, brand, type, needs_zone, price_basic, price_premium, price_special, min_qty, max_qty, status, sort_order) values
  ('pulsa-reguler','TSC5','Telkomsel 5.000','Aktif 5 hari','Telkomsel','phone',false,6250,6100,6000,0,0,'available',1),
  ('pulsa-reguler','TSC10','Telkomsel 10.000','Aktif 10 hari','Telkomsel','phone',false,11200,11000,10900,0,0,'available',2),
  ('pulsa-reguler','TSC25','Telkomsel 25.000','Aktif 15 hari','Telkomsel','phone',false,25750,25500,25400,0,0,'available',3),
  ('pulsa-reguler','TSC50','Telkomsel 50.000','Aktif 30 hari','Telkomsel','phone',false,50800,50500,50250,0,0,'available',4),
  ('pulsa-reguler','TSC100','Telkomsel 100.000','Aktif 30 hari','Telkomsel','phone',false,100700,100400,100200,0,0,'available',5),
  ('pulsa-reguler','XL5','XL Axiata 5.000','Aktif 5 hari','XL Axiata / Axis','phone',false,6300,6150,6050,0,0,'available',6),
  ('pulsa-reguler','XL10','XL Axiata 10.000','Aktif 10 hari','XL Axiata / Axis','phone',false,11250,11050,10950,0,0,'available',7),
  ('pulsa-reguler','XL25','XL Axiata 25.000','Aktif 15 hari','XL Axiata / Axis','phone',false,25800,25600,25500,0,0,'available',8),
  ('pulsa-reguler','IM3KU5','Indosat IM3 5.000','Aktif 5 hari','Indosat Ooredoo Hutchison','phone',false,6350,6200,6100,0,0,'available',9),
  ('pulsa-reguler','IM3KU25','Indosat IM3 25.000','Aktif 15 hari','Indosat Ooredoo Hutchison','phone',false,25850,25650,25550,0,0,'available',10),
  ('pulsa-reguler','TRI5','Tri 5.000','Aktif 5 hari','3 (Tri)','phone',false,6400,6250,6150,0,0,'available',11),
  ('pulsa-reguler','SMF5','Smartfren 5.000','Aktif 5 hari','Smartfren','phone',false,6500,6350,6250,0,0,'empty',12),
  ('pulsa-transfer','TSTF25','Transfer Pulsa Telkomsel 25.000','Dari nomor asal ke nomor tujuan','Telkomsel','phone',false,26800,26500,26300,0,0,'available',1),
  ('pulsa-transfer','TSTF50','Transfer Pulsa Telkomsel 50.000','Dari nomor asal ke nomor tujuan','Telkomsel','phone',false,51800,51500,51300,0,0,'available',2),
  ('pulsa-transfer','XLT10','Transfer Pulsa XL 10.000','Proses instan','XL Axiata / Axis','phone',false,12200,12000,11900,0,0,'available',3),
  ('pulsa-transfer','IM3T25','Transfer Pulsa Indosat 25.000','Proses instan','Indosat Ooredoo Hutchison','phone',false,26900,26600,26400,0,0,'empty',4),
  ('pulsa-internasional','SGT10','Singtel Prepaid SGD 10','Nomor format 65xxxxxxxx','Singapura','phone_intl',false,121000,119500,118500,0,0,'available',1),
  ('pulsa-internasional','MYS10','Maxis Hotlink MYR 10','Nomor format 60xxxxxxxx','Malaysia','phone_intl',false,34200,33800,33500,0,0,'available',2),
  ('pulsa-internasional','SAU10','STC Pay SAWA SAR 10','Nomor format 966xxxxxxxx','Arab Saudi','phone_intl',false,41500,41000,40800,0,0,'available',3),
  ('paket-internet','TSDATA-OMG10','Telkomsel OMG 10 GB / 30 Hari','Kuota nasional','Telkomsel','phone',false,61500,60500,60000,0,0,'available',1),
  ('paket-internet','TSDATA-INT3','Telkomsel Internet 3 GB / 7 Hari','Kuota utama','Telkomsel','phone',false,21500,21000,20800,0,0,'available',2),
  ('paket-internet','XLDATA-5GB','XL Xtra Kuota 5 GB / 30 Hari','Kuota utama + malam','XL Axiata / Axis','phone',false,32500,31800,31500,0,0,'available',3),
  ('paket-internet','XLDATA-15GB','XL Xtra Kuota 15 GB / 30 Hari','Kuota utama','XL Axiata / Axis','phone',false,71500,70500,70000,0,0,'available',4),
  ('paket-internet','IM3DATA-8GB','Indosat Freedom Internet 8 GB / 30 Hari','Kuota nasional','Indosat Ooredoo Hutchison','phone',false,42500,41500,41000,0,0,'available',5),
  ('paket-internet','TRIDATA-10GB','Tri AlwaysOn 10 GB / 30 Hari','Kuota 4G/LTE','3 (Tri)','phone',false,45500,44500,44000,0,0,'available',6),
  ('paket-internet','SMFDATA-U9','Smartfren Unlim 9 GB / 30 Hari','Unlimited + 9 GB','Smartfren','phone',false,39500,38500,38000,0,0,'empty',7),
  ('paket-sms-telpon','TSSMS100','Telkomsel SMS 100 SMS / 30 Hari','Ke semua operator','Telkomsel','phone',false,8500,8200,8000,0,0,'available',1),
  ('paket-sms-telpon','TSTEL100','Telkomsel Nelpon 100 Menit','Sesama Telkomsel','Telkomsel','phone',false,25500,25000,24800,0,0,'available',2),
  ('paket-sms-telpon','XLT100','XL Menu Telpon 100 Menit','Ke semua operator','XL Axiata / Axis','phone',false,30500,30000,29800,0,0,'available',3),
  ('paket-sms-telpon','IM3SMS50','Indosat SMS 50 SMS / 30 Hari','Ke semua operator','Indosat Ooredoo Hutchison','phone',false,6500,6300,6200,0,0,'available',4),
  ('token-pln','PLN20','Token PLN 20.000','R1 900 VA ke bawah','PLN','pln',false,20250,20150,20100,0,0,'available',1),
  ('token-pln','PLN50','Token PLN 50.000','R1 1.300 VA','PLN','pln',false,50250,50150,50100,0,0,'available',2),
  ('token-pln','PLN100','Token PLN 100.000','R1 1.300-2.200 VA','PLN','pln',false,100250,100150,100100,0,0,'available',3),
  ('token-pln','PLN200','Token PLN 200.000','R1 2.200-3.500 VA','PLN','pln',false,200250,200150,200100,0,0,'available',4),
  ('token-pln','PLN500','Token PLN 500.000','R1M 3.500 VA ke atas','PLN','pln',false,500300,500200,500150,0,0,'available',5),
  ('token-pln','PLN1000','Token PLN 1.000.000','R1M / B1 pemakaian besar','PLN','pln',false,1000300,1000200,1000150,0,0,'available',6),
  ('e-money','DANA25','DANA 25.000','Masuk instan ke nomor DANA','DANA','phone',false,25400,25250,25200,0,0,'available',1),
  ('e-money','DANA50','DANA 50.000','Masuk instan ke nomor DANA','DANA','phone',false,50400,50250,50200,0,0,'available',2),
  ('e-money','GOPAY25','GoPay 25.000','Masuk instan','GoPay','phone',false,25500,25300,25250,0,0,'available',3),
  ('e-money','OVO25','OVO 25.000','Masuk instan','OVO','phone',false,25600,25400,25350,0,0,'available',4),
  ('e-money','SHOPEEPAY50','ShopeePay 50.000','Masuk instan','ShopeePay','phone',false,50400,50250,50200,0,0,'available',5),
  ('e-money','LINKAJA50','LinkAja 50.000','Masuk instan','LinkAja','phone',false,50450,50300,50250,0,0,'available',6),
  ('e-money','FLIP100','Flip Top-Up 100.000','Masuk instan','Flip','phone',false,100400,100250,100200,0,0,'empty',7),
  ('streaming-tv','NF1B1P','Netflix 1 Bulan 1 Perangkat','Garansi penuh masa aktif','Netflix','voucher',false,28000,27000,26500,0,0,'available',1),
  ('streaming-tv','NF1B2P','Netflix 1 Bulan 2 Perangkat','Garansi penuh masa aktif','Netflix','voucher',false,43000,42000,41500,0,0,'available',2),
  ('streaming-tv','DHS1B','Disney+ Hotstar 1 Bulan','Aktif via akun baru','Disney+','voucher',false,33500,32500,32000,0,0,'available',3),
  ('streaming-tv','VIDIO-P','Vidio Platinum 1 Bulan','Kode voucher dikirim via SN','Vidio','voucher',false,45000,44000,43500,0,0,'available',4),
  ('streaming-tv','VIU1B','Viu Premium 1 Bulan','Kode voucher dikirim via SN','Viu','voucher',false,23500,23000,22800,0,0,'available',5),
  ('streaming-tv','WETV1B','WeTV VIP 1 Bulan','Kode voucher dikirim via SN','WeTV','voucher',false,29500,29000,28800,0,0,'empty',6),
  ('game','ML14-S14','14 Diamonds (S14)','Langsung masuk ke akun','Mobile Legends','game',true,3750,3650,3600,0,0,'available',1),
  ('game','ML86-S14','86 Diamonds (S14)','Bonus 8, langsung masuk','Mobile Legends','game',true,20700,20350,20150,0,0,'available',2),
  ('game','ML172-S14','172 Diamonds (S14)','Bonus 16, langsung masuk','Mobile Legends','game',true,40900,40300,40050,0,0,'available',3),
  ('game','ML257-S14','257 Diamonds (S14)','Bonus 25, langsung masuk','Mobile Legends','game',true,60900,60100,59800,0,0,'available',4),
  ('game','MLWDP','Weekly Diamond Pass','15 diamonds/hari selama 7 hari','Mobile Legends','game',true,28500,28000,27800,0,0,'available',5),
  ('game','MLTWILIGHT','Twilight Pass','Masuk langsung via ID','Mobile Legends','game',true,148000,146000,145000,0,0,'available',6),
  ('game','FF35','35 Diamonds','Langsung masuk ke akun','Free Fire','game',false,5750,5600,5500,0,0,'available',7),
  ('game','FF140','140 Diamonds','Bonus 10%, langsung masuk','Free Fire','game',false,20900,20500,20300,0,0,'available',8),
  ('game','FF355','355 Diamonds','Bonus 20%, langsung masuk','Free Fire','game',false,51500,50800,50500,0,0,'available',9),
  ('game','FFMGB','Membership Mingguan','Paket mingguan + reward harian','Free Fire','game',false,29000,28500,28200,0,0,'available',10),
  ('game','PUBG60','60 UC','Masuk via Player ID','PUBG Mobile','game',false,14800,14500,14400,0,0,'available',11),
  ('game','PUBG325','325 UC','Masuk via Player ID','PUBG Mobile','game',false,72500,71500,71000,0,0,'available',12),
  ('game','GI60','60 Genesis Crystals','Masuk via UID + Server','Genshin Impact','game',false,15500,15200,15000,0,0,'available',13),
  ('game','GI330','330 Genesis Crystals','Masuk via UID + Server','Genshin Impact','game',false,78500,77500,77000,0,0,'available',14),
  ('game','VAL420','420 Valorant Points','Masuk via Riot ID','Valorant','game',false,48500,47500,47000,0,0,'available',15),
  ('joki','JOKI-ML-GM','Joki Rank Epic ke Grandmaster','Estimasi 1-2 hari, progress harian','Joki Mobile Legends','joki',false,125000,118000,112000,0,0,'available',1),
  ('joki','JOKI-ML-EM','Joki Rank Epic ke Mythic','Estimasi 3-5 hari, winrate 80%+','Joki Mobile Legends','joki',false,255000,242000,235000,0,0,'available',2),
  ('joki','JOKI-ML-C50','Joki 50 Match Classic','Bebas hero request','Joki Mobile Legends','joki',false,95000,90000,88000,0,0,'available',3),
  ('joki','JOKI-GI-D30','Joki Daily Commission 30 Hari','Termasuk resin harian','Joki Genshin Impact','joki',false,165000,158000,155000,0,0,'available',4),
  ('joki','JOKI-PUBG-EP','Joki Push Rank ke Crown','Termasuk laporan statistik','Joki PUBG Mobile','joki',false,185000,175000,172000,0,0,'available',5),
  ('voucher','VGP10','Google Play IDR 10.000','Kode tampil di SN','Google Play','voucher',false,10600,10500,10450,0,0,'available',1),
  ('voucher','VGP25','Google Play IDR 25.000','Kode tampil di SN','Google Play','voucher',false,25900,25800,25750,0,0,'available',2),
  ('voucher','VGP50','Google Play IDR 50.000','Kode tampil di SN','Google Play','voucher',false,50900,50800,50750,0,0,'available',3),
  ('voucher','VGS33','Garena Shell 33','Kode tampil di SN','Garena','voucher',false,10800,10650,10600,0,0,'available',4),
  ('voucher','VST12','Steam Wallet IDR 12.000','Kode tampil di SN','Steam','voucher',false,13500,13300,13250,0,0,'available',5),
  ('voucher','VRZ50','Razer Gold IDR 50.000','Kode tampil di SN','Razer','voucher',false,51300,51100,51000,0,0,'empty',6),
  ('sosial-media','IGF-ID-1K','Instagram Followers Indonesia — Real','Non-drop, garansi 30 hari • Start 0-1 jam','Instagram','smm',false,14000,12500,11500,100,50000,'available',1),
  ('sosial-media','IGL-GLB-1K','Instagram Likes — Global','Isi cepat, tanpa garansi drop • Start 0-30 menit','Instagram','smm',false,4500,3800,3500,50,100000,'available',2),
  ('sosial-media','IGV-STR-1K','Instagram Story Views','Isi instan • Start 0-30 menit','Instagram','smm',false,2500,2000,1800,100,100000,'available',3),
  ('sosial-media','TTF-ID-1K','TikTok Followers Indonesia','Akun wajib publik, garansi 14 hari • Start 0-2 jam','TikTok','smm',false,18500,16500,15500,100,20000,'available',4),
  ('sosial-media','TTV-GLB-1K','TikTok Views — Global','Isi instan • Start 0-10 menit','TikTok','smm',false,1500,1200,1000,500,1000000,'available',5),
  ('sosial-media','TTM-GLB-1K','TikTok Likes — Global','Isi cepat • Start 0-30 menit','TikTok','smm',false,6500,5500,5000,50,50000,'available',6),
  ('sosial-media','YTV-ND-1K','YouTube Views — Non Drop','Retensi 60-90 detik • Start 1-6 jam','YouTube','smm',false,12500,11000,10500,1000,100000,'available',7),
  ('sosial-media','FBPL-GLB-1K','Facebook Page Likes','Akun page wajib publik • Start 1-3 jam','Facebook','smm',false,9500,8500,8000,100,50000,'available',8),
  ('pascabayar','BPJS1','BPJS Kesehatan Kelas 1','Cek tagihan via nomor kartu','BPJS','postpaid',false,2500,2500,2500,0,0,'available',1),
  ('pascabayar','BPJS2','BPJS Kesehatan Kelas 2','Cek tagihan via nomor kartu','BPJS','postpaid',false,2500,2500,2500,0,0,'available',2),
  ('pascabayar','PLNPSC','Listrik PLN Pascabayar','Cek tagihan via ID pelanggan','PLN','postpaid',false,2500,2500,2500,0,0,'available',3),
  ('pascabayar','PDAM','PDAM Kota Surabaya','Cek tagihan via nomor pelanggan','PDAM','postpaid',false,2500,2500,2500,0,0,'available',4),
  ('pascabayar','TELKOM','Telkom Speedy / Indihome','Cek tagihan via nomor telepon','Telkom','postpaid',false,2500,2500,2500,0,0,'available',5)
on conflict (code) do nothing;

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
