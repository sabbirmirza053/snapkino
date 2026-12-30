-- Run once in the Supabase SQL Editor (safe to run again).
-- Custom sizes (XXL, shoe numbers, FREE SIZE...). Without this only S, M, L, XL can be saved.
alter table public.product_variants drop constraint if exists product_variants_size_check;
alter table public.product_variants add constraint product_variants_size_check check (char_length(size) between 1 and 12);
