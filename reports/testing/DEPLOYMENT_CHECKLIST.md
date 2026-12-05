# Controlled release checklist

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

**NOT PRODUCTION READY.** Read-only production audit, preflight and configuration inspection are complete. The candidate adds migration 11 for form collaboration. Critical production data policies remain unsafe until an approved coordinated rollout. Verified commits may be synced to this remediation branch under the user's latest instruction; main merge/default-branch/history changes and production deployment remain unapproved. Branch pushes can trigger automatic Preview builds.

## Access established

Official Supabase CLI 3.5.0 and Vercel CLI 68.6.0 are authenticated. Existing Vercel project is linked locally and ignored. Supabase explicit remote targeting identifies the existing healthy FormSetu project; local linking is optional. No secret values were displayed. If login expires, use a private terminal:

```powershell
npx --yes supabase@3.5.0 login --agent=no --output-format text
npx --yes vercel@68.6.0 login
```

Enter Supabase's browser verification code in that same terminal, not chat. Browser/device login is official; do not run bare vercel or config push. The root Supabase configuration is disposable LOCAL test configuration and must not be pushed to production.

## Concrete remaining approvals and setup

- User explicitly deferred new-project creation for approval. Proposed disposable target: `formsetu-recovery-phase4`, same organization and ap-northeast-1 region as the source, compatible PostgreSQL 17.6, private keys and isolated outbound notifications/jobs. Confirm plan limits/cost before approval. Do not reuse unrelated projects. Do not expose a cloned unsafe schema through Preview before security fixes; protect copied data and define cleanup/retention.
- Supply production direct/session-pool DATABASE_URL privately, plus a designated recovery target connection (RECOVERY_DATABASE_URL). CLI/API audit access does not establish a safe full-backup connection. No tokens/passwords/connection strings in chat, Git, logs printed to chat, or new NEXT_PUBLIC fields.
- Approve exact Production Vercel names: NEXT_PUBLIC_APP_URL, APPROVAL_SIGNING_SECRET, RESEND_API_KEY. The first is the reviewed canonical HTTPS origin; signing secret must be independent and server-only; mail key must use the authorized provider/domain. Other required Supabase/Gemini names exist but actual authenticated app/provider acceptance remains a gate.
- Preview currently has no variables and fails with supabaseUrl is required. Configure it against the approved isolated hosted project, with test-only Supabase/provider/signing/canonical settings. Keep Deployment Protection enabled and arrange authorized test access. Do not run automated Preview tests against production credentials/data.
- Supabase Authentication > URL Configuration: Site URL currently differs from canonical production; callback/reset routes do not match the allowlist. Review exact canonical callback/reset paths and approved Preview URLs, remove obsolete/broad entries as reviewed, and verify provider-console callbacks. Google/GitHub are enabled with client IDs but real sign-in is unverified. Never push local test Auth config wholesale. See [redirect configuration rules](https://supabase.com/docs/guides/auth/redirect-urls).
- Authorize designated OAuth test identities, real mailbox/domain and customer webhook test destination. Decide F26 shared collaboration scope; physical dictation requires a supported browser/microphone. These four feature groups remain partial.

## Exact ordered release gates

### Recovery provisioning and acceptance handoff

Free provisioning is approved. The authenticated CLI lists one visible organization with two active projects. In Supabase, open the organization’s Billing page and check its plan and project allowance. On New project, review the total before submitting. If there is no free slot, request approval for the displayed charge, or identify a project the owner explicitly approves pausing. The managed Restore to a New Project feature requires a paid source with physical backups. A free target can be considered for the logical restore path if its capacity and isolation are sufficient. [Supabase billing](https://supabase.com/docs/guides/platform/billing-on-supabase) · [Managed restore requirements](https://supabase.com/docs/guides/platform/clone-project)

In each project’s Connect panel, select Direct connection or Session pooler. Store the production connection as `DATABASE_URL` and the distinct recovery connection as `RECOVERY_DATABASE_URL` in secure local configuration. Before importing, verify the two project references, disable recovery sign-ups and outbound email, exclude production integrations and scheduled jobs from replay, and keep the public Data API disabled during restoration. Verify the restored policies before attaching an isolated candidate. Keep the target until verification and separately approved cleanup.

The canonical origin and an independently generated 256-bit signing secret were validated in ignored local release preparation configuration. Use a separate signing secret for Preview. Verify the sender and receiving mailbox before using the configured Resend credential. For Auth, review `/auth/callback` on the canonical and isolated preview origins, including the supported `next` flow. Password recovery actually starts with `/auth/callback?next=/reset-password`. Confirm it lands on `/reset-password` with a valid recovery session.

- OAuth. Open the protected candidate preview in a private window. Sign in with each designated Google and GitHub account, confirm the candidate callback and correct dashboard identity, then sign out and check session isolation.
- Mail and webhook. Submit synthetic data to a form wired to an authorized test inbox and a test-owned HTTPS receiver. Confirm inbox receipt and match the receiver’s event and response identifier with the submission.
- Dictation. Open a short-text question on the HTTPS preview in a browser exposing Speech Recognition. Allow the microphone, dictate a known phrase, confirm transcription and stored answer, then deny access and verify manual entry remains usable.
- Collaboration. Use Team Workspace on the isolated candidate to share a draft with separate Editor and Viewer identities. Verify acceptance by the addressed confirmed account, draft edits, Viewer denial, permission changes and removal. The owner retains publishing, settings, responses and membership administration.

1. **Review source and schema.** Current production is main ac061e4, not the remediation candidate. Re-export metadata with `node scripts/export-release-catalog.mjs`, verify with `node scripts/verify-release-catalog.mjs coverage/formsetu-audit/release-catalog-production.json`, and review policy semantics as well as structural failures. Run the SELECT-only preflight through CLI --read-only; the older DO-based preflight is for SQL Editor/psql. No migration history table currently exists. Capture existing definitions/ACLs and devise a reviewed history/baseline plan; do not blindly run db push or apply test fixtures.
2. **Establish maintenance and drain writers.** Migration 10 removes old-main anonymous raw reads; migrations 4/5 conflict with old metadata writes/public certificates. Candidate-first also fails while RPCs/profile schema are absent. A coordinated window must cover public requests, direct Supabase browser writes, app/API/background/integration writers and in-flight requests. Its enforcement mechanism is not configured here; a banner alone is insufficient. Rehearse the exact artifact/schema pair on the disposable copy.
3. **Back up production, after explicit authorization.** Take a supported recovery point and independent object inventory/bytes/config/encryption backup with checksums. Official split backup commands succeeded locally; their production form, to be run only after approval and private connection setup, is:

   ```powershell
   npx --yes supabase@3.5.0 db dump --remote="$env:DATABASE_URL" --role-only --file coverage/formsetu-audit/production-roles.sql
   npx --yes supabase@3.5.0 db dump --remote="$env:DATABASE_URL" --file coverage/formsetu-audit/production-schema.sql
   npx --yes supabase@3.5.0 db dump --remote="$env:DATABASE_URL" --data-only --use-copy -x storage.buckets_vectors -x storage.vector_indexes --file coverage/formsetu-audit/production-data.sql
   Get-FileHash coverage/formsetu-audit/production-roles.sql,coverage/formsetu-audit/production-schema.sql,coverage/formsetu-audit/production-data.sql -Algorithm SHA256
   ```

   Prefer the approved connection-string route over implicit API CLI-role provisioning. Split dumps are not a globally consistent snapshot during writes. Preserve custom Auth/Storage policies, triggers, custom-role credentials, migration history, provider settings and encryption root context separately. Managed schema definitions/Vault data are deliberately excluded by the CLI; database backups do not include Storage bytes. Never print or commit backup content.
4. **Mandatory actual-backup hosted recovery rehearsal.** Restore the actual backup into the approved isolated project through [provider-supported recovery](https://supabase.com/docs/guides/platform/clone-project) or its [logical restore procedure](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Verify data hashes/counts, schema/constraints/indexes, functions/security modes/search paths/ACLs, owners/RLS and Storage metadata, actual restored Auth login and independent object byte download via target Storage API. Isolate egress and preserve encrypted data keys. Do not strip grants/owners, remove policies or weaken permissions merely to pass. The successful same-cluster local restore supports this gate but does not complete it. Stop if any comparison fails.
5. **Fresh compatibility preflight.** Approved read-only command:

   ```powershell
   npx --yes supabase@3.5.0 db query --remote=<confirmed-project-ref> --read-only --file supabase/tests/release-preflight-query.sql --output-format json
   ```

   This prints counts/column names only. Require empty missingColumns and zero invalid JSON/expiry/quota, duplicate booking/reference and orphan counts. Latest snapshot passed; recheck against drift. Preserve data; never auto-delete problem rows. Reconfirm existing certificates/signatures references before privacy changes. Account for signing-secret change/expiry of older approval/OTP proofs.
6. **Approved database migration application.** Verify `node scripts/verify-release-manifest.mjs`: v3, eleven files, original ten checksums unchanged. Apply only missing reviewed files in this order, recording each committed file and stopping on first failure. Each file is transactional; the entire rollout is not one transaction:

   - `202612040001_atomic_operations.sql`
   - `202612040002_atomic_form_creation.sql`
   - `202612050001_verification_rate_limits.sql`
   - `202612050002_atomic_analytics.sql`
   - `202612050003_atomic_booking.sql`
   - `202612050004_atomic_upload_metadata.sql`
   - `202612050005_private_certificates.sql`
   - `202612050006_atomic_snapshot.sql`
   - `202612050007_atomic_response_metadata.sql`
   - `202612050008_production_security.sql`
   - `202612050009_form_collaboration.sql`

   Use an approved psql/admin procedure and private logs, not test baselines. Review/record migration history only after actual SQL success; do not mark unapplied versions applied. Source core schema already exists; supabase/tests/production-contract.sql deliberately recreates unsafe policies for isolated tests and must NEVER run on production.
7. **Post-migration security gate.** Re-export catalog and manually verify all policies/grants. Assert all seven RPCs/signatures/intended-role execution, no anonymous raw rows or direct response/OTP/file writes, correct profile/owner isolation, sensitive private buckets, published-prefix upload and own-prefix image mutations. Use approved disposable data only. Run race/cascade/idempotency cases on the restored production-schema target. Existing live policy gaps are not fixed until these checks pass in the approved environment.
8. **Separately approved candidate deploy.** Configure approved environment/Auth values privately and deploy the exact approved SHA while maintenance is held. A merge to main triggers production; do not merge for contribution-graph cosmetics. Preview builds with isolated public variables cannot be blindly promoted to production without correct production build configuration. Confirm actual alias SHA and Node 24.x.
9. **Smoke and authenticated acceptance.** Require `node scripts/test-live-readonly.mjs --engine=Chromium --candidate-contract` to pass 14/14: worker 200, portal 401, explicit CSP and healthy public routes. Then run approved disposable identity, confirmation/recovery/OAuth, cross-account, upload/download/delete, approval and provider delivery workflows with cleanup and all three engines. Review runtime logs within retention. Do not point local test runners at production: their guardrails reject cloud targets and they create/delete identities.
10. **Open traffic or recover.** Only reopen after every gate passes. Policy leaks, privilege failures, data/byte mismatch, invalid callbacks, repeated 5xx or candidate-contract failure block release. A Vercel artifact rollback does not revert database/environment changes; old-main compatibility is disproved. Hold maintenance and prefer reviewed forward fix or tested provider recovery. Preserve post-backup writes, idempotency and objects; acknowledge recovery-point/data-loss impact. Never reopen private buckets, erase history or disable RLS to make rollback appear successful. RPO/RTO remain uncertified until hosted rehearsal passes.

## Observed deployment and recovery facts

Production domain is verified, Node 24.x and framework defaults are confirmed. Four READY production artifacts exist; no rollback was executed. One-hour runtime logs exceed Hobby retention; the five-minute query returned no records. Twelve public login script assets match the audited Supabase project/public anon identity and Auth health returned 200; no service-role JWT was observed in that scoped scan. This does not verify server-role writes or end-to-end sign-in. Actual smoke parity failures are old deployed code, not new missing assets in the candidate.

Local reproduction: `node scripts/test-production-security-migration.mjs`, `node scripts/test-storage-isolation.mjs`, `node scripts/rehearse-local-recovery.mjs`. Full final coordinator has ten exit-0 stages. No production configuration/data/infrastructure mutation occurred. New project creation remains deferred for approval; main/deploy/history changes remain unapproved.

### Preview configuration and collaboration rollback

In Vercel Project Settings ? Environment Variables, select Preview and scope the configuration to `remediation-production-readiness` if other previews need different settings. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` from an isolated project prepared with synthetic data. Use a separate Preview signing secret and a stable HTTPS preview origin for `NEXT_PUBLIC_APP_URL`. Keep real mail and webhook destinations out of automated Preview runs. In the isolated Supabase Auth URL Configuration, allow the chosen preview origin's callback and verify password recovery through `/auth/callback?next=/reset-password`. Keep deployment protection enabled. A hosted project with recovered production records is for recovery verification under restricted access, not general Preview testing.

Apply collaboration migration 11 after 10 on the isolated schema before deploying the collaboration UI. It adds tables and an authenticated RPC while preserving the owner-only form and response policies. For rollback to a previously tested artifact compatible with migrations 1?10, retain memberships and invite hashes. If collaboration needs to be disabled during rollback, review revoking authenticated execution of `formsetu_collaboration(text,jsonb)` and regrant only after verification. Confirm the previous artifact can still serve private files and projected forms. The production `ac061e4` artifact still requires the existing coordinated rollback procedure.
