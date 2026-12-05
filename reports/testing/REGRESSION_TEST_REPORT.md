# Regression report

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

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

Security contract assertions now require unauthorized private/AI access to be rejected and missing public forms to return 404. These are stricter contracts, not skipped tests. The original branding and schema assertions remain part of original-case accounting. No unverified workflow is converted into a pass.

Local database tests use real disposable identities and PostgreSQL transactions. The HTTP fixture is explicitly separate and does not establish RLS or database atomicity.

Browser diagnostics contained expected local self-signed TLS worker errors, aborted navigations and fallback 404s; no uncaught page error was observed. Worker activation and empty Cache Storage were separately verified on trusted localhost. This is not a claim of a completely empty browser console.


## Phase 3 infrastructure review ? 5 December 2026

Read-only production metadata reconfirmed seven missing RPCs. Production policies/constraints/storage grants and Vercel configuration remain unverified because administrator catalog access and Vercel project access are unavailable. New catalog and migration-manifest gates passed on the isolated stack; negative privilege/RLS/bucket/RPC/digest cases were rejected. Local compatibility preflight, lint and types passed. Application code/dependencies did not change; the prior full application regression remains the baseline.

Fresh legacy public smoke: 12/13. New `--candidate-contract` smoke: 11/14, correctly failing worker 404, old portal 400 versus required 401, and absent CSP. The candidate provides these behaviors locally; exact live commit needs Vercel verification. Both isolated restore rehearsals failed on managed realtime/Vault permissions, so recovery is still unverified. No production writes, push, merge or deploy occurred. F05/F26/F28/F32 remain partial. **NOT PRODUCTION READY.**

See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for schema differences, exact new commits and verification; [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) contains the consolidated access checklist, rollout order, downtime risks and rollback requirements.


## Phase 4 update - 5 December 2026

Local full-database recovery now passes with synthetic nonempty data, exact function/owner/ACL/RLS/catalog comparison, restored cross-account role checks and separately checksummed Storage byte backups. Existing local administrator permissions were used; policies were not weakened. This supersedes Phase 3 local restore failures. It is a same-cluster rehearsal, not hosted production recovery or a new Auth/Storage service acceptance test. Official CLI split backups also succeeded locally.

Supabase CLI is unauthenticated; Vercel CLI is logged out; project linkage and required secure access settings remain absent. Enforced read-only production catalog export is blocked, exit 2. No new production audit/preflight or repeated public smoke was claimed. The last candidate smoke result remains 11/14; exact deployed commit/configuration is unverified. Database-first compatibility is unsafe to assume: old main writes duplicate file metadata and serves public certificates. F05/F26/F28/F32 remain partial. **NOT PRODUCTION READY.**

See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for scope, checksums and new commits, and [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for precise access commands and coordinated release/recovery gates. No cloud writes, push, merge or deployment occurred.
