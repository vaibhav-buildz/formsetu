# BUG TRACKER

### P1 — Production compiler rejects the login page export

- **Executed reproduction.** Run the isolated runner. The offline webpack production build compiles, then exits 1 with `TS2344` because generated page validation rejects `LoginForm`. The normal Turbopack command exited 1 earlier during Google Fonts retrieval. A separate Turbopack build using the same offline font responses also reached type checking and reported `TS2344`. A standalone type check before generation passed.
- **Location.** `app/(auth)/login/page.tsx:81` and `:262`. Evidence in `coverage/formsetu-audit/build-offline.log`.
- **Fix.** Keep the component private to the page module or move it into a separate module. Gate releases on a clean Next build and make font retrieval predictable in CI.

### P1 — Respondent lookup lacks proof of email ownership

- **Source verification.** Trace the explicit-email branch from `app/api/portal/submissions/route.ts:15` through `:18`, then the privileged query and response mapping at `:54–94`. Session lookup runs only when the query does not supply an email. The response includes form associations, timestamps, status, certificate link and answer count. Actual exposure from a deployed database was outside the audit scope.
- **Fix.** Derive the lookup address exclusively from an authenticated, verified identity or a single-use proof of mailbox ownership. Scope and minimize projected data and avoid serving private certificates as public objects.

### P1 — The login form puts credentials in the URL before hydration

- **Reproduction.** The Playwright runner opens the local login page with JavaScript disabled, enters synthetic values, and submits using the normal button. The resulting request is GET and contains the password field in the query string. An early click on the initially server-rendered form also triggered a native GET during the development run. A real credential could reach access logs, browser history, or referrer data.
- **Location.** `app/(auth)/login/page.tsx:184–228`. The signup and reset forms use the same general client-only submission pattern and warrant verification.
- **Fix.** Give the form a safe POST/server action or render the credential form only when its handler is ready. Add a delayed-hydration regression. Review access logs before declaring prior credentials unaffected.

### P1 — Owner analytics and AI summary lack caller authorization

- **Source verification.** Walk each handler from parameter resolution to privileged form/response reads and response creation. Neither authenticates a caller or verifies ownership. The AI handler forwards answer content to the summarizer and returns its output.
- **Location.** `app/api/forms/[id]/analytics/route.ts:4–45` and `app/api/forms/[id]/ai-summary/route.ts:5–43`.
- **Fix.** Require an authenticated form owner or explicitly authorized collaborator before queries or AI work. Apply per-user quotas and return a minimal aggregate response.

### P1 — Public form settings and developer credentials cross the trust boundary

- **Source verification.** Trace the complete form-row selection to the client component props. Compare keys read by the client and server bearer verification. The settings object can carry password hashes and raw developer keys. The v1 submissions handler also has a deterministic fallback keyed from form identity. These are code-path findings and production row content was outside scope.
- **Location.** `app/f/[slug]/page.tsx:37–41` and `:140–145`, `components/form-builder/PublicFormFill.tsx:575–578`, `app/api/forms/[id]/route.ts:87–94`, `app/api/v1/forms/route.ts:123–135`, `app/api/v1/forms/[id]/submissions/route.ts:14–37`.
- **Fix.** Project an allowlist for public pages, keep secrets server-side, remove derived credentials, and issue revocable high-entropy keys stored as digests. Rotate credentials that may have been serialized.

### P1 — Submission write omits password and expiration enforcement

- **Source verification.** Compare expiry enforcement on the public page and password state in the client with the server handler's publication, limit, email-verification, and insert branches. The submit handler does not enforce password proof or form expiration. The gate UI alone cannot express either invariant in the write path.
- **Location.** `app/f/[slug]/page.tsx:58–73`, `components/form-builder/PublicFormFill.tsx:789–804`, `app/api/forms/[id]/submit/route.ts:47–170` and `:204–219`.
- **Fix.** Enforce expiration on the server. Bind password verification to short-lived server-side proof scoped to the form and validate it before any write. Cover policy consistency across public and developer interfaces.

### P1 — Submission and verification logs contain personal data and verification material

- **Reproduction.** Submit a regular synthetic response to the isolated fixture with the audit runner. Inspect the submit log entries in `coverage/formsetu-audit/server.log` for the synthetic answer in request and inserted-row output. Source inspection confirms OTP debug statements include OTP-related payload/results.
- **Location.** `app/api/forms/[id]/submit/route.ts:96` and `:241`, `components/form-builder/PublicFormFill.tsx:1035`, `app/api/forms/[id]/send-otp/route.ts:72–108`, `app/api/forms/[id]/verify-otp/route.ts:69–106`.
- **Fix.** Remove payload and code logging. Log event names, non-sensitive correlation identifiers and redacted errors. Generate OTPs using a cryptographic RNG, store a verifier instead of a raw code, and limit issuance and attempts.

### P1 — Approval links can change state on GET and do not enforce a single-use stage transition

- **Source verification.** Trace the GET handler from signature verification and action selection to the unconditional state write. The handler accepts a request action outside the signed payload, appends history without checking that the stage is current or consumed, and does not check the database update's result. Normal mail link processing can issue GETs automatically. The signing helper uses the service-role key or a built-in fallback.
- **Location.** `app/api/approvals/[token]/route.ts:6–28`, `:55–83` and `:126–130`, `lib/approval-token.ts:3–35`.
- **Fix.** Use a confirmation page and an explicit POST. Use a dedicated secret and atomically consume a nonce while verifying the exact signed action and stage. Handle failed writes before showing success.

### P1 — Dependencies match critical and high-severity advisories

- **Reproduction.** Run the authorized npm audit command in the command log. It exits 1 and reports 18 affected packages, including 2 critical, 8 high and 8 moderate. These are package-level maximum severities, not counts of distinct advisories.
- **Location.** Direct dependencies include `next@16.3.0` (critical) and `zod@4.4.3` (high). Transitive `cross-spawn@7.0.6` (critical) is on ESLint's development dependency path. Other high-ranked packages are `brace-expansion`, `dompurify`, `js-yaml`, `nanoid`, `sharp`, `source-map-js` and `ws`. See `package-lock.json:4514`, `:7415` and `:9653`, and the inventory in `coverage/formsetu-audit/npm-audit.json`.
- **Fix.** Update the dependency tree to supported patched releases and rerun the advisory scan and full test matrix. npm proposed Next.js 16.5.0 for the locked Next tree. Advisory matching establishes affected versions. Deployment reachability, especially for conditional Next.js features and development-only tooling, was not established. [Next.js advisory](https://github.com/advisories/GHSA-2464-fhr4-w9xw), [cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).

### P2 — Loss of atomicity in response limits and multi-write operations

- **Source verification.** Follow response-count lookup and insert as separate requests. Compare the analytics read-modify-write, reorder via independent updates, multi-step form/template insertion and account deletion. The application does not wrap these sequences in database transactions. Deployment-specific constraints or triggers could mitigate parts of the risk and were unavailable.
- **Location.** `app/api/forms/[id]/submit/route.ts:68–90` and `:204–232`, `app/api/forms/[id]/analytics/event/route.ts:22–45`, `app/api/questions/reorder/route.ts:61–76`, `app/api/v1/forms/route.ts:123–157`, `app/api/forms/template/route.ts:42–80`, `app/api/user/delete/route.ts:65–103`.
- **Fix.** Use transactions or atomic SQL functions, check each write, enforce uniqueness and quotas at the data layer and use idempotency keys for retried writes.

### P2 — Invalid JSON and analytics validation produce misleading HTTP responses

- **Reproduction.** The isolated runner sends malformed JSON to audit, suggestions and public submit, submits a missing analytics event payload, and submits a 256 KiB audit body containing no valid questions. The case expectations and actual statuses are in `results.json`.
- **Location.** `app/api/ai/audit/route.ts:5–28`, `app/api/ai/suggest-fields/route.ts:5–17`, `app/api/forms/[id]/submit/route.ts:95–104` and `:595–598`, `app/api/forms/[id]/analytics/event/route.ts:9–15`.
- **Fix.** Standardize malformed JSON and schema validation as 400 with opaque errors. Set and document application-specific request, array and string limits. Return a client error for rejected events and check update errors before acknowledging accepted events.

### P2 — Workspace invitation success does not represent a sent invitation

- **Source verification.** Trace the invitation handler from record construction to response and the modal's membership/folder persistence. The handler returns “Invitation successfully sent” after constructing an in-memory record. There is no dispatch or persistent membership write in that path, and the modal uses local storage.
- **Location.** `app/api/workspace/invite/route.ts:41–58`, `components/dashboard/TeamWorkspaceModal.tsx:77–100`.
- **Fix.** Update the UI to reflect the current local-only behavior until invitations and access roles are backed by an authorized shared workspace and delivery mechanism.

### P2 — Portal reads different metadata fields from the writer

- **Source verification.** Compare the keys written in a normal submission and approval update with the keys read when formatting the portal record. Approval transitions use `metadata.approvals.status` and persona creation writes `metadata.personaReport`. The portal reads `approval_status` and `persona_report`.
- **Location.** `app/api/forms/[id]/submit/route.ts:193–200` and `:560–565`, `app/api/approvals/[token]/route.ts:121–130`, `app/api/portal/submissions/route.ts:85–90`.
- **Fix.** Define a shared metadata contract, read the legacy keys for existing records and add progress/certificate/persona assertions for both write paths.

### P2 — Service worker referenced by production code is missing

- **Reproduction.** The isolated HTTP check requests `/sw.js` and receives 404. `git ls-files public/sw.js` produces no path. `PwaRegister` attempts to register this path in production.
- **Location.** `components/providers/PwaRegister.tsx:7–11`, `public/manifest.json:4–6`.
- **Fix.** Provide and verify a service worker if offline loading is supported, or remove the registration and clarify the offline queue's supported conditions.

### P2 — Important browser hardening headers absent in the local response

- **Reproduction.** The runner checks the `/login` response headers. The recorded missing headers include CSP, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`. Vercel or another upstream layer could supply headers independently.
- **Location.** `next.config.ts:3–5`, `middleware.ts:59–71`.
- **Fix.** Add tested policies at the application or hosting layer, including an intentional framing policy. Tune CSP for Supabase and supported embedding before enforcing it.

### P2 — Public UI contrast and accessible-name failures

- **Reproduction.** Run the isolated audit and inspect the three desktop axe checks. It reported `color-contrast` on login, portal and the public form, plus `button-name` on the public form's language control. Screenshots are saved for each check.
- **Location.** `app/globals.css:21–22`, `components/ui/button.tsx:12`, `app/(auth)/login/page.tsx:236–246`, `app/portal/page.tsx:180–193`, `components/form-builder/PublicFormFill.tsx:1240–1243`.
- **Fix.** Use measured foreground/background pairs for text, label the icon/dropdown trigger, and regress keyboard and screen-reader interactions across layouts and languages.

### P2 — Lint gate fails across application and test code

- **Reproduction.** `npm.cmd run lint` exits 1 with 192 errors and 42 warnings on the original checkout. Examples include application `no-explicit-any`, React hook violations, and CommonJS `require()` in existing scripts.
- **Location.** `app/(auth)/login/page.tsx:138`, `lib/i18n.tsx:168`, `scripts/run-e2e-tests.js:1–4`, `eslint.config.mjs:5–17`.
- **Fix.** Resolve correctness-related hook diagnostics and configure browser, server and standalone script rules intentionally. Enforce the gate in CI.

### P3 — Missing public form returns an HTTP success status

- **Reproduction.** Open `/f/not-a-fixture` in the isolated audit. The page reads “Form Not Available” and the HTTP response is 200.
- **Location.** `app/f/[slug]/page.tsx:43–54`.
- **Fix.** Return a real 404 for absent/unpublished forms while keeping the user-facing message. Distinguish upstream service failures in the error path.

### P3 — Setup documentation allows unsupported Node versions

- **Reproduction.** Compare the prerequisites in `README.md:78` with `node -p "require('next/package.json').engines.node"`, which prints `>=20.9.0`.
- **Location.** `README.md:78`, `package.json:42`.
- **Fix.** Document and pin a supported Node release in the project and CI.

### P3 — Incomplete release automation and an unused dependency

- **Reproduction.** `git ls-files` finds no tracked CI workflow, migration, health route or deployment manifest. `next.config.ts` is effectively empty. The only tracked application reference to `@anthropic-ai/sdk` outside lockfile metadata is its declaration in `package.json`.
- **Location.** `package.json:5–12`, `next.config.ts:3–5`, `README.md:122–135`.
- **Fix.** Track the build/test/deployment checks and isolated schema provisioning, configure a health/readiness mechanism and error monitoring, and remove the unused SDK if it is unnecessary.

The production read-only GET for `/sw.js` also returned 404, confirming the existing PWA finding on Vercel. Browser-specific symptoms and deployment differences are in [DEPLOYMENT_VERIFICATION_REPORT.md](DEPLOYMENT_VERIFICATION_REPORT.md).


## Continuation verification, 4 December 2026

The latest continuation adds public settings allowlisting, API key ownership resolution for developer form listing/creation, expiring password proofs, stricter approval token validation, approval compare-and-swap before notification, OTP debug-log removal and cryptographic code generation, generic API log/error handling, restored dashboard middleware redirects, signup/reset POST fallbacks, truthful local-workspace messaging, and HTTP 404 for missing public forms.

A fresh clean npm ci exited 0 and reported zero advisories. A fresh npm run build (Turbopack, offline font fixture and synthetic service environment) exited 0 after the latest source changes. Type checking exited 0. Eight unit/security regression tests passed. The previous production-mode isolated runner completed 93 assertions with 82 passes and 11 failures. Its code preceded the final OTP/middleware/login changes. It includes historical expectation mismatches for hardened authorization and missing-resource behavior. It is not a complete final passing regression result.

The fresh lint run failed with 192 errors and 86 warnings. No rules were disabled. Engine probes passed Chromium and WebKit launch/native validation. Firefox launched but newPage failed with an internal _page error. These probes do not establish complete application compatibility.

The incremental migration provides serialized quota insertion and atomic reorder functions, but was not applied to a database. Public submission/reorder now require these RPCs and fail if absent. RLS and the full baseline schema remain unverified. Approval CAS was implemented but notification reliability, all multi-write flows, durable idempotency and database concurrency tests remain unresolved.

Release verdict remains NOT PRODUCTION READY. Real Supabase isolation, lint cleanup, full feature acceptance, remaining atomic operations and final cross-browser regression remain outstanding. See ISOLATED_DATABASE_SETUP.md for exact infrastructure steps. No production migration or deployment was performed.

Evidence lives in coverage/formsetu-audit/continuation-build.log, continuation-lint.log, continuation-unit.log, continuation-browser-engines.json and continuation-final/.
