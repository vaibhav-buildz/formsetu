# Remediation progress

Branch `remediation-production-readiness` contains an initial remediation batch. This phase remains incomplete.

Implemented changes include the private LoginForm export, POST fallback for login, authenticated owner checks for analytics and summaries, session-derived portal identity, removal of the developer key prefix bypass, public password-hash masking, password-proof cookies, submission expiry enforcement, malformed JSON handling, submission payload log removal, portal metadata compatibility, security headers, language-control labeling and a darker primary button color. A service worker was added without response caching. Approval GET now renders confirmation and POST verifies the signed action and current pending stage.

Dependencies were updated to Next.js 16.5.0 and Zod 4.6.7 with compatible transitive updates. The latest npm install audit reported zero vulnerabilities.

The fixture-backed production build and startup passed before the final approval changes. Regression evidence is under `coverage/formsetu-audit/remediation-final/`. The original suite still has expected-contract mismatches after authentication changes and unresolved failures. Changes made after that build require another production build.

Remaining work includes atomic approval consumption, removal of all OTP debug logging, database migrations and RLS validation with two identities, full public-settings projection, lint cleanup, missing-form status, complete accessibility verification, request size enforcement, shared-workspace messaging, cross-browser testing, and full regression verification. The partial public-settings mask is not a complete allowlist.

For containment, restrict access to historical URL/access logs, determine retention and affected periods without copying credentials, rotate potentially exposed developer keys, and require password resets where exposure is confirmed. Production was not modified.
