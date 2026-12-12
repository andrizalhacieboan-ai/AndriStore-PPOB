-- ============================================================
-- MIGRASI: perbaikan peringatan Supabase Security Advisor
-- "View defined with the SECURITY DEFINER property"
-- ------------------------------------------------------------
-- Jalankan SEKALI di Supabase Dashboard → SQL Editor.
-- Aman untuk data: tidak ada tabel/kolom yang diubah atau dihapus,
-- hanya view/fungsi agregat yang dibuat ulang.
--
-- Perubahan:
-- 1. v_leaderboard_daily & v_leaderboard_monthly (view security definer)
--    → diganti FUNGSI get_leaderboard_daily()/get_leaderboard_monthly()
--      (security definer, hanya data agregat: nama, jumlah trx, omzet)
-- 2. v_admin_stats → dibuat ulang dengan security_invoker = true
--    (baris mengikuti RLS pemanggil: admin = statistik global,
--     pengguna biasa = 0 baris karena is_admin() false)
-- ============================================================

-- 1. Hapus kedua view leaderboard (digantikan fungsi RPC)
drop view if exists public.v_leaderboard_daily;
drop view if exists public.v_leaderboard_monthly;

-- 2. Fungsi papan peringkat (security definer + search_path terkunci)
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

-- 3. v_admin_stats: security_invoker (tidak lagi di-flag Advisor)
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

-- Selesai. Peringatan di Security Advisor untuk ketiga view hilang
-- setelah skrip ini dijalankan (browser perlu refresh agar cache advisor diperbarui).
