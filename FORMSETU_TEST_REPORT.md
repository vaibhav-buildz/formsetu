# FormSetu production-readiness audit

**Audit date** 4 December 2026, Asia/Calcutta  
**Baseline** `2904812` on `main`, clean at audit start  
**Release verdict** **HOLD**. The standard build failed in this environment, and a build with offline font responses exposed an application page export rejected by Next.js. Source review found access-control and personal-data handling defects. Real Supabase, staging deployment, and authenticated acceptance coverage remain release gates.

## Architecture and feature inventory

- Next.js 16.3.0 App Router and React 19.2.8, TypeScript 5.9.3, Tailwind CSS 4, Radix UI and Zod. Server components and route handlers use Supabase SSR cookies or server-side service-role clients. Interactive forms and some profile/storage operations use the browser Supabase client.
- Supabase provides PostgreSQL, Auth and Storage. Code references `forms`, `questions`, `responses`, `email_otp_verifications`, `org_profiles`, `profiles` and `file_uploads`, and buckets for response uploads, certificates and organization/profile media. `types/database.ts` represents a subset of the schema. Actual schema, policies and bucket settings live outside this checkout.
- The builder supports blank/template/AI-assisted creation, editing, duplication, publication, links/QR codes, localization, version history and theming. Public filling includes single-page, sectioned and conversational layouts, conditional logic, password/login/OTP gates, uploads, signatures, slots, voice input and offline queueing. Owner workflows include response viewing, CSV/JSON export, analytics and AI summaries. Other code covers the respondent portal, certificates, approval links, webhooks, developer API, personal account settings and organization branding.
- Gemini powers AI generation, auditing, suggestions, summaries and scoring. Resend sends notifications and email OTP. Vercel is the documented live-demo host. README lists Razorpay, MSG91, DigiLocker and Hugging Face integrations as pending. Workspace collaboration returns an invitation representation and stores members/folders in the browser. It lacks shared workspace persistence and email dispatch in the reviewed implementation.
- Repository boundaries reviewed include `app/`, `components/`, `lib/`, `types/`, `public/`, `scripts/`, package and tool configuration, `README.md`, `BUGS.md`, `CLAUDE.md`, `AGENTS.md`, Git ignore rules and committed historical E2E outputs. Historical results are excluded from current pass counts.

## Environment and evidence

Windows and PowerShell with Node.js 24.16.0, npm 11.13.0, Playwright 1.62.1 and installed Chromium. Tests configured Next on loopback port 3000 and a synthetic HTTP fixture on port 54321, overriding all Supabase, AI and mail credentials from the local environment. The fixture simulates selected REST responses and records synthetic writes in memory. Chromium requests to external origins were blocked in the audit runner. Production smoke coverage is listed below. The production URL and the configured Supabase project were outside the fixture.

Reproduce from the repository root with the existing dependency installation and Playwright Chromium available. The isolated runner needs ports 3000 and 54321 free and writes ignored evidence under `coverage/formsetu-audit/`. A failing assertion sets a nonzero exit code after the remaining checks run.

```powershell
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test --experimental-test-coverage '--test-coverage-include=lib/validations/*.ts' scripts/test-audit-validation.mjs
node scripts/test-isolated-audit.mjs
```

Evidence contains only synthetic input. Application or browser logs from real environments should be handled as sensitive due to the logging finding below.

## Results at a glance

- **101 cases executed, 88 passed and 13 failed.** The final isolated runner recorded 93 results (80 passed, 13 failed) including one aggregate legacy brand result. Replacing that aggregate with its four passing page checks and adding the five passing unit tests yields the reported total. Repeated runs and shell diagnostics are excluded from the case count.
- **9 blocked case groups and 2 skipped scripts.** These are separately counted inventory items. Their underlying case counts are unknown and excluded from the 101 executed cases.
- API assertions were **35 passed / 5 failed**. Browser assertions were **43 passed / 4 failed**, before the legacy brand result was expanded. The remainder covers the fixture build, HTTP infrastructure, restart, legacy branding and unit checks.
- **20 confirmed findings** grouped below by release priority, with 9 P1, 8 P2 and 3 P3. Runtime failures, source findings and package advisory evidence are labeled by their verification method.

## Prioritized confirmed findings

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

## Backend results

HTTP checks exercised every explicit API handler method (30 across 25 API route modules), plus the auth callback. IDs and form content were synthetic. Results below refer to exercised branches of a real Next process. Successful authenticated branches and provider/database contracts are listed under gaps.

- `POST /api/ai/{audit,generate-form,suggest-fields}` returned 400 for missing questions, 401 for anonymous creation, and 200 with an empty fallback respectively. Malformed JSON returned 500 from audit and 200 from suggestions. The 256 KiB diagnostic returned 400 rather than a size-policy response. The 413 expectation is an audit acceptance check. It does not establish a documented 256 KiB product limit.
- `GET /api/approvals/[token]` returned 400 with HTML for an invalid token. `GET` and `POST /api/files/signed-url` returned 400 for a missing path. The signed-URL POST with a valid-format path and no session returned 401.
- `GET /api/forms/[id]/{ai-summary,analytics}` returned 404 for absent fixtures. `POST /api/forms/[id]/analytics/event` acknowledged a missing event with 200. `GET /api/forms/[id]/slots` without a question returned the expected empty result.
- `POST /api/forms/{create,template}` and `/api/forms/[id]/duplicate` rejected anonymous callers with 401, as did `PATCH` and `DELETE /api/forms/[id]`. `POST /api/forms/[id]/{send-otp,verify-otp,verify-password,submit}` returned 404 for absent fixture forms. Public submit returned 400 for missing answers, 500 for malformed JSON, and correctly surfaced a synthetic write outage as 500. A normal retry saved one response after fixture recovery.
- `POST /api/questions/{create,reorder}` and `PATCH` and `DELETE /api/questions/[id]` returned 401, as did `POST /api/user/delete` and `POST /api/workspace/invite`.
- `GET /api/portal/submissions` returned 400 with no identity or email. Both methods on `/api/v1/forms` and both on `/api/v1/forms/[id]/submissions` returned 401 without a key. `GET /auth/callback` without an auth code redirected to `/login?error=auth_failed`. `GET /api/ai/audit` returned 405.

## Browser and end-to-end results

- Chromium visited each of the 12 implemented page routes and a second public-form sample at 375 px, 768 px and 1440 px. The 39 navigation checks exercised public render states and anonymous redirects/shells and checked document-level horizontal overflow. The dashboard and owner edit/response routes redirected to login. Profile and identity settings were only inspected as anonymous shells. This check does not measure scrolling inside nested layouts, authenticated design, cross-browser behavior, or all interactive components.
- The final run verified login-to-reset-request and signup navigation, client-side empty-login validation, the portal's empty-result state, the required public question, browser-to-route submission, synthetic response storage and success feedback, and refresh. Simulated offline mode queued a response, and reconnect submitted it and emptied the browser queue. A separate test preserved the fixture across an app restart.
- Three sampled pages had automated accessibility failures. Standard public form, login and portal findings are documented above. The native fallback login test captured a credential-field URL leak. These are failures in independent assertions, so multiple failures can refer to the same defect. Validated an error state for synthetic REST failure with a separate HTTP retry check.
- The final browser log recorded one React hydration attribute mismatch on desktop `/login`. Its exact source and production impact are unverified. The same run recorded no page exception or failed browser network request in the monitored page contexts. Next's separate dev server log shows Fast Refresh reloads during first compilations. Earlier interactive runs raced hydration, so the final run required the handlers to be attached before asserting hydrated behavior.
- Sectioned/conversational navigation, OTP and login gate completion, response export, rich field controls, responsive authenticated builder and profile, and provider deliverables remain outside the executed acceptance paths. Presence of these features in source and historical snapshots is evidence of implementation, not of current end-to-end behavior.

## Coverage and performance

- Five Node unit tests passed. V8 reported **100% lines, branches and functions** for `lib/validations/auth.ts` and `lib/validations/org-profile.ts` only. No application-wide coverage percentage was measured. The main remaining gaps are server route success paths, browser components, transaction behavior and provider integrations.
- The local API benchmark sent 20 requests in five batches of four against warmed `POST /api/ai/audit` with invalid input. All returned the expected 400. Round-trip median was **28.8 ms**, nearest-rank p95 **46.9 ms**, and max **50.6 ms**. This path used no database or AI call.
- Chromium `DOMContentLoaded` across the 39 route visits ranged from **66.2 ms** to **4,526.1 ms**, including initial dev compilation and redirects. Warm desktop samples were **92.7 ms** for login, **81.5 ms** for the portal and **127.8 ms** for the public fixture. These are local browser timings with fixture fonts and data. LCP and production load remain unmeasured.
- The Next development process on port 3000 used **1,217.0 MiB** working set (**1,256.1 MiB** process peak) near the API sampling period and **1,679.3 MiB** working set (**1,739.2 MiB** process peak) during browser route compilation. Two snapshots of the same process include compiler memory and do not establish a memory leak or production footprint.
- Owner notifications, AI call fallback behavior, provider timeouts, database query plans, cold-start performance and sustained load were not measured. Source review found sequential external work on the submit path, including spam scoring, optional persona generation and email/PDF steps. It also found full response payload reads for booking/analytics-related workflows and non-atomic read/update patterns. Measure those paths against seeded isolated data before setting capacity targets.

## Database and environment gaps

- No isolated Supabase environment, migrations, or schema dump was supplied. PostgreSQL, Docker and Supabase CLI were unavailable on PATH, and WSL enumeration returned access denied. The configured `.env.local` was treated as a potentially live backend. The audit only enumerated variable names and forced synthetic environment values for the application process.
- The fixture exercised real HTTP routing, the application's Supabase client, response serialization, a synthetic insert failure, and recovery. Its rows survived the application restart because the fixture process stayed alive. SQL constraints, RLS and storage policies, foreign keys, duplication/orphans, transactions, concurrent writes and persistence across a database restart remain unverified. No query-plan or index statistics could be measured.
- Real-account sign-up/email confirmation, sign-in/OAuth, cookie refresh and expiry, password reset, account cleanup, owner create/edit/publish/share/duplicate/delete, response management/export, two-user isolation, valid v1 keys, uploads, approval processing, OTP delivery and external integrations require a disposable Supabase project and corresponding provider/test credentials. Start with two separate owners and a synthetic respondent, then exercise every route with a role/action matrix and validate all resulting database records.
- Build/provider variable names aligned with source references for Supabase, Gemini and Resend. The code uses non-null assertions and dummy-key fallbacks rather than startup validation. `.env*` and `*.pem` are ignored. No tracked `.env` file was listed and selected `.env` paths had no visible Git history. A pattern scan reported no matches for common long-form cloud credentials and private keys in the searched files. These checks do not establish complete secret history coverage or provider configuration.
- No tracked CI workflow, deployment configuration, database schema management, health endpoint or monitoring integration was found. The standard and fixture builds did not produce a runnable production artifact. Cross-environment behavior, CDN headers and Vercel settings remain unverified. No production smoke request was made because production access was conditional and the only repository smoke script performs writes and deletes. The live URL was identified from the README.

## Security scope and remaining risks

- **Access control, IDOR, authentication and privilege.** Anonymous rejection was verified on session-guarded routes and missing-key rejection on v1 routes. Ownership isolation, idle/session rotation, account deletion confirmation and storage policy enforcement require a separate real database and two test users. The source-confirmed gaps are listed above.
- **Injection and rendering.** Reviewed Supabase query-builder use, browser rendering and manual HTML assembly. No raw SQL execution call was found in reviewed route code. Dynamic SQL injection testing and database policy behavior remain unverified. Approval HTML and notification templates contain interpolated strings and require output encoding review. No script payload execution was performed.
- **CSRF and CORS.** The state-changing GET in approvals was confirmed in code. Cookie/Origin boundaries and hosted CORS policy remain unverified. No permissive CORS policy was identified in Next config. Supabase, Vercel and storage may apply independent policies.
- **Abuse mitigation and uploads.** No central per-IP/user limiter was found. AI cost controls, OTP issuance/verification limits, and unauthenticated event volume need abuse-focused validation. File signed URL routes use auth and owner checks in code. Browser file restrictions do not establish server-side MIME enforcement, storage isolation, or object lifecycle controls.
- **Outbound webhook risk.** Public and v1 submissions use stored webhook URLs in server-side fetches. Private-address and redirect safeguards were not evident in the reviewed paths. Runtime egress behavior remains unverified. Review URL restrictions, redirect revalidation, timeouts and authorization before enabling user-configured webhooks. `app/api/forms/[id]/submit/route.ts:491–513` and `app/api/v1/forms/[id]/submissions/route.ts:127–149`.
- **Dependency and baseline headers.** npm advisory matching and local response-header checks ran. The report includes risk priorities based on reachability evidence. No P0 application vulnerability was confirmed dynamically. Critical advisories still require a patch and deployment impact assessment.

## Existing suites and blocked or skipped case groups

- **Executed.** `scripts/test-rename-formsetu.js` ran with fixture-backed Next at localhost and passed four checks. The dashboard check followed the anonymous redirect and cannot establish authenticated dashboard branding. Its login pass predicate only checks for absence of the old name, although the measured output also had the expected brand.
- **Blocked (6 legacy suites).** `scripts/run-e2e-tests.js`, `scripts/test-ai-generation.js`, `scripts/test-new-features.js`, `scripts/test-conversational-and-slug.js`, `scripts/test-profile-page.js`, `scripts/test-scroll-layout.js`. These scripts depend on authenticated setup or an actual Supabase store and several read `.env.local` directly and write database records or tracked artifacts. Their live credentials were not used. The local runner covers safe overlapping cases.
- **Blocked (3 additional groups).** Real database/role/provider acceptance and performance, production-mode browser/deployment acceptance, and authorized read-only production smoke. The first needs a disposable backend, the second a working production build, and the third specific authorization and a read-only smoke procedure.
- **Skipped (2 scripts).** `scripts/test-prod-smoke.js` creates and deletes live data despite the smoke-test name. `scripts/cleanup-test-data.js` is a destructive utility. Neither meets the audit's data-safety constraint. There is no configured standalone formatter check or original unit-test script.

## Command and evidence log

- `git status --short --branch`, `git log -1 --format='%h %s'`, `git ls-files` and `git ls-files | Measure-Object -Line` reported a clean baseline with 142 tracked files. `git diff --check` exited 0. File inventory and source references were read with `Get-Content`, `Get-ChildItem` and `rg` against the tracked source, test scripts, Next docs and configuration.
- `node -v`, `npm.cmd -v`, `node -p` for package versions and Next's engine range, and `npm.cmd ls --depth=0` succeeded. `npm.cmd explain cross-spawn` and `npm.cmd explain dompurify` traced the ESLint development and jsPDF optional trees respectively.
- `git check-ignore .env .env.local .env.production .env.test`, `git ls-files '.env*' '*.pem' '.github/*' 'public/sw.js'`, `git rev-list --all -- .env .env.local .env.production`, and `rg --files-with-matches` for credential patterns produced the environment findings above. `Get-Command` and `Get-ChildItem` checked local database/browser tooling. `wsl.exe -l -q` exited 1 with access denied. A Node loopback bind probe succeeded.
- `npm.cmd run lint` exited 1 both before and after adding the audit scripts, with 234 findings each time (`coverage/formsetu-audit/lint.log`). `npm.cmd exec --offline -- tsc --noEmit --incremental false` exited 0 before the first build, then exited 1 with the same `LoginForm` error after Next generated route types. `npm.cmd exec --offline -- eslint scripts/test-isolated-audit.mjs scripts/test-audit-validation.mjs` exited 0. A trailing-whitespace search on both scripts reported no matches.
- `npm.cmd run build` with synthetic service settings exited 1 at Google Fonts fetch. The same command with `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` set compiled, then exited 1 on `TS2344`. The runner invoked `node node_modules/next/dist/bin/next build --webpack` with the fixture and hit the same type error. Runtime tests then used `node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3000` and restarted that process once. Logs are `build-offline.log`, `build-turbopack-fixture.log`, `server.log` and `server-restart.log`.
- `npm.cmd audit --json --fetch-retries=0 --fetch-timeout=12000` first failed to contact the endpoint in the default sandbox. An initial escalation was declined because the dependency inventory would leave the workspace. After explicit user authorization, `npm.cmd audit --json --fetch-retries=0 --fetch-timeout=15000 --cache coverage/formsetu-audit/npm-cache` reached the registry and exited 1 for advisory matches. `npm-audit.json` contains the report. No packages were changed.
- The two test commands shown under Environment and evidence executed. The last runner invocation used `node scripts/test-isolated-audit.mjs coverage/formsetu-audit/recheck`. It invoked the legacy brand test as a subprocess, saved Playwright console/HTTP diagnostics in `results.json`, and saved failing browser screenshots in that directory. `netstat -ano -p tcp` and `Get-Process -Id` supplied the two process memory snapshots.

## Evidence files

- [Final case results and browser diagnostics](coverage/formsetu-audit/recheck/results.json)
- [Offline webpack build](coverage/formsetu-audit/recheck/build-offline.log) and [offline Turbopack build](coverage/formsetu-audit/build-turbopack-fixture.log)
- [Development server test log](coverage/formsetu-audit/recheck/server.log), [restart log](coverage/formsetu-audit/recheck/server-restart.log) and [legacy brand checks](coverage/formsetu-audit/recheck/legacy-brand.log)
- [Login contrast](coverage/formsetu-audit/recheck/failure-89.png), [portal contrast](coverage/formsetu-audit/recheck/failure-90.png), [public form accessibility](coverage/formsetu-audit/recheck/failure-91.png) and [native login fallback](coverage/formsetu-audit/recheck/failure-92.png)
- [Dependency audit](coverage/formsetu-audit/npm-audit.json) and [ESLint output](coverage/formsetu-audit/lint.log)

## Release sequence

1. Restore the production build. Upgrade vulnerable packages and verify the lockfile against the advisory service.
2. Close the access-control gaps, remove data and credential material from URL, client and log paths, and enforce the submission and approval policies on the server.
3. Provision a disposable Supabase and provider test environment from tracked schema/configuration. Run the full authenticated and role-isolation acceptance suite and verify the resulting records, including failure and concurrent cases.
4. Add production smoke, health and monitoring checks, and validate the deployment artifact and rollout with approved read-only production probes.
