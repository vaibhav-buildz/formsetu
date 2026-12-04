# Deployment checklist

- Complete every open finding and inspect the final diff.
- Provision a disposable Supabase project with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` and two verified test users. Supply isolated Resend and Gemini credentials for provider flows.
- Export and version the actual schema, constraints, indexes, RLS policies and bucket policies before destructive tests. No schema migration is currently supplied by this batch.
- Pass lint, type checks, clean install, dependency audit, standard production build and production-mode regression in all three browsers.
- Validate atomicity, ownership, deletion and recovery against the isolated database.
- Verify deployment commit, environment, logs, rollback and health before requesting deployment approval.
