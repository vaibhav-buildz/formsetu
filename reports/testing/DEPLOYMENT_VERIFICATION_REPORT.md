# DEPLOYMENT VERIFICATION REPORT

The README lists Vercel. DNS resolved A records and an HTTPS HEAD reached Vercel with a 307 to /login and HSTS. Web browsing tool access failed, so curl and Playwright were used for bounded read-only smoke checks. The initial combined Node/Playwright process exceeded the execution window and was stopped. The browser-only retry records outcomes independently.

| Test ID | Scenario | Environment | Status | Actual | Evidence |
| --- | --- | --- | --- | --- | --- |
| P01 | GET / (expected 307) | Production read-only | PASS | "307" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P02 | GET /api/portal/submissions (expected 400) | Production read-only | PASS | "400" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P03 | GET /api/v1/forms (expected 401) | Production read-only | PASS | "401" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P04 | GET /dashboard (expected 307) | Production read-only | PASS | "307" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P05 | GET /forgot-password (expected 200) | Production read-only | PASS | "200" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P06 | GET /login (expected 200) | Production read-only | PASS | "200" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P07 | GET /manifest.json (expected 200) | Production read-only | PASS | "200" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P08 | GET /portal (expected 200) | Production read-only | PASS | "200" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P09 | GET /reset-password (expected 200) | Production read-only | PASS | "200" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P10 | GET /signup (expected 200) | Production read-only | PASS | "200" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P11 | GET /sw.js (expected 200) | Production read-only | FAIL | "404" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P12 | Chromium 1366px /login (expected 200, FormSetu title, no overflow or script errors) | Production read-only | PASS | {"ok":true,"status":200,"title":"FormSetu — India-First AI Form Builder","overflow":0,"messages":[]} | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P13 | Chromium 1366px /portal (expected 200, FormSetu title, no overflow or script errors) | Production read-only | PASS | {"ok":true,"status":200,"title":"FormSetu — India-First AI Form Builder","overflow":0,"messages":[]} | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P14 | Firefox production browser (expected page access) | Production read-only | BLOCKED | "No completed result within the execution window" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |
| P15 | WebKit production browser (expected page access) | Production read-only | BLOCKED | "No completed result within the execution window" | [HTTP data](../../coverage/formsetu-audit/live-curl.json) · [Production browser data](../../coverage/formsetu-audit/live-results.json) |

Vercel account access, deployment ID/commit mapping, runtime logs, CI, rollback, DNS ownership, certificate inventory, and staging enumeration were unavailable. Supabase database, Auth and Storage, Gemini and Resend were identified from source, but no deployment health or authorized disposable records were supplied. Anonymous API statuses prove handler reachability only. No existing production state was changed.

The live deployment serves public routes while the local checkout fails a production build. Commit parity is unknown. See the exact local build error in [Local case data](../../coverage/formsetu-audit/follow-up/results.json).


## Continuation verification, 4 December 2026

The latest continuation adds public settings allowlisting, API key ownership resolution for developer form listing/creation, expiring password proofs, stricter approval token validation, approval compare-and-swap before notification, OTP debug-log removal and cryptographic code generation, generic API log/error handling, restored dashboard middleware redirects, signup/reset POST fallbacks, truthful local-workspace messaging, and HTTP 404 for missing public forms.

A fresh clean npm ci exited 0 and reported zero advisories. A fresh npm run build (Turbopack, offline font fixture and synthetic service environment) exited 0 after the latest source changes. Type checking exited 0. Eight unit/security regression tests passed. The previous production-mode isolated runner completed 93 assertions with 82 passes and 11 failures. Its code preceded the final OTP/middleware/login changes. It includes historical expectation mismatches for hardened authorization and missing-resource behavior. It is not a complete final passing regression result.

The fresh lint run failed with 192 errors and 86 warnings. No rules were disabled. Engine probes passed Chromium and WebKit launch/native validation. Firefox launched but newPage failed with an internal _page error. These probes do not establish complete application compatibility.

The incremental migration provides serialized quota insertion and atomic reorder functions, but was not applied to a database. Public submission/reorder now require these RPCs and fail if absent. RLS and the full baseline schema remain unverified. Approval CAS was implemented but notification reliability, all multi-write flows, durable idempotency and database concurrency tests remain unresolved.

Release verdict remains NOT PRODUCTION READY. Real Supabase isolation, lint cleanup, full feature acceptance, remaining atomic operations and final cross-browser regression remain outstanding. See ISOLATED_DATABASE_SETUP.md for exact infrastructure steps. No production migration or deployment was performed.

Evidence lives in coverage/formsetu-audit/continuation-build.log, continuation-lint.log, continuation-unit.log, continuation-browser-engines.json and continuation-final/.
