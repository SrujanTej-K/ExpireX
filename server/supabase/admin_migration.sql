-- ============================================================================
-- ExpireX - Admin Role & RLS Migration Script
-- Run this standalone SQL script in your Supabase SQL Editor
-- (Safe to run on an existing database without recreating tables)
-- ============================================================================

-- 1. Add 'role' column to public.profiles
alter table public.profiles
  add column if not exists role text not null default 'user'
  check (role in ('user', 'admin'));

-- 2. Security-definer helper to check admin role without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

grant execute on function public.is_admin() to authenticated, service_role;

-- 3. Admin RLS Policies for profiles, items, notifications & storage
drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles for select
  using (public.is_admin());

drop policy if exists "Admins can update all profiles" on public.profiles;
create policy "Admins can update all profiles"
  on public.profiles for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can view all items" on public.items;
create policy "Admins can view all items"
  on public.items for select
  using (public.is_admin());

drop policy if exists "Admins can delete all items" on public.items;
create policy "Admins can delete all items"
  on public.items for delete
  using (public.is_admin());

drop policy if exists "Admins can view all notifications" on public.notifications;
create policy "Admins can view all notifications"
  on public.notifications for select
  using (public.is_admin());

drop policy if exists "Admins can view all expirex documents" on storage.objects;
create policy "Admins can view all expirex documents"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'expirex-documents'
    and public.is_admin()
  );

-- ============================================================================
-- 4. PROMOTE YOUR ACCOUNT TO ADMIN
-- Replace 'your-email@example.com' with your registered ExpireX email and run:
-- ============================================================================
-- update public.profiles
-- set role = 'admin'
-- where lower(email) = lower('your-email@example.com');
