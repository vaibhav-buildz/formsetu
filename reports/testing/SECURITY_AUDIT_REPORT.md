# SECURITY AUDIT REPORT

- **Access control, IDOR, authentication and privilege.** Anonymous rejection was verified on session-guarded routes and missing-key rejection on v1 routes. Ownership isolation, idle/session rotation, account deletion confirmation and storage policy enforcement require a separate real database and two test users. The source-confirmed gaps are listed above.
- **Injection and rendering.** Reviewed Supabase query-builder use, browser rendering and manual HTML assembly. No raw SQL execution call was found in reviewed route code. Dynamic SQL injection testing and database policy behavior remain unverified. Approval HTML and notification templates contain interpolated strings and require output encoding review. No script payload execution was performed.
- **CSRF and CORS.** The state-changing GET in approvals was confirmed in code. Cookie/Origin boundaries and hosted CORS policy remain unverified. No permissive CORS policy was identified in Next config. Supabase, Vercel and storage may apply independent policies.
- **Abuse mitigation and uploads.** No central per-IP/user limiter was found. AI cost controls, OTP issuance/verification limits, and unauthenticated event volume need abuse-focused validation. File signed URL routes use auth and owner checks in code. Browser file restrictions do not establish server-side MIME enforcement, storage isolation, or object lifecycle controls.
- **Outbound webhook risk.** Public and v1 submissions use stored webhook URLs in server-side fetches. Private-address and redirect safeguards were not evident in the reviewed paths. Runtime egress behavior remains unverified. Review URL restrictions, redirect revalidation, timeouts and authorization before enabling user-configured webhooks. `app/api/forms/[id]/submit/route.ts:491–513` and `app/api/v1/forms/[id]/submissions/route.ts:127–149`.
- **Dependency and baseline headers.** npm advisory matching and local response-header checks ran. The report includes risk priorities based on reachability evidence. No P0 application vulnerability was confirmed dynamically. Critical advisories still require a patch and deployment impact assessment.

[Baseline audit](../../FORMSETU_TEST_REPORT.md) contains exact source references. The baseline npm advisory result remains the available inventory. Production traffic in this follow-up was read-only.


## Continuation verification, 4 December 2026

The latest continuation adds public settings allowlisting, API key ownership resolution for developer form listing/creation, expiring password proofs, stricter approval token validation, approval compare-and-swap before notification, OTP debug-log removal and cryptographic code generation, generic API log/error handling, restored dashboard middleware redirects, signup/reset POST fallbacks, truthful local-workspace messaging, and HTTP 404 for missing public forms.

A fresh clean npm ci exited 0 and reported zero advisories. A fresh npm run build (Turbopack, offline font fixture and synthetic service environment) exited 0 after the latest source changes. Type checking exited 0. Eight unit/security regression tests passed. The previous production-mode isolated runner completed 93 assertions with 82 passes and 11 failures. Its code preceded the final OTP/middleware/login changes. It includes historical expectation mismatches for hardened authorization and missing-resource behavior. It is not a complete final passing regression result.

The fresh lint run failed with 192 errors and 86 warnings. No rules were disabled. Engine probes passed Chromium and WebKit launch/native validation. Firefox launched but newPage failed with an internal _page error. These probes do not establish complete application compatibility.

The incremental migration provides serialized quota insertion and atomic reorder functions, but was not applied to a database. Public submission/reorder now require these RPCs and fail if absent. RLS and the full baseline schema remain unverified. Approval CAS was implemented but notification reliability, all multi-write flows, durable idempotency and database concurrency tests remain unresolved.

Release verdict remains NOT PRODUCTION READY. Real Supabase isolation, lint cleanup, full feature acceptance, remaining atomic operations and final cross-browser regression remain outstanding. See ISOLATED_DATABASE_SETUP.md for exact infrastructure steps. No production migration or deployment was performed.

Evidence lives in coverage/formsetu-audit/continuation-build.log, continuation-lint.log, continuation-unit.log, continuation-browser-engines.json and continuation-final/.
