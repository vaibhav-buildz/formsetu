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
