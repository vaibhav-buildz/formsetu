# Deployment checklist

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

- [x] Verify clean install, zero npm advisories, lint/types and unit tests.
- [x] Apply and test candidate migrations only on the isolated stack.
- [x] Verify real owner/non-owner/anonymous workflows, transaction races and deletion.
- [x] Verify all three engines, with Firefox in the official non-root Linux container, without disabling browser security.
- [x] Execute the original 101-case accounting and fresh standard production build/startup.
- [x] Review CI YAML and pin Node 24.x.
- [x] Pass the full Firefox workflow suite on the provided Linux Docker runner.
- [ ] Obtain a schema-only production export, including policies, grants, constraints and bucket configuration. Compare it with every migration; do not apply `supabase/tests/` fixtures to production.
- [ ] Review anonymous Supabase REST access, private raw form/question/response/OTP data, and storage policies.
- [ ] Supply public canonical URL, dedicated signing secret, provider settings and callback allowlists privately in Vercel/Supabase.
- [x] Verify six live AI functions and official vendor delivery fixtures.
- [ ] Verify real domain/mailbox and customer-specific webhook delivery, OAuth and physical dictation as required.
- [ ] Verify backup/restore in a disposable copy and approve the ordered migration/application rollout.
- [ ] Obtain explicit approval before push, merge, cloud migration or deployment.
- [ ] Verify deployed commit, worker, CSP, runtime and authenticated production acceptance after approved rollout.

Rollback: retain the database snapshot and previous reviewed artifact. Prefer rolling forward; application/RPC versions must match. Do not drop application data, erase idempotency history, or automatically reopen certificate buckets. Review function/trigger removal in reverse dependency order against a disposable restore before any production rollback.


## Consolidated operator actions for Phase 3

These are prerequisites for review, not approval to deploy. Keep credentials in secure environment configuration, never chat.

1. **Supabase schema access:** open the existing project ? SQL Editor. Run `supabase/tests/release-catalog.sql` and privately save the JSON result to ignored `coverage/formsetu-audit/release-catalog-production.json`. Alternatively configure `DATABASE_URL` (direct/session-pool database connection with catalog visibility) privately, or `SUPABASE_ACCESS_TOKEN` plus the project reference for authorized management access. Neither is configured here. The anon/service API keys cannot establish the full catalog. From an administrator workstation with psql:

   ```powershell
   psql "$env:DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -f supabase/tests/release-catalog.sql > coverage/formsetu-audit/release-catalog-production.json
   node scripts/verify-release-catalog.mjs coverage/formsetu-audit/release-catalog-production.json
   psql "$env:DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/tests/release-preflight.sql
   ```

   The current production verifier is expected to fail until missing migrations and any reviewed policy fixes are applied. Inspect every existing permissive policy: adding a restrictive-looking policy does not neutralize another permissive policy. Compare owner checks on forms/questions/responses/profiles/org profiles; deny raw anonymous form/response/OTP/file/key/rate access; verify authenticated writes cannot change foreign ownership or submit raw responses outside the guarded service path. Confirm service-role use stays server-only. Storage must keep response-files/certificates private; public avatars/org-assets require own-prefix mutations. Inspect unexpected policies, grants and function overloads manually. Do not copy inferred test policies blindly into production.

2. **Vercel read access:** open the FormSetu project ? Settings ? Git (repository/production branch), Build and Deployment (root, install/build commands and Node version), Environment Variables, and Domains. Open Deployments ? current Production alias ? deployment details/build logs, then project Logs for runtime failures. Privately configure `VERCEL_TOKEN`, `VERCEL_PROJECT_ID`, and `VERCEL_ORG_ID` if API inspection is preferred. None is configured and `.vercel/project.json` is absent. Repository connection, production branch, exact live commit, overrides, callbacks and logs remain unverified. Do not relink or redeploy as a side effect of inspection. See [Vercel project settings](https://vercel.com/docs/project-configuration/project-settings) and [environment scopes](https://vercel.com/docs/environment-variables).

3. **Private release environment:** verify Production and Preview separately: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, server-only `SUPABASE_SERVICE_ROLE_KEY`, public canonical HTTPS `NEXT_PUBLIC_APP_URL`, independent server-only `APPROVAL_SIGNING_SECRET`, `GEMINI_API_KEY` and optional `GEMINI_MODEL`, and `RESEND_API_KEY`. The local workspace lacks canonical URL/signing-secret values; Vercel presence remains unknown. Review actual sender/domain requirements in mail templates. Supabase ? Authentication ? URL Configuration must allow only intended HTTPS callback/reset URLs; Providers must have the intended OAuth clients configured. Confirm Auth email confirmation and SMTP behavior. Do not expose service/signing/provider keys through NEXT_PUBLIC variables.

4. **Acceptance and recovery:** provide configured OAuth test accounts, an explicitly authorized test mailbox/domain and customer webhook endpoint, and a supported microphone/browser session. Decide whether shared collaboration is required for release or keep it explicitly unavailable. Obtain a provider-supported backup/PITR restore test in a disposable copy, plus a separate Storage object backup; the local full restore attempts did not pass.

## Ordered release procedure ? requires explicit approval

1. Freeze and identify the reviewed application commit and production schema snapshot. Validate all nine migration digests with `node scripts/verify-release-manifest.mjs`. Capture existing function definitions, ACLs, policies, constraints and bucket flags privately for rollback.
2. Review production catalog and preflight output. Resolve every confirmed difference in a new versioned migration, then apply the exact production schema plus candidate migrations to a separate disposable project. Never apply `supabase/tests/baseline.sql` or storage fixtures to production. Existing nine migrations are the prepared missing-RPC/transaction changes; do not squash or reapply them without checking migration history.
3. Exercise real roles, atomic writes and storage access on that copy. Verify backup restore and object recovery. Confirm old application compatibility with new triggers and certificate privacy; drain writes during the cutover if compatibility is not established. Form-row locks can briefly serialize busy submissions; check table sizes/lock timeouts and maintenance duration. Changing certificate privacy invalidates permanent public links, requiring candidate signed-link handling.
4. Present schema differences, policy fixes, exact commands, artifact commit, recovery evidence and maintenance plan for explicit production approval. Push/merge/deploy approval is also required; Git integration may auto-deploy on a push, so approve that effect before pushing.
5. After approval only, take fresh backups, apply reviewed migrations in manifest order, configure reviewed environment values and deploy the exact approved commit. Each SQL migration is transactional; the nine-file rollout is not one global transaction. Stop on the first failure, record which files committed, and inspect before continuing.
6. Validate canonical HTTPS/domain, Supabase connectivity and runtime logs. Verify `/sw.js` returns 200 JavaScript, manifest availability, CSP/HSTS, anonymous private reads rejected, candidate portal missing-identity response 401, owner/non-owner isolation, callback URLs, all seven RPC privileges, real controlled upload/download/delete, provider delivery and OTP. Run `node scripts/test-live-readonly.mjs --engine=Chromium --candidate-contract` for the stricter candidate gate (portal 401 and explicit CSP assertions). Its current result is 11/14 with three deployment parity failures. The default legacy mode retains the older portal 400 contract for historical comparison; do not use its 12/13 result as post-rollout approval.

## Recovery procedure

Record the prior deployment and database schema/version before cutover. If writes are stopped, retain that state until smoke checks pass. Roll back the application only when it is compatible with the already-applied schema/triggers and private certificates; otherwise use a reviewed forward fix or maintain the write freeze. A Vercel artifact rollback does not roll back database or environment changes. Preserve new responses, idempotency history and storage objects. Restore a database only through a tested provider-supported process with explicit recovery approval and an acknowledged recovery point/data-loss window. Do not automatically drop tables/functions, reopen private buckets, remove rate limits or replay a full dump into the live project. Reconcile new writes and object metadata after recovery, then rerun identity/storage/transaction checks before reopening writes.
