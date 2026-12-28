# SnapKino
## Setup
1. Create a Supabase project and run `supabase/schema.sql` in the SQL Editor.
2. Authentication: create your user (Add user), then turn OFF "Allow new users to sign up".
3. Make that first user admin (SQL Editor):
   `insert into public.profiles (id, role) select id, 'admin' from auth.users order by created_at limit 1 on conflict (id) do update set role = 'admin';`
4. Copy `.env.example` to `.env.local` and fill it. Run `pnpm install && pnpm dev`.
5. Push to GitHub, import in Vercel, add the same env vars, add your domain.

## After deploy
- Sign in at /admin/login; a non-admin account must see Access Denied.
- RLS: with the anon key, selecting from `orders` must return nothing.
- Upload a product image and a logo.
- Redeploy after changing any env var.
- Free Supabase projects pause when idle: open the store regularly or ping it with an uptime monitor.
