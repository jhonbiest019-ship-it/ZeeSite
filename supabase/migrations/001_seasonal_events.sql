-- ============================================================================
-- ZEEE SITE - SEASONAL EVENT MANAGEMENT DATABASE SCHEMA (SUPABASE / POSTGRES)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. EVENTS TABLE
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  banner_text text not null default '',
  start_date timestamptz null,
  end_date timestamptz null,
  auto_activate boolean not null default false,
  auto_deactivate boolean not null default false,
  priority integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_date_range_check check (
    end_date is null or start_date is null or end_date > start_date
  )
);

-- Allow multiple active events simultaneously
drop index if exists public.idx_events_single_active;

create index if not exists idx_events_slug on public.events (slug);
create index if not exists idx_events_schedule on public.events (auto_activate, start_date, end_date);

-- 2. BANNERS TABLE
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null default '',
  subtitle text not null default '',
  image_url text not null,
  button_text text not null default '',
  button_url text not null default '/',
  placement text not null default 'hero_slider',
  is_enabled boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_banners_event_order on public.banners (event_id, display_order);

-- 3. PROMOTIONAL POSTS TABLE
create table if not exists public.promotional_posts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null default '',
  description text not null default '',
  image_url text not null,
  button_text text not null default '',
  button_url text not null default '/',
  placement text not null default 'promo_grid',
  is_enabled boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_posts_event_order on public.promotional_posts (event_id, display_order);

-- 4. HIGHLIGHTS TABLE
create table if not exists public.highlights (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null default '',
  description text not null default '',
  image_url text not null,
  button_url text not null default '/',
  is_enabled boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_highlights_event_order on public.highlights (event_id, display_order);

-- 5. SITE SETTINGS TABLE (SINGLETON ROW id = 1)
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  active_event_id uuid null references public.events(id) on delete set null,
  scheduler_enabled boolean not null default true,
  timezone text not null default 'America/New_York',
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, active_event_id)
values (1, null)
on conflict (id) do nothing;

-- 6. ADMIN USERS ALLOWLIST
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

-- Helper function for RLS
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

-- Updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at before update on public.events
for each row execute function public.set_updated_at();

drop trigger if exists trg_banners_updated_at on public.banners;
create trigger trg_banners_updated_at before update on public.banners
for each row execute function public.set_updated_at();

drop trigger if exists trg_posts_updated_at on public.promotional_posts;
create trigger trg_posts_updated_at before update on public.promotional_posts
for each row execute function public.set_updated_at();

drop trigger if exists trg_highlights_updated_at on public.highlights;
create trigger trg_highlights_updated_at before update on public.highlights
for each row execute function public.set_updated_at();

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at before update on public.site_settings
for each row execute function public.set_updated_at();

-- Toggle a single event ON/OFF without affecting other active events
create or replace function public.toggle_seasonal_event(target_event_id uuid, new_state boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  first_active uuid;
begin
  if target_event_id is null then
    update public.events set is_active = false where is_active = true;
  else
    update public.events set is_active = new_state where id = target_event_id;
  end if;

  select id into first_active from public.events where is_active = true order by priority desc, updated_at desc limit 1;
  update public.site_settings
  set active_event_id = first_active,
      updated_at = now()
  where id = 1;
end;
$$;

-- Legacy helper kept for compatibility
create or replace function public.activate_seasonal_event(target_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if target_event_id is null then
    perform public.toggle_seasonal_event(null, false);
  else
    perform public.toggle_seasonal_event(target_event_id, true);
  end if;
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.events enable row level security;
alter table public.banners enable row level security;
alter table public.promotional_posts enable row level security;
alter table public.highlights enable row level security;
alter table public.site_settings enable row level security;
alter table public.admin_users enable row level security;

-- Public read access ONLY for active campaign
drop policy if exists "Public read active events" on public.events;
create policy "Public read active events" on public.events
for select to anon, authenticated
using (is_active = true);

drop policy if exists "Public read enabled banners of active event" on public.banners;
create policy "Public read enabled banners of active event" on public.banners
for select to anon, authenticated
using (
  is_enabled = true and exists (
    select 1 from public.events e where e.id = banners.event_id and e.is_active = true
  )
);

drop policy if exists "Public read enabled posts of active event" on public.promotional_posts;
create policy "Public read enabled posts of active event" on public.promotional_posts
for select to anon, authenticated
using (
  is_enabled = true and exists (
    select 1 from public.events e where e.id = promotional_posts.event_id and e.is_active = true
  )
);

drop policy if exists "Public read enabled highlights of active event" on public.highlights;
create policy "Public read enabled highlights of active event" on public.highlights
for select to anon, authenticated
using (
  is_enabled = true and exists (
    select 1 from public.events e where e.id = highlights.event_id and e.is_active = true
  )
);

drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings" on public.site_settings
for select to anon, authenticated
using (true);

-- Admin full access
drop policy if exists "Admin all events" on public.events;
create policy "Admin all events" on public.events for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin all banners" on public.banners;
create policy "Admin all banners" on public.banners for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin all posts" on public.promotional_posts;
create policy "Admin all posts" on public.promotional_posts for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin all highlights" on public.highlights;
create policy "Admin all highlights" on public.highlights for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin all site_settings" on public.site_settings;
create policy "Admin all site_settings" on public.site_settings for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin read own admin_users" on public.admin_users;
create policy "Admin read own admin_users" on public.admin_users for select to authenticated
using (user_id = auth.uid());

-- ============================================================================
-- STORAGE BUCKET & POLICIES
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('campaign-media', 'campaign-media', true)
on conflict (id) do nothing;

drop policy if exists "Public read campaign media" on storage.objects;
create policy "Public read campaign media" on storage.objects
for select to anon, authenticated
using (bucket_id = 'campaign-media');

drop policy if exists "Admin upload campaign media" on storage.objects;
create policy "Admin upload campaign media" on storage.objects
for insert to authenticated
with check (bucket_id = 'campaign-media' and public.is_admin());

drop policy if exists "Admin update campaign media" on storage.objects;
create policy "Admin update campaign media" on storage.objects
for update to authenticated
using (bucket_id = 'campaign-media' and public.is_admin());

drop policy if exists "Admin delete campaign media" on storage.objects;
create policy "Admin delete campaign media" on storage.objects
for delete to authenticated
using (bucket_id = 'campaign-media' and public.is_admin());

-- ============================================================================
-- REALTIME PUBLICATION
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.site_settings;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.events;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.banners;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.promotional_posts;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.highlights;
exception when duplicate_object then null;
end $$;

-- ============================================================================
-- INITIAL SEED EVENTS (ALL INACTIVE BY DEFAULT SO ORIGINAL SITE SHOWS)
-- ============================================================================
insert into public.events (name, slug, description, is_active) values
  ('Black Friday', 'black-friday', 'Black Friday deals, doorbusters, and flash savings across all departments.', false),
  ('Christmas', 'christmas', 'Christmas gifts, festive decor, toys, and holiday entertaining essentials.', false),
  ('New Year', 'new-year', 'New Year refresh, home organization, fitness, and January clearance.', false),
  ('Valentine''s Day', 'valentines-day', 'Valentine''s Day gifts, fragrances, chocolates, and romantic homeware.', false),
  ('Easter', 'easter', 'Easter treats, spring garden, family games, and seasonal decor.', false),
  ('Summer Sale', 'summer-sale', 'Summer outdoor living, garden furniture, BBQ, and travel deals.', false),
  ('Halloween', 'halloween', 'Halloween costumes, spooky decor, party supplies, and candy.', false),
  ('Cyber Monday', 'cyber-monday', 'Online tech, small appliances, and home electronics savings.', false),
  ('Independence Day', 'independence-day', '4th of July outdoor entertaining, patriotic decor, and summer specials.', false)
on conflict (slug) do nothing;
