-- Shopping bag design chosen in Admin > Settings. Run once in Supabase SQL Editor.
alter table public.store_settings add column if not exists bag_design text not null default 'kraft-gold';
notify pgrst, 'reload schema';
