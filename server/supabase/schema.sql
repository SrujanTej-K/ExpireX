-- ============================================================================
-- ExpireX - Smart Expiry & Warranty Management System
-- Supabase PostgreSQL Schema, RLS Policies, Triggers & Storage Configuration
-- Run this entire script in your Supabase Project -> SQL Editor
-- ============================================================================

-- 1. PROFILES TABLE
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  email_notifications boolean not null default true,
  in_app_notifications boolean not null default true,
  push_notifications boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Automatically create a profile row when a new user registers via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case
          when public.profiles.full_name = '' then excluded.full_name
          else public.profiles.full_name
        end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. ITEMS TABLE
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('grocery', 'medicine', 'electronics')),
  name text not null,
  brand_or_manufacturer text,
  batch_or_model_number text,
  serial_number text,
  manufacturing_date date,
  purchase_date date,
  expiry_date date,
  warranty_start_date date,
  warranty_end_date date,
  notes text,
  image_url text,
  document_url text,
  document_name text,
  created_at timestamptz not null default now()
);

create index if not exists idx_items_user_id on public.items(user_id);
create index if not exists idx_items_category on public.items(category);
create index if not exists idx_items_expiry_date on public.items(expiry_date);
create index if not exists idx_items_warranty_end_date on public.items(warranty_end_date);

alter table public.items enable row level security;

drop policy if exists "Users can view own items" on public.items;
create policy "Users can view own items"
  on public.items for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own items" on public.items;
create policy "Users can insert own items"
  on public.items for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own items" on public.items;
create policy "Users can update own items"
  on public.items for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own items" on public.items;
create policy "Users can delete own items"
  on public.items for delete
  using (auth.uid() = user_id);

-- 3. NOTIFICATIONS TABLE
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null check (type in ('14_day_warning', '7_day_warning', 'expired')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Prevent duplicate alerts for the same item & milestone
create unique index if not exists idx_notifications_unique_milestone
  on public.notifications(item_id, type);

create index if not exists idx_notifications_user_created
  on public.notifications(user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
  on public.notifications for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own notifications" on public.notifications;
create policy "Users can insert own notifications"
  on public.notifications for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own notifications" on public.notifications;
create policy "Users can delete own notifications"
  on public.notifications for delete
  using (auth.uid() = user_id);

-- Grant schema & table privileges to authenticated and service_role
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.profiles to authenticated, service_role;
grant all on table public.items to authenticated, service_role;
grant all on table public.notifications to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;

-- ============================================================================
-- 4. STORAGE BUCKET & RLS POLICIES (expirex-documents)
-- ============================================================================
-- Manual Dashboard Instructions (if needed):
--   1. Go to Supabase Dashboard -> Storage -> New Bucket
--   2. Name: expirex-documents
--   3. Keep "Public bucket" OFF (private bucket protected by RLS below)
--   4. The SQL below creates the bucket automatically if permissions allow.

insert into storage.buckets (id, name, public)
values ('expirex-documents', 'expirex-documents', false)
on conflict (id) do nothing;

-- Users store files under "<user_id>/<filename>"
drop policy if exists "Users can view own expirex documents" on storage.objects;
create policy "Users can view own expirex documents"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'expirex-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can upload own expirex documents" on storage.objects;
create policy "Users can upload own expirex documents"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'expirex-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can update own expirex documents" on storage.objects;
create policy "Users can update own expirex documents"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'expirex-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can delete own expirex documents" on storage.objects;
create policy "Users can delete own expirex documents"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'expirex-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- 5. ADMIN ROLE HELPER & ADMIN RLS POLICIES
-- ============================================================================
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
