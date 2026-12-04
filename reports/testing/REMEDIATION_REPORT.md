# Remediation progress

## Verified milestone commits

- `3962b0d25c663f3c05ce062055017badb2227645` — `fix(security): harden token validation and public settings projection`. Scoped ESLint, project type checking, and eight validation/security tests passed on 4 December 2026. The commit contains the token helpers, public-settings projection helper and security regression tests. Endpoint wiring, database changes and the broader lint backlog remain outside this milestone.

Branch `remediation-production-readiness` contains an initial remediation batch. This phase remains incomplete.

Implemented changes include the private LoginForm export, POST fallback for login, authenticated owner checks for analytics and summaries, session-derived portal identity, removal of the developer key prefix bypass, public password-hash masking, password-proof cookies, submission expiry enforcement, malformed JSON handling, submission payload log removal, portal metadata compatibility, security headers, language-control labeling and a darker primary button color. A service worker was added without response caching. Approval GET now renders confirmation and POST verifies the signed action and current pending stage.

Dependencies were updated to Next.js 16.5.0 and Zod 4.6.7 with compatible transitive updates. The latest npm install audit reported zero vulnerabilities.

The fixture-backed production build and startup passed before the final approval changes. Regression evidence is under `coverage/formsetu-audit/remediation-final/`. The original suite still has expected-contract mismatches after authentication changes and unresolved failures. Changes made after that build require another production build.

Remaining work includes atomic approval consumption, removal of all OTP debug logging, database migrations and RLS validation with two identities, full public-settings projection, lint cleanup, missing-form status, complete accessibility verification, request size enforcement, shared-workspace messaging, cross-browser testing, and full regression verification. The partial public-settings mask is not a complete allowlist.

For containment, restrict access to historical URL/access logs, determine retention and affected periods without copying credentials, rotate potentially exposed developer keys, and require password resets where exposure is confirmed. Production was not modified.


## Continuation verification, 4 December 2026

The latest continuation adds public settings allowlisting, API key ownership resolution for developer form listing/creation, expiring password proofs, stricter approval token validation, approval compare-and-swap before notification, OTP debug-log removal and cryptographic code generation, generic API log/error handling, restored dashboard middleware redirects, signup/reset POST fallbacks, truthful local-workspace messaging, and HTTP 404 for missing public forms.

A fresh clean npm ci exited 0 and reported zero advisories. A fresh npm run build (Turbopack, offline font fixture and synthetic service environment) exited 0 after the latest source changes. Type checking exited 0. Eight unit/security regression tests passed. The previous production-mode isolated runner completed 93 assertions with 82 passes and 11 failures. Its code preceded the final OTP/middleware/login changes. It includes historical expectation mismatches for hardened authorization and missing-resource behavior. It is not a complete final passing regression result.

The fresh lint run failed with 192 errors and 86 warnings. No rules were disabled. Engine probes passed Chromium and WebKit launch/native validation. Firefox launched but newPage failed with an internal _page error. These probes do not establish complete application compatibility.

The incremental migration provides serialized quota insertion and atomic reorder functions, but was not applied to a database. Public submission/reorder now require these RPCs and fail if absent. RLS and the full baseline schema remain unverified. Approval CAS was implemented but notification reliability, all multi-write flows, durable idempotency and database concurrency tests remain unresolved.

Release verdict remains NOT PRODUCTION READY. Real Supabase isolation, lint cleanup, full feature acceptance, remaining atomic operations and final cross-browser regression remain outstanding. See ISOLATED_DATABASE_SETUP.md for exact infrastructure steps. No production migration or deployment was performed.

Evidence lives in coverage/formsetu-audit/continuation-build.log, continuation-lint.log, continuation-unit.log, continuation-browser-engines.json and continuation-final/.
