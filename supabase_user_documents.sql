-- Run this in Supabase Dashboard -> SQL Editor for project: Resume & CV Studio (gemezkvpngzqlerrloyy)

-- 1. Database table for user documents
create table if not exists public.user_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  doc_type text not null check (doc_type in ('resume', 'cv')),
  title text not null,
  template_style text not null default 'executive',
  storage_path text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.user_documents
  add column if not exists storage_path text;

create index if not exists user_documents_user_created_idx
  on public.user_documents (user_id, created_at desc);

alter table public.user_documents enable row level security;

drop policy if exists "Users can view own documents" on public.user_documents;
create policy "Users can view own documents"
  on public.user_documents
  for select
  to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "Users can insert own documents" on public.user_documents;
create policy "Users can insert own documents"
  on public.user_documents
  for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "Users can delete own documents" on public.user_documents;
create policy "Users can delete own documents"
  on public.user_documents
  for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

grant select, insert, delete on public.user_documents to authenticated;

-- 2. Private Storage Bucket for downloaded Resume & CV files
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists "Users can upload own document files" on storage.objects;
create policy "Users can upload own document files"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can read own document files" on storage.objects;
create policy "Users can read own document files"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update own document files" on storage.objects;
create policy "Users can update own document files"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own document files" on storage.objects;
create policy "Users can delete own document files"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 3. Reload PostgREST schema cache so the API sees the new table immediately
notify pgrst, 'reload schema';
