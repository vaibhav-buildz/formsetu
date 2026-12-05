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
