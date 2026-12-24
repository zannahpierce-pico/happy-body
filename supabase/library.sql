-- Run once in the project SQL editor. Insert the two real Auth UUIDs
-- separately in that editor. Never commit the membership list.
begin;
create table public.hb_library_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  publisher boolean not null default false
);
create table public.hb_library (
  id integer primary key check (id=1),
  manifest jsonb
);
insert into public.hb_library(id) values (1);
alter table public.hb_library_members enable row level security;
alter table public.hb_library enable row level security;
revoke all on public.hb_library_members, public.hb_library from public, anon, authenticated;
grant select on public.hb_library_members, public.hb_library to authenticated;
grant update(manifest) on public.hb_library to authenticated;
create policy own_membership on public.hb_library_members for select to authenticated
  using (user_id = (select auth.uid()));
create policy library_read on public.hb_library for select to authenticated
  using (exists (select 1 from public.hb_library_members where user_id = (select auth.uid())));
create policy library_publish on public.hb_library for update to authenticated
  using (exists (select 1 from public.hb_library_members where user_id = (select auth.uid()) and publisher))
  with check (exists (select 1 from public.hb_library_members where user_id = (select auth.uid()) and publisher));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('hb-library','hb-library',false,10485760,array['image/jpeg','video/mp4']);
create policy library_download on storage.objects for select to authenticated
  using (bucket_id='hb-library' and exists (select 1 from public.hb_library_members where user_id = (select auth.uid())));
create policy library_upload on storage.objects for insert to authenticated
  with check (bucket_id='hb-library' and name ~ '^[a-f0-9]{64}[.](jpg|mp4)$'
    and exists (select 1 from public.hb_library_members where user_id = (select auth.uid()) and publisher));
commit;

-- insert into public.hb_library_members(user_id,publisher) values
--   ('<publisher UUID>',true), ('<reader UUID>',false);
