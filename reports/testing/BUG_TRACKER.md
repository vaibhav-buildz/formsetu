# Remediation issue status

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

Fixed locally and verified: OTP logging/proofs/rates, public projections, private ownership checks, transaction races/idempotency, SSRF, expiring certificates, CSV formulas, local account isolation, language provider, auth callbacks, lint and production builds.

Prepared and tested in migration 10: raw published-row/OTP/private-file leaks, direct browser response/file inserts, profile/avatar support, file question FK, missing lookup indexes, sensitive bucket privacy and own-prefix Storage mutation limits. These are NOT fixed in production.

Confirmed deployment/configuration blockers: deployed old main, missing worker/CSP/new portal contract, empty Preview config, missing Production canonical URL/signing/mail variables, mismatched Auth Site URL/allowlist.

Recovery: successful full migrated local restore; actual production backup/hosted-target Auth+Storage restoration still pending. User deferred target creation for approval.

Four feature groups remain partial (OAuth, shared collaboration, real delivery, physical dictation). See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for exact findings, commits, counts and required actions.

## Form collaboration

Browser-local invitation drafts are replaced in the candidate by persistent form memberships and single-use invitation codes. Live release remains gated by isolated Preview acceptance and approved schema/application cutover.
