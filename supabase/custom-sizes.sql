-- Allows any size name (XXL, XXXL, 42, FREE SIZE). Run once in Supabase SQL Editor.
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attname = 'size'
    where c.contype = 'c' and c.conkey = array[a.attnum]
      and c.conrelid in ('public.product_variants'::regclass, 'public.order_items'::regclass)
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
  alter table public.product_variants add constraint product_variants_size_check check (char_length(size) between 1 and 12);
  alter table public.order_items add constraint order_items_size_check check (char_length(size) between 1 and 12);
end $$;
