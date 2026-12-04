# ERROR HANDLING REPORT

Local malformed JSON checks found 500 on audit and submit and 200 on suggestions. A missing analytics event produced 200. A 256 KiB bad audit body returned 400 against the audit’s proposed 413 contract. The synthetic REST 503 produced an app 500, and retry saved one row. Authentication 401, unknown fixture 404, and unsupported method 405 were exercised.

| Status or scenario | Verification |
| --- | --- |
| 400, 401, 404, 405, 500 | Executed locally |
| 413 | Audit acceptance check failed with 400 |
| 403, 409, 422, 429 | Blocked for applicable authenticated/provider data paths |
| 502, 503, 504 | No app or production gateway failure injected. Fixture store 503 only |
| Timeout, concurrent writes, duplicates, stale sessions, Unicode and interrupted upload | Partial coverage only. Bounded concurrency covered read-only validation and reconnect covered the public queue. Remaining scenario-level coverage is blocked by fixture gaps or missing isolated services |

[Local case data](../../coverage/formsetu-audit/follow-up/results.json)


## Continuation verification, 4 December 2026

The latest continuation adds public settings allowlisting, API key ownership resolution for developer form listing/creation, expiring password proofs, stricter approval token validation, approval compare-and-swap before notification, OTP debug-log removal and cryptographic code generation, generic API log/error handling, restored dashboard middleware redirects, signup/reset POST fallbacks, truthful local-workspace messaging, and HTTP 404 for missing public forms.

A fresh clean npm ci exited 0 and reported zero advisories. A fresh npm run build (Turbopack, offline font fixture and synthetic service environment) exited 0 after the latest source changes. Type checking exited 0. Eight unit/security regression tests passed. The previous production-mode isolated runner completed 93 assertions with 82 passes and 11 failures. Its code preceded the final OTP/middleware/login changes. It includes historical expectation mismatches for hardened authorization and missing-resource behavior. It is not a complete final passing regression result.

The fresh lint run failed with 192 errors and 86 warnings. No rules were disabled. Engine probes passed Chromium and WebKit launch/native validation. Firefox launched but newPage failed with an internal _page error. These probes do not establish complete application compatibility.

The incremental migration provides serialized quota insertion and atomic reorder functions, but was not applied to a database. Public submission/reorder now require these RPCs and fail if absent. RLS and the full baseline schema remain unverified. Approval CAS was implemented but notification reliability, all multi-write flows, durable idempotency and database concurrency tests remain unresolved.

Release verdict remains NOT PRODUCTION READY. Real Supabase isolation, lint cleanup, full feature acceptance, remaining atomic operations and final cross-browser regression remain outstanding. See ISOLATED_DATABASE_SETUP.md for exact infrastructure steps. No production migration or deployment was performed.

Evidence lives in coverage/formsetu-audit/continuation-build.log, continuation-lint.log, continuation-unit.log, continuation-browser-engines.json and continuation-final/.
