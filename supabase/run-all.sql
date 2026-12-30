-- Run once in the Supabase SQL Editor. Safe to run again.
alter table public.store_settings add column if not exists bag_color text not null default '#5C0F24';
alter table public.store_settings drop constraint if exists store_settings_default_theme_check;
alter table public.store_settings add constraint store_settings_default_theme_check
  check (default_theme in ('cyan','sand','sky','obsidian','forest','terracotta','slate','plum','navy'));
notify pgrst, 'reload schema';

-- Custom sizes (XXL, shoe numbers, FREE SIZE...). Without this only S, M, L, XL can be saved.
alter table public.product_variants drop constraint if exists product_variants_size_check;
alter table public.product_variants add constraint product_variants_size_check check (char_length(size) between 1 and 12);

-- Lets signed-in admins read how much space the project uses. Requires public.is_admin().
create or replace function public.storage_usage()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'not allowed';
  end if;
  return jsonb_build_object(
    'database', (select sum(pg_catalog.pg_database_size(datname)) from pg_catalog.pg_database),
    'files', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects)
  );
end $$;

revoke all on function public.storage_usage() from public, anon;
grant execute on function public.storage_usage() to authenticated;
notify pgrst, 'reload schema';

-- Activity log
begin;
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_email text,
  action text not null,
  entity text not null,
  ref text not null default '',
  details text not null default ''
);
alter table public.activity_log enable row level security;
grant select on public.activity_log to authenticated, service_role;
drop policy if exists log_admin on public.activity_log;
create policy log_admin on public.activity_log for select to authenticated using (public.is_admin());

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
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists activity on public.%I', t);
      execute format('create trigger activity after insert or update or delete on public.%I for each row execute function public.log_activity()', t);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;
