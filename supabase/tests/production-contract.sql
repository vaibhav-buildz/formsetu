-- Schema-only production contract captured 2026-12-05; NO production rows.
-- Vulnerable legacy policies are intentional regression inputs. LOCAL SCRATCH ONLY.
create table public."email_otp_verifications" (
  "id" uuid default extensions.uuid_generate_v4() not null,
  "form_id" uuid not null,
  "email" text not null,
  "otp" text not null,
  "expires_at" timestamp with time zone not null,
  "verified" boolean default false,
  "created_at" timestamp with time zone default now()
);
create table public."file_uploads" (
  "id" uuid default extensions.uuid_generate_v4() not null,
  "response_id" uuid not null,
  "question_id" uuid not null,
  "storage_path" text not null,
  "file_name" text,
  "file_size" integer,
  "uploaded_at" timestamp with time zone default now()
);
create table public."forms" (
  "id" uuid default extensions.uuid_generate_v4() not null,
  "user_id" uuid not null,
  "title" text not null,
  "description" text,
  "slug" text not null,
  "status" text default 'draft'::text,
  "settings" jsonb default '{}'::jsonb,
  "override_logo_url" text,
  "override_primary_color" character varying(7),
  "use_org_branding" boolean default true,
  "created_at" timestamp with time zone default now(),
  "updated_at" timestamp with time zone default now()
);
create table public."org_profiles" (
  "id" uuid default extensions.uuid_generate_v4() not null,
  "user_id" uuid not null,
  "org_name" text,
  "org_type" text,
  "tagline" text,
  "logo_url" text,
  "banner_url" text,
  "primary_color" character varying(7),
  "accent_color" character varying(7),
  "font_family" text,
  "website_url" text,
  "contact_email" text,
  "is_verified" boolean default false,
  "theme_preset" text,
  "show_blazion_branding" boolean default true,
  "created_at" timestamp with time zone default now(),
  "updated_at" timestamp with time zone default now()
);
create table public."questions" (
  "id" uuid default extensions.uuid_generate_v4() not null,
  "form_id" uuid not null,
  "type" text not null,
  "title" text not null,
  "description" text,
  "required" boolean default false,
  "position" integer not null,
  "options" jsonb default '[]'::jsonb,
  "settings" jsonb default '{}'::jsonb,
  "rules" jsonb default '[]'::jsonb,
  "created_at" timestamp with time zone default now()
);
create table public."responses" (
  "id" uuid default extensions.uuid_generate_v4() not null,
  "form_id" uuid not null,
  "answers" jsonb default '{}'::jsonb,
  "submitted_at" timestamp with time zone default now(),
  "respondent_ip" text,
  "metadata" jsonb default '{}'::jsonb,
  "respondent_email" text,
  "verification_method" text
);
alter table public."email_otp_verifications" add constraint "email_otp_verifications_pkey" PRIMARY KEY (id);
alter table public."file_uploads" add constraint "file_uploads_pkey" PRIMARY KEY (id);
alter table public."forms" add constraint "forms_pkey" PRIMARY KEY (id);
alter table public."forms" add constraint "forms_slug_key" UNIQUE (slug);
alter table public."org_profiles" add constraint "org_profiles_pkey" PRIMARY KEY (id);
alter table public."org_profiles" add constraint "org_profiles_user_id_key" UNIQUE (user_id);
alter table public."questions" add constraint "questions_pkey" PRIMARY KEY (id);
alter table public."responses" add constraint "responses_pkey" PRIMARY KEY (id);
alter table public."email_otp_verifications" add constraint "email_otp_verifications_form_id_fkey" FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE;
alter table public."file_uploads" add constraint "file_uploads_response_id_fkey" FOREIGN KEY (response_id) REFERENCES responses(id) ON DELETE CASCADE;
alter table public."forms" add constraint "forms_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."org_profiles" add constraint "org_profiles_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public."questions" add constraint "questions_form_id_fkey" FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE;
alter table public."responses" add constraint "responses_form_id_fkey" FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE;
alter table public."email_otp_verifications" enable row level security;
revoke all on public."email_otp_verifications" from public,anon,authenticated;
alter table public."file_uploads" enable row level security;
revoke all on public."file_uploads" from public,anon,authenticated;
alter table public."forms" enable row level security;
revoke all on public."forms" from public,anon,authenticated;
alter table public."org_profiles" enable row level security;
revoke all on public."org_profiles" from public,anon,authenticated;
alter table public."questions" enable row level security;
revoke all on public."questions" from public,anon,authenticated;
alter table public."responses" enable row level security;
revoke all on public."responses" from public,anon,authenticated;
grant INSERT on public."org_profiles" to "anon";
grant SELECT on public."org_profiles" to "anon";
grant UPDATE on public."org_profiles" to "anon";
grant DELETE on public."org_profiles" to "anon";
grant TRUNCATE on public."org_profiles" to "anon";
grant REFERENCES on public."org_profiles" to "anon";
grant TRIGGER on public."org_profiles" to "anon";
grant MAINTAIN on public."org_profiles" to "anon";
grant INSERT on public."org_profiles" to "authenticated";
grant SELECT on public."org_profiles" to "authenticated";
grant UPDATE on public."org_profiles" to "authenticated";
grant DELETE on public."org_profiles" to "authenticated";
grant TRUNCATE on public."org_profiles" to "authenticated";
grant REFERENCES on public."org_profiles" to "authenticated";
grant TRIGGER on public."org_profiles" to "authenticated";
grant MAINTAIN on public."org_profiles" to "authenticated";
grant INSERT on public."org_profiles" to "service_role";
grant SELECT on public."org_profiles" to "service_role";
grant UPDATE on public."org_profiles" to "service_role";
grant DELETE on public."org_profiles" to "service_role";
grant TRUNCATE on public."org_profiles" to "service_role";
grant REFERENCES on public."org_profiles" to "service_role";
grant TRIGGER on public."org_profiles" to "service_role";
grant MAINTAIN on public."org_profiles" to "service_role";
grant INSERT on public."forms" to "anon";
grant SELECT on public."forms" to "anon";
grant UPDATE on public."forms" to "anon";
grant DELETE on public."forms" to "anon";
grant TRUNCATE on public."forms" to "anon";
grant REFERENCES on public."forms" to "anon";
grant TRIGGER on public."forms" to "anon";
grant MAINTAIN on public."forms" to "anon";
grant INSERT on public."forms" to "authenticated";
grant SELECT on public."forms" to "authenticated";
grant UPDATE on public."forms" to "authenticated";
grant DELETE on public."forms" to "authenticated";
grant TRUNCATE on public."forms" to "authenticated";
grant REFERENCES on public."forms" to "authenticated";
grant TRIGGER on public."forms" to "authenticated";
grant MAINTAIN on public."forms" to "authenticated";
grant INSERT on public."forms" to "service_role";
grant SELECT on public."forms" to "service_role";
grant UPDATE on public."forms" to "service_role";
grant DELETE on public."forms" to "service_role";
grant TRUNCATE on public."forms" to "service_role";
grant REFERENCES on public."forms" to "service_role";
grant TRIGGER on public."forms" to "service_role";
grant MAINTAIN on public."forms" to "service_role";
grant INSERT on public."questions" to "anon";
grant SELECT on public."questions" to "anon";
grant UPDATE on public."questions" to "anon";
grant DELETE on public."questions" to "anon";
grant TRUNCATE on public."questions" to "anon";
grant REFERENCES on public."questions" to "anon";
grant TRIGGER on public."questions" to "anon";
grant MAINTAIN on public."questions" to "anon";
grant INSERT on public."questions" to "authenticated";
grant SELECT on public."questions" to "authenticated";
grant UPDATE on public."questions" to "authenticated";
grant DELETE on public."questions" to "authenticated";
grant TRUNCATE on public."questions" to "authenticated";
grant REFERENCES on public."questions" to "authenticated";
grant TRIGGER on public."questions" to "authenticated";
grant MAINTAIN on public."questions" to "authenticated";
grant INSERT on public."questions" to "service_role";
grant SELECT on public."questions" to "service_role";
grant UPDATE on public."questions" to "service_role";
grant DELETE on public."questions" to "service_role";
grant TRUNCATE on public."questions" to "service_role";
grant REFERENCES on public."questions" to "service_role";
grant TRIGGER on public."questions" to "service_role";
grant MAINTAIN on public."questions" to "service_role";
grant INSERT on public."file_uploads" to "anon";
grant SELECT on public."file_uploads" to "anon";
grant UPDATE on public."file_uploads" to "anon";
grant DELETE on public."file_uploads" to "anon";
grant TRUNCATE on public."file_uploads" to "anon";
grant REFERENCES on public."file_uploads" to "anon";
grant TRIGGER on public."file_uploads" to "anon";
grant MAINTAIN on public."file_uploads" to "anon";
grant INSERT on public."file_uploads" to "authenticated";
grant SELECT on public."file_uploads" to "authenticated";
grant UPDATE on public."file_uploads" to "authenticated";
grant DELETE on public."file_uploads" to "authenticated";
grant TRUNCATE on public."file_uploads" to "authenticated";
grant REFERENCES on public."file_uploads" to "authenticated";
grant TRIGGER on public."file_uploads" to "authenticated";
grant MAINTAIN on public."file_uploads" to "authenticated";
grant INSERT on public."file_uploads" to "service_role";
grant SELECT on public."file_uploads" to "service_role";
grant UPDATE on public."file_uploads" to "service_role";
grant DELETE on public."file_uploads" to "service_role";
grant TRUNCATE on public."file_uploads" to "service_role";
grant REFERENCES on public."file_uploads" to "service_role";
grant TRIGGER on public."file_uploads" to "service_role";
grant MAINTAIN on public."file_uploads" to "service_role";
grant INSERT on public."email_otp_verifications" to "anon";
grant SELECT on public."email_otp_verifications" to "anon";
grant UPDATE on public."email_otp_verifications" to "anon";
grant DELETE on public."email_otp_verifications" to "anon";
grant TRUNCATE on public."email_otp_verifications" to "anon";
grant REFERENCES on public."email_otp_verifications" to "anon";
grant TRIGGER on public."email_otp_verifications" to "anon";
grant MAINTAIN on public."email_otp_verifications" to "anon";
grant INSERT on public."email_otp_verifications" to "authenticated";
grant SELECT on public."email_otp_verifications" to "authenticated";
grant UPDATE on public."email_otp_verifications" to "authenticated";
grant DELETE on public."email_otp_verifications" to "authenticated";
grant TRUNCATE on public."email_otp_verifications" to "authenticated";
grant REFERENCES on public."email_otp_verifications" to "authenticated";
grant TRIGGER on public."email_otp_verifications" to "authenticated";
grant MAINTAIN on public."email_otp_verifications" to "authenticated";
grant INSERT on public."email_otp_verifications" to "service_role";
grant SELECT on public."email_otp_verifications" to "service_role";
grant UPDATE on public."email_otp_verifications" to "service_role";
grant DELETE on public."email_otp_verifications" to "service_role";
grant TRUNCATE on public."email_otp_verifications" to "service_role";
grant REFERENCES on public."email_otp_verifications" to "service_role";
grant TRIGGER on public."email_otp_verifications" to "service_role";
grant MAINTAIN on public."email_otp_verifications" to "service_role";
grant INSERT on public."responses" to "anon";
grant SELECT on public."responses" to "anon";
grant UPDATE on public."responses" to "anon";
grant DELETE on public."responses" to "anon";
grant TRUNCATE on public."responses" to "anon";
grant REFERENCES on public."responses" to "anon";
grant TRIGGER on public."responses" to "anon";
grant MAINTAIN on public."responses" to "anon";
grant INSERT on public."responses" to "authenticated";
grant SELECT on public."responses" to "authenticated";
grant UPDATE on public."responses" to "authenticated";
grant DELETE on public."responses" to "authenticated";
grant TRUNCATE on public."responses" to "authenticated";
grant REFERENCES on public."responses" to "authenticated";
grant TRIGGER on public."responses" to "authenticated";
grant MAINTAIN on public."responses" to "authenticated";
grant INSERT on public."responses" to "service_role";
grant SELECT on public."responses" to "service_role";
grant UPDATE on public."responses" to "service_role";
grant DELETE on public."responses" to "service_role";
grant TRUNCATE on public."responses" to "service_role";
grant REFERENCES on public."responses" to "service_role";
grant TRIGGER on public."responses" to "service_role";
grant MAINTAIN on public."responses" to "service_role";
create policy "Anyone can upload response files" on "storage"."objects" as PERMISSIVE for INSERT to public with check ((bucket_id = 'response-files'::text));
create policy "Form owners can view response files" on "storage"."objects" as PERMISSIVE for SELECT to public using ((bucket_id = 'response-files'::text));
create policy "Public can view org assets" on "storage"."objects" as PERMISSIVE for SELECT to public using ((bucket_id = 'org-assets'::text));
create policy "Users can upload own org assets" on "storage"."objects" as PERMISSIVE for INSERT to public with check (((bucket_id = 'org-assets'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Users manage own org profile" on "public"."org_profiles" as PERMISSIVE for ALL to public using ((auth.uid() = user_id));
create policy "Anyone can view published forms" on "public"."forms" as PERMISSIVE for SELECT to public using ((status = 'published'::text));
create policy "Users manage own forms" on "public"."forms" as PERMISSIVE for ALL to public using ((auth.uid() = user_id));
create policy "Anyone can view questions of published forms" on "public"."questions" as PERMISSIVE for SELECT to public using ((EXISTS ( SELECT 1
   FROM forms
  WHERE ((forms.id = questions.form_id) AND (forms.status = 'published'::text)))));
create policy "Users manage questions of own forms" on "public"."questions" as PERMISSIVE for ALL to public using ((EXISTS ( SELECT 1
   FROM forms
  WHERE ((forms.id = questions.form_id) AND (forms.user_id = auth.uid())))));
create policy "Anyone can upload files to responses" on "public"."file_uploads" as PERMISSIVE for INSERT to public with check (true);
create policy "Form owners view file uploads" on "public"."file_uploads" as PERMISSIVE for SELECT to public using ((EXISTS ( SELECT 1
   FROM (responses
     JOIN forms ON ((forms.id = responses.form_id)))
  WHERE ((responses.id = file_uploads.response_id) AND (forms.user_id = auth.uid())))));
create policy "Anyone can insert OTP requests" on "public"."email_otp_verifications" as PERMISSIVE for INSERT to public with check (true);
create policy "Anyone can read own OTP by email match" on "public"."email_otp_verifications" as PERMISSIVE for SELECT to public using (true);
create policy "Anyone can update own OTP" on "public"."email_otp_verifications" as PERMISSIVE for UPDATE to public using (true);
create policy "Anyone can submit responses" on "public"."responses" as PERMISSIVE for INSERT to public with check (true);
create policy "Form owners view responses" on "public"."responses" as PERMISSIVE for SELECT to public using ((EXISTS ( SELECT 1
   FROM forms
  WHERE ((forms.id = responses.form_id) AND (forms.user_id = auth.uid())))));
