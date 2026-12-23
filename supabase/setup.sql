-- Run once on a Supabase project, after the drizzle migration and as the postgres role.
-- Creates the private image bucket and a login that can use DigiRobe's tables and nothing else.
-- Set the password separately: alter role digirobe_app with password '...';
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 10485760, array['image/webp']) on conflict (id) do nothing;

do $$ begin
  if not exists (select from pg_roles where rolname = 'digirobe_app') then
    create role digirobe_app login noinherit connection limit 40;
  end if;
end $$;
grant usage on schema public to digirobe_app;
do $$ declare t text; begin
  foreach t in array array['boards', 'calendar_entries', 'chats', 'collection_outfits', 'collections', 'feedback', 'images', 'items', 'messages', 'outfit_items', 'outfits', 'pins', 'style_profiles', 'rate_limits', 'sessions', 'users', 'wears', 'wishlist'] loop
    execute format('grant select, insert, update, delete on public.%I to digirobe_app', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists app_server on public.%I', t);
    execute format('create policy app_server on public.%I for all to digirobe_app using (true) with check (true)', t);
  end loop;
end $$;
