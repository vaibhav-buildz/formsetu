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


## Phase 4: establish access and execute a controlled release

Initial access checks (Vercel findings are superseded below): Supabase CLI 3.5.0 returns AccessTokenRequiredError; Vercel CLI 68.6.0 reports logged out. Neither executable is globally installed/on PATH, but both official packages run through npx. No Supabase project ref or `.vercel/project.json` link was found. No configured `SUPABASE_ACCESS_TOKEN`, `DATABASE_URL`, `SUPABASE_DB_URL`, `SUPABASE_DB_PASSWORD`, `VERCEL_TOKEN`, `VERCEL_PROJECT_ID`, or `VERCEL_ORG_ID` was detected. Authentication and linkage are separate; neither has been established automatically.

### One operator setup checklist

1. In a private terminal at this checkout, authenticate through the official flows:

   ```powershell
   npx --yes supabase@3.5.0 login --agent=no --output-format text
   npx --yes supabase@3.5.0 projects list
   npx --yes vercel@68.6.0 login
   npx --yes vercel@68.6.0 whoami
   ```

   For token-based setup, populate the named variables through secure local environment configuration instead. Do not paste tokens, passwords, connection strings or environment values into chat. `export-release-catalog.mjs` loads ignored `.env.local` using Node's environment-file parser and preserves existing process variables. Shell commands do not automatically load that file; use the authenticated CLI or a privately configured shell. Do not run bare `vercel`, `db push`, remote `db reset`, deploy, rollback or environment-changing commands during access setup.

2. Confirm the existing Supabase project in Dashboard > Project Settings > General and Connect. Set non-secret `SUPABASE_PROJECT_REF` to that existing project's reference. Project enumeration needs `projects_read`; read-only query requires `database_read` and the appropriate production-branch read permission. Linking can additionally require `project_admin_read` and pooler metadata access. CLI login does not replace the database password for a direct connection. Do not grant write access merely to complete this read audit. If scoped read access cannot export the necessary catalog, use an administrator's private SQL Editor export instead.

   ```powershell
   # Optional local linkage, only after confirming the existing project:
   npx --yes supabase@3.5.0 link --project-ref "$env:SUPABASE_PROJECT_REF"
   # Explicit remote project targeting does not require linking:
   node scripts/export-release-catalog.mjs
   node scripts/verify-release-catalog.mjs coverage/formsetu-audit/release-catalog-production.json
   ```

   The exporter uses `--remote=<confirmed-ref> --read-only`, never an unrestricted query fallback. Missing RPCs will correctly fail verification. Review all policy expressions, competing permissive policies, ownership, constraints, indexes, RPC overloads and ACLs manually. Save outputs privately. For the existing compatibility DO block use SQL Editor or psql with a secure `DATABASE_URL` connection and the existing `release-preflight.sql`; the CLI's SELECT-only read mode deliberately rejects DO/BEGIN. No production preflight has run here. Required database access includes catalog visibility, storage bucket metadata and SELECT over applicable application tables; migration DDL privileges are a later approval decision.

3. Confirm the existing Vercel project under the correct team. The required access is read access to project settings, Git metadata, domains/protection, deployment metadata/build logs, environment-variable names/scopes and runtime logs. No deployment or settings write permission is needed for inspection. From Vercel Project > Settings inspect Git, Build and Deployment, Environment Variables and Domains. From Deployments select the actual Production alias and record its commit and prior known-good deployment. Inspect project Logs and Deployment Protection. If API authentication is preferred, configure `VERCEL_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_ORG_ID` securely.

   ```powershell
   # Existing project only; replace the non-secret team/project placeholders.
   npx --yes vercel@68.6.0 link --yes --scope '<existing-team>' --project '<existing-project-id>'
   npx --yes vercel@68.6.0 project inspect '<existing-project-id>' --scope '<existing-team>' > coverage/formsetu-audit/vercel-project-private.txt
   npx --yes vercel@68.6.0 inspect formsetu-tau.vercel.app --scope '<existing-team>' --json > coverage/formsetu-audit/vercel-deployment-private.json
   npx --yes vercel@68.6.0 inspect formsetu-tau.vercel.app --scope '<existing-team>' --logs > coverage/formsetu-audit/vercel-build-private.log
   npx --yes vercel@68.6.0 env ls --environment production --scope '<existing-team>' > coverage/formsetu-audit/vercel-env-names-private.txt
   npx --yes vercel@68.6.0 logs --environment production --since 1h --limit 100 --json --scope '<existing-team>' > coverage/formsetu-audit/vercel-runtime-private.jsonl
   ```

   `env ls --json` can include readable values in this CLI version: do not use it. Do not use `env pull` merely to inspect names. Logs may include historic private application output, so do not echo or paste them into chat. Runtime log CLI support is for team-owned projects and depends on access/retention; use the dashboard if unavailable. Verify actual repository, production branch, canonical alias SHA, root directory, `npm ci`, `npm run build`, Node 24.x, production/preview environment names, callbacks, Supabase connectivity and rollback artifact availability. These remain unknown until access succeeds. Public worker/portal/CSP behavior alone cannot identify the exact deployed commit.

4. Finish external acceptance setup in the same handoff: configured OAuth providers plus test accounts; an authorized test mailbox/domain and webhook endpoint; microphone access in a supported browser. Decide whether F26 shared backend roles/invitations are in release scope; the current implementation only supports local account-scoped folders. Provide a disposable hosted Supabase target and approve any billable project creation/clone separately. Securely preserve Auth settings/OAuth secrets/SMTP configuration, Storage bucket configuration and object bytes, environment settings, API/signing keys, extension/integration settings and migration history. Do not send these values through chat.

### Exact release order and stop gates

1. **Identify and freeze.** Obtain actual deployed SHA and production catalog/preflight evidence. Verify the nine-file checksum manifest; prepare any additional confirmed policy fixes as new migrations. Define and test a write freeze covering browser/direct Supabase writes, app requests, jobs and integrations, then drain in-flight writes. Its enforcement is not configured here. Do not treat a maintenance banner as a freeze.
2. **Production backup, after explicit authorization.** Take a provider-supported backup/recovery point and separate object backup with checksums and a matching inventory. For an approved logical backup, the official CLI's split commands were tested locally:

   ```powershell
   # DATABASE_URL must already be supplied privately; direct/session pooler, not transaction pooler.
   npx --yes supabase@3.5.0 db dump --remote="$env:DATABASE_URL" --role-only --file coverage/formsetu-audit/production-roles.sql
   npx --yes supabase@3.5.0 db dump --remote="$env:DATABASE_URL" --file coverage/formsetu-audit/production-schema.sql
   npx --yes supabase@3.5.0 db dump --remote="$env:DATABASE_URL" --data-only --use-copy -x storage.buckets_vectors -x storage.vector_indexes --file coverage/formsetu-audit/production-data.sql
   Get-FileHash coverage/formsetu-audit/production-roles.sql,coverage/formsetu-audit/production-schema.sql,coverage/formsetu-audit/production-data.sql -Algorithm SHA256
   ```

   These commands must not be run without the approved access/window. Use the connection-string route to avoid implicit CLI database-role provisioning. Managed schema definitions/Vault data are deliberately excluded by the CLI. Preserve custom Auth/Storage policies/triggers separately; do not replace managed schemas with test fixtures. Split files are not automatically one consistent snapshot during concurrent writes. Preserve custom role credentials separately and preserve the source encryption context if Vault/column encryption is used. Prefer the provider's supported new-project restore/clone workflow when available; it requires explicit approval, a known recovery point and target egress isolation.
3. **Restore the actual backup into the approved disposable target.** Use [Supabase's restore workflow](https://supabase.com/docs/guides/platform/clone-project) or a reviewed logical restore into a freshly provisioned compatible Supabase project, following its [CLI recovery guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Do not replay managed realtime/Vault definitions as the restricted postgres role, remove ACLs or weaken RLS to force success. Compare data digests/counts, owners/ACLs, functions, triggers, RLS, constraints/indexes and bucket metadata. Test real Auth login/session behavior and download independently restored object bytes through the target Storage API. Preserve encryption keys and disable real outbound notifications on the isolated copy. Stop if any evidence differs. Our successful same-cluster local rehearsal is supporting evidence, not completion of this actual-production-backup gate.
4. **Compatibility preflight and application-pair rehearsal.** Run the prepared catalog and preflight on production read-only and on its restored copy. Inspect existing expiry/quota/version JSON, duplicates/orphans and current triggers/constraints. Rehearse old artifact plus migrations and candidate plus migrations on that copy. Old local main separately writes upload metadata and public certificates; database-first compatibility is not established. Require a coordinated cutover until the exact deployed version has been tested. New signing secrets can invalidate older approval links; expire/reissue old proofs rather than preserving unsafe fallback behavior without review.
5. **Approved migration sequence only.** Record applied migration history; apply only the missing reviewed files in manifest order, stopping on any error. Each file is transactional; the whole release is not one atomic transaction. Do not blindly run `db push` against an unbaselined production schema. Ordered files:

   - `202612040001_atomic_operations.sql`
   - `202612040002_atomic_form_creation.sql`
   - `202612050001_verification_rate_limits.sql`
   - `202612050002_atomic_analytics.sql`
   - `202612050003_atomic_booking.sql`
   - `202612050004_atomic_upload_metadata.sql`
   - `202612050005_private_certificates.sql`
   - `202612050006_atomic_snapshot.sql`
   - `202612050007_atomic_response_metadata.sql`

6. **Post-migration security gate before reopening writes.** Re-export catalog; check all seven RPC signatures/role execution/search paths; compare all policies/grants/constraints/indexes; verify bucket privacy and own-prefix upload/download/delete rejection. Exercise owner/non-owner/anonymous and service roles with disposable approved data. Check atomic quota, booking, idempotency, snapshot and metadata races on the disposable production-schema copy. Stop if the deployed old artifact can still write concurrently or relies on public certificate access.
7. **Candidate deployment, separately approved.** Set the reviewed environment values privately, deploy the exact approved SHA while the write freeze is held, and confirm the actual alias maps to it. A Git push may auto-deploy; approval must include that effect. No push/merge/deploy is authorized by this checklist.
8. **Production smoke and authenticated acceptance.** Run `node scripts/test-live-readonly.mjs --engine=Chromium --candidate-contract`. Require worker 200, portal missing-identity 401 and explicit CSP, canonical HTTPS/HSTS and healthy runtime logs. Then run approved disposable identity/response/upload flows, cross-account isolation, confirmation/recovery/OAuth and real recipient/provider delivery. A production-safe cleanup plan is required; never point the existing local test runners at production because they create/delete identities. Complete three-engine authenticated acceptance on the candidate deployment with designated test data.
9. **Open writes or recover.** Reopen writes only after all gates pass. Any policy leak, invalid grants, data/byte mismatch, failed callback/login, repeated 5xx or missing candidate contract blocks release. Capture the last committed migration and recovery point. Artifact rollback is safe only after proving compatibility with applied triggers/private buckets; otherwise retain the freeze and use a reviewed forward fix or provider-supported recovery. Account for new writes since backup, reconcile object bytes/metadata and retest identity/security before reopening. Never automatically drop data, reopen certificates, disable policies or erase retry history. Record achievable RPO/RTO from the actual hosted rehearsal; no numeric production recovery promise is currently supported.

Local reproduction only: `node scripts/rehearse-local-recovery.mjs`. It targets the fixed disposable container, has no cloud switch, preserves ACLs and automatically removes its owned scratch database/fixtures. Its ignored archive and checksums are documented in REMEDIATION_REPORT.md. No app/dependency changes were made in Phase 4, so the previously verified application regression was not rerun unnecessarily.

The official Supabase login flow requires its browser verification code in the local CLI terminal; enter it there, never in chat. Interactive login uses `--agent=no --output-format text` because automatic agent JSON mode cannot prompt. Vercel uses browser device consent. Both flows were initiated at the user's request; access remains pending until authentication checks succeed.

The isolated `test-release-cutover.mjs` now reproduces quota bypass, duplicate file metadata and broken public certificate links under old-main patterns. All three expected hazards were observed. This strengthens the write-freeze requirement; it does not certify the unknown deployed artifact.


### Completed Vercel access; pending approved configuration changes

Vercel login/link and read-only verification are complete for the existing project. Do not repeat them merely to establish access. Actual repo/branch/production SHA, Node 24.x, framework/default command settings, primary verified domain, protection and artifact inventory are recorded in REMEDIATION_REPORT.md. The missing Production variable names are NEXT_PUBLIC_APP_URL, APPROVAL_SIGNING_SECRET and RESEND_API_KEY. Preview has no variables and its build failure is a missing Supabase URL. Prepare Production values privately and Preview values against an approved isolated hosted Supabase project; applying those environment changes still requires explicit approval. Do not reuse Production service credentials in an automated Preview test environment. No authenticated production E2E or provider call was performed from these inspections.

Current production rollback artifact is known, but old-main/candidate-database compatibility is not safe. The new application commit and reviewed migrations need a coordinated cutover. Existing deployment protection must remain enabled; arrange authorized test access for Preview. Runtime log inspection is limited by Hobby retention; the tested 5-minute window had zero records.
