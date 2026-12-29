-- SnapKino admin upgrade. Run setup-database.sql first. Safe to run more than once.
begin;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer','admin','manager','packer'));

create or replace function public.staff_role()
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.is_admin() then 'admin'
    else (select p.role from public.profiles p where p.id = auth.uid() and p.role in ('manager','packer'))
  end;
$$;
revoke all on function public.staff_role() from public, anon;
grant execute on function public.staff_role() to authenticated, service_role;

create table if not exists public.blocked_phones (
  phone text primary key check (phone ~ '^01[3-9][0-9]{8}$'),
  reason text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_email text,
  action text not null,
  entity text not null,
  ref text not null default '',
  details text not null default ''
);
alter table public.blocked_phones enable row level security;
alter table public.activity_log enable row level security;
grant select, insert, update, delete on public.blocked_phones to authenticated, service_role;
grant select on public.activity_log to authenticated, service_role;

drop policy if exists blocked_staff on public.blocked_phones;
create policy blocked_staff on public.blocked_phones for all to authenticated
  using (public.staff_role() in ('admin','manager')) with check (public.staff_role() in ('admin','manager'));
drop policy if exists log_admin on public.activity_log;
create policy log_admin on public.activity_log for select to authenticated using (public.is_admin());

-- Staff access to orders
drop policy if exists orders_staff_select on public.orders;
create policy orders_staff_select on public.orders for select to authenticated using (public.staff_role() is not null);
drop policy if exists orders_staff_update on public.orders;
create policy orders_staff_update on public.orders for update to authenticated
  using (public.staff_role() is not null) with check (public.staff_role() is not null);
drop policy if exists items_staff_select on public.order_items;
create policy items_staff_select on public.order_items for select to authenticated using (public.staff_role() is not null);

-- Manager access to catalog
do $$
declare t text;
begin
  foreach t in array array['products','product_variants','lookbook_items'] loop
    execute format('drop policy if exists %I on public.%I', t || '_manager', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (public.staff_role() = 'manager') with check (public.staff_role() = 'manager')$p$, t || '_manager', t);
  end loop;
end $$;
drop policy if exists "snapkino manager insert" on storage.objects;
create policy "snapkino manager insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('store-assets','product-images') and public.staff_role() = 'manager');

-- Order safety rules (stock bug fix + packer limits + blocklist)
create or replace function public.guard_order()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.payment_method = 'cod' and exists (select 1 from public.blocked_phones b where b.phone = new.phone) then
      raise exception 'PHONE_BLOCKED' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled order cannot be reopened. Create a new order instead.';
  end if;
  if new.status = 'cancelled' and not new.stock_restored then
    raise exception 'Cancel through the Cancel action so that stock is returned.';
  end if;
  if public.staff_role() = 'packer' then
    if (to_jsonb(new) - array['status','courier_name','courier_tracking_id','tracking_note','updated_at'])
       <> (to_jsonb(old) - array['status','courier_name','courier_tracking_id','tracking_note','updated_at'])
       or (new.status <> old.status and new.status not in ('packed','shipped')) then
      raise exception 'Packers can only mark orders Packed or Shipped and add courier details.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists orders_guard on public.orders;
create trigger orders_guard before insert or update on public.orders for each row execute function public.guard_order();

create or replace function public.cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_order record;
begin
  if coalesce(public.staff_role(), '') not in ('admin','manager') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select id, stock_restored into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if not v_order.stock_restored then
    update public.product_variants v set stock = v.stock + oi.quantity
      from public.order_items oi
      where oi.order_id = p_order_id and oi.product_id = v.product_id and oi.size = v.size;
  end if;
  update public.orders set status = 'cancelled', stock_restored = true, updated_at = now() where id = p_order_id;
end $$;

-- Activity log (only signed-in staff changes)
create or replace function public.log_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  d text := '';
begin
  if auth.uid() is null then return null; end if;
  if tg_op = 'UPDATE' then
    select coalesce(string_agg(k || case when k in ('status','payment_status','role','price','stock','fee')
             then ': ' || coalesce(o ->> k, '-') || ' → ' || coalesce(n ->> k, '-') else '' end, ', '), '')
      into d from jsonb_object_keys(n) k where n -> k is distinct from o -> k and k <> 'updated_at';
    if d = '' then return null; end if;
  end if;
  insert into public.activity_log (actor_email, action, entity, ref, details)
  values ((select email from auth.users where id = auth.uid()), lower(tg_op), tg_table_name,
    coalesce(r ->> 'order_number', r ->> 'name', r ->> 'title', r ->> 'code', r ->> 'email', r ->> 'phone',
             r ->> 'size', r ->> 'id', ''), d);
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['orders','products','product_variants','lookbook_items','payment_methods','shipping_zones','coupons','store_settings','profiles','blocked_phones'] loop
    execute format('drop trigger if exists activity on public.%I', t);
    execute format('create trigger activity after insert or update or delete on public.%I for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- Totals are computed in the database so row limits cannot skew them.
create or replace function public.sales_report()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Dhaka')::date;
  result jsonb;
begin
  if coalesce(public.staff_role(), '') not in ('admin','manager') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  with o as (
    select id, total, status, payment_status, (created_at at time zone 'Asia/Dhaka')::date as day from public.orders
  ), live as (select * from o where status <> 'cancelled')
  select jsonb_build_object(
    'periods', (select jsonb_agg(jsonb_build_object('label', p.label,
        'orders', (select count(*) from live where day > today - p.days),
        'sales', (select coalesce(sum(total),0) from live where day > today - p.days),
        'cancelled', (select count(*) from o where status = 'cancelled' and day > today - p.days)) order by p.days)
      from (values ('Today',1),('Last 7 days',7),('Last 30 days',30)) p(label, days)),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
        'sales', (select coalesce(sum(total),0) from live where day = d::date),
        'orders', (select count(*) from live where day = d::date)) order by d desc)
      from generate_series(today - 13, today, interval '1 day') d),
    'best', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select i.product_name as name, sum(i.quantity) as qty, sum(i.line_total) as sales
        from public.order_items i join live on live.id = i.order_id
        where live.day > today - 30
        group by i.product_name order by qty desc limit 10) x),
    'pending_trx', (select count(*) from live where payment_status = 'pending_verification'),
    'to_ship', (select count(*) from live where status in ('payment_verified','packed')),
    'revenue', (select coalesce(sum(total),0) from live where status = 'delivered')
  ) into result;
  return result;
end $$;

create or replace function public.order_summary()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.staff_role() is null then null else jsonb_build_object(
    'pending_trx', count(*) filter (where payment_status = 'pending_verification' and status <> 'cancelled'),
    'to_ship', count(*) filter (where status in ('payment_verified','packed')),
    'revenue', case when public.staff_role() = 'packer' then null
               else coalesce(sum(total) filter (where status = 'delivered'), 0) end
  ) end from public.orders;
$$;

create or replace function public.customer_list(p_search text default '')
returns table (phone text, name text, district text, orders bigint, delivered bigint, cancelled bigint, spent numeric, last_order timestamptz, blocked boolean)
language sql stable security definer set search_path = '' as $$
  select o.phone,
    (array_agg(o.customer_name order by o.created_at desc))[1],
    (array_agg(o.district order by o.created_at desc))[1],
    count(*),
    count(*) filter (where o.status = 'delivered'),
    count(*) filter (where o.status = 'cancelled'),
    coalesce(sum(o.total) filter (where o.status = 'delivered'), 0),
    max(o.created_at),
    exists (select 1 from public.blocked_phones b where b.phone = o.phone)
  from public.orders o
  where coalesce(public.staff_role(), '') in ('admin','manager')
    and (p_search = '' or o.phone like '%' || p_search || '%' or o.customer_name ilike '%' || p_search || '%')
  group by o.phone
  order by max(o.created_at) desc
  limit 200;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.sales_report()','public.order_summary()','public.customer_list(text)'] loop
    execute 'revoke all on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated, service_role';
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Fixes: delivery zone check, price-change check, delivered-order cancel,
-- coupon usage on cancel, rejected payments, coupon expiry time.
-- Safe to run more than once. Re-run this after re-running schema.sql.

create or replace function public.place_order(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_items jsonb := payload -> 'items';
  v_item jsonb;
  v_product record;
  v_variant record;
  v_qty int;
  v_subtotal numeric(10,2) := 0;
  v_discount numeric(10,2) := 0;
  v_shipping numeric(10,2) := 0;
  v_threshold numeric(10,2);
  v_zone record;
  v_method record;
  v_coupon record;
  v_coupon_code text := nullif(upper(trim(coalesce(payload ->> 'coupon_code', ''))), '');
  v_trx text := nullif(upper(trim(coalesce(payload ->> 'trx_id', ''))), '');
  v_payment_status text;
  v_order_id uuid;
  v_order_number text;
  v_access uuid;
  v_idem uuid := nullif(payload ->> 'idempotency_key', '')::uuid;
  v_existing record;
  v_total_qty int := 0;
begin
  if v_idem is not null then
    select id, order_number, access_token into v_existing from public.orders where idempotency_key = v_idem;
    if found then
      return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number,
        'access_token', v_existing.access_token, 'duplicate', true);
    end if;
  end if;

  if v_items is null or jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'EMPTY_CART' using errcode = 'P0001';
  end if;
  if jsonb_array_length(v_items) > 30 then
    raise exception 'TOO_MANY_ITEMS' using errcode = 'P0001';
  end if;

  select * into v_zone from public.shipping_zones where code = payload ->> 'shipping_zone' and enabled;
  if not found then raise exception 'INVALID_ZONE' using errcode = 'P0001'; end if;
  if v_zone.code = 'inside_dhaka' and coalesce(payload ->> 'district', '') <> 'Dhaka' then
    raise exception 'ZONE_MISMATCH' using errcode = 'P0001';
  end if;

  select * into v_method from public.payment_methods where code = payload ->> 'payment_method' and enabled;
  if not found then raise exception 'INVALID_PAYMENT' using errcode = 'P0001'; end if;

  if v_method.requires_trx then
    if v_trx is null or v_trx !~ '^[A-Z0-9]{6,20}$' then
      raise exception 'TRX_REQUIRED' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.orders o where o.trx_id = v_trx and o.payment_method = v_method.code and o.payment_status <> 'rejected') then
      raise exception 'TRX_DUPLICATE' using errcode = 'P0001';
    end if;
    v_payment_status := 'pending_verification';
  elsif v_method.code = 'cod' then
    v_payment_status := 'cod';
    v_trx := null;
  else
    v_payment_status := 'awaiting_gateway';
    v_trx := null;
  end if;

  -- Generate order number.
  loop
    v_order_number := 'SK' || to_char(now() at time zone 'Asia/Dhaka', 'YYMMDD') || '-' ||
      upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 6));
    exit when not exists (select 1 from public.orders where order_number = v_order_number);
  end loop;

  insert into public.orders (
    order_number, idempotency_key, customer_name, phone, district, thana, address, delivery_note,
    shipping_zone, payment_method, trx_id, payer_number, payment_status, subtotal, discount, shipping_fee, total
  ) values (
    v_order_number, v_idem, payload ->> 'customer_name', payload ->> 'phone', payload ->> 'district',
    payload ->> 'thana', payload ->> 'address', coalesce(payload ->> 'delivery_note', ''),
    v_zone.code, v_method.code, v_trx, nullif(payload ->> 'payer_number', ''), v_payment_status, 0, 0, 0, 0
  ) returning id, access_token into v_order_id, v_access;

  -- Items: sorted by product/size to keep lock order deterministic (avoids deadlocks).
  for v_item in
    select value from jsonb_array_elements(v_items)
    order by value ->> 'product_id', value ->> 'size'
  loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 10 then
      raise exception 'INVALID_QUANTITY' using errcode = 'P0001';
    end if;
    v_total_qty := v_total_qty + v_qty;

    select id, name, price, front_image_url, colors into v_product
      from public.products where id = (v_item ->> 'product_id')::uuid and is_active;
    if not found then raise exception 'PRODUCT_UNAVAILABLE' using errcode = 'P0001'; end if;

    select id, stock into v_variant from public.product_variants
      where product_id = v_product.id and size = v_item ->> 'size'
      for update;
    if not found then raise exception 'SIZE_UNAVAILABLE' using errcode = 'P0001'; end if;
    if v_variant.stock < v_qty then
      raise exception 'OUT_OF_STOCK:%:%', v_product.name, v_item ->> 'size' using errcode = 'P0001';
    end if;

    update public.product_variants set stock = stock - v_qty where id = v_variant.id;

    insert into public.order_items (order_id, product_id, product_name, image_url, size, color, unit_price, quantity, line_total)
    values (v_order_id, v_product.id, v_product.name, v_product.front_image_url, v_item ->> 'size',
      left(coalesce(v_item ->> 'color', ''), 40), v_product.price, v_qty, v_product.price * v_qty);

    v_subtotal := v_subtotal + v_product.price * v_qty;
  end loop;

  if v_total_qty > 30 then
    raise exception 'INVALID_QUANTITY' using errcode = 'P0001';
  end if;

  if v_coupon_code is not null then
    select * into v_coupon from public.coupons where code = v_coupon_code for update;
    if not found or not v_coupon.is_active
      or (v_coupon.starts_at is not null and v_coupon.starts_at > now())
      or (v_coupon.expires_at is not null and v_coupon.expires_at < now())
      or (v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit)
      or v_subtotal < v_coupon.min_subtotal then
      raise exception 'INVALID_COUPON' using errcode = 'P0001';
    end if;
    if v_coupon.discount_type = 'percent' then
      v_discount := round(v_subtotal * v_coupon.value / 100, 2);
    else
      v_discount := v_coupon.value;
    end if;
    if v_coupon.max_discount is not null then v_discount := least(v_discount, v_coupon.max_discount); end if;
    v_discount := least(v_discount, v_subtotal);
    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
  end if;

  select free_delivery_threshold into v_threshold from public.store_settings where id = 1;
  if v_threshold is not null and v_threshold > 0 and (v_subtotal - v_discount) >= v_threshold then
    v_shipping := 0;
  else
    v_shipping := v_zone.fee;
  end if;

  -- The customer must pay what they were shown. Raising here rolls back the whole order.
  if nullif(payload ->> 'expected_total', '') is not null
    and abs((v_subtotal - v_discount + v_shipping) - (payload ->> 'expected_total')::numeric) > 0.01 then
    raise exception 'PRICE_CHANGED' using errcode = 'P0001';
  end if;

  update public.orders set
    subtotal = v_subtotal, discount = v_discount, shipping_fee = v_shipping,
    total = v_subtotal - v_discount + v_shipping, coupon_code = v_coupon_code
  where id = v_order_id;

  return jsonb_build_object('order_id', v_order_id, 'order_number', v_order_number,
    'access_token', v_access, 'duplicate', false);
end;
$$;

create or replace function public.cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_order record;
begin
  if coalesce(public.staff_role(), '') not in ('admin','manager') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select id, status, stock_restored, coupon_code into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0001'; end if;
  if v_order.status = 'delivered' then
    raise exception 'DELIVERED_CANNOT_CANCEL' using errcode = 'P0001';
  end if;
  if not v_order.stock_restored then
    -- Give the coupon use back, once.
    update public.coupons set used_count = greatest(used_count - 1, 0) where code = v_order.coupon_code;
    update public.product_variants v set stock = v.stock + oi.quantity
      from public.order_items oi
      where oi.order_id = p_order_id and oi.product_id = v.product_id and oi.size = v.size;
  end if;
  update public.orders set status = 'cancelled', stock_restored = true, updated_at = now() where id = p_order_id;
end $$;

create or replace function public.guard_order()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.payment_method = 'cod' and exists (select 1 from public.blocked_phones b where b.phone = new.phone) then
      raise exception 'PHONE_BLOCKED' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled order cannot be reopened. Create a new order instead.';
  end if;
  if new.status = 'cancelled' and not new.stock_restored then
    raise exception 'Cancel through the Cancel action so that stock is returned.';
  end if;
  if old.status = 'delivered' and new.status = 'cancelled' then
    raise exception 'DELIVERED_CANNOT_CANCEL' using errcode = 'P0001';
  end if;
  if new.payment_status = 'rejected' and new.status <> old.status
    and new.status in ('payment_verified','packed','shipped','delivered') then
    raise exception 'PAYMENT_REJECTED' using errcode = 'P0001';
  end if;
  if public.staff_role() = 'packer' then
    if (to_jsonb(new) - array['status','courier_name','courier_tracking_id','tracking_note','updated_at'])
       <> (to_jsonb(old) - array['status','courier_name','courier_tracking_id','tracking_note','updated_at'])
       or (new.status <> old.status and new.status not in ('packed','shipped')) then
      raise exception 'Packers can only mark orders Packed or Shipped and add courier details.';
    end if;
  end if;
  return new;
end $$;

-- Coupons saved earlier expire at 06:00 Dhaka time; move them to the end of that day.
update public.coupons set expires_at = expires_at + interval '17 hours 59 minutes 59 seconds'
  where expires_at is not null and (expires_at at time zone 'UTC')::time = '00:00';

notify pgrst, 'reload schema';

commit;
