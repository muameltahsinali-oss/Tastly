-- Tastly initial schema
-- Multi-tenant digital menu SaaS. Every tenant-owned row carries restaurant_id and is
-- protected by Row-Level Security that checks the restaurant's owner_id = auth.uid().
-- Public (anonymous) reads are NOT granted through RLS; the public menu is served by the
-- Next.js server with an explicit column allow-list (see src/server/menu/public.ts).

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.business_type as enum (
  'restaurant', 'cafe', 'bakery', 'dessert_shop', 'fast_food', 'fine_dining', 'other'
);
create type public.menu_template as enum ('editorial', 'vibrant', 'luxury', 'heritage');
create type public.plan_tier as enum ('free', 'pro', 'business');
create type public.option_kind as enum ('variant', 'addon');
create type public.event_type as enum (
  'menu_view', 'category_view', 'product_view', 'search',
  'language_switch', 'share', 'whatsapp_order'
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Restaurants (tenant root). v1: one restaurant per account.
-- ---------------------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  slug citext not null unique
    check (slug ~ '^[a-z0-9]([a-z0-9-]{1,46}[a-z0-9])$'),
  name_ar text check (char_length(name_ar) <= 120),
  name_en text check (char_length(name_en) <= 120),
  business_type public.business_type not null default 'restaurant',
  description_ar text check (char_length(description_ar) <= 600),
  description_en text check (char_length(description_en) <= 600),
  phone text check (char_length(phone) <= 32),
  whatsapp text check (whatsapp ~ '^[0-9]{8,15}$'),
  address text check (char_length(address) <= 240),
  maps_url text check (maps_url ~ '^https://'),
  instagram text check (char_length(instagram) <= 60),
  logo_path text,
  cover_path text,
  default_locale text not null default 'ar' check (default_locale in ('ar', 'en')),
  locales text[] not null default '{ar,en}'
    check (locales <@ array['ar', 'en']::text[] and cardinality(locales) >= 1),
  currency char(3) not null default 'IQD' check (currency ~ '^[A-Z]{3}$'),
  template public.menu_template not null default 'editorial',
  theme jsonb not null default '{}'::jsonb check (jsonb_typeof(theme) = 'object'),
  whatsapp_ordering boolean not null default false,
  is_published boolean not null default false,
  published_at timestamptz,
  onboarding_step smallint not null default 1 check (onboarding_step between 1 and 5),
  onboarding_completed_at timestamptz,
  plan public.plan_tier not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint restaurants_name_required check (coalesce(name_ar, name_en) is not null),
  constraint restaurants_default_locale_enabled check (default_locale = any (locales))
);
create trigger restaurants_updated_at before update on public.restaurants
  for each row execute function public.set_updated_at();

-- Returns true when the current user owns the restaurant. SECURITY DEFINER avoids RLS
-- recursion and is cheap thanks to the unique index on (id).
create or replace function public.owns_restaurant(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.restaurants r where r.id = rid and r.owner_id = auth.uid());
$$;
revoke all on function public.owns_restaurant(uuid) from public;
grant execute on function public.owns_restaurant(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name_ar text check (char_length(name_ar) <= 80),
  name_en text check (char_length(name_en) <= 80),
  description_ar text check (char_length(description_ar) <= 300),
  description_en text check (char_length(description_en) <= 300),
  image_path text,
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_required check (coalesce(name_ar, name_en) is not null),
  constraint categories_id_restaurant_unique unique (id, restaurant_id)
);
create index categories_restaurant_position_idx on public.categories (restaurant_id, position);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category_id uuid,
  name_ar text check (char_length(name_ar) <= 120),
  name_en text check (char_length(name_en) <= 120),
  description_ar text check (char_length(description_ar) <= 1000),
  description_en text check (char_length(description_en) <= 1000),
  price numeric(14, 3) not null check (price >= 0 and price < 100000000000),
  currency char(3) check (currency ~ '^[A-Z]{3}$'),
  image_path text,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_name_required check (coalesce(name_ar, name_en) is not null),
  constraint products_id_restaurant_unique unique (id, restaurant_id),
  -- A product's category must belong to the same restaurant. Deleting a category
  -- moves its products to "uncategorized" instead of deleting them.
  constraint products_category_same_tenant foreign key (category_id, restaurant_id)
    references public.categories (id, restaurant_id) on delete set null (category_id)
);
create index products_restaurant_category_position_idx
  on public.products (restaurant_id, category_id, position);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Product options: sizes/variants (absolute price) and add-ons (extra price)
-- ---------------------------------------------------------------------------
create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  product_id uuid not null,
  kind public.option_kind not null,
  name_ar text check (char_length(name_ar) <= 80),
  name_en text check (char_length(name_en) <= 80),
  price numeric(14, 3) not null check (price >= 0 and price < 100000000000),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  constraint product_options_name_required check (coalesce(name_ar, name_en) is not null),
  constraint product_options_product_same_tenant foreign key (product_id, restaurant_id)
    references public.products (id, restaurant_id) on delete cascade
);
create index product_options_product_idx on public.product_options (product_id, kind, position);
create index product_options_restaurant_idx on public.product_options (restaurant_id);

-- ---------------------------------------------------------------------------
-- Analytics events (privacy-conscious: random visitor/session ids, no IPs, no UA strings)
-- Inserted only by the server (service role) after validation + rate limiting.
-- ---------------------------------------------------------------------------
create table public.analytics_events (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  type public.event_type not null,
  product_id uuid references public.products (id) on delete set null,
  category_id uuid references public.categories (id) on delete set null,
  visitor_id uuid not null,
  session_id uuid not null,
  source text not null default 'direct' check (source in ('qr', 'direct', 'share', 'referral')),
  locale text check (locale in ('ar', 'en')),
  device text check (device in ('mobile', 'tablet', 'desktop')),
  query text check (char_length(query) <= 100),
  created_at timestamptz not null default now()
);
create index analytics_events_restaurant_time_idx
  on public.analytics_events (restaurant_id, created_at desc);
create index analytics_events_restaurant_type_time_idx
  on public.analytics_events (restaurant_id, type, created_at desc);

-- ---------------------------------------------------------------------------
-- AI usage log (quotas, cost awareness). No prompt/response bodies are stored.
-- ---------------------------------------------------------------------------
create table public.ai_usage (
  id bigint generated always as identity primary key,
  restaurant_id uuid references public.restaurants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  feature text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  latency_ms integer not null default 0,
  success boolean not null,
  error_code text,
  created_at timestamptz not null default now()
);
create index ai_usage_user_time_idx on public.ai_usage (user_id, created_at desc);
create index ai_usage_restaurant_time_idx on public.ai_usage (restaurant_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Saved AI insight reports (grounded in the metrics snapshot stored alongside)
-- ---------------------------------------------------------------------------
create table public.ai_insight_reports (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  period_from timestamptz not null,
  period_to timestamptz not null,
  locale text not null check (locale in ('ar', 'en')),
  metrics jsonb not null,
  report jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);
create index ai_insight_reports_restaurant_idx
  on public.ai_insight_reports (restaurant_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Fixed-window rate limiter (server-only)
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.rate_limits as rl (key, window_start, hits)
  values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = rl.hits + 1
  returning hits into n;
  -- opportunistic cleanup of old windows
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return n <= p_max;
end $$;
revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Analytics report (SECURITY INVOKER: RLS restricts rows to the caller's restaurant)
-- ---------------------------------------------------------------------------
create or replace function public.analytics_report(
  p_restaurant_id uuid, p_from timestamptz, p_to timestamptz, p_tz text default 'Asia/Baghdad'
) returns jsonb
language sql stable security invoker set search_path = public as $$
  with ev as (
    select * from public.analytics_events
    where restaurant_id = p_restaurant_id and created_at >= p_from and created_at < p_to
  ),
  sessions as (
    select session_id,
           bool_or(type in ('product_view', 'category_view', 'search', 'whatsapp_order')) as engaged
    from ev group by session_id
  )
  select jsonb_build_object(
    'totals', coalesce((select jsonb_object_agg(type, c) from (select type, count(*) c from ev group by type) t), '{}'::jsonb),
    'unique_visitors', (select count(distinct visitor_id) from ev),
    'sessions', (select count(*) from sessions),
    'engaged_sessions', (select count(*) from sessions where engaged),
    'by_day', coalesce((
      select jsonb_agg(d order by d->>'day') from (
        select jsonb_build_object(
          'day', to_char(date_trunc('day', created_at at time zone p_tz), 'YYYY-MM-DD'),
          'menu_views', count(*) filter (where type = 'menu_view'),
          'product_views', count(*) filter (where type = 'product_view'),
          'visitors', count(distinct visitor_id)
        ) d
        from ev group by date_trunc('day', created_at at time zone p_tz)
      ) x), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object('id', product_id, 'views', c, 'viewers', v))
      from (select product_id, count(*) c, count(distinct visitor_id) v from ev
            where type = 'product_view' and product_id is not null group by product_id) p), '[]'::jsonb),
    'whatsapp_orders_by_product', coalesce((
      select jsonb_agg(jsonb_build_object('id', product_id, 'count', c))
      from (select product_id, count(*) c from ev
            where type = 'whatsapp_order' and product_id is not null group by product_id) p), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', category_id, 'views', c))
      from (select category_id, count(*) c from ev
            where type = 'category_view' and category_id is not null group by category_id) p), '[]'::jsonb),
    'searches', coalesce((
      select jsonb_agg(jsonb_build_object('query', q, 'count', c) order by c desc)
      from (select lower(trim(query)) q, count(*) c from ev
            where type = 'search' and query is not null and trim(query) <> ''
            group by lower(trim(query)) order by count(*) desc limit 20) s), '[]'::jsonb),
    'sources', coalesce((
      select jsonb_object_agg(source, c)
      from (select source, count(*) c from ev where type = 'menu_view' group by source) s), '{}'::jsonb),
    'locales', coalesce((
      select jsonb_object_agg(locale, c)
      from (select locale, count(*) c from ev where type = 'menu_view' and locale is not null group by locale) s), '{}'::jsonb),
    'devices', coalesce((
      select jsonb_object_agg(device, c)
      from (select device, count(*) c from ev where type = 'menu_view' and device is not null group by device) s), '{}'::jsonb)
  );
$$;
grant execute on function public.analytics_report(uuid, timestamptz, timestamptz, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------
alter table public.restaurants enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_options enable row level security;
alter table public.analytics_events enable row level security;
alter table public.ai_usage enable row level security;
alter table public.ai_insight_reports enable row level security;
alter table public.rate_limits enable row level security;

-- restaurants: owner full access (plan is changed only by service role, see trigger below)
create policy restaurants_owner_select on public.restaurants for select to authenticated
  using (owner_id = auth.uid());
create policy restaurants_owner_insert on public.restaurants for insert to authenticated
  with check (owner_id = auth.uid());
create policy restaurants_owner_update on public.restaurants for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy restaurants_owner_delete on public.restaurants for delete to authenticated
  using (owner_id = auth.uid());

-- Owners cannot upgrade their own plan or reassign ownership.
create or replace function public.protect_restaurant_columns() returns trigger
language plpgsql as $$
begin
  if auth.role() = 'authenticated' then
    if tg_op = 'INSERT' then
      new.plan := 'free';
    else
      new.plan := old.plan;
      new.owner_id := old.owner_id;
    end if;
  end if;
  return new;
end $$;
create trigger restaurants_protect_columns before insert or update on public.restaurants
  for each row execute function public.protect_restaurant_columns();

-- tenant child tables
create policy categories_owner_all on public.categories for all to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));
create policy products_owner_all on public.products for all to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));
create policy product_options_owner_all on public.product_options for all to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));

-- read-only for owners; written by the server
create policy analytics_owner_select on public.analytics_events for select to authenticated
  using (public.owns_restaurant(restaurant_id));
create policy ai_usage_owner_select on public.ai_usage for select to authenticated
  using (user_id = auth.uid());
create policy insights_owner_select on public.ai_insight_reports for select to authenticated
  using (public.owns_restaurant(restaurant_id));
-- rate_limits: no policies -> no access except service role

-- ---------------------------------------------------------------------------
-- Storage: public-read bucket for menu media. Objects live under "<restaurant_id>/...".
-- Uploads go through the Next.js server (validated + re-encoded) using the user's session.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-media', 'menu-media', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy menu_media_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-media' and public.owns_restaurant(((storage.foldername(name))[1])::uuid));
create policy menu_media_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'menu-media' and public.owns_restaurant(((storage.foldername(name))[1])::uuid));
create policy menu_media_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'menu-media' and public.owns_restaurant(((storage.foldername(name))[1])::uuid));
create policy menu_media_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'menu-media' and public.owns_restaurant(((storage.foldername(name))[1])::uuid));
