# Deployment verification

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

## Authenticated deployment/configuration findings

Vercel project FormSetu is linked locally to existing `prj_hkWxAUnTtaIuIqbsjyOAgfwWchZT`. Repository is `vaibhav-buildz/formsetu`; Production branch is main. The canonical production alias maps to READY `dpl_EMaERukyt1RZsKHBHauYPKRFSET9`, commit `ac061e496154d7a72c11ce5d14399319c3637992`, exactly local main. The failed remediation preview is still `e1a4c75000f74f3713a13932e507974c313fc840`. Production runs Node 24.x and Next 16.3.0; failed Preview used Next 16.5.0. Framework defaults have no explicit root/build/install/output overrides, and the build log uses npm run build. No explicit npm ci override is set.

Production is missing NEXT_PUBLIC_APP_URL, APPROVAL_SIGNING_SECRET and RESEND_API_KEY. Supabase URL/anon/service-role and Gemini variable names are present; values were not printed or copied. Preview has no variables; captured build logs confirm supabaseUrl is required during portal route configuration. Preview needs approved isolated hosted service settings, not production credentials for automated testing.

The verified primary domain has no redirect. Deployment protection is all_except_custom_domains and must remain enabled. Four READY production artifacts are listed, but old artifacts are not automatically compatible with new DB policies/triggers. The 1-hour runtime log query exceeded Hobby retention; the 5-minute query succeeded with zero records, which does not establish global runtime health. Build/runtime raw logs remain private. The link command refreshed an ignored local OIDC credential; duplicate ignore entries were reverted, and no production configuration was changed.

The worker/portal/CSP smoke failures are now proven deployed-code differences: actual main lacks the worker asset and CSP config and returns the older portal 400 contract. The tested candidate supplies worker 200, CSP and portal 401. Database migrations cannot fix an absent deployed asset or replace these route contracts.

Supabase configuration dry-run wrote nothing. Google/GitHub are enabled with client IDs configured. Site URL is HTTPS but differs from the canonical production alias; neither canonical callback nor reset URL matches the current allowlist under documented wildcard rules. Fix/review these exact URL settings after approval. End-to-end OAuth and provider-console callback correctness remain unverified; do not infer success from enabled flags. Do not push the local Supabase test configuration to production.

## Required actions and release gates

1. Approve provision of a disposable hosted Supabase recovery target and configure the production direct/session-pool DATABASE_URL and target connection privately. No credentials in chat. Keep target notifications/egress isolated.
2. Back up production through the reviewed provider route, separately inventory/checksum object bytes and settings/encryption context, then successfully restore the ACTUAL backup to that approved target and compare data/schema/functions/ACL/RLS/storage/Auth behavior. Do not weaken permissions to force a restore.
3. Review ten ordered migration files and the exact maintenance plan. Rerun production catalog/preflight at cutover. Prepare a fresh backup and drain all writers/requests. Only explicit approval permits production DDL.
4. Approve precise environment/Auth fixes: three missing Production names, isolated Preview configuration, canonical Site URL and exact callback/reset allowlist, plus provider-console callback review. Do not run config push from the disposable local config.
5. After migration approval, apply only missing reviewed files in manifest order, stop on failure, verify RPC/role/ownership/storage boundaries before opening traffic, and deploy the exact approved candidate only after explicit push/merge/deploy approval. Preview artifacts built with isolated public variables must not be blindly promoted as production artifacts.
6. Require candidate smoke 14/14, then authorized disposable-identity Auth/cross-account/storage/provider workflows on the candidate, with cleanup, all engines and runtime log review. Current production 11/14 is not acceptable.
7. F05 OAuth requires real controlled sign-in after URL fixes. F26 shared backend permissions/invitations are unimplemented: decide release scope or implement separately. F28 needs real verified-domain/mailbox/customer-endpoint acceptance after mail setup. F32 requires microphone/browser dictation. Keep all four partial; counts remain 37 scoped PASS, four PARTIAL, two N/A out of 43 groups/41 applicable.

Rollback must preserve post-backup writes, objects and idempotency state. A Vercel rollback does not undo DB/environment changes; old artifact compatibility is disproved for this schema/security pair. Hold maintenance if gates fail; prefer a reviewed forward fix or tested provider-supported recovery with an explicit recovery point and acknowledged data-loss window. Never automatically drop data, reopen private buckets or disable RLS. RPO/RTO are not certified until the hosted rehearsal passes. See DEPLOYMENT_CHECKLIST.md for detailed ordered commands and stop criteria.

A fresh local standard build and 13 startup checks passed under the tenth security migration. No Vercel deploy, rollback or configuration mutation was executed.
