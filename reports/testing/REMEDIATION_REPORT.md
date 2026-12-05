# Consolidated Phase 2 remediation report

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

## Completed remediation

OTP codes use cryptographic generation and HMAC storage, shared atomic attempt limits, one-time verification and browser-bound proof cookies. Application logs no longer include submitted responses or provider error objects. Public form, question and booking payloads use explicit projections. Private analytics, summaries, portal data, API keys and file access enforce identity/ownership.

Database operations now serialize quota consumption, idempotent retries, booking conflicts, reordering, creation, analytics counters, publish/restore snapshots, file references and certificate metadata merges. Approval state is initialized with the response; decisions use compare-and-swap, reject stale workflow configuration, and cannot be overwritten by certificate processing. Account deletion preserves application rows when identity deletion fails.

Certificates use private storage and expiring signed downloads. Webhooks reject private/special-purpose addresses, pin validated DNS, and refuse redirects. CSV cells neutralize spreadsheet formulas. Authentication handles confirmation-required signup, HTTPS proxy callbacks and safe redirect destinations. Language controls now have a mounted provider and persist document language. Local workspace data is separated by account. Next uses the supported `proxy.ts` convention.

## Executed verification

- Clean install: `npm ci --cache coverage/formsetu-audit/npm-cache --prefer-offline`, exit 0.
- Dependency audit: `npm audit --json --cache coverage/formsetu-audit/npm-cache`, exit 0; zero advisories at every severity.
- `npm run lint`: exit 0, zero errors and warnings. No lint rules were suppressed.
- `npm run typecheck`: exit 0.
- `npm run test:unit`: exit 0; 50 passed, zero failed/skipped.
- `npm run test:db`: exit 0; 23 real Supabase/PostgreSQL/Auth/Storage checks passed.
- `npm run test:e2e:real`: exit 0; 58 passed (one fresh production build plus 19 workflows in each of Chromium, Firefox and WebKit), zero failures or blocked cases. Firefox used the official non-root Linux container; Chromium and WebKit used Windows.
- `npm run test:e2e:fixture`: exit 0; 93 aggregate checks passed. Expanding the four branding checks represented by one aggregate adds three; the five original validation cases bring original-case accounting to 101/101. Those five also appear in the 50-unit total, so these totals must not be added together as unique coverage.
- `node scripts/test-live-ai.mjs` plus the targeted persona retry: six live provider workflows passed with actual HTTP 200 outputs; local fallbacks were not counted.
- `node scripts/test-live-delivery.mjs`: exit 0; Resend official simulated delivery and public HTTPS echo webhook acceptance both passed. No real person was emailed.
- Standard production build: `node node_modules/next/dist/bin/next build` (the `npm run build` command), exit 0 with actual Google Font downloads and no font mock.
- `node scripts/verify-production-start.mjs`: exit 0; production server startup and all 13 HTTP smoke checks passed.
- Public deployed smoke: `node scripts/test-live-readonly.mjs --engine=Chromium`, exit 1; 12 passed, `/sw.js` failed with HTTP 404. No production writes or sign-ins were performed.

`npm run verify` exited 0 with the local Linux Firefox endpoint configured. Without that environment, unsupported native Windows Firefox still produces a nonzero gate. The Docker tunnel exposes only the isolated application port; browser security settings were not disabled. Exact command exit codes are in `coverage/formsetu-audit/final/commands.json`. A temporary Docker outage caused earlier connection failures; Docker was restarted and the successful final run supersedes those failures. Database tests still passed after the persisted stack recovered.

## Remaining release blockers and scope limits

1. **Production database deployment and policy review.** Read-only OpenAPI metadata confirmed the required application columns, but all seven candidate RPCs are absent: `formsetu_insert_response`, `formsetu_reorder_questions`, `formsetu_create_form`, `formsetu_take_rate_limit`, `formsetu_record_event`, `formsetu_save_snapshot`, `formsetu_attach_certificate`. Production constraints, grants, RLS and storage policies cannot be established from OpenAPI. No management token or direct database credentials are configured. An administrator must provide a schema-only export and review/apply the migrations with explicit deployment approval. The inferred local baseline and test storage policies are not production migrations. Review raw Supabase REST access as well as application endpoints.
2. **Deployment configuration and parity.** Workspace private configuration lacks `NEXT_PUBLIC_APP_URL` and a dedicated `APPROVAL_SIGNING_SECRET`; test processes supplied isolated values. Vercel environment parity and the live alias's exact commit remain unverified. GitHub reports successful main-branch deployment status for `ac061e496154d7a72c11ce5d14399319c3637992`, and failed remediation-branch deployment status for `e1a4c75000f74f3713a13932e507974c313fc840`. New local remediation commits were not pushed. Public production still returns 404 for the worker and lacks the candidate CSP headers.
3. **Feature acceptance limits.** OAuth requires configured provider accounts; real dictation requires a supported browser/microphone environment. Workspace folders and role drafts are account-scoped local browser data; shared backend permissions and invitation delivery are not implemented. Resend's official test recipient emitted a simulated delivered event, and a public HTTPS webhook echo accepted delivery; real mailbox/domain deliverability and customer-specific webhook acceptance remain unverified. Notifications/webhooks remain best effort without a verified durable retry guarantee. These capabilities are not represented as fully accepted.

All six actual AI functions passed live synthetic provider checks, with no fallback counted as success. Earlier provider errors are historical observations, not a current AI acceptance blocker.

Native Windows Firefox failed in both Playwright and an independent Mozilla WebDriver probe, with tab/graphics errors. The same 19 application workflows passed in the version-matched official Linux Firefox container through a loopback tunnel. Three-engine functional acceptance is complete; native Windows Firefox remains a host limitation.

**Verdict: NOT PRODUCTION READY.** All independently executable checks pass, but four of the 41 applicable feature groups retain the stated acceptance limits and production policies/migrations/deployment parity remain open. No push, merge, production migration or deployment was performed.

## Milestone commit ledger

Baseline `3962b0d25c663f3c05ce062055017badb2227645` was already verified and was not repeated. The following commits are preserved in order; pre-existing user commits are identified. Final regression validates their integrated state.

- `67b400e50c073454aa4dac79f6e1d3b748902b88` - fix(security): remove sensitive OTP logging and opaque provider errors. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `fc711df56e79ac2c29be049e223f8cf13d9fbae0` - fix(api): filter public form settings and booking availability. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `28782ccc907ab6b00358dcd5ec83c747de6d0690` - fix(security): serialize approval decisions before notifications. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `795f6c6c84ca483a8b2ffe281bcdb515375093b0` - feat: add authentication, api routes, and deployment documentation. Pre-existing user commit; preserved and included in integrated verification.
- `cc2dbf0ed085d80e15590d645b8bb4412f949874` - fix(auth): enforce owner and respondent identity on private reads. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `85815bd94d65aef0114f45ee012c579f1c31f037` - refactor(ai): type provider configuration and preserve lazy clients. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `6257e0d2dbb56626892b2dc627f6d6d24b9247f4` - fix(api): scope developer access to matching form credentials. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `3f342e2873f1129d0f262435db342fd7e5968e60` - fix(lint): type voice recognition and stop it on unmount. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `5ba26bce83e75e77823c288a76df7362586cb6fe` - fix(db): add transactional quotas reordering and idempotency. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `e1a4c75000f74f3713a13932e507974c313fc840` - feat: add user profile page, authentication routes, and form management API endpoints. Pre-existing user commit; preserved and included in integrated verification.
- `e73f8a061545f1e809ab75b651608150770ae3ed` - fix(lint): type form data and synchronize component state safely. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `02004951457fd3dcb720e429227f08476f705397` - fix(security): bind OTP verification to browser and rate limit attempts. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `57885347abbe7f5ea86245ec5d5c30e59c40b4b7` - fix(security): reject foreign-origin API mutations. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `2810a80b28b461549d1768896cfa3f50c78ce401` - fix(db): serialize analytics counters without losing settings. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `1fd2df2974f3fa3254eaa771ca9fa301d6e48bc0` - fix(db): reject stale form settings updates. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `4d36ebbaab17aa7ef7098437c768d6a5a8eeeec9` - fix(security): remove private response and provider details from logs. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `50f3aa29bffeab2e0644fcb58f22380f0835319f` - fix(db): preserve account data when identity deletion fails. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `4c503c9a6d81c5f0922b4c9d7f52e3e141aac617` - fix(api): project public question fields and settings explicitly. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `f0f96a6a85148e385f4bb6670070ebfedecb4d7a` - fix(db): prevent concurrent double booking. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `56bb8b5db1a855c8b130fec615e3c8786c66528d` - fix(security): pin webhook DNS and block internal destinations. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `5e151f0c66200aaf3b6f640de6d15f5cc7e26fa3` - fix(api): enforce shared question validation on public submissions. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `75ab41558b8f4ccbb6cbf7c7071cfd4bdcd7da44` - fix(db): commit file references atomically with responses. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `b300b320e75991c94997d2934397c6f0fa4bd628` - fix(security): issue expiring certificate downloads from private storage. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `89e9d57f89f50dc1a7f7ad5ad095464a3405f287` - fix(next): migrate request guard to supported proxy convention. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `77f91bb8ab39b4f84848c8d94827a5273a51db9a` - fix(api): apply atomic submission safeguards to developer endpoints. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `d0fd8fb08ed6725ea3de3602c448e1839e446d43` - fix(storage): upload unique files without overwrite privileges. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `5459d0bf16690e3cd567f89188aea94448403ac9` - fix(db): publish and restore form snapshots in one transaction. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `27f26190d58a19e137698328297649dd8fda1ac0` - fix(security): escape mail content and require verified recipients. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `f347d205e109e09034c3b98009542aae17163f5f` - fix(auth): isolate local workspace data by account. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `495dfe931eb20440fbad03bfb50ded221be67b91` - fix(auth): verify confirmation recovery and safe callback redirects. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `e4fff21ceca68e2166fdaa31b377d00a5cbb4097` - fix(auth): require sessions before AI audit and suggestions. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `4c3b4ae097bec95c3a3e9e52e7a840ceadd2608c` - fix(ai): replace retired fallback models with supported variants. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `37ca22a8dc11c4dc68b3d7c1ba5a7c17a916b8df` - fix(security): neutralize formulas in response CSV exports. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `1688f9525e224b4de1025080592e6f926df01706` - fix(auth): revoke approval links when workflow configuration changes. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `45907fda3156ba1b5866cfd9ae0b8a5b0c19542d` - fix(i18n): mount language provider and persist document language. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `3352da544383432db25934c381e8148b245edec6` - fix(db): preserve approval state during certificate processing. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `1d203814926f8444b3241fdc5e4223177671e17d` - test(auth): verify profile and private table isolation. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `16b1cefcfa1f2fcbcc3adb5ec9b74a7263c478de` - test(db): configure confirmed-email auth and isolated storage. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `43a096c053dbe3fb1ff98c822dd1c6cc75019376` - test(e2e): verify authenticated workflows across three engines. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `924b6565232a5fae7878b1d9624a43fd1515221e` - test(integrations): verify live AI and provider delivery fixtures. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.
- `66d9b62aab68cbbfefe2e25d64bcf3e927d320d3` - ci: add reproducible release verification and service checks. Verified milestone; relevant scoped checks passed, followed by the recorded final regression.


## Phase 3 infrastructure review ? 5 December 2026

**NOT PRODUCTION READY.** No cloud writes, migration application, push, merge or deployment occurred. Application code and dependencies did not change in Phase 3; the prior full regression remains the application baseline.

Fresh authorized Supabase OpenAPI inspection again found all seven RPCs absent, with no missing required application columns. Constraints, indexes, function bodies, grants, RLS and bucket policies remain unknown in production; absence of an RPC is confirmed, absence of a particular policy or index is not established. Fresh public production smoke remains 12/13: `/sw.js` is 404, CSP is absent, and unauthenticated portal lookup still uses the older 400 contract. Candidate code supplies the worker, CSP and 401 contract. The worker is absent from local `main`; code/deployment parity is the supported diagnosis, while the live alias commit cannot be proved without Vercel access. No additional local worker fix is indicated by the evidence.

### Prepared and verified artifacts

- `supabase/tests/release-catalog.sql`: read-only schema/policy/function/grant/constraint/index/bucket export, with no application records. Run privately as an administrator. Function definitions/policies are security-sensitive metadata; do not paste the export into chat.
- `scripts/verify-release-catalog.mjs`: passed against the real isolated database, including the seven expected RPCs, invoker security, fixed search paths, anonymous/authenticated/service privileges, table RLS and private response/certificate buckets. Four intentionally unsafe exports were rejected: anonymous execution, disabled RLS, public certificates and missing RPC. This is a structural gate, not a semantic proof of every policy; retain owner/non-owner/anonymous integration tests and manual policy review.
- `supabase/tests/release-preflight.sql`: passed on isolated PostgreSQL; checks required column types and existing form/response JSON compatibility without returning data. This is an initial prerequisite, not exhaustive production compatibility approval. Review expiry/booking/version JSON, orphan rows, FK cascades, table/column constraints and competing triggers privately before rollout.
- `supabase/release-manifest.json`: ordered, normalized SHA-256 digests for all nine existing versioned migrations. `node scripts/verify-release-manifest.mjs` passed; a changed digest was rejected. No duplicate aggregate migration was introduced. The manifest is an integrity inventory, not evidence of cloud application.
- Lint and typecheck passed after both tooling milestones. Full candidate/main changed-file inventory was inspected (157 paths at the review point); a limited high-confidence credential-pattern scan found no matches and no tracked environment/private-key files. This does not prove absence of every possible secret. Branch-wide `git diff --check main...HEAD` finds 13 inherited trailing-whitespace lines in API files; current milestone diffs are clean. No history was rewritten.

### Backup rehearsal result

An isolated custom-format dump succeeded, but full restore into a new local scratch database failed on a Supabase-managed realtime function requiring `log_min_messages` privilege. A second restore excluding realtime failed on the managed Vault `secrets` table. These are genuine restore blockers; neither attempt counts as a successful recovery rehearsal. Both scratch databases and their temporary dumps were removed; the source stack was preserved. A provider-supported recovery or appropriately privileged disposable-project restore must be demonstrated before rollout. Database backups alone do not restore Storage object bytes; separately preserve response/certificate objects and required asset buckets. See [Supabase backup guidance](https://supabase.com/docs/guides/platform/backups).

### Remaining features

F05: real OAuth needs provider configuration and test accounts. F26: account-scoped local folders pass; shared backend permissions and delivered invitations are unimplemented product capabilities, requiring a separate implementation decision rather than an infrastructure setting. F28: private PDFs, local SMTP and vendor simulators pass; real domain/mailbox and customer endpoint acceptance need designated test destinations and authorization. F32: language persistence passes; physical dictation requires a microphone and a supported browser. Counts remain 37 scoped PASS, four PARTIAL and two N/A. No synthetic result was promoted to real-service acceptance.

### Phase 3 commits

- `509704fb61eadcd44c7db14a2c9ee8638a36f26b` ? read-only catalog and privilege audit; real local pass, four negative cases, lint/types pass.
- `f7b044ebcc2bf08b85ad00f51bb18a19b33358d1` ? ordered migration manifest and compatibility preflight; nine digests and local preflight pass, tamper rejection, lint/types pass.

The report-update commit is recorded in the final response because a commit cannot contain its own hash. See [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for the consolidated access request, rollout order and rollback gates.

- `b1f01132f54a8ab925188c167e399d2e0457c5f6` ? candidate smoke requires portal 401 and CSP; fresh deployed check correctly reports 11 PASS and three FAIL (worker, portal contract, CSP), exit 1. Lint/types pass. This replaces neither historical legacy counts nor the passing local candidate startup evidence.

After both scratch databases/dumps were removed, `npm run test:db` passed again (23/23), confirming the source isolated stack remained usable. Report-link and exact smoke-count validation passed; final migration-manifest verification passed.


## Phase 4 access and recovery status - 5 December 2026

**NOT PRODUCTION READY.** Local full-database recovery now passes without changing policies or privileges. Hosted production recovery and production catalog/deployment verification remain blocked on authorized access. Phase 3 restore failures below are historical and superseded only for the local recovery scope.

Official Supabase CLI 3.5.0 `projects list` failed with AccessTokenRequiredError. Vercel CLI 68.6.0 `whoami` reported logged out. Neither CLI was on PATH; pinned temporary packages were used, without changing dependencies. No project ref/link or Vercel project link was present. The checked CLI token files and secure environment names were absent. The production catalog exporter attempted an enforced read-only query and exited 2 because access is unavailable. No production catalog/preflight success is claimed. The last confirmed production metadata still has seven missing RPCs; production grants, policies, indexes, constraints, compatibility and exact live commit remain unknown. No redundant application regression or public smoke run was performed in Phase 4.

### Successful local recovery evidence

`node scripts/rehearse-local-recovery.mjs` passed all three checks. It creates a synthetic confirmed identity, published form, file question, response and two stored files; dumps with the existing local `supabase_admin` role; restores to a new `template0` database in one transaction; and preserves owners, grants, policies and triggers. No `--no-owner`, `--no-privileges`, disabled policy, changed role privilege or disabled-trigger workaround is used. SQL ACL array order is normalized by grantor, grantee, privilege and grant option; destination database name is the only catalog identity normalized. Data hashes across 13 public/Auth/Storage tables, relevant catalog/constraint/index/bucket metadata, table owners/ACLs, non-internal triggers and all public/Auth/Storage function definitions/owners/ACLs matched. Owner and foreign-identity visibility were checked under the actual authenticated role on the restored database. The restored catalog also passed the prepared security verifier. Lint/types passed.

The earlier failures were caused by restoring managed internals as `postgres`, which is not a superuser in this local Supabase stack. `supabase_admin` is the existing local managed administrator; its permissions were not altered. This same-cluster rehearsal reuses existing cluster roles, binaries and encryption context. It does not prove a hosted cross-project restore, independent key recovery, restored Auth API login, or Storage API object restoration on a new project. Two synthetic Storage byte backups were separately checksummed and read back from disk; they were not uploaded to a new Storage service. Those scope limits remain release prerequisites.

The scratch databases and synthetic source identity/files were cleaned; the source recovery-user count was zero. The final local archive, snapshots, synthetic byte backups and private logs remain ignored under `coverage/formsetu-audit/recovery/`. They can contain local Auth hashes and security-sensitive metadata; never commit or share them in chat. Final local archive SHA-256: 8714bc9028623eb3af32a188d42fbbbf219473f7c49413760976f0ac21c2df37. Catalog SHA-256: 2ed004e85dbd52224380e99950975a786d72b22b990edff1b6d571fe4baa9ec2. Both synthetic byte backups have SHA-256 da04d1ed883eab9ed9d00bc7539b741b064d942a96a493221790aaa2af4b1d50.

Official CLI local role/schema/data split exports also exited 0, with checksums recorded in `provider-backup-checksums.json`. The CLI excludes managed schema definitions and Vault data by design. Its application schema dump alone does not preserve custom Auth/Storage policies; obtain those definitions from the catalog and reviewed migration source. This split backup was created successfully; it has not been certified as a complete hosted restore.

### Access and next steps

Use the consolidated Phase 4 commands in [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md). The official CLI exporter is `node scripts/export-release-catalog.mjs`; `--local` is its verified disposable-stack route. It strips only the prepared transaction wrapper because CLI `--read-only` rejects BEGIN, and retains the CLI-enforced read-only transaction. It normalizes the CLI's JSON result into the prepared verifier's catalog shape. Credentials remain in official CLI auth or secure local environment configuration; no secret value is printed.

### Cutover compatibility findings

The exact deployed source is unavailable, so compatibility with it is not established. Review against local `main` found concrete hazards: its response handler manually inserts file_uploads after creating a response, while migration 202612050004 adds the same metadata through a trigger; migration 202612050005 makes certificates private while that handler still issues permanent public URLs. Depending on production constraints, the overlap can duplicate metadata or reject the second insert. Existing objects without valid references can be rejected on new writes. Old full-settings/full-metadata updates can overwrite candidate updates during overlapping versions. The old application also does not use the new quota/idempotency/rate RPCs, so merely installing them does not secure its submission path.

Treat database-first rollout as unsafe until the exact deployed artifact is reviewed in a disposable copy. A coordinated write freeze must cover application requests, direct Supabase client writes and background/integration writers, and drain in-flight requests. Its enforcement mechanism must be designed and tested against the actual project before scheduling release; a maintenance banner alone is insufficient. Never reopen certificate buckets to make an old rollback appear successful. Introducing an independent signing secret also requires handling existing approval links and expiring/reissuing short-lived OTP proofs.

### Feature and release state

F05 (OAuth), F26 (shared collaboration), F28 (real mailbox/domain/customer webhook), and F32 (physical dictation) remain partial. Prior independent callback/language/local-folder/PDF/vendor-fixture checks are retained, not repeated. OAuth needs configured providers/test accounts; physical dictation needs microphone/browser interaction; real recipient delivery needs authorized destinations. Shared backend roles/invitations are unimplemented and need an explicit release-scope decision or separate implementation. Run owner/non-owner/anonymous RPC and Storage tests after migration on a disposable production-schema copy, and authenticated workflows after candidate deployment using approved disposable identities. Production writes/tests still require explicit approval.

New verified commits before this report update:

- `80c1e61fce57724a57b6d2e2cb9f60ff0ded058d` - test(recovery): preserve full local Supabase data and permissions
- `f9d9b1f357c1b129de9ae9cca9d01cad952e447d` - chore(db): export production catalog through enforced read-only CLI

The final documentation commit is recorded in the final response. Nothing was pushed, merged, deployed or changed in production. Unrelated `debug.log` is preserved.

### Verified mixed-version counterexamples

`node scripts/test-release-cutover.mjs` reproduced all three hazards against the real isolated candidate database: two stale count checks followed by old-style direct inserts exceeded quota; the old manual file metadata insert duplicated the trigger row; an old public certificate URL failed while signed download succeeded. These are successful hazard reproductions, not compatibility passes. Fixtures were cleaned, lint/types passed. Commit: `0a8ad7e4883c0faef6faa85fc1cf3b6fef52d130`. The actual deployed artifact still requires inspection.


## Authenticated Vercel verification - Phase 4

Vercel authentication and existing-project linkage succeeded. The project is `formsetu` (`prj_hkWxAUnTtaIuIqbsjyOAgfwWchZT`) in the existing team. Git is connected to `vaibhav-buildz/formsetu`, production branch `main`. The actual production alias `formsetu-tau.vercel.app` maps to READY deployment `dpl_EMaERukyt1RZsKHBHauYPKRFSET9`, SHA `ac061e496154d7a72c11ce5d14399319c3637992`, which exactly matches local `main`. The remediation preview remains ERROR at `e1a4c75000f74f3713a13932e507974c313fc840`. This closes the previous unknown-live-SHA/repository/branch access findings; it does not deploy the remediation branch.

Node is 24.x in both current project settings and the actual production deployment. Framework is Next.js, root/build/install/output overrides are null (framework defaults); actual production build logs show `npm run build` and Next 16.3.0, while the failed remediation preview used Next 16.5.0. No explicit `npm ci` override is configured. The verified primary domain is `formsetu-tau.vercel.app`, with no domain redirect. Deployment protection is configured as `all_except_custom_domains`; preserve it and arrange authorized preview-test access rather than disabling protection. Four READY production artifacts are listed, including current production; no prior rollback target is recorded. Artifact existence is not proof of compatibility with the candidate database.

Production environment **names/scopes only** were inspected through both API metadata and CLI listing. Supabase URL/anon/service-role names and GEMINI_API_KEY are present. NEXT_PUBLIC_APP_URL, APPROVAL_SIGNING_SECRET and RESEND_API_KEY are absent. Preview has no environment variables. Its captured build error is `supabaseUrl is required` while collecting `/api/portal/submissions`; missing Preview Supabase configuration is a confirmed cause, not a new compiler defect. Configure Preview with an approved isolated hosted project and private test/provider configuration; do not point automated preview tests at production. Configure the three missing Production variables only after explicit approval. Key presence does not establish correctness or runtime connectivity/provider acceptance; no secret values were displayed or committed.

The three candidate smoke differences now have a confirmed code-parity diagnosis: deployed main has no worker asset, has no CSP header configuration, and implements the older portal 400 contract. Candidate code already supplies worker 200, CSP and portal 401 locally. Reapplying database migrations cannot add an absent deployment asset or change these route contracts. The exact deployed-main write patterns were already reproduced against the candidate local database, confirming the mixed-version cutover hazards.

Production and failed-preview build logs were read privately. Runtime logs for a 1-hour window were rejected by Hobby retention; a 5-minute query succeeded and returned zero records. This verifies access to the bounded log query, not absence of historic runtime failures or current authenticated workflow health. Logs and raw metadata stay ignored under coverage/formsetu-audit. Local linking automatically refreshed an ignored OIDC credential; duplicate .gitignore entries added by the CLI were removed because equivalent rules already existed. No production settings, environment values, data, deployment, rollback, push or merge were changed.

Supabase CLI login still returns AccessTokenRequiredError. The user reported a login error and requested a fresh official flow; a new interactive terminal was opened for private code entry. Production SQL catalog/preflight remains blocked pending that successful handoff. No read-only query was downgraded to unrestricted mode.

Prior Phase 4 handoff documentation commit: `4d784b93b58b19d491fc892a91e40c2bd56e4a64`.
