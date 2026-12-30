-- Colors & Visual Style settings. Safe to run more than once, in the Supabase SQL Editor.
alter table public.store_settings
  add column if not exists backdrop_preset text not null default 'deep-sapphire',
  add column if not exists motion_speed numeric not null default 1,
  add column if not exists reflection_intensity integer not null default 75,
  add column if not exists bag_design text not null default 'kraft-gold',
  add column if not exists drop_physics boolean not null default true,
  add column if not exists bag_scale numeric not null default 1.08;
notify pgrst, 'reload schema';
