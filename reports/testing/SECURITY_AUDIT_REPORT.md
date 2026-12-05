# Security verification

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

## Production audit findings - read only

Both official CLIs are authenticated. The configured active FormSetu Supabase project was positively identified; explicit remote targeting was used without requiring a local link. Catalog and configuration exports used read-only/dry-run commands. No production migration, environment change, bucket change, record write, application sign-in, push, merge or deployment occurred. Only schema/configuration metadata and aggregate data-risk counts were read; no OTP values, answer contents, file bytes or object names were retrieved.

All six existing public tables have RLS enabled, but the policies and grants expose data despite that toggle. Public forms/questions have published-row raw SELECT policies; OTP SELECT/UPDATE policies use true; responses/file metadata allow unconditional INSERT; response-files SELECT only checks bucket id and does not check ownership. Anonymous table ACLs include broad privileges such as SELECT/UPDATE/TRUNCATE. These are confirmed critical production security gaps. The prepared fixes are NOT applied to production.

All seven required RPCs and both internal state tables are absent. No public routines existed in the all-routine inventory, so current RPC grants/security modes/search paths cannot pass verification. The profiles table and avatars bucket are missing. Certificates and legacy signatures buckets are public; response-files is private but its read policy leaks ownership boundaries. Existing buckets have no file-size/MIME limits. The question_id foreign key on file_uploads is missing, and ownership/FK lookup indexes are absent (current indexes are primary/unique keys). The structural catalog gate reports 11 failures; semantic policy findings are additional and must not be reduced to that count.

Production PostgreSQL is 17.6. The aggregate snapshot had 14 forms, 64 questions, 16 responses and one file-metadata row. The SELECT-only equivalent of the prepared preflight passed: required column types exist; invalid JSON/expiry/quota, duplicate booking/reference groups and orphan question references all count zero. Storage object counts were three response-files and one org asset; no legacy certificate/signature URL references were detected. These are point-in-time compatibility checks, not a backup or proof against future drift; rerun before approved cutover.

The audit now uses pg_catalog ACLs because information_schema hides grant rows from the managed read-only role. It also inventories all public functions rather than only the required prefix. Exports and raw configuration remain ignored and contain security-sensitive metadata; no secret values were printed or committed.

## Prepared database changes and compatibility

`supabase/migrations/202612050008_production_security.sql` is the tenth versioned migration. It adds missing profile support and indexes/FK, removes confirmed unsafe public policies, revokes broad browser-role table privileges, applies restrictive ownership/service-only boundaries, creates limited own-prefix/published-form Storage policies, makes sensitive buckets private, provisions avatars and upload constraints. Only a boolean publication helper uses SECURITY DEFINER, with qualified tables and a fixed search_path; the ownership helper remains invoker and rejects anonymous role access before querying private forms. Server service-role access remains trusted and must stay server-only.

Manifest v2 appends this migration; every checksum and byte of the original nine entries is unchanged. The production-contract SQL fixture contains only reviewed table/default/constraint/grant/policy definitions, no production records. Its deliberately unsafe legacy policies are test inputs and must NEVER be applied to production. The migration passed against this actual schema-only contract and the real disposable application stack. All seven RPCs were exercised under intended roles; constraints, RLS, storage and extra permissive-policy resistance passed.

Database-first deployment is unsafe with the confirmed deployed main artifact. Main uses raw published rows and public certificates and writes file metadata separately; migration 10 removes its raw read access, migration 5 invalidates public certificate links, and migration 4 adds competing metadata writes. Main's direct submission path also avoids the new quota RPC. A coordinated maintenance/write freeze covering app, direct Supabase clients, integrations and in-flight requests is required. Candidate-first is also unsafe while RPCs/profile schema are absent. Design/test that maintenance mechanism and deploy the exact reviewed app/schema pair; do not reopen data policies to make an old artifact work.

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

No production record contents/OTPs/files were read; no production fixes were applied. See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for recovery scope and release gates.

## Form membership controls

Migration 11 keeps existing owner-only policies and gives collaborators a projected view through an authenticated RPC. Invitation tokens are stored as hashes and accepted once by the confirmed recipient. Roles cannot grant ownership. Isolated tests verified direct-table denial, cross-form denial, concurrent acceptance, expiry, revocation and removal. Production rollout remains pending.
