# Disposable database verification

Use a disposable Supabase project with an empty dataset. The application currently lacks a complete baseline schema migration, so obtain a schema-only export from the project administrator before applying the incremental migration. Do not apply the incremental migration to production as part of testing.

Required tools are Docker Desktop with its Linux engine, Supabase CLI, and PostgreSQL client tools, or access to a disposable hosted Supabase project.

```powershell
npx supabase init
npx supabase start
npx supabase status
```

Provision the exported baseline schema in the disposable database, review its RLS policies and grants, then apply `supabase/migrations/202612040001_atomic_operations.sql` using `psql --set ON_ERROR_STOP=1 --file supabase/migrations/202612040001_atomic_operations.sql` with `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` and `PGPASSWORD` set privately for that database. Avoid putting the password into command arguments.

Provide `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APPROVAL_SIGNING_SECRET`, and `NEXT_PUBLIC_APP_URL` to a test-only application process. Supply test-scoped `GEMINI_API_KEY` and `RESEND_API_KEY` only for provider acceptance. Create two disposable verified users through Auth, each owning separate forms.

Run owner/non-owner/anonymous operations against every route. Assert stored ownership, publication, response records, expiry/password gates and portal identity. For quota testing, simultaneously submit more than the configured limit and inspect the response count. For reorder testing, include duplicate IDs and a foreign question, then verify all positions remain unchanged on rejection. For approval testing, submit the same stage concurrently and verify one transition and one notification. Repeat after an application and database restart.

Incremental rollback removes the two new functions after rolling the application back to its prior artifact. It does not delete rows. Validate rollback against a disposable snapshot first. The response insertion RPC preserves `verification_method` when the column exists and uses the stable response columns otherwise. Both schema variants require real database tests.

This procedure is an infrastructure prerequisite, not evidence of executed database testing. RLS, grants, constraints, optional columns and baseline compatibility remain unverified.
