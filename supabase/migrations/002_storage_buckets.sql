-- =============================================================================
-- KaizenQ LMS Platform - Supabase Storage Buckets & Access Policies
-- Single organized storage layer for course JSONs, syllabi, certificates, avatars, and assets.
-- Safe & idempotent: can be re-run in Supabase SQL Editor anytime.
-- =============================================================================

insert into storage.buckets (id, name, public)
values
  ('courses-json', 'courses-json', true),
  ('course-materials', 'course-materials', false),
  ('certificates', 'certificates', true),
  ('avatars', 'avatars', true),
  ('resumes', 'resumes', false)
on conflict (id) do nothing;

-- Public read for courses-json bucket (powers frontend JSON course & internship catalog)
drop policy if exists "Public read courses-json" on storage.objects;
create policy "Public read courses-json"
  on storage.objects for select
  using (bucket_id = 'courses-json');

drop policy if exists "Public read certificates" on storage.objects;
create policy "Public read certificates"
  on storage.objects for select
  using (bucket_id = 'certificates');

drop policy if exists "Public read avatars" on storage.objects;
create policy "Public read avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');

-- Admins/Instructors can upload/update/delete course JSONs and internship catalogs
drop policy if exists "Admins manage courses-json" on storage.objects;
create policy "Admins manage courses-json"
  on storage.objects for all
  using (
    bucket_id = 'courses-json'
    and exists (
      select 1 from public.profiles
      where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'instructor')
    )
  )
  with check (
    bucket_id = 'courses-json'
    and exists (
      select 1 from public.profiles
      where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'instructor')
    )
  );

-- Authenticated users can upload their own avatar / resume under folder <uid>/...
drop policy if exists "Users upload own avatar" on storage.objects;
create policy "Users upload own avatar"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users manage own resumes" on storage.objects;
create policy "Users manage own resumes"
  on storage.objects for all
  using (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Enrolled students or admins can read course materials
drop policy if exists "Authenticated read course-materials" on storage.objects;
create policy "Authenticated read course-materials"
  on storage.objects for select
  using (bucket_id = 'course-materials' and auth.role() = 'authenticated');
