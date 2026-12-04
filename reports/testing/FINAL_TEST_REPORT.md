# FINAL TEST REPORT

**NOT PRODUCTION READY**

Baseline commit 2904812. Local test evidence came from the follow-up fixture run and five rerun validation tests. The browser original brand aggregate was replaced with its four underlying checks.

- Local executed 101 cases, 88 passed and 13 failed. The five unit tests covered 100% of the two validation modules. Project-wide code coverage was not measured.
- Production executed 13 cases, 12 passed and 1 failed. 2 production probes were blocked. Combined executed cases total 114.
- The feature matrix tracks 43 grouped areas, with representative evidence in 24 (58.5% of applicable groups). 17 groups have no direct execution and two are not applicable. Partial scenario coverage is labeled in the matrix.
- Local blocked scope remains six legacy suites plus isolated backend/provider acceptance and production-mode checkout acceptance. Two destructive repository scripts were skipped.
- Baseline tracker has 20 findings, including 9 P1, 8 P2 and 3 P3. The authorized baseline npm scan found 18 affected packages, two critical. No deployed exploit was claimed.

The checkout still fails Next’s production page export validation. Fix the build, credential handling and authorization first, then verify patched dependencies, provision an isolated Supabase environment, and prove release commit parity and authenticated acceptance.

- [FEATURE_INVENTORY](FEATURE_INVENTORY.md)
- [FEATURE_TEST_MATRIX](FEATURE_TEST_MATRIX.md)
- [FUNCTIONAL_TEST_REPORT](FUNCTIONAL_TEST_REPORT.md)
- [ERROR_HANDLING_REPORT](ERROR_HANDLING_REPORT.md)
- [SECURITY_AUDIT_REPORT](SECURITY_AUDIT_REPORT.md)
- [PERFORMANCE_REPORT](PERFORMANCE_REPORT.md)
- [DEPLOYMENT_VERIFICATION_REPORT](DEPLOYMENT_VERIFICATION_REPORT.md)
- [BUG_TRACKER](BUG_TRACKER.md)
- [Baseline audit](../../FORMSETU_TEST_REPORT.md)

- **Executed.** `scripts/test-rename-formsetu.js` ran with fixture-backed Next at localhost and passed four checks. The dashboard check followed the anonymous redirect and cannot establish authenticated dashboard branding. Its login pass predicate only checks for absence of the old name, although the measured output also had the expected brand.
- **Blocked (6 legacy suites).** `scripts/run-e2e-tests.js`, `scripts/test-ai-generation.js`, `scripts/test-new-features.js`, `scripts/test-conversational-and-slug.js`, `scripts/test-profile-page.js`, `scripts/test-scroll-layout.js`. These scripts depend on authenticated setup or an actual Supabase store and several read `.env.local` directly and write database records or tracked artifacts. Their live credentials were not used. The local runner covers safe overlapping cases.
- **Blocked (3 additional groups).** Real database/role/provider acceptance and performance, production-mode browser/deployment acceptance, and authorized read-only production smoke. The first needs a disposable backend, the second a working production build, and the third specific authorization and a read-only smoke procedure.
- **Skipped (2 scripts).** `scripts/test-prod-smoke.js` creates and deletes live data despite the smoke-test name. `scripts/cleanup-test-data.js` is a destructive utility. Neither meets the audit's data-safety constraint. There is no configured standalone formatter check or original unit-test script.

## Follow-up commands

- `node scripts/test-isolated-audit.mjs coverage/formsetu-audit/follow-up` exited 1 with the recorded acceptance failures.
- `node --test --experimental-test-coverage "--test-coverage-include=lib/validations/*.ts" scripts/test-audit-validation.mjs` passed five tests.
- `npm.cmd run lint` reported 192 errors and 42 warnings. `npm.cmd exec --offline -- tsc --noEmit --incremental false` exited 2 on the generated LoginForm type check.
- `curl.exe` performed 11 read-only GET checks and a root HTTPS HEAD. `Resolve-DnsName` returned A records. `node scripts/test-live-readonly.mjs` reproduces the Node/Playwright probe when outbound access is available.
- The previously authorized `npm.cmd audit --json --fetch-retries=0 --fetch-timeout=15000` rerun reported no usable report.
