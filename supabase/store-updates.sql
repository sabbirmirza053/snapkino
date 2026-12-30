alter table public.store_settings add column if not exists bag_name text not null default '';
alter table public.store_settings add column if not exists ticker_text text not null default '';
notify pgrst, 'reload schema';
