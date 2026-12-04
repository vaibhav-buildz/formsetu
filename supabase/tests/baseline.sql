-- Disposable local test schema inferred from application contracts.
-- This file is not a production migration and must only run on the local stack.
create table public.forms (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled Form', description text default '', slug text not null unique,
  status text not null default 'draft' check(status in ('draft','published')),
  settings jsonb not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index forms_owner on public.forms(user_id);
create table public.questions (
  id uuid primary key default gen_random_uuid(), form_id uuid not null references public.forms(id) on delete cascade,
  title text not null default '', description text default '', type text not null, required boolean not null default false,
  position integer not null default 0, options jsonb default '[]', settings jsonb default '{}', rules jsonb default '[]', created_at timestamptz default now()
);
create index questions_form on public.questions(form_id);
create table public.responses (
  id uuid primary key default gen_random_uuid(), form_id uuid not null references public.forms(id) on delete cascade,
  answers jsonb not null, metadata jsonb not null default '{}', respondent_email text, verification_method text,
  submitted_at timestamptz not null default now()
);
create index responses_form on public.responses(form_id);
create index responses_email on public.responses(respondent_email);
create table public.email_otp_verifications (
  id uuid primary key default gen_random_uuid(), form_id uuid not null references public.forms(id) on delete cascade,
  email text not null, otp text, code text, verified boolean not null default false,
  expires_at timestamptz not null, created_at timestamptz not null default now()
);
create index otp_form_email on public.email_otp_verifications(form_id,email);
create table public.org_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  logo_url text, org_name text, org_type text, tagline text, primary_color text, accent_color text,
  website_url text, contact_email text, updated_at timestamptz default now()
);
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text, avatar_url text);
create table public.file_uploads (
  id uuid primary key default gen_random_uuid(), response_id uuid references public.responses(id) on delete cascade,
  question_id uuid references public.questions(id) on delete cascade, storage_path text not null, file_name text, file_size bigint
);
alter table public.forms enable row level security;
alter table public.questions enable row level security;
alter table public.responses enable row level security;
alter table public.email_otp_verifications enable row level security;
alter table public.org_profiles enable row level security;
alter table public.profiles enable row level security;
alter table public.file_uploads enable row level security;
create policy owner_forms on public.forms for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy owner_questions on public.questions for all to authenticated using(exists(select 1 from public.forms f where f.id=form_id and f.user_id=auth.uid())) with check(exists(select 1 from public.forms f where f.id=form_id and f.user_id=auth.uid()));
create policy owner_responses on public.responses for select to authenticated using(exists(select 1 from public.forms f where f.id=form_id and f.user_id=auth.uid()));
create policy owner_org on public.org_profiles for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy owner_profile on public.profiles for all to authenticated using(id=auth.uid()) with check(id=auth.uid());
grant all on all tables in schema public to authenticated,service_role;
