# Error handling verification

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

Malformed inputs, unauthorized sessions, inaccessible resources, stale/consumed approvals, booking/quota contention and OTP rate limits retain regression coverage. Logs no longer expose OTPs/responses/provider error objects in the candidate.

Migration 10 removes anonymous table privileges: raw reads must fail with SQLSTATE 42501 and null data. Authenticated non-owners must receive zero rows without errors. The database tests now assert both explicitly. Storage tests reject unauthorized/missing resources with 400/401/403/404, require 415 for unsupported image MIME, and never count a 5xx as a correct authorization denial.

The final full regression, lint and types passed. Production Preview build failure is the confirmed missing Supabase URL; legacy production portal 400 is an old contract, not a candidate pass. Hosted recovery, provider delivery and Auth URL acceptance remain release gates.
