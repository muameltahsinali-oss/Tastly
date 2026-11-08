-- Atomic menu operations. All functions are SECURITY INVOKER: they run as the calling
-- user, so Row-Level Security enforces tenant ownership on every statement.

-- Save a product and replace its options in one transaction.
create or replace function public.save_product(
  p_restaurant_id uuid,
  p_product_id uuid,   -- null to create
  p_data jsonb,
  p_options jsonb      -- array of {kind,name_ar,name_en,price}
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
  v_category uuid := nullif(p_data->>'category_id', '')::uuid;
  v_position integer;
begin
  if p_product_id is null then
    select coalesce(max(position) + 1, 0) into v_position
      from public.products
      where restaurant_id = p_restaurant_id and category_id is not distinct from v_category;
    insert into public.products (
      restaurant_id, category_id, name_ar, name_en, description_ar, description_en,
      price, currency, is_available, is_featured, tags, position
    ) values (
      p_restaurant_id, v_category, p_data->>'name_ar', p_data->>'name_en',
      p_data->>'description_ar', p_data->>'description_en',
      (p_data->>'price')::numeric, nullif(p_data->>'currency', ''),
      coalesce((p_data->>'is_available')::boolean, true),
      coalesce((p_data->>'is_featured')::boolean, false),
      coalesce(array(select jsonb_array_elements_text(p_data->'tags')), '{}'),
      v_position
    ) returning id into v_id;
  else
    update public.products set
      category_id = v_category,
      name_ar = p_data->>'name_ar',
      name_en = p_data->>'name_en',
      description_ar = p_data->>'description_ar',
      description_en = p_data->>'description_en',
      price = (p_data->>'price')::numeric,
      currency = nullif(p_data->>'currency', ''),
      is_available = coalesce((p_data->>'is_available')::boolean, true),
      is_featured = coalesce((p_data->>'is_featured')::boolean, false),
      tags = coalesce(array(select jsonb_array_elements_text(p_data->'tags')), '{}')
    where id = p_product_id and restaurant_id = p_restaurant_id
    returning id into v_id;
    if v_id is null then
      raise exception 'product not found' using errcode = 'P0002';
    end if;
    delete from public.product_options where product_id = v_id;
  end if;

  insert into public.product_options (restaurant_id, product_id, kind, name_ar, name_en, price, position)
  select p_restaurant_id, v_id, (o->>'kind')::public.option_kind, o->>'name_ar', o->>'name_en',
         (o->>'price')::numeric, (ord - 1)::integer
  from jsonb_array_elements(coalesce(p_options, '[]'::jsonb)) with ordinality as t(o, ord);

  return v_id;
end $$;

-- Reorder categories: positions follow the array order.
create or replace function public.reorder_categories(p_restaurant_id uuid, p_ids uuid[])
returns void language sql security invoker set search_path = public as $$
  update public.categories c set position = t.ord - 1
  from unnest(p_ids) with ordinality as t(id, ord)
  where c.id = t.id and c.restaurant_id = p_restaurant_id;
$$;

-- Reorder products inside a category (also used to move products between categories).
create or replace function public.reorder_products(p_restaurant_id uuid, p_category_id uuid, p_ids uuid[])
returns void language sql security invoker set search_path = public as $$
  update public.products p set position = t.ord - 1, category_id = p_category_id
  from unnest(p_ids) with ordinality as t(id, ord)
  where p.id = t.id and p.restaurant_id = p_restaurant_id;
$$;

-- Delete a category, either keeping its products (moved to uncategorized) or deleting them.
create or replace function public.delete_category(p_restaurant_id uuid, p_category_id uuid, p_delete_products boolean)
returns integer language plpgsql security invoker set search_path = public as $$
declare n integer;
begin
  if p_delete_products then
    delete from public.products where restaurant_id = p_restaurant_id and category_id = p_category_id;
  else
    update public.products set category_id = null
      where restaurant_id = p_restaurant_id and category_id = p_category_id;
  end if;
  get diagnostics n = row_count;
  delete from public.categories where id = p_category_id and restaurant_id = p_restaurant_id;
  if not found then
    raise exception 'category not found' using errcode = 'P0002';
  end if;
  return n;
end $$;

-- Bulk import (AI voice/image review, CSV). Items:
-- { category_id?: uuid, category_key?: text, name_ar, name_en, description_ar, description_en,
--   price, is_available?, is_featured?, tags?: text[], options?: [...] }
-- New categories: [{ key, name_ar, name_en }]. Everything happens in one transaction.
create or replace function public.import_products(p_restaurant_id uuid, p_new_categories jsonb, p_items jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  cat jsonb;
  item jsonb;
  cat_map jsonb := '{}'::jsonb;
  v_cat uuid;
  v_pos integer;
  v_id uuid;
  created_categories integer := 0;
  created_products integer := 0;
begin
  select coalesce(max(position) + 1, 0) into v_pos from public.categories where restaurant_id = p_restaurant_id;
  for cat in select * from jsonb_array_elements(coalesce(p_new_categories, '[]'::jsonb)) loop
    insert into public.categories (restaurant_id, name_ar, name_en, position)
    values (p_restaurant_id, cat->>'name_ar', cat->>'name_en', v_pos)
    returning id into v_cat;
    v_pos := v_pos + 1;
    cat_map := cat_map || jsonb_build_object(cat->>'key', v_cat);
    created_categories := created_categories + 1;
  end loop;

  for item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_cat := coalesce(nullif(item->>'category_id', '')::uuid, nullif(cat_map->>(item->>'category_key'), '')::uuid);
    v_id := public.save_product(p_restaurant_id, null, item || jsonb_build_object('category_id', v_cat), item->'options');
    created_products := created_products + 1;
  end loop;

  return jsonb_build_object('categories', created_categories, 'products', created_products);
end $$;

grant execute on function public.save_product(uuid, uuid, jsonb, jsonb) to authenticated;
grant execute on function public.reorder_categories(uuid, uuid[]) to authenticated;
grant execute on function public.reorder_products(uuid, uuid, uuid[]) to authenticated;
grant execute on function public.delete_category(uuid, uuid, boolean) to authenticated;
grant execute on function public.import_products(uuid, jsonb, jsonb) to authenticated;
revoke execute on function public.save_product(uuid, uuid, jsonb, jsonb) from anon;
revoke execute on function public.reorder_categories(uuid, uuid[]) from anon;
revoke execute on function public.reorder_products(uuid, uuid, uuid[]) from anon;
revoke execute on function public.delete_category(uuid, uuid, boolean) from anon;
revoke execute on function public.import_products(uuid, jsonb, jsonb) from anon;
