-- SnapKino schema: tables, indexes, RLS, RPCs, storage buckets and policies.
-- Idempotent where practical. Apply with the Supabase SQL editor / MCP / `psql`.

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- profiles + admin role
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
  or exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.raw_app_meta_data ->> 'role' = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for users that existed before this migration.
insert into public.profiles (id, email)
select u.id, u.email from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- catalog
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  fit_notes text not null default '',
  category text not null default 'Shirts',
  price numeric(10,2) not null check (price >= 0),
  compare_at_price numeric(10,2) check (compare_at_price is null or compare_at_price >= 0),
  front_image_url text,
  back_image_url text,
  colors jsonb not null default '[]'::jsonb,
  show_on_rail boolean not null default false,
  rail_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_rail_idx on public.products (show_on_rail, rail_order) where is_active;
create index if not exists products_active_idx on public.products (is_active, created_at desc);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null check (size in ('S', 'M', 'L', 'XL')),
  stock int not null default 0 check (stock >= 0),
  unique (product_id, size)
);
create index if not exists product_variants_product_idx on public.product_variants (product_id);

create table if not exists public.lookbook_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  image_url text,
  link_url text,
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists lookbook_order_idx on public.lookbook_items (display_order) where is_active;

-- ---------------------------------------------------------------------------
-- settings
-- ---------------------------------------------------------------------------
create table if not exists public.store_settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'SnapKino',
  tagline text not null default 'Garments in motion & light',
  logo_url text,
  favicon_url text,
  default_theme text not null default 'cyan' check (default_theme in ('cyan','sand','sky','obsidian','forest','terracotta','slate')),
  support_phone text not null default '',
  support_email text not null default '',
  facebook_url text not null default '',
  instagram_url text not null default '',
  tiktok_url text not null default '',
  free_delivery_threshold numeric(10,2) not null default 3000 check (free_delivery_threshold >= 0),
  size_guide jsonb not null default '[]'::jsonb,
  return_policy text not null default '',
  privacy_policy text not null default '',
  terms text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_methods (
  code text primary key check (code in ('bkash', 'nagad', 'cod', 'card')),
  label text not null,
  enabled boolean not null default true,
  account_number text not null default '',
  account_type text not null default 'Personal',
  instructions text not null default '',
  requires_trx boolean not null default false,
  api_enabled boolean not null default false,
  display_order int not null default 0
);

create table if not exists public.shipping_zones (
  code text primary key check (code ~ '^[a-z_]{2,40}$'),
  label text not null,
  fee numeric(10,2) not null check (fee >= 0),
  eta text not null default '',
  enabled boolean not null default true,
  display_order int not null default 0
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,32}$'),
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  value numeric(10,2) not null check (value > 0),
  min_subtotal numeric(10,2) not null default 0 check (min_subtotal >= 0),
  max_discount numeric(10,2) check (max_discount is null or max_discount > 0),
  usage_limit int check (usage_limit is null or usage_limit > 0),
  used_count int not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (discount_type <> 'percent' or value <= 100)
);

-- ---------------------------------------------------------------------------
-- orders
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  access_token uuid not null default gen_random_uuid(),
  idempotency_key uuid unique,
  customer_name text not null,
  phone text not null check (phone ~ '^01[3-9][0-9]{8}$'),
  district text not null,
  thana text not null,
  address text not null,
  delivery_note text not null default '',
  shipping_zone text not null references public.shipping_zones(code),
  payment_method text not null references public.payment_methods(code),
  trx_id text,
  payer_number text,
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'pending_verification', 'verified', 'rejected', 'cod', 'awaiting_gateway', 'refunded')),
  status text not null default 'pending'
    check (status in ('pending', 'payment_verified', 'packed', 'shipped', 'delivered', 'cancelled')),
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  shipping_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  coupon_code text,
  courier_name text not null default '',
  courier_tracking_id text not null default '',
  tracking_note text not null default '',
  admin_note text not null default '',
  stock_restored boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status, payment_status);
create index if not exists orders_phone_idx on public.orders (phone);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  image_url text,
  size text not null,
  color text not null default '',
  unit_price numeric(10,2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(10,2) not null
);
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.lookbook_items enable row level security;
alter table public.store_settings enable row level security;
alter table public.payment_methods enable row level security;
alter table public.shipping_zones enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.profiles, public.products, public.product_variants, public.lookbook_items,
  public.store_settings, public.payment_methods, public.shipping_zones, public.coupons,
  public.orders, public.order_items from anon, authenticated;

-- Public catalog/config: readable by everyone (RLS narrows rows).
grant select on public.products, public.product_variants, public.lookbook_items,
  public.store_settings, public.payment_methods, public.shipping_zones to anon, authenticated;
-- Authenticated can attempt writes; RLS only lets admins through.
grant select, insert, update, delete on public.profiles, public.products, public.product_variants,
  public.lookbook_items, public.store_settings, public.payment_methods, public.shipping_zones,
  public.coupons, public.orders, public.order_items to authenticated;
grant all on public.profiles, public.products, public.product_variants, public.lookbook_items,
  public.store_settings, public.payment_methods, public.shipping_zones, public.coupons,
  public.orders, public.order_items to service_role;

-- profiles
drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_insert on public.profiles;
drop policy if exists profiles_update on public.profiles;
drop policy if exists profiles_delete on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_insert on public.profiles for insert to authenticated with check (public.is_admin());
create policy profiles_update on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy profiles_delete on public.profiles for delete to authenticated using (public.is_admin());

-- Catalog tables: public read of active rows, admin full control.
drop policy if exists products_select on public.products;
drop policy if exists products_insert on public.products;
drop policy if exists products_update on public.products;
drop policy if exists products_delete on public.products;
create policy products_select on public.products for select to anon, authenticated using (is_active or public.is_admin());
create policy products_insert on public.products for insert to authenticated with check (public.is_admin());
create policy products_update on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy products_delete on public.products for delete to authenticated using (public.is_admin());

drop policy if exists variants_select on public.product_variants;
drop policy if exists variants_insert on public.product_variants;
drop policy if exists variants_update on public.product_variants;
drop policy if exists variants_delete on public.product_variants;
create policy variants_select on public.product_variants for select to anon, authenticated using (
  public.is_admin() or exists (select 1 from public.products p where p.id = product_id and p.is_active)
);
create policy variants_insert on public.product_variants for insert to authenticated with check (public.is_admin());
create policy variants_update on public.product_variants for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy variants_delete on public.product_variants for delete to authenticated using (public.is_admin());

drop policy if exists lookbook_select on public.lookbook_items;
drop policy if exists lookbook_insert on public.lookbook_items;
drop policy if exists lookbook_update on public.lookbook_items;
drop policy if exists lookbook_delete on public.lookbook_items;
create policy lookbook_select on public.lookbook_items for select to anon, authenticated using (is_active or public.is_admin());
create policy lookbook_insert on public.lookbook_items for insert to authenticated with check (public.is_admin());
create policy lookbook_update on public.lookbook_items for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy lookbook_delete on public.lookbook_items for delete to authenticated using (public.is_admin());

drop policy if exists settings_select on public.store_settings;
drop policy if exists settings_insert on public.store_settings;
drop policy if exists settings_update on public.store_settings;
drop policy if exists settings_delete on public.store_settings;
create policy settings_select on public.store_settings for select to anon, authenticated using (true);
create policy settings_insert on public.store_settings for insert to authenticated with check (public.is_admin());
create policy settings_update on public.store_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy settings_delete on public.store_settings for delete to authenticated using (public.is_admin());

drop policy if exists payment_select on public.payment_methods;
drop policy if exists payment_insert on public.payment_methods;
drop policy if exists payment_update on public.payment_methods;
drop policy if exists payment_delete on public.payment_methods;
create policy payment_select on public.payment_methods for select to anon, authenticated using (enabled or public.is_admin());
create policy payment_insert on public.payment_methods for insert to authenticated with check (public.is_admin());
create policy payment_update on public.payment_methods for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy payment_delete on public.payment_methods for delete to authenticated using (public.is_admin());

drop policy if exists shipping_select on public.shipping_zones;
drop policy if exists shipping_insert on public.shipping_zones;
drop policy if exists shipping_update on public.shipping_zones;
drop policy if exists shipping_delete on public.shipping_zones;
create policy shipping_select on public.shipping_zones for select to anon, authenticated using (enabled or public.is_admin());
create policy shipping_insert on public.shipping_zones for insert to authenticated with check (public.is_admin());
create policy shipping_update on public.shipping_zones for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy shipping_delete on public.shipping_zones for delete to authenticated using (public.is_admin());

-- Coupons are secrets: admin-only for every operation.
drop policy if exists coupons_select on public.coupons;
drop policy if exists coupons_insert on public.coupons;
drop policy if exists coupons_update on public.coupons;
drop policy if exists coupons_delete on public.coupons;
create policy coupons_select on public.coupons for select to authenticated using (public.is_admin());
create policy coupons_insert on public.coupons for insert to authenticated with check (public.is_admin());
create policy coupons_update on public.coupons for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy coupons_delete on public.coupons for delete to authenticated using (public.is_admin());

-- Orders: admin-only. Customers create orders via place_order() on the server.
drop policy if exists orders_select on public.orders;
drop policy if exists orders_insert on public.orders;
drop policy if exists orders_update on public.orders;
drop policy if exists orders_delete on public.orders;
create policy orders_select on public.orders for select to authenticated using (public.is_admin());
create policy orders_insert on public.orders for insert to authenticated with check (public.is_admin());
create policy orders_update on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy orders_delete on public.orders for delete to authenticated using (public.is_admin());

drop policy if exists order_items_select on public.order_items;
drop policy if exists order_items_insert on public.order_items;
drop policy if exists order_items_update on public.order_items;
drop policy if exists order_items_delete on public.order_items;
create policy order_items_select on public.order_items for select to authenticated using (public.is_admin());
create policy order_items_insert on public.order_items for insert to authenticated with check (public.is_admin());
create policy order_items_update on public.order_items for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy order_items_delete on public.order_items for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- place_order: atomic checkout. Recomputes prices from DB, validates coupon,
-- locks + decrements per-size stock, creates order + items in one transaction.
-- Executable only by service_role (called from the server route handler).
-- ---------------------------------------------------------------------------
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

  update public.orders set
    subtotal = v_subtotal, discount = v_discount, shipping_fee = v_shipping,
    total = v_subtotal - v_discount + v_shipping, coupon_code = v_coupon_code
  where id = v_order_id;

  return jsonb_build_object('order_id', v_order_id, 'order_number', v_order_number,
    'access_token', v_access, 'duplicate', false);
end;
$$;

revoke all on function public.place_order(jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb) to service_role;

-- Admin-only cancellation that returns stock exactly once.
create or replace function public.cancel_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
begin
  if not public.is_admin() then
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
end;
$$;

revoke all on function public.cancel_order(uuid) from public, anon;
grant execute on function public.cancel_order(uuid) to authenticated, service_role;

-- Public order tracking: needs both order number and phone; returns limited fields.
create or replace function public.track_order(p_order_number text, p_phone text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'order_number', o.order_number,
    'status', o.status,
    'payment_status', o.payment_status,
    'payment_method', o.payment_method,
    'total', o.total,
    'courier_name', o.courier_name,
    'courier_tracking_id', o.courier_tracking_id,
    'tracking_note', o.tracking_note,
    'created_at', o.created_at,
    'updated_at', o.updated_at,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', oi.product_name, 'size', oi.size, 'quantity', oi.quantity))
              from public.order_items oi where oi.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o
  where o.order_number = upper(trim(p_order_number)) and o.phone = trim(p_phone)
  limit 1;
$$;

revoke all on function public.track_order(text, text) from public, anon, authenticated;
grant execute on function public.track_order(text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Storage buckets + policies
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('store-assets', 'store-assets', true, 2097152,
    array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon']),
  ('product-images', 'product-images', true, 5242880,
    array['image/png', 'image/jpeg', 'image/webp', 'image/avif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "snapkino public read" on storage.objects;
drop policy if exists "snapkino admin insert" on storage.objects;
drop policy if exists "snapkino admin update" on storage.objects;
drop policy if exists "snapkino admin delete" on storage.objects;
create policy "snapkino public read" on storage.objects for select to anon, authenticated
  using (bucket_id in ('store-assets', 'product-images'));
create policy "snapkino admin insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('store-assets', 'product-images') and public.is_admin());
create policy "snapkino admin update" on storage.objects for update to authenticated
  using (bucket_id in ('store-assets', 'product-images') and public.is_admin())
  with check (bucket_id in ('store-assets', 'product-images') and public.is_admin());
create policy "snapkino admin delete" on storage.objects for delete to authenticated
  using (bucket_id in ('store-assets', 'product-images') and public.is_admin());

commit;
