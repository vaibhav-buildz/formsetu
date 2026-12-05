# Final test report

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

## Remaining release blockers and scope limits

1. **Production database deployment and policy review.** Read-only OpenAPI metadata confirmed the required application columns, but all seven candidate RPCs are absent: `formsetu_insert_response`, `formsetu_reorder_questions`, `formsetu_create_form`, `formsetu_take_rate_limit`, `formsetu_record_event`, `formsetu_save_snapshot`, `formsetu_attach_certificate`. Production constraints, grants, RLS and storage policies cannot be established from OpenAPI. No management token or direct database credentials are configured. An administrator must provide a schema-only export and review/apply the migrations with explicit deployment approval. The inferred local baseline and test storage policies are not production migrations. Review raw Supabase REST access as well as application endpoints.
2. **Deployment configuration and parity.** Workspace private configuration lacks `NEXT_PUBLIC_APP_URL` and a dedicated `APPROVAL_SIGNING_SECRET`; test processes supplied isolated values. Vercel environment parity and the live alias's exact commit remain unverified. GitHub reports successful main-branch deployment status for `ac061e496154d7a72c11ce5d14399319c3637992`, and failed remediation-branch deployment status for `e1a4c75000f74f3713a13932e507974c313fc840`. New local remediation commits were not pushed. Public production still returns 404 for the worker and lacks the candidate CSP headers.
3. **Feature acceptance limits.** OAuth requires configured provider accounts; real dictation requires a supported browser/microphone environment. Workspace folders and role drafts are account-scoped local browser data; shared backend permissions and invitation delivery are not implemented. Resend's official test recipient emitted a simulated delivered event, and a public HTTPS webhook echo accepted delivery; real mailbox/domain deliverability and customer-specific webhook acceptance remain unverified. Notifications/webhooks remain best effort without a verified durable retry guarantee. These capabilities are not represented as fully accepted.

All six actual AI functions passed live synthetic provider checks, with no fallback counted as success. Earlier provider errors are historical observations, not a current AI acceptance blocker.

Native Windows Firefox failed in both Playwright and an independent Mozilla WebDriver probe, with tab/graphics errors. The same 19 application workflows passed in the version-matched official Linux Firefox container through a loopback tunnel. Three-engine functional acceptance is complete; native Windows Firefox remains a host limitation.

**Verdict: NOT PRODUCTION READY.** All independently executable checks pass, but four of the 41 applicable feature groups retain the stated acceptance limits and production policies/migrations/deployment parity remain open. No push, merge, production migration or deployment was performed.

All milestone hashes are recorded in [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md). Historical failures remain available in Git history and earlier ignored evidence; they are not current pass counts.


## Phase 3 infrastructure review ? 5 December 2026

Read-only production metadata reconfirmed seven missing RPCs. Production policies/constraints/storage grants and Vercel configuration remain unverified because administrator catalog access and Vercel project access are unavailable. New catalog and migration-manifest gates passed on the isolated stack; negative privilege/RLS/bucket/RPC/digest cases were rejected. Local compatibility preflight, lint and types passed. Application code/dependencies did not change; the prior full application regression remains the baseline.

Fresh legacy public smoke: 12/13. New `--candidate-contract` smoke: 11/14, correctly failing worker 404, old portal 400 versus required 401, and absent CSP. The candidate provides these behaviors locally; exact live commit needs Vercel verification. Both isolated restore rehearsals failed on managed realtime/Vault permissions, so recovery is still unverified. No production writes, push, merge or deploy occurred. F05/F26/F28/F32 remain partial. **NOT PRODUCTION READY.**

See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for schema differences, exact new commits and verification; [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) contains the consolidated access checklist, rollout order, downtime risks and rollback requirements.


## Phase 4 update - 5 December 2026

Local full-database recovery now passes with synthetic nonempty data, exact function/owner/ACL/RLS/catalog comparison, restored cross-account role checks and separately checksummed Storage byte backups. Existing local administrator permissions were used; policies were not weakened. This supersedes Phase 3 local restore failures. It is a same-cluster rehearsal, not hosted production recovery or a new Auth/Storage service acceptance test. Official CLI split backups also succeeded locally.

Supabase CLI is unauthenticated; Vercel CLI is logged out; project linkage and required secure access settings remain absent. Enforced read-only production catalog export is blocked, exit 2. No new production audit/preflight or repeated public smoke was claimed. The last candidate smoke result remains 11/14; exact deployed commit/configuration is unverified. Database-first compatibility is unsafe to assume: old main writes duplicate file metadata and serves public certificates. F05/F26/F28/F32 remain partial. **NOT PRODUCTION READY.**

See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for scope, checksums and new commits, and [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for precise access commands and coordinated release/recovery gates. No cloud writes, push, merge or deployment occurred.


### Authenticated Vercel update

Vercel is now authenticated and linked to existing FormSetu. Production is proven to run main `ac061e4` on Node 24.x; the worker/portal/CSP failures are deployed-code parity gaps. Production lacks NEXT_PUBLIC_APP_URL, APPROVAL_SIGNING_SECRET and RESEND_API_KEY. Preview has no variables, and its recorded build fails with `supabaseUrl is required`. Four READY production artifacts exist; database compatibility is still a rollback gate. The bounded 5-minute runtime query returned no records; the 1-hour window exceeds plan retention. Supabase CLI login is still blocked after a reported login error and a fresh flow is pending. No production mutation occurred. See REMEDIATION_REPORT.md for complete authenticated evidence. **NOT PRODUCTION READY.**
