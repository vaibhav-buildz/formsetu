# Regression verification

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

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

Browser diagnostics retain expected self-signed local worker TLS errors and aborted navigations; worker activation/empty cache were separately verified on trusted localhost. This is not a claim of a completely empty browser console. The final result is verified candidate behavior, not deployment parity.

## Collaboration verification

Implementation `5b375c640b900c7df296466d45459e93b957755d` passed all eleven coordinator stages. Results include 50 unit tests, 23 database cases plus the four-identity collaboration suite, 61 build/browser checks, 93 fixture checks, and 13 startup checks. The browser run covers 20 workflows each on Chromium, Firefox and WebKit, plus the isolated build. The separate standard production build and startup passed. Lint, types and the dependency audit passed with zero reported vulnerabilities. The schema-only replica applied all eleven migrations in order.

The automated suite covers OAuth callback handling, local SMTP confirmation and reset, webhook guardrails, and synthetic dictation behavior. Real OAuth, mailbox and customer webhook delivery, and microphone acceptance remain open. Use the deployment checklist for isolated Preview setup and the manual steps. Hosted recovery remains blocked and the release verdict remains NOT PRODUCTION READY.
