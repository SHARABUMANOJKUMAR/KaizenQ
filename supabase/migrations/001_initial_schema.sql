-- =============================================================================
-- KaizenQ LMS Platform - Complete Supabase PostgreSQL Schema & RLS Policies
-- Safe & idempotent: can be re-run in Supabase SQL Editor anytime.
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES (extends Supabase Auth users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'student' check (role in ('student', 'instructor', 'admin')),
  status text not null default 'Active',
  xp integer not null default 0,
  streak integer not null default 0,
  phone text,
  headline text,
  bio text,
  college text,
  branch text,
  year text,
  semester text,
  skills text[] default '{}',
  github_url text,
  linkedin_url text,
  portfolio_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists status text not null default 'Active';
alter table public.profiles add column if not exists headline text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists branch text;
alter table public.profiles add column if not exists year text;
alter table public.profiles add column if not exists semester text;
alter table public.profiles add column if not exists skills text[] default '{}';

alter table public.profiles enable row level security;

-- Helper function prevents RLS infinite recursion when checking admin/instructor role
create or replace function public.is_admin_or_instructor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and lower(coalesce(role, 'student')) in ('admin', 'instructor')
  );
$$;

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Users and admins can view profiles" on public.profiles
  for select using (auth.uid() = id or public.is_admin_or_instructor());

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users and admins can update profiles" on public.profiles
  for update using (auth.uid() = id or public.is_admin_or_instructor());

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users and admins can insert profiles" on public.profiles
  for insert with check (auth.uid() = id or public.is_admin_or_instructor());

drop policy if exists "Admins can delete profiles" on public.profiles;
create policy "Admins can delete profiles" on public.profiles
  for delete using (public.is_admin_or_instructor());

-- Auto-create profile row on Supabase Auth signup (auto-promotes admin emails or metadata role)
create or replace function public.handle_new_user()
returns trigger as $$
declare
  resolved_role text;
begin
  resolved_role := coalesce(
    nullif(lower(new.raw_user_meta_data->>'role'), ''),
    case
      when lower(coalesce(new.email, '')) like '%admin%' then 'admin'
      else 'student'
    end
  );
  if resolved_role not in ('student', 'instructor', 'admin') then
    resolved_role := 'student';
  end if;

  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'),
    resolved_role
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. COURSES
create table if not exists public.courses (
  id text primary key,
  slug text unique not null,
  title text not null,
  description text default '',
  short_description text default '',
  category text default 'Development',
  level text default 'Beginner',
  price numeric not null default 0,
  original_price numeric,
  duration text default '',
  thumbnail text default '',
  instructor_name text default 'KaizenQ Faculty',
  instructor_id uuid references auth.users(id),
  tags text[] default '{}',
  modules jsonb not null default '[]'::jsonb,
  published boolean not null default true,
  is_featured boolean not null default false,
  is_deleted boolean not null default false,
  version integer not null default 1,
  enrolled_count integer not null default 0,
  rating numeric not null default 4.8,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.courses add column if not exists short_description text default '';
alter table public.courses add column if not exists original_price numeric;
alter table public.courses add column if not exists modules jsonb not null default '[]'::jsonb;
alter table public.courses add column if not exists is_featured boolean not null default false;
alter table public.courses add column if not exists is_deleted boolean not null default false;
alter table public.courses add column if not exists version integer not null default 1;

alter table public.courses enable row level security;

drop policy if exists "Published courses are readable by all" on public.courses;
create policy "Published courses are readable by all" on public.courses
  for select using ((published = true and coalesce(is_deleted, false) = false) or public.is_admin_or_instructor());

drop policy if exists "Admins and instructors can manage courses" on public.courses;
create policy "Admins and instructors can manage courses" on public.courses
  for all using (public.is_admin_or_instructor())
  with check (public.is_admin_or_instructor());

-- 3. ENROLLMENTS (Per-user isolated)
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text,
  course_id text not null,
  course_slug text,
  course_title text,
  status text not null default 'active',
  progress numeric not null default 0,
  completed_lessons jsonb not null default '[]'::jsonb,
  quiz_scores jsonb not null default '{}'::jsonb,
  payment_id text,
  amount_paid numeric default 0,
  enrolled_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id)
);

alter table public.enrollments add column if not exists user_email text;
alter table public.enrollments add column if not exists course_title text;

alter table public.enrollments enable row level security;

drop policy if exists "Users read own enrollments" on public.enrollments;
create policy "Users read own enrollments" on public.enrollments
  for select using (
    auth.uid() = user_id
    or lower(coalesce(user_email, '')) = lower(coalesce(auth.email(), ''))
    or public.is_admin_or_instructor()
  );

drop policy if exists "Users insert own enrollments" on public.enrollments;
create policy "Users insert own enrollments" on public.enrollments
  for insert with check (auth.uid() = user_id or public.is_admin_or_instructor());

drop policy if exists "Users update own enrollments" on public.enrollments;
create policy "Users update own enrollments" on public.enrollments
  for update using (
    auth.uid() = user_id
    or lower(coalesce(user_email, '')) = lower(coalesce(auth.email(), ''))
    or public.is_admin_or_instructor()
  );

drop policy if exists "Admins delete enrollments" on public.enrollments;
create policy "Admins delete enrollments" on public.enrollments
  for delete using (public.is_admin_or_instructor());

-- 4. LEARNING & VIDEO PROGRESS (Per-user isolated)
create table if not exists public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  lesson_id text not null,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, course_id, lesson_id)
);
alter table public.learning_progress enable row level security;

drop policy if exists "Users manage own learning progress" on public.learning_progress;
create policy "Users manage own learning progress" on public.learning_progress
  for all using (auth.uid() = user_id or public.is_admin_or_instructor())
  with check (auth.uid() = user_id or public.is_admin_or_instructor());

create table if not exists public.video_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  lesson_id text not null,
  watched_seconds numeric not null default 0,
  duration_seconds numeric not null default 0,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, course_id, lesson_id)
);
alter table public.video_progress enable row level security;

drop policy if exists "Users manage own video progress" on public.video_progress;
create policy "Users manage own video progress" on public.video_progress
  for all using (auth.uid() = user_id or public.is_admin_or_instructor())
  with check (auth.uid() = user_id or public.is_admin_or_instructor());

-- 5. COUPONS
create table if not exists public.coupons (
  id text primary key default gen_random_uuid()::text,
  code text unique not null,
  description text default '',
  discount_type text not null default 'percentage',
  discount_value numeric not null default 0,
  max_discount_amount numeric,
  min_purchase_amount numeric default 0,
  applicable_courses text[] default '{}',
  max_uses integer default 500,
  used_count integer default 0,
  is_active boolean not null default true,
  is_archived boolean not null default false,
  active boolean not null default true,
  expires_at timestamptz,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.coupons add column if not exists description text default '';
alter table public.coupons add column if not exists max_discount_amount numeric;
alter table public.coupons add column if not exists min_purchase_amount numeric default 0;
alter table public.coupons add column if not exists applicable_courses text[] default '{}';
alter table public.coupons add column if not exists is_active boolean not null default true;
alter table public.coupons add column if not exists is_archived boolean not null default false;
alter table public.coupons add column if not exists version integer not null default 1;
alter table public.coupons add column if not exists updated_at timestamptz not null default now();

alter table public.coupons enable row level security;

drop policy if exists "Active coupons readable" on public.coupons;
create policy "Active coupons readable" on public.coupons
  for select using ((is_active = true and coalesce(is_archived, false) = false) or public.is_admin_or_instructor());

drop policy if exists "Admins manage coupons" on public.coupons;
create policy "Admins manage coupons" on public.coupons
  for all using (public.is_admin_or_instructor())
  with check (public.is_admin_or_instructor());

-- 6. PAYMENTS (Per-user isolated)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  course_id text,
  amount numeric not null,
  currency text default 'INR',
  gateway text default 'cashfree',
  gateway_order_id text,
  gateway_payment_id text,
  coupon_code text,
  status text not null default 'pending',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.payments enable row level security;

drop policy if exists "Users read own payments" on public.payments;
create policy "Users read own payments" on public.payments
  for select using (auth.uid() = user_id or public.is_admin_or_instructor());

drop policy if exists "Users create own payments" on public.payments;
create policy "Users create own payments" on public.payments
  for insert with check (auth.uid() = user_id or public.is_admin_or_instructor());

drop policy if exists "Admins update payments" on public.payments;
create policy "Admins update payments" on public.payments
  for update using (public.is_admin_or_instructor());

-- 7. CERTIFICATES (Public QR verification, per-user ownership, admin write)
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_code text unique not null,
  user_id uuid references auth.users(id) on delete set null,
  student_name text not null,
  student_email text,
  course_id text,
  course_title text not null,
  issue_date timestamptz not null default now(),
  pdf_url text,
  verified boolean not null default true
);
alter table public.certificates enable row level security;

drop policy if exists "Public certificate verification read" on public.certificates;
create policy "Public certificate verification read" on public.certificates
  for select using (true);

drop policy if exists "Admins and owners insert certificates" on public.certificates;
create policy "Admins and owners insert certificates" on public.certificates
  for insert with check (auth.uid() = user_id or public.is_admin_or_instructor());

drop policy if exists "Admins manage certificates" on public.certificates;
create policy "Admins manage certificates" on public.certificates
  for update using (public.is_admin_or_instructor());

-- 8. INQUIRIES / CONTACT
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text,
  message text not null,
  status text default 'new',
  created_at timestamptz not null default now()
);
alter table public.inquiries enable row level security;

drop policy if exists "Anyone can submit inquiry" on public.inquiries;
create policy "Anyone can submit inquiry" on public.inquiries
  for insert with check (true);

drop policy if exists "Admins read inquiries" on public.inquiries;
create policy "Admins read inquiries" on public.inquiries
  for select using (public.is_admin_or_instructor());

-- 9. XP LOGS (Per-user isolated)
create table if not exists public.xp_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.xp_logs enable row level security;

drop policy if exists "Users read own xp logs" on public.xp_logs;
create policy "Users read own xp logs" on public.xp_logs
  for select using (auth.uid() = user_id or public.is_admin_or_instructor());

drop policy if exists "Users insert own xp logs" on public.xp_logs;
create policy "Users insert own xp logs" on public.xp_logs
  for insert with check (auth.uid() = user_id or public.is_admin_or_instructor());

-- 10. INTERNSHIPS, APPLICATIONS & ENROLLMENTS
create table if not exists public.internships (
  id text primary key,
  slug text unique,
  title text not null,
  company text default 'KaizenQ',
  domain text not null default 'Full Stack',
  department text default 'Engineering',
  employment_type text default 'INTERNSHIP',
  internship_type text default 'REMOTE',
  mode text default 'Remote',
  duration text default '8 Weeks',
  location text default 'Remote, India',
  openings integer not null default 10,
  stipend_type text default 'Performance-Based',
  stipend_amount text default '',
  stipend text default 'Performance-Based + Certificate',
  eligibility text default 'Students & Fresh Graduates',
  required_skills text[] default '{}',
  preferred_skills text[] default '{}',
  skills text[] default '{}',
  course_slug text,
  description text default '',
  curriculum text[] default '{}',
  responsibilities text[] default '{}',
  learning_outcomes text[] default '{}',
  status text not null default 'PUBLISHED',
  is_featured boolean not null default false,
  active boolean not null default true,
  deadline timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.internships add column if not exists slug text;
alter table public.internships add column if not exists department text default 'Engineering';
alter table public.internships add column if not exists employment_type text default 'INTERNSHIP';
alter table public.internships add column if not exists internship_type text default 'REMOTE';
alter table public.internships add column if not exists location text default 'Remote, India';
alter table public.internships add column if not exists openings integer not null default 10;
alter table public.internships add column if not exists stipend_type text default 'Performance-Based';
alter table public.internships add column if not exists stipend_amount text default '';
alter table public.internships add column if not exists eligibility text default 'Students & Fresh Graduates';
alter table public.internships add column if not exists required_skills text[] default '{}';
alter table public.internships add column if not exists preferred_skills text[] default '{}';
alter table public.internships add column if not exists curriculum text[] default '{}';
alter table public.internships add column if not exists responsibilities text[] default '{}';
alter table public.internships add column if not exists learning_outcomes text[] default '{}';
alter table public.internships add column if not exists status text not null default 'PUBLISHED';
alter table public.internships add column if not exists is_featured boolean not null default false;
alter table public.internships add column if not exists deadline timestamptz;
alter table public.internships add column if not exists updated_at timestamptz not null default now();

alter table public.internships enable row level security;

drop policy if exists "Active internships readable" on public.internships;
create policy "Active internships readable" on public.internships
  for select using (status in ('PUBLISHED', 'OPEN') or active = true or public.is_admin_or_instructor());

drop policy if exists "Admins manage internships" on public.internships;
create policy "Admins manage internships" on public.internships
  for all using (public.is_admin_or_instructor())
  with check (public.is_admin_or_instructor());

create table if not exists public.internship_applications (
  id text primary key default gen_random_uuid()::text,
  internship_id text not null,
  internship_title text,
  domain text,
  user_id uuid references auth.users(id) on delete set null,
  student_email text not null,
  full_name text not null,
  phone text,
  college text,
  degree text,
  current_year text,
  skills text default '',
  github_url text,
  linkedin_url text,
  portfolio_url text,
  resume_url text,
  statement text,
  cover_note text,
  status text not null default 'UNDER_REVIEW',
  reference_number text,
  admin_notes text,
  interview jsonb,
  applied_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  withdrawal_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.internship_applications enable row level security;

drop policy if exists "Users insert internship application" on public.internship_applications;
create policy "Users insert internship application" on public.internship_applications
  for insert with check (auth.uid() = user_id or user_id is null or public.is_admin_or_instructor());

drop policy if exists "Users read own internship applications" on public.internship_applications;
create policy "Users read own internship applications" on public.internship_applications
  for select using (
    auth.uid() = user_id
    or lower(coalesce(student_email, '')) = lower(coalesce(auth.email(), ''))
    or public.is_admin_or_instructor()
  );

drop policy if exists "Users update own or admin internship applications" on public.internship_applications;
create policy "Users update own or admin internship applications" on public.internship_applications
  for update using (
    auth.uid() = user_id
    or lower(coalesce(student_email, '')) = lower(coalesce(auth.email(), ''))
    or public.is_admin_or_instructor()
  );

drop policy if exists "Admins delete internship applications" on public.internship_applications;
create policy "Admins delete internship applications" on public.internship_applications
  for delete using (public.is_admin_or_instructor());

create table if not exists public.internship_enrollments (
  id text primary key default gen_random_uuid()::text,
  application_id text,
  internship_id text not null,
  internship_title text,
  domain text,
  user_id uuid references auth.users(id) on delete set null,
  student_email text not null,
  student_name text,
  mentor_name text default 'Engineering Mentor',
  start_date text,
  end_date text,
  status text not null default 'ACTIVE',
  progress_percentage integer not null default 0,
  tasks jsonb not null default '[]'::jsonb,
  certificate_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.internship_enrollments enable row level security;

drop policy if exists "Users read own internship enrollments" on public.internship_enrollments;
create policy "Users read own internship enrollments" on public.internship_enrollments
  for select using (
    auth.uid() = user_id
    or lower(coalesce(student_email, '')) = lower(coalesce(auth.email(), ''))
    or public.is_admin_or_instructor()
  );

drop policy if exists "Users update own tasks or admin manages enrollments" on public.internship_enrollments;
create policy "Users update own tasks or admin manages enrollments" on public.internship_enrollments
  for update using (
    auth.uid() = user_id
    or lower(coalesce(student_email, '')) = lower(coalesce(auth.email(), ''))
    or public.is_admin_or_instructor()
  );

drop policy if exists "Admins insert internship enrollments" on public.internship_enrollments;
create policy "Admins insert internship enrollments" on public.internship_enrollments
  for insert with check (public.is_admin_or_instructor());

drop policy if exists "Admins delete internship enrollments" on public.internship_enrollments;
create policy "Admins delete internship enrollments" on public.internship_enrollments
  for delete using (public.is_admin_or_instructor());

-- 11. NOTIFICATIONS (Per-user isolated)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text default 'info',
  read boolean not null default false,
  link text,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select using (auth.uid() = user_id or public.is_admin_or_instructor());

drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications
  for update using (auth.uid() = user_id or public.is_admin_or_instructor());

drop policy if exists "Admins insert notifications" on public.notifications;
create policy "Admins insert notifications" on public.notifications
  for insert with check (public.is_admin_or_instructor() or auth.uid() = user_id);
