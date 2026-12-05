# Functional verification

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

Nineteen production-mode workflows passed in each of Chromium, Linux Firefox and WebKit. Coverage includes login, builder CRUD and drag/reorder, publication/rollback, required fields, all implemented field types, conditional/sectioned/conversational navigation, CSV/filter/summary access, password/login/OTP gates, portal identity, developer keys, private uploads and PDF readback, profile/branding, local-folder isolation, SMTP confirmation/recovery, deletion and multi-stage approval races.

The 23 database cases independently verify actual ownership, session refresh, private tables, rollback, concurrency, persistence after stack recovery and cascades.

The 41 applicable groups have 37 scoped local passes and four partial groups. See [FEATURE_TEST_MATRIX.md](FEATURE_TEST_MATRIX.md); OAuth, real dictation, shared collaboration, customer-specific delivery and undeployed production behavior are not included in scoped passes.
