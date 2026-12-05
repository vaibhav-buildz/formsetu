# Deployment checklist

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

- [x] Verify clean install, zero npm advisories, lint/types and unit tests.
- [x] Apply and test candidate migrations only on the isolated stack.
- [x] Verify real owner/non-owner/anonymous workflows, transaction races and deletion.
- [x] Verify all three engines, with Firefox in the official non-root Linux container, without disabling browser security.
- [x] Execute the original 101-case accounting and fresh standard production build/startup.
- [x] Review CI YAML and pin Node 24.x.
- [x] Pass the full Firefox workflow suite on the provided Linux Docker runner.
- [ ] Obtain a schema-only production export, including policies, grants, constraints and bucket configuration. Compare it with every migration; do not apply `supabase/tests/` fixtures to production.
- [ ] Review anonymous Supabase REST access, private raw form/question/response/OTP data, and storage policies.
- [ ] Supply public canonical URL, dedicated signing secret, provider settings and callback allowlists privately in Vercel/Supabase.
- [x] Verify six live AI functions and official vendor delivery fixtures.
- [ ] Verify real domain/mailbox and customer-specific webhook delivery, OAuth and physical dictation as required.
- [ ] Verify backup/restore in a disposable copy and approve the ordered migration/application rollout.
- [ ] Obtain explicit approval before push, merge, cloud migration or deployment.
- [ ] Verify deployed commit, worker, CSP, runtime and authenticated production acceptance after approved rollout.

Rollback: retain the database snapshot and previous reviewed artifact. Prefer rolling forward; application/RPC versions must match. Do not drop application data, erase idempotency history, or automatically reopen certificate buckets. Review function/trigger removal in reverse dependency order against a disposable restore before any production rollback.
