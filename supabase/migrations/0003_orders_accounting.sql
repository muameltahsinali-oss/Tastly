-- Orders (cashier + QR), staff, inventory, recipes, expenses and finance reporting.
--
-- Security model:
--   * Owners read everything for their restaurant through RLS (owns_restaurant).
--   * Owners write ingredients / recipes / expenses / staff directly (RLS).
--   * Money and stock mutations (placing, paying, cancelling orders, purchases, stock
--     adjustments) go through SECURITY DEFINER functions that are callable ONLY by the
--     service role. The Next.js server authorizes the caller first (owner session or
--     signed cashier session) and then calls them. Prices are always recomputed from
--     the database inside place_order — never taken from the client.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.order_status as enum ('new', 'preparing', 'ready', 'completed', 'cancelled');
create type public.order_source as enum ('qr', 'pos');
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');
create type public.payment_method as enum ('cash', 'card', 'other');
create type public.stock_unit as enum ('kg', 'g', 'l', 'ml', 'piece');
create type public.stock_movement_type as enum ('purchase', 'sale', 'adjustment', 'waste', 'return');
create type public.expense_category as enum (
  'rent', 'salaries', 'utilities', 'supplies', 'marketing', 'maintenance', 'other'
);
alter type public.event_type add value if not exists 'order_placed';

-- ---------------------------------------------------------------------------
-- Restaurant settings
-- ---------------------------------------------------------------------------
alter table public.restaurants
  add column if not exists cashier_ordering boolean not null default false;

-- ---------------------------------------------------------------------------
-- Staff (cashiers). PINs are hashed server-side (scrypt); never stored in clear.
-- ---------------------------------------------------------------------------
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  role text not null default 'cashier' check (role in ('cashier')),
  pin_hash text not null,
  is_active boolean not null default true,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  constraint staff_id_restaurant_unique unique (id, restaurant_id)
);
create index staff_restaurant_idx on public.staff (restaurant_id);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  number integer not null,
  business_date date not null,
  source public.order_source not null,
  status public.order_status not null default 'new',
  table_label text check (char_length(table_label) <= 20),
  customer_note text check (char_length(customer_note) <= 500),
  currency char(3) not null,
  subtotal numeric(14, 3) not null default 0 check (subtotal >= 0),
  discount numeric(14, 3) not null default 0 check (discount >= 0),
  total numeric(14, 3) not null default 0 check (total >= 0),
  cost_total numeric(14, 3) not null default 0 check (cost_total >= 0),
  payment_status public.payment_status not null default 'unpaid',
  payment_method public.payment_method,
  paid_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text check (char_length(cancel_reason) <= 200),
  created_by_staff uuid references public.staff (id) on delete set null,
  public_token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_number_per_day unique (restaurant_id, business_date, number),
  constraint orders_id_restaurant_unique unique (id, restaurant_id)
);
create index orders_restaurant_created_idx on public.orders (restaurant_id, created_at desc);
create index orders_restaurant_status_idx on public.orders (restaurant_id, status);
create index orders_restaurant_paid_idx on public.orders (restaurant_id, paid_at);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  restaurant_id uuid not null,
  product_id uuid references public.products (id) on delete set null,
  name_ar text,
  name_en text,
  options jsonb not null default '[]'::jsonb,
  unit_price numeric(14, 3) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total numeric(14, 3) not null check (line_total >= 0),
  unit_cost numeric(14, 3) not null default 0 check (unit_cost >= 0),
  created_at timestamptz not null default now(),
  constraint order_items_order_same_tenant foreign key (order_id, restaurant_id)
    references public.orders (id, restaurant_id) on delete cascade
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_restaurant_product_idx on public.order_items (restaurant_id, product_id);

-- ---------------------------------------------------------------------------
-- Inventory & recipes
-- ---------------------------------------------------------------------------
create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name_ar text check (char_length(name_ar) <= 80),
  name_en text check (char_length(name_en) <= 80),
  unit public.stock_unit not null,
  cost_per_unit numeric(14, 4) not null default 0 check (cost_per_unit >= 0),
  stock_qty numeric(14, 3) not null default 0,
  low_stock_threshold numeric(14, 3) not null default 0 check (low_stock_threshold >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ingredients_name_required check (coalesce(name_ar, name_en) is not null),
  constraint ingredients_id_restaurant_unique unique (id, restaurant_id)
);
create index ingredients_restaurant_idx on public.ingredients (restaurant_id);
create trigger ingredients_updated_at before update on public.ingredients
  for each row execute function public.set_updated_at();

create table public.recipe_items (
  product_id uuid not null,
  ingredient_id uuid not null,
  restaurant_id uuid not null,
  quantity numeric(14, 4) not null check (quantity > 0),
  primary key (product_id, ingredient_id),
  constraint recipe_items_product_same_tenant foreign key (product_id, restaurant_id)
    references public.products (id, restaurant_id) on delete cascade,
  constraint recipe_items_ingredient_same_tenant foreign key (ingredient_id, restaurant_id)
    references public.ingredients (id, restaurant_id) on delete cascade
);
create index recipe_items_restaurant_idx on public.recipe_items (restaurant_id);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null,
  ingredient_id uuid not null,
  type public.stock_movement_type not null,
  quantity numeric(14, 3) not null,
  unit_cost numeric(14, 4) not null default 0,
  total_cost numeric(14, 3) not null default 0,
  order_id uuid references public.orders (id) on delete set null,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  constraint stock_movements_ingredient_same_tenant foreign key (ingredient_id, restaurant_id)
    references public.ingredients (id, restaurant_id) on delete cascade
);
create index stock_movements_restaurant_time_idx on public.stock_movements (restaurant_id, created_at desc);
create index stock_movements_ingredient_idx on public.stock_movements (ingredient_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Expenses
-- ---------------------------------------------------------------------------
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category public.expense_category not null,
  amount numeric(14, 3) not null check (amount > 0 and amount < 100000000000),
  note text check (char_length(note) <= 300),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index expenses_restaurant_date_idx on public.expenses (restaurant_id, spent_on desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.staff enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipe_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.expenses enable row level security;

create policy staff_owner_all on public.staff for all to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));
create policy orders_owner_select on public.orders for select to authenticated
  using (public.owns_restaurant(restaurant_id));
create policy order_items_owner_select on public.order_items for select to authenticated
  using (public.owns_restaurant(restaurant_id));
create policy ingredients_owner_all on public.ingredients for all to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));
create policy recipe_items_owner_all on public.recipe_items for all to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));
create policy stock_movements_owner_select on public.stock_movements for select to authenticated
  using (public.owns_restaurant(restaurant_id));
create policy expenses_owner_all on public.expenses for all to authenticated
  using (public.owns_restaurant(restaurant_id)) with check (public.owns_restaurant(restaurant_id));

-- Owners may not edit stock levels or costs directly: those change only through the
-- purchase / adjustment functions so every change has a stock movement behind it.
create or replace function public.protect_ingredient_stock() returns trigger
language plpgsql as $$
begin
  if auth.role() = 'authenticated' then
    if tg_op = 'INSERT' then
      -- Opening stock and cost are allowed on creation (recorded as an adjustment below).
      return new;
    end if;
    new.stock_qty := old.stock_qty;
    new.cost_per_unit := old.cost_per_unit;
  end if;
  return new;
end $$;
create trigger ingredients_protect_stock before insert or update on public.ingredients
  for each row execute function public.protect_ingredient_stock();

create or replace function public.log_opening_stock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.stock_qty <> 0 then
    insert into public.stock_movements (restaurant_id, ingredient_id, type, quantity, unit_cost, total_cost, note)
    values (new.restaurant_id, new.id, 'adjustment', new.stock_qty, new.cost_per_unit,
            round(new.stock_qty * new.cost_per_unit, 3), 'opening stock');
  end if;
  return new;
end $$;
create trigger ingredients_opening_stock after insert on public.ingredients
  for each row execute function public.log_opening_stock();

-- ---------------------------------------------------------------------------
-- Order functions (service role only)
-- ---------------------------------------------------------------------------

-- Items: [{ product_id, variant_id?, addon_ids?: uuid[], quantity }]
create or replace function public.place_order(
  p_restaurant_id uuid,
  p_source public.order_source,
  p_items jsonb,
  p_table text,
  p_note text,
  p_staff_id uuid,
  p_tz text default 'Asia/Baghdad'
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r record;
  it jsonb;
  prod record;
  opt record;
  v_order uuid;
  v_token uuid;
  v_number integer;
  v_date date := (now() at time zone p_tz)::date;
  v_qty integer;
  v_price numeric;
  v_opts jsonb;
  v_unit_cost numeric;
  v_sub numeric := 0;
  v_addon_ids uuid[];
begin
  select id, currency into r from public.restaurants where id = p_restaurant_id;
  if not found then
    raise exception 'restaurant_not_found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'invalid_items' using errcode = '22023';
  end if;

  -- Serialize order numbering per restaurant.
  perform pg_advisory_xact_lock(hashtextextended(p_restaurant_id::text, 7));
  select coalesce(max(number), 0) + 1 into v_number
    from public.orders where restaurant_id = p_restaurant_id and business_date = v_date;

  insert into public.orders (restaurant_id, number, business_date, source, table_label, customer_note, currency, created_by_staff)
  values (p_restaurant_id, v_number, v_date, p_source, nullif(trim(p_table), ''), nullif(trim(p_note), ''), r.currency, p_staff_id)
  returning id, public_token into v_order, v_token;

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'invalid_quantity' using errcode = '22023';
    end if;

    select * into prod from public.products
      where id = (it->>'product_id')::uuid and restaurant_id = p_restaurant_id;
    if not found then
      raise exception 'product_not_found' using errcode = 'P0002';
    end if;
    if not prod.is_available then
      raise exception 'product_unavailable' using errcode = 'P0001', detail = prod.id::text;
    end if;

    v_price := prod.price;
    v_opts := '[]'::jsonb;

    if nullif(it->>'variant_id', '') is not null then
      select * into opt from public.product_options
        where id = (it->>'variant_id')::uuid and product_id = prod.id and kind = 'variant';
      if not found then
        raise exception 'invalid_option' using errcode = '22023';
      end if;
      v_price := opt.price;
      v_opts := v_opts || jsonb_build_array(jsonb_build_object('kind', 'variant', 'name_ar', opt.name_ar, 'name_en', opt.name_en, 'price', opt.price));
    end if;

    v_addon_ids := coalesce(array(select jsonb_array_elements_text(coalesce(it->'addon_ids', '[]'::jsonb))::uuid), '{}');
    if cardinality(v_addon_ids) > 0 then
      if (select count(*) from public.product_options
            where id = any (v_addon_ids) and product_id = prod.id and kind = 'addon') <> cardinality(v_addon_ids) then
        raise exception 'invalid_option' using errcode = '22023';
      end if;
      for opt in select * from public.product_options
          where id = any (v_addon_ids) and product_id = prod.id and kind = 'addon' order by position loop
        v_price := v_price + opt.price;
        v_opts := v_opts || jsonb_build_array(jsonb_build_object('kind', 'addon', 'name_ar', opt.name_ar, 'name_en', opt.name_en, 'price', opt.price));
      end loop;
    end if;

    select coalesce(sum(ri.quantity * i.cost_per_unit), 0) into v_unit_cost
      from public.recipe_items ri join public.ingredients i on i.id = ri.ingredient_id
      where ri.product_id = prod.id;

    insert into public.order_items (order_id, restaurant_id, product_id, name_ar, name_en, options, unit_price, quantity, line_total, unit_cost)
    values (v_order, p_restaurant_id, prod.id, prod.name_ar, prod.name_en, v_opts, v_price, v_qty, v_price * v_qty, round(v_unit_cost, 3));

    v_sub := v_sub + v_price * v_qty;
  end loop;

  update public.orders set subtotal = v_sub, total = v_sub where id = v_order;
  return jsonb_build_object('id', v_order, 'number', v_number, 'token', v_token, 'total', v_sub, 'currency', r.currency);
end $$;

-- Marks an order paid, applies an optional discount, records cost of goods and
-- deducts recipe ingredients from stock — all in one transaction.
create or replace function public.pay_order(
  p_restaurant_id uuid,
  p_order_id uuid,
  p_method public.payment_method,
  p_discount numeric default 0
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o record;
  v_cost numeric;
begin
  select * into o from public.orders where id = p_order_id and restaurant_id = p_restaurant_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if o.status = 'cancelled' or o.payment_status <> 'unpaid' then
    raise exception 'order_not_payable' using errcode = 'P0001';
  end if;
  if p_discount < 0 or p_discount > o.subtotal then
    raise exception 'invalid_discount' using errcode = '22023';
  end if;

  select coalesce(sum(unit_cost * quantity), 0) into v_cost from public.order_items where order_id = o.id;

  -- Stock: one movement per ingredient used by this order.
  insert into public.stock_movements (restaurant_id, ingredient_id, type, quantity, unit_cost, total_cost, order_id, note)
  select p_restaurant_id, ri.ingredient_id, 'sale', -sum(ri.quantity * oi.quantity), i.cost_per_unit,
         round(sum(ri.quantity * oi.quantity) * i.cost_per_unit, 3), o.id, 'order #' || o.number
  from public.order_items oi
  join public.recipe_items ri on ri.product_id = oi.product_id
  join public.ingredients i on i.id = ri.ingredient_id
  where oi.order_id = o.id
  group by ri.ingredient_id, i.cost_per_unit;

  update public.ingredients i set stock_qty = i.stock_qty - u.used
  from (
    select ri.ingredient_id, sum(ri.quantity * oi.quantity) as used
    from public.order_items oi join public.recipe_items ri on ri.product_id = oi.product_id
    where oi.order_id = o.id group by ri.ingredient_id
  ) u
  where i.id = u.ingredient_id and i.restaurant_id = p_restaurant_id;

  update public.orders set
    payment_status = 'paid', payment_method = p_method, paid_at = now(),
    discount = p_discount, total = subtotal - p_discount, cost_total = round(v_cost, 3)
  where id = o.id;

  return jsonb_build_object('id', o.id, 'total', o.subtotal - p_discount);
end $$;

create or replace function public.set_order_status(
  p_restaurant_id uuid,
  p_order_id uuid,
  p_status public.order_status
) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if p_status = 'cancelled' then
    raise exception 'use_cancel_order' using errcode = '22023';
  end if;
  select * into o from public.orders where id = p_order_id and restaurant_id = p_restaurant_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if o.status in ('cancelled', 'completed') then
    raise exception 'order_closed' using errcode = 'P0001';
  end if;
  update public.orders set status = p_status,
    completed_at = case when p_status = 'completed' then now() else completed_at end
  where id = o.id;
end $$;

-- Cancels an order. A paid order is refunded and its ingredients returned to stock.
create or replace function public.cancel_order(
  p_restaurant_id uuid,
  p_order_id uuid,
  p_reason text
) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from public.orders where id = p_order_id and restaurant_id = p_restaurant_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if o.status = 'cancelled' then
    return;
  end if;
  if o.payment_status = 'paid' then
    insert into public.stock_movements (restaurant_id, ingredient_id, type, quantity, unit_cost, total_cost, order_id, note)
    select p_restaurant_id, sm.ingredient_id, 'return', -sm.quantity, sm.unit_cost, sm.total_cost, o.id, 'refund #' || o.number
    from public.stock_movements sm where sm.order_id = o.id and sm.type = 'sale';
    update public.ingredients i set stock_qty = i.stock_qty - sm.quantity
    from public.stock_movements sm
    where sm.order_id = o.id and sm.type = 'sale' and i.id = sm.ingredient_id;
  end if;
  update public.orders set status = 'cancelled', cancelled_at = now(),
    cancel_reason = nullif(trim(p_reason), ''),
    payment_status = case when payment_status = 'paid' then 'refunded'::public.payment_status else payment_status end
  where id = o.id;
end $$;

-- ---------------------------------------------------------------------------
-- Stock functions (service role only)
-- ---------------------------------------------------------------------------

-- Purchase: adds stock and updates the weighted-average unit cost.
create or replace function public.record_purchase(
  p_restaurant_id uuid,
  p_ingredient_id uuid,
  p_quantity numeric,
  p_total_cost numeric,
  p_note text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  i record;
  v_new_cost numeric;
begin
  if p_quantity <= 0 or p_total_cost < 0 then
    raise exception 'invalid_purchase' using errcode = '22023';
  end if;
  select * into i from public.ingredients where id = p_ingredient_id and restaurant_id = p_restaurant_id for update;
  if not found then
    raise exception 'ingredient_not_found' using errcode = 'P0002';
  end if;
  v_new_cost := case
    when i.stock_qty > 0 then (i.stock_qty * i.cost_per_unit + p_total_cost) / (i.stock_qty + p_quantity)
    else p_total_cost / p_quantity
  end;
  update public.ingredients set stock_qty = stock_qty + p_quantity, cost_per_unit = round(v_new_cost, 4)
    where id = i.id;
  insert into public.stock_movements (restaurant_id, ingredient_id, type, quantity, unit_cost, total_cost, note)
  values (p_restaurant_id, i.id, 'purchase', p_quantity, round(p_total_cost / p_quantity, 4), round(p_total_cost, 3), nullif(trim(p_note), ''));
  return jsonb_build_object('stock_qty', i.stock_qty + p_quantity, 'cost_per_unit', round(v_new_cost, 4));
end $$;

-- Adjustment (stock count) or waste. p_quantity is the signed change.
create or replace function public.adjust_stock(
  p_restaurant_id uuid,
  p_ingredient_id uuid,
  p_type public.stock_movement_type,
  p_quantity numeric,
  p_note text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i record;
begin
  if p_type not in ('adjustment', 'waste') or p_quantity = 0 then
    raise exception 'invalid_adjustment' using errcode = '22023';
  end if;
  if p_type = 'waste' and p_quantity > 0 then
    raise exception 'invalid_adjustment' using errcode = '22023';
  end if;
  select * into i from public.ingredients where id = p_ingredient_id and restaurant_id = p_restaurant_id for update;
  if not found then
    raise exception 'ingredient_not_found' using errcode = 'P0002';
  end if;
  update public.ingredients set stock_qty = stock_qty + p_quantity where id = i.id;
  insert into public.stock_movements (restaurant_id, ingredient_id, type, quantity, unit_cost, total_cost, note)
  values (p_restaurant_id, i.id, p_type, p_quantity, i.cost_per_unit, round(abs(p_quantity) * i.cost_per_unit, 3), nullif(trim(p_note), ''));
  return jsonb_build_object('stock_qty', i.stock_qty + p_quantity);
end $$;

revoke all on function public.place_order(uuid, public.order_source, jsonb, text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.pay_order(uuid, uuid, public.payment_method, numeric) from public, anon, authenticated;
revoke all on function public.set_order_status(uuid, uuid, public.order_status) from public, anon, authenticated;
revoke all on function public.cancel_order(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.record_purchase(uuid, uuid, numeric, numeric, text) from public, anon, authenticated;
revoke all on function public.adjust_stock(uuid, uuid, public.stock_movement_type, numeric, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Finance report (SECURITY INVOKER: RLS limits rows to the owner's restaurant)
-- Revenue = paid orders by paid_at. Profit = revenue − cost of goods − expenses.
-- ---------------------------------------------------------------------------
create or replace function public.finance_report(
  p_restaurant_id uuid, p_from timestamptz, p_to timestamptz, p_tz text default 'Asia/Baghdad'
) returns jsonb
language sql stable security invoker set search_path = public as $$
  with paid as (
    select * from public.orders
    where restaurant_id = p_restaurant_id and payment_status = 'paid'
      and paid_at >= p_from and paid_at < p_to
  ),
  exp as (
    select * from public.expenses
    where restaurant_id = p_restaurant_id
      and spent_on >= (p_from at time zone p_tz)::date and spent_on < (p_to at time zone p_tz)::date
  )
  select jsonb_build_object(
    'revenue', coalesce((select sum(total) from paid), 0),
    'gross_sales', coalesce((select sum(subtotal) from paid), 0),
    'discounts', coalesce((select sum(discount) from paid), 0),
    'cogs', coalesce((select sum(cost_total) from paid), 0),
    'orders', (select count(*) from paid),
    'expenses', coalesce((select sum(amount) from exp), 0),
    'expenses_by_category', coalesce((select jsonb_object_agg(category, s) from (select category, sum(amount) s from exp group by category) e), '{}'::jsonb),
    'payment_methods', coalesce((select jsonb_object_agg(payment_method, s) from (select payment_method, sum(total) s from paid group by payment_method) m), '{}'::jsonb),
    'sources', coalesce((select jsonb_object_agg(source, c) from (select source, count(*) c from paid group by source) s), '{}'::jsonb),
    'cancelled', (select count(*) from public.orders where restaurant_id = p_restaurant_id and status = 'cancelled' and cancelled_at >= p_from and cancelled_at < p_to),
    'by_day', coalesce((
      select jsonb_agg(d order by d->>'day') from (
        select jsonb_build_object(
          'day', to_char(date_trunc('day', paid_at at time zone p_tz), 'YYYY-MM-DD'),
          'revenue', sum(total), 'cogs', sum(cost_total), 'orders', count(*)
        ) d
        from paid group by date_trunc('day', paid_at at time zone p_tz)
      ) x), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object('product_id', product_id, 'name_ar', name_ar, 'name_en', name_en, 'quantity', q, 'revenue', rev, 'cost', cost) order by rev desc)
      from (
        select oi.product_id, max(oi.name_ar) name_ar, max(oi.name_en) name_en, sum(oi.quantity) q,
               sum(oi.line_total) rev, sum(oi.unit_cost * oi.quantity) cost
        from public.order_items oi join paid on paid.id = oi.order_id
        group by oi.product_id
      ) p), '[]'::jsonb)
  );
$$;
grant execute on function public.finance_report(uuid, timestamptz, timestamptz, text) to authenticated;
