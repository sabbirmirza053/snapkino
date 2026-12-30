alter table public.store_settings add column if not exists bag_color text not null default '#5C0F24';
notify pgrst, 'reload schema';
