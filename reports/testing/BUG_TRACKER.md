# Remediation issue status

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

## Fixed and verified locally

- Production page export/build rejection; unsafe pre-hydration credential submission; missing public-form 404 and worker endpoint.
- Missing private-read authorization, portal email impersonation, developer-key prefix/derived-key bypass and public metadata leakage.
- Sensitive OTP/response/provider logging; reusable/raw OTP handling; missing browser verification proof and shared attempt limits.
- Quota/retry/reorder/create/analytics/booking/snapshot/file-reference races and partial account deletion.
- Approval replay/configuration revocation and certificate metadata overwrites.
- Public certificates, internal-network webhooks, CSV formulas and unsafe auth callback destinations.
- Missing language provider and cross-account local workspace data.
- Lint/type backlog and deprecated Next middleware convention.

## Open release gates

- P1: production RLS, grants, storage privacy and migration compatibility/applicability remain unverified; all seven RPCs are absent from the configured project.
- Resolved infrastructure: native Windows Firefox fails, but all Firefox workflows pass in the official Linux container. Three-engine acceptance is complete.
- P2: actual mailbox/domain and customer-specific webhook delivery, OAuth and physical dictation remain unverified. All six live AI functions pass.
- P2: the currently published worker returns 404 and candidate CSP is absent; the live deployment has not been updated.
- Product limitation: workspace drafts do not implement shared backend permissions/invitations; notification retries are not durably guaranteed.

See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for the complete commit ledger and [FEATURE_TEST_MATRIX.md](FEATURE_TEST_MATRIX.md) for acceptance scope.


## Phase 3 infrastructure review ? 5 December 2026

Read-only production metadata reconfirmed seven missing RPCs. Production policies/constraints/storage grants and Vercel configuration remain unverified because administrator catalog access and Vercel project access are unavailable. New catalog and migration-manifest gates passed on the isolated stack; negative privilege/RLS/bucket/RPC/digest cases were rejected. Local compatibility preflight, lint and types passed. Application code/dependencies did not change; the prior full application regression remains the baseline.

Fresh legacy public smoke: 12/13. New `--candidate-contract` smoke: 11/14, correctly failing worker 404, old portal 400 versus required 401, and absent CSP. The candidate provides these behaviors locally; exact live commit needs Vercel verification. Both isolated restore rehearsals failed on managed realtime/Vault permissions, so recovery is still unverified. No production writes, push, merge or deploy occurred. F05/F26/F28/F32 remain partial. **NOT PRODUCTION READY.**

See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for schema differences, exact new commits and verification; [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) contains the consolidated access checklist, rollout order, downtime risks and rollback requirements.
