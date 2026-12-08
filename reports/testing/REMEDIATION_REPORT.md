# Consolidated FormSetu remediation and release report

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

**Verdict: NOT PRODUCTION READY.** The candidate is locally verified, but confirmed critical production policies remain unfixed until the approved maintenance/backup/restore/migration/deployment sequence. No production mutations were performed.

## Production audit findings - read only

Both official CLIs are authenticated. The configured active FormSetu Supabase project was positively identified; explicit remote targeting was used without requiring a local link. Catalog and configuration exports used read-only/dry-run commands. No production migration, environment change, bucket change, record write, application sign-in, main merge or production deployment occurred. Verified remediation-branch synchronization is now explicitly authorized. Only schema/configuration metadata and aggregate data-risk counts were read; no OTP values, answer contents, file bytes or object names were retrieved.

All six existing public tables have RLS enabled, but the policies and grants expose data despite that toggle. Public forms/questions have published-row raw SELECT policies; OTP SELECT/UPDATE policies use true; responses/file metadata allow unconditional INSERT; response-files SELECT only checks bucket id and does not check ownership. Anonymous table ACLs include broad privileges such as SELECT/UPDATE/TRUNCATE. These are confirmed critical production security gaps. The prepared fixes are NOT applied to production.

All seven required RPCs and both internal state tables are absent. No public routines existed in the all-routine inventory, so current RPC grants/security modes/search paths cannot pass verification. The profiles table and avatars bucket are missing. Certificates and legacy signatures buckets are public; response-files is private but its read policy leaks ownership boundaries. Existing buckets have no file-size/MIME limits. The question_id foreign key on file_uploads is missing, and ownership/FK lookup indexes are absent (current indexes are primary/unique keys). The structural catalog gate reports 11 failures; semantic policy findings are additional and must not be reduced to that count.

Production PostgreSQL is 17.6. The aggregate snapshot had 14 forms, 64 questions, 16 responses and one file-metadata row. The SELECT-only equivalent of the prepared preflight passed: required column types exist; invalid JSON/expiry/quota, duplicate booking/reference groups and orphan question references all count zero. Storage object counts were three response-files and one org asset; no legacy certificate/signature URL references were detected. These are point-in-time compatibility checks, not a backup or proof against future drift; rerun before approved cutover.

The audit now uses pg_catalog ACLs because information_schema hides grant rows from the managed read-only role. It also inventories all public functions rather than only the required prefix. Exports and raw configuration remain ignored and contain security-sensitive metadata; no secret values were printed or committed.

## Prepared database changes and compatibility

`supabase/migrations/202612050008_production_security.sql` is the tenth versioned migration. It adds missing profile support and indexes/FK, removes confirmed unsafe public policies, revokes broad browser-role table privileges, applies restrictive ownership/service-only boundaries, creates limited own-prefix/published-form Storage policies, makes sensitive buckets private, provisions avatars and upload constraints. Only a boolean publication helper uses SECURITY DEFINER, with qualified tables and a fixed search_path; the ownership helper remains invoker and rejects anonymous role access before querying private forms. Server service-role access remains trusted and must stay server-only.

Manifest v2 appends this migration; every checksum and byte of the original nine entries is unchanged. The production-contract SQL fixture contains only reviewed table/default/constraint/grant/policy definitions, no production records. Its deliberately unsafe legacy policies are test inputs and must NEVER be applied to production. The migration passed against this actual schema-only contract and the real disposable application stack. All seven RPCs were exercised under intended roles; constraints, RLS, storage and extra permissive-policy resistance passed.

Database-first deployment is unsafe with the confirmed deployed main artifact. Main uses raw published rows and public certificates and writes file metadata separately; migration 10 removes its raw read access, migration 5 invalidates public certificate links, and migration 4 adds competing metadata writes. Main's direct submission path also avoids the new quota RPC. A coordinated maintenance/write freeze covering app, direct Supabase clients, integrations and in-flight requests is required. Candidate-first is also unsafe while RPCs/profile schema are absent. Design/test that maintenance mechanism and deploy the exact reviewed app/schema pair; do not reopen data policies to make an old artifact work.

## Authenticated deployment/configuration findings

Vercel project FormSetu is linked locally to existing `prj_hkWxAUnTtaIuIqbsjyOAgfwWchZT`. Repository is `vaibhav-buildz/formsetu`; Production branch is main. The canonical production alias maps to READY `dpl_EMaERukyt1RZsKHBHauYPKRFSET9`, commit `ac061e496154d7a72c11ce5d14399319c3637992`, exactly local main. The failed remediation preview is still `e1a4c75000f74f3713a13932e507974c313fc840`. Production runs Node 24.x and Next 16.3.0; failed Preview used Next 16.5.0. Framework defaults have no explicit root/build/install/output overrides, and the build log uses npm run build. No explicit npm ci override is set.

Production is missing NEXT_PUBLIC_APP_URL, APPROVAL_SIGNING_SECRET and RESEND_API_KEY. Supabase URL/anon/service-role and Gemini variable names are present; values were not printed or copied. Preview has no variables; captured build logs confirm supabaseUrl is required during portal route configuration. Preview needs approved isolated hosted service settings, not production credentials for automated testing.

The verified primary domain has no redirect. Deployment protection is all_except_custom_domains and must remain enabled. Four READY production artifacts are listed, but old artifacts are not automatically compatible with new DB policies/triggers. The 1-hour runtime log query exceeded Hobby retention; the 5-minute query succeeded with zero records, which does not establish global runtime health. Build/runtime raw logs remain private. The link command refreshed an ignored local OIDC credential; duplicate ignore entries were reverted, and no production configuration was changed.

The worker/portal/CSP smoke failures are now proven deployed-code differences: actual main lacks the worker asset and CSP config and returns the older portal 400 contract. The tested candidate supplies worker 200, CSP and portal 401. Database migrations cannot fix an absent deployed asset or replace these route contracts.

Supabase configuration dry-run wrote nothing. Google/GitHub are enabled with client IDs configured. Site URL is HTTPS but differs from the canonical production alias; neither canonical callback nor reset URL matches the current allowlist under documented wildcard rules. Fix/review these exact URL settings after approval. End-to-end OAuth and provider-console callback correctness remain unverified; do not infer success from enabled flags. Do not push the local Supabase test configuration to production.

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

## Recovery evidence and remaining gate

The owner subsequently authorized free-only target provisioning. The CLI authenticated and listed two active projects in the sole visible organization. Free capacity for a third project is unconfirmed, and both recovery connection settings are absent. No hosted backup or restore ran. The checklist records plan verification, isolation steps, the exact Auth flows, and manual acceptance steps. The canonical URL and a 256-bit signing secret were validated locally in ignored configuration. Live configuration changes remain approval gates.

The local failures under postgres were resolved by using the already-existing local Supabase administrator, preserving all owners, grants, policies and triggers. The migrated full-database restore succeeds into a clean template0 scratch database in one transaction, with nonempty synthetic Auth/response/file fixtures and semantic ACL/data comparison. It does not disable policies/triggers or strip owners/privileges.

This is a same-cluster local recovery rehearsal: roles, binaries and encryption context are reused. It does not certify the actual production backup, a new hosted Auth/Storage service, or independent Vault/root-key recovery. Storage byte backups were checksummed and read from disk; they were not restored through a new target Storage API. Official local roles/schema/data CLI exports also succeeded with separate checksums. Managed schema customizations, Auth settings/identities/credentials, object bytes, migration history and encryption context need the provider-supported recovery procedure.

User decision: leave new disposable-project creation for explicit approval. No hosted project was created. Secure production direct/session-pool DATABASE_URL and a designated disposable restore target remain prerequisites for an actual production-backup rehearsal. Full hosted recovery remains a mandatory release gate, not waived by local success.

Latest migrated local archive SHA-256: 2da6a10689a76b48eb2a73c62740eb0580eec4f4f7652bb9d488f0253ba775b2. Catalog SHA-256: ec55dd0e9d57ec217648800c699bb631e8ebbb9b17890dfeee993fd01ab70d1c. Each synthetic byte backup SHA-256: da04d1ed883eab9ed9d00bc7539b741b064d942a96a493221790aaa2af4b1d50. Private evidence: coverage/formsetu-audit/recovery/results.json and provider-backup-checksums.json. Owned scratch DBs/users/assets were cleaned; source stack preserved.

## Required actions and release gates

1. Approve provision of a disposable hosted Supabase recovery target and configure the production direct/session-pool DATABASE_URL and target connection privately. No credentials in chat. Keep target notifications/egress isolated.
2. Back up production through the reviewed provider route, separately inventory/checksum object bytes and settings/encryption context, then successfully restore the ACTUAL backup to that approved target and compare data/schema/functions/ACL/RLS/storage/Auth behavior. Do not weaken permissions to force a restore.
3. Review ten ordered migration files and the exact maintenance plan. Rerun production catalog/preflight at cutover. Prepare a fresh backup and drain all writers/requests. Only explicit approval permits production DDL.
4. Approve precise environment/Auth fixes: three missing Production names, isolated Preview configuration, canonical Site URL and exact callback/reset allowlist, plus provider-console callback review. Do not run config push from the disposable local config.
5. After migration approval, apply only missing reviewed files in manifest order, stop on failure, verify RPC/role/ownership/storage boundaries before opening traffic, and deploy the exact approved candidate only after explicit push/merge/deploy approval. Preview artifacts built with isolated public variables must not be blindly promoted as production artifacts.
6. Require candidate smoke 14/14, then authorized disposable-identity Auth/cross-account/storage/provider workflows on the candidate, with cleanup, all engines and runtime log review. Current production 11/14 is not acceptable.
7. F05 OAuth requires real controlled sign-in after URL fixes. F26 shared backend permissions/invitations are unimplemented: decide release scope or implement separately. F28 needs real verified-domain/mailbox/customer-endpoint acceptance after mail setup. F32 requires microphone/browser dictation. Keep all four partial; counts remain 37 scoped PASS, four PARTIAL, two N/A out of 43 groups/41 applicable.

Rollback must preserve post-backup writes, objects and idempotency state. A Vercel rollback does not undo DB/environment changes; old artifact compatibility is disproved for this schema/security pair. Hold maintenance if gates fail; prefer a reviewed forward fix or tested provider-supported recovery with an explicit recovery point and acknowledged data-loss window. Never automatically drop data, reopen private buckets or disable RLS. RPO/RTO are not certified until the hosted rehearsal passes. See DEPLOYMENT_CHECKLIST.md for detailed ordered commands and stop criteria.

## Complete commit ledger

Baseline `3962b0d25c663f3c05ce062055017badb2227645` was already verified and was not repeated. The following ledger includes all preserved milestones through the implementation snapshot; the final report commit hash appears in the final reply.

- `67b400e50c073454aa4dac79f6e1d3b748902b88` - fix(security): remove sensitive OTP logging and opaque provider errors
- `fc711df56e79ac2c29be049e223f8cf13d9fbae0` - fix(api): filter public form settings and booking availability
- `28782ccc907ab6b00358dcd5ec83c747de6d0690` - fix(security): serialize approval decisions before notifications
- `795f6c6c84ca483a8b2ffe281bcdb515375093b0` - feat: add authentication, api routes, and deployment documentation (concurrent/user commit; preserved)
- `cc2dbf0ed085d80e15590d645b8bb4412f949874` - fix(auth): enforce owner and respondent identity on private reads
- `85815bd94d65aef0114f45ee012c579f1c31f037` - refactor(ai): type provider configuration and preserve lazy clients
- `6257e0d2dbb56626892b2dc627f6d6d24b9247f4` - fix(api): scope developer access to matching form credentials
- `3f342e2873f1129d0f262435db342fd7e5968e60` - fix(lint): type voice recognition and stop it on unmount
- `5ba26bce83e75e77823c288a76df7362586cb6fe` - fix(db): add transactional quotas reordering and idempotency
- `e1a4c75000f74f3713a13932e507974c313fc840` - feat: add user profile page, authentication routes, and form management API endpoints (concurrent/user commit; preserved)
- `e73f8a061545f1e809ab75b651608150770ae3ed` - fix(lint): type form data and synchronize component state safely
- `02004951457fd3dcb720e429227f08476f705397` - fix(security): bind OTP verification to browser and rate limit attempts
- `57885347abbe7f5ea86245ec5d5c30e59c40b4b7` - fix(security): reject foreign-origin API mutations
- `2810a80b28b461549d1768896cfa3f50c78ce401` - fix(db): serialize analytics counters without losing settings
- `1fd2df2974f3fa3254eaa771ca9fa301d6e48bc0` - fix(db): reject stale form settings updates
- `4d36ebbaab17aa7ef7098437c768d6a5a8eeeec9` - fix(security): remove private response and provider details from logs
- `50f3aa29bffeab2e0644fcb58f22380f0835319f` - fix(db): preserve account data when identity deletion fails
- `4c503c9a6d81c5f0922b4c9d7f52e3e141aac617` - fix(api): project public question fields and settings explicitly
- `f0f96a6a85148e385f4bb6670070ebfedecb4d7a` - fix(db): prevent concurrent double booking
- `56bb8b5db1a855c8b130fec615e3c8786c66528d` - fix(security): pin webhook DNS and block internal destinations
- `5e151f0c66200aaf3b6f640de6d15f5cc7e26fa3` - fix(api): enforce shared question validation on public submissions
- `75ab41558b8f4ccbb6cbf7c7071cfd4bdcd7da44` - fix(db): commit file references atomically with responses
- `b300b320e75991c94997d2934397c6f0fa4bd628` - fix(security): issue expiring certificate downloads from private storage
- `89e9d57f89f50dc1a7f7ad5ad095464a3405f287` - fix(next): migrate request guard to supported proxy convention
- `77f91bb8ab39b4f84848c8d94827a5273a51db9a` - fix(api): apply atomic submission safeguards to developer endpoints
- `d0fd8fb08ed6725ea3de3602c448e1839e446d43` - fix(storage): upload unique files without overwrite privileges
- `5459d0bf16690e3cd567f89188aea94448403ac9` - fix(db): publish and restore form snapshots in one transaction
- `27f26190d58a19e137698328297649dd8fda1ac0` - fix(security): escape mail content and require verified recipients
- `f347d205e109e09034c3b98009542aae17163f5f` - fix(auth): isolate local workspace data by account
- `495dfe931eb20440fbad03bfb50ded221be67b91` - fix(auth): verify confirmation recovery and safe callback redirects
- `e4fff21ceca68e2166fdaa31b377d00a5cbb4097` - fix(auth): require sessions before AI audit and suggestions
- `4c3b4ae097bec95c3a3e9e52e7a840ceadd2608c` - fix(ai): replace retired fallback models with supported variants
- `37ca22a8dc11c4dc68b3d7c1ba5a7c17a916b8df` - fix(security): neutralize formulas in response CSV exports
- `1688f9525e224b4de1025080592e6f926df01706` - fix(auth): revoke approval links when workflow configuration changes
- `45907fda3156ba1b5866cfd9ae0b8a5b0c19542d` - fix(i18n): mount language provider and persist document language
- `3352da544383432db25934c381e8148b245edec6` - fix(db): preserve approval state during certificate processing
- `1d203814926f8444b3241fdc5e4223177671e17d` - test(auth): verify profile and private table isolation
- `16b1cefcfa1f2fcbcc3adb5ec9b74a7263c478de` - test(db): configure confirmed-email auth and isolated storage
- `43a096c053dbe3fb1ff98c822dd1c6cc75019376` - test(e2e): verify authenticated workflows across three engines
- `924b6565232a5fae7878b1d9624a43fd1515221e` - test(integrations): verify live AI and provider delivery fixtures
- `66d9b62aab68cbbfefe2e25d64bcf3e927d320d3` - ci: add reproducible release verification and service checks
- `46cd0f5cda01ec6083fa114f2d1efe96e48d7199` - docs(testing): record final regression and release blockers
- `509704fb61eadcd44c7db14a2c9ee8638a36f26b` - test(db): add read-only release catalog and privilege audit
- `f7b044ebcc2bf08b85ad00f51bb18a19b33358d1` - chore(release): pin ordered migrations and add database preflight
- `b1f01132f54a8ab925188c167e399d2e0457c5f6` - test(release): enforce candidate portal and CSP smoke contracts
- `a9fc33df18fcde8e188c89e4b1d22ed5697fa438` - docs(release): prepare infrastructure review and controlled rollout plan
- `80c1e61fce57724a57b6d2e2cb9f60ff0ded058d` - test(recovery): preserve full local Supabase data and permissions
- `f9d9b1f357c1b129de9ae9cca9d01cad952e447d` - chore(db): export production catalog through enforced read-only CLI
- `0a8ad7e4883c0faef6faa85fc1cf3b6fef52d130` - test(release): reproduce mixed-version database cutover hazards
- `4d784b93b58b19d491fc892a91e40c2bd56e4a64` - docs(release): record recovery evidence and coordinated production gates
- `8345a225469b93a513c2628f61799f703462e577` - docs(vercel): verify production source and environment blockers
- `cefee56ef5cbd616cd8f54da44fdbabfa1946078` - fix(audit): preserve empty production RPC inventory evidence
- `e16fedbda6c9235eddded8d1004b890f5f2e8447` - fix(audit): inspect ACLs and compatibility under read-only access
- `1a0bc173fc20ee7ff93c72916a2457b31e22b8a9` - test: add production security migration and integration tests for Supabase (concurrent/user commit; preserved)

Concurrent commit `1a0bc173fc20ee7ff93c72916a2457b31e22b8a9` arrived during verification and included the security milestone plus previously unrelated debug.log. I did not stage that log or rewrite the commit. Its contents/history were preserved; a limited credential-pattern scan found no high-confidence key or service-role JWT match, which is not proof against every secret.

## Additional authenticated checks and sync/contribution findings

No production migration-history table is present. The ten approved scripts will need an explicit baseline/history plan; no repair or db push was executed. The public deployed login client matched the audited project and anon identity in 12 script assets, and Auth health returned 200. No service-role JWT was observed in that limited scan. An initial asset fetch timed out; the bounded retry passed. This is client/health connectivity evidence, not production server-role/data-write or real sign-in acceptance.

Auth configuration was inspected by dry-run (wrote=false), with no secret values displayed. Documented wildcard matching confirms neither canonical callback nor reset route is allowed; Site URL also differs from the canonical alias. Provider enablement/client-ID presence is confirmed but real flows remain partial.

The user authorized commit-and-sync to this remediation branch after verified milestones. Existing code commits through 1a0bc17 were already present remotely when checked. Syncing to GitHub does not qualify feature-branch commits for the profile calendar. Investigation snapshot: local and remote branch both had 137 reachable commits at 1a0bc17; default main had 81; branch was 56 ahead/0 behind. Forty-four commits were authored on 5 December (+05:30), all present on GitHub and all correctly mapped to vaibhav-buildz using the associated email. None of those 44 was in main. Repository is public and not a fork. Dates were valid/nonfuture and author/committer dates agreed. The root cause is default-branch inclusion, not a failed sync/email mismatch. Preserve existing commits for a later approved release merge; do not squash if retaining individual commit identities matters. Main is wired to production, so no merge/default-branch rewrite was performed for cosmetic contribution credit. See [GitHub contribution criteria](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference).

## Form-level collaboration candidate

The existing Team Workspace dialog now selects an owned form for membership management and lists forms shared with the signed-in account. The owner can issue a one-time code for a confirmed email, revoke it, change Editor or Viewer roles, and remove members. Invitations expire after seven days. The invitee enters the code in Team Workspace. The legacy workspace-wide invite endpoint returns 410 to authenticated callers. Current editor scope covers draft title, description, and question titles. Publishing, settings, responses, and administrative operations retain the existing owner boundary.

Migration 11 adds RLS-protected invitation and membership tables and one authenticated RPC. Direct browser access to the tables is denied. A row lock serializes changes per form, revision checks guard draft updates, and a foreign question ID rolls back the edit. The production-schema fixture applied all eleven migrations and passed the catalog check. Four isolated Auth identities passed acceptance, concurrent replay, expiry, revocation, privilege and cross-form checks.

Hosted recovery remains blocked on an isolated target and secure connection configuration. Preview needs separate synthetic data and credentials. Real OAuth, recipient mail and webhook acceptance, and physical dictation require the controlled test inputs listed in DEPLOYMENT_CHECKLIST.md. No production changes were applied.

## Collaboration verification

Implementation `5b375c640b900c7df296466d45459e93b957755d` passed all eleven coordinator stages. Results include 50 unit tests, 23 database cases plus the four-identity collaboration suite, 61 build/browser checks, 93 fixture checks, and 13 startup checks. The browser run covers 20 workflows each on Chromium, Firefox and WebKit, plus the isolated build. The separate standard production build and startup passed. Lint, types and the dependency audit passed with zero reported vulnerabilities. The schema-only replica applied all eleven migrations in order.

The automated suite covers OAuth callback handling, local SMTP confirmation and reset, webhook guardrails, and synthetic dictation behavior. Real OAuth, mailbox and customer webhook delivery, and microphone acceptance remain open. Use the deployment checklist for isolated Preview setup and the manual steps. Hosted recovery remains blocked and the release verdict remains NOT PRODUCTION READY.

Windows recovery preparation is underway. The signed official VeraCrypt installer was launched and awaits confirmation of completion. FormSetu session-pooler DNS and TCP passed. The credential-free TLS probe failed on an untrusted certificate chain and needs the official project CA. Encrypted mount, recovery ACLs and encrypted Docker storage remain unverified. No production backup or restore ran. See ISOLATED_DATABASE_SETUP.md for the measured host evidence and required steps.
