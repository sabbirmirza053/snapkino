-- Fold-into-bag animation on/off. Run once in Supabase SQL Editor.
alter table public.store_settings add column if not exists fold_bag boolean not null default false;
notify pgrst, 'reload schema';
