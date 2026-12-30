alter table public.store_settings add column if not exists bag_color text not null default '#5C0F24';
alter table public.store_settings drop constraint if exists store_settings_default_theme_check;
alter table public.store_settings add constraint store_settings_default_theme_check
  check (default_theme in ('cyan','sand','sky','obsidian','forest','terracotta','slate','plum','navy'));
notify pgrst, 'reload schema';
