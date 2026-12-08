# Functional verification

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

All 19 real workflows passed in each of Chromium, Linux Firefox and WebKit after migration 10. Owner/non-owner/anonymous boundaries, builder/publish/rollback, uploads, signed downloads, approvals, OTP, confirmation/recovery, portal, profiles, CSV, responsive and local-account state checks passed. See FINAL_TEST_REPORT.md for exact counts.

Production schema-only tests exercised every RPC under intended roles, exposed legacy policies before migration and verified denial after migration. Actual Storage API tests reject forged prefixes, foreign/private reads, overwrite/delete and unsafe image MIME while preserving intended public image display.

37 groups meet scoped local/vendor acceptance, four remain partial and two are N/A. Enabled OAuth providers do not establish real OAuth acceptance while canonical redirects are misconfigured. No authenticated production write was performed.

## Collaboration verification

Implementation `5b375c640b900c7df296466d45459e93b957755d` passed all eleven coordinator stages. Results include 50 unit tests, 23 database cases plus the four-identity collaboration suite, 61 build/browser checks, 93 fixture checks, and 13 startup checks. The browser run covers 20 workflows each on Chromium, Firefox and WebKit, plus the isolated build. The separate standard production build and startup passed. Lint, types and the dependency audit passed with zero reported vulnerabilities. The schema-only replica applied all eleven migrations in order.

The automated suite covers OAuth callback handling, local SMTP confirmation and reset, webhook guardrails, and synthetic dictation behavior. Real OAuth, mailbox and customer webhook delivery, and microphone acceptance remain open. Use the deployment checklist for isolated Preview setup and the manual steps. Hosted recovery remains blocked and the release verdict remains NOT PRODUCTION READY.
