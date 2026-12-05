# Functional verification

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

All 19 real workflows passed in each of Chromium, Linux Firefox and WebKit after migration 10. Owner/non-owner/anonymous boundaries, builder/publish/rollback, uploads, signed downloads, approvals, OTP, confirmation/recovery, portal, profiles, CSV, responsive and local-account state checks passed. See FINAL_TEST_REPORT.md for exact counts.

Production schema-only tests exercised every RPC under intended roles, exposed legacy policies before migration and verified denial after migration. Actual Storage API tests reject forged prefixes, foreign/private reads, overwrite/delete and unsafe image MIME while preserving intended public image display.

37 groups meet scoped local/vendor acceptance, four remain partial and two are N/A. Enabled OAuth providers do not establish real OAuth acceptance while canonical redirects are misconfigured. No authenticated production write was performed.
