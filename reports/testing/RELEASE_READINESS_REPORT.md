# Release readiness

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

**NOT PRODUCTION READY.** Access is established and read-only production audit/preflight are complete. The tested tenth migration is prepared, not applied. Critical production policy/grant/bucket gaps remain live. Local recovery succeeds; actual production-backup hosted restore remains mandatory and requires separately approved target creation.

## Required actions and release gates

1. Approve provision of a disposable hosted Supabase recovery target and configure the production direct/session-pool DATABASE_URL and target connection privately. No credentials in chat. Keep target notifications/egress isolated.
2. Back up production through the reviewed provider route, separately inventory/checksum object bytes and settings/encryption context, then successfully restore the ACTUAL backup to that approved target and compare data/schema/functions/ACL/RLS/storage/Auth behavior. Do not weaken permissions to force a restore.
3. Review ten ordered migration files and the exact maintenance plan. Rerun production catalog/preflight at cutover. Prepare a fresh backup and drain all writers/requests. Only explicit approval permits production DDL.
4. Approve precise environment/Auth fixes: three missing Production names, isolated Preview configuration, canonical Site URL and exact callback/reset allowlist, plus provider-console callback review. Do not run config push from the disposable local config.
5. After migration approval, apply only missing reviewed files in manifest order, stop on failure, verify RPC/role/ownership/storage boundaries before opening traffic, and deploy the exact approved candidate only after explicit push/merge/deploy approval. Preview artifacts built with isolated public variables must not be blindly promoted as production artifacts.
6. Require candidate smoke 14/14, then authorized disposable-identity Auth/cross-account/storage/provider workflows on the candidate, with cleanup, all engines and runtime log review. Current production 11/14 is not acceptable.
7. F05 OAuth requires real controlled sign-in after URL fixes. F26 shared backend permissions/invitations are unimplemented: decide release scope or implement separately. F28 needs real verified-domain/mailbox/customer-endpoint acceptance after mail setup. F32 requires microphone/browser dictation. Keep all four partial; counts remain 37 scoped PASS, four PARTIAL, two N/A out of 43 groups/41 applicable.

Rollback must preserve post-backup writes, objects and idempotency state. A Vercel rollback does not undo DB/environment changes; old artifact compatibility is disproved for this schema/security pair. Hold maintenance if gates fail; prefer a reviewed forward fix or tested provider-supported recovery with an explicit recovery point and acknowledged data-loss window. Never automatically drop data, reopen private buckets or disable RLS. RPO/RTO are not certified until the hosted rehearsal passes. See DEPLOYMENT_CHECKLIST.md for detailed ordered commands and stop criteria.

## Verification after the security migration

The final coordinator recorded exit 0 for all ten stages: clean install, dependency audit, lint, types, unit, real database, real browsers, fixture regression, standard production build and production startup. Initial database assertions expected anonymous empty rows; they were tightened to require SQLSTATE 42501 and null data after privilege revocation. Authenticated non-owners must have no error and zero rows. The final complete rerun passed; no tests were skipped or authorization weakened.

- 50 unit tests passed; lint has zero errors/warnings; typecheck passed; npm audit has zero advisories.
- 23 real PostgreSQL/Auth/Storage integration cases passed under migration 10.
- 58 production-mode build/browser checks passed: build plus 19 workflows each in Chromium, Linux Firefox and WebKit.
- 93 fixture aggregates passed. Original 101-case accounting expands one branding aggregate into four and includes five original unit cases already counted in the 50-unit total; do not sum these as unique tests.
- Fresh standard production build and 13 startup checks passed.
- Five production-schema migration checks passed. They reproduce three legacy leaks, verify closure under ten migrations, enforce role/storage boundaries and an added permissive-policy attack, and execute all seven RPCs against the actual production table contract using synthetic records.
- Five real Storage API groups passed: published-prefix upload, owner/private download, denied cross-account/anonymous overwrite/delete, own-prefix image writes/MIME 415/size limits, and intentional public image bytes with private metadata/mutations.
- Three local recovery checks passed on the migrated database, including data hashes over 13 tables, function definitions/owners/ACLs, policies/triggers/catalog, actual role isolation and separately checksummed Storage byte backups.
- Three mixed-version counterexamples were reproduced: old direct inserts bypass quota, old metadata writes duplicate trigger rows, and public certificate links fail after privacy changes. These are hazard proofs, not compatibility passes.

Prior live AI (six functions) and provider simulation/echo (two checks) remain evidence from the previous verified milestone and were not needlessly repeated. No real recipient/customer endpoint or physical dictation acceptance is claimed. Last public candidate-contract smoke remains 11/14, with worker 404, portal 400 instead of 401, and absent CSP; it was not rerun merely to reproduce known deployed-code differences.

## Collaboration release gate

The candidate replaces browser-local invitations with form-level access. Apply migration 11 on the isolated Preview schema before testing the UI. Preserve membership data on rollback and review revoking RPC execution if collaboration must be disabled. Hosted recovery, isolated Preview, external account/device acceptance, and production cutover approval remain open.
