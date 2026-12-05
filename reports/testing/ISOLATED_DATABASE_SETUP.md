# Isolated Supabase verification

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

Docker Desktop's Linux engine, Supabase CLI 3.5.0, Node 24.x, PowerShell 7, Playwright browsers and OpenSSL were used. The stack was restarted with volumes preserved and verification passed again. Auth email confirmation is enabled; Mailpit captures confirmation/recovery mail. Optional analytics logging is disabled because its Docker TCP source was unavailable; no insecure Docker TCP endpoint was enabled.

## Reproduce on the disposable stack

Run from the repository root. Capture local status credentials only in ignored storage, never in chat or commits.

```powershell
New-Item -ItemType Directory -Force coverage/formsetu-audit | Out-Null
$env:PATH='C:/Program Files/Docker/Docker/resources/bin;'+$env:PATH
$env:DOCKER_HOST='npipe:////./pipe/dockerDesktopLinuxEngine'
npm exec --yes --package=supabase@3.5.0 -- supabase start *> coverage/formsetu-audit/local-start-private.log
npm exec --yes --package=supabase@3.5.0 -- supabase status -o json > coverage/formsetu-audit/supabase-local-env.json
```

On an empty disposable database only, apply `supabase/tests/baseline.sql`. Then apply every SQL file in `supabase/migrations/` in filename order, followed by `supabase/tests/storage.sql`, using the explicitly named local container:

```powershell
Get-Content -Raw supabase/tests/baseline.sql | docker --context desktop-linux exec -i supabase_db_formsetu psql -U postgres -d postgres -v ON_ERROR_STOP=1
Get-ChildItem supabase/migrations/*.sql | Sort-Object Name | ForEach-Object {
  Get-Content -Raw $_.FullName | docker --context desktop-linux exec -i supabase_db_formsetu psql -U postgres -d postgres -v ON_ERROR_STOP=1
  if ($LASTEXITCODE -ne 0) { throw 'Local migration failed' }
}
Get-Content -Raw supabase/tests/storage.sql | docker --context desktop-linux exec -i supabase_db_formsetu psql -U postgres -d postgres -v ON_ERROR_STOP=1
npm run test:db
npm run test:e2e:real
```

The local config deliberately disables automatic migrations/seeds: a production baseline is not supplied. Do not use this inferred test baseline or its storage policies as a production schema. Both runners reject non-loopback database configuration, create disposable identities, and clean their own records/assets. The browser runner builds its own offline font fixture, uses a private temporary TLS proxy at 3443, proxies Supabase through that origin, and starts Next at 3100. Mailpit is at 54324; API/DB ports are 54321/54322. OpenSSL can be supplied via `OPENSSL_PATH`. Generated keys, certificates, traces and logs remain under ignored `coverage/`.

## Firefox on this Windows host

Native Windows Firefox cannot create a usable tab here. Use the official version-matched Linux browser server as a non-root user; no application files or credentials are mounted into it:

```powershell
docker --context desktop-linux run -d --rm --init --name formsetu-firefox-qa --user pwuser --workdir /home/pwuser --shm-size=1g -p 127.0.0.1:4445:4445 mcr.microsoft.com/playwright:v1.62.1-noble /bin/sh -c "npx --yes playwright@1.62.1 run-server --port 4445 --host 0.0.0.0"
$env:FORMSETU_FIREFOX_WS_ENDPOINT='ws://127.0.0.1:4445/'
npm run verify
docker --context desktop-linux stop formsetu-firefox-qa
```

Wait for the server's listening message before verification. The client exposes only `127.0.0.1:3443` through the browser tunnel. The image digest used was `sha256:dcc5531e97840b9b5e794f2814476b21571c5124a3fca2267d73041f56e7580e`. See [Playwright Docker documentation](https://playwright.dev/docs/docker) for version matching and non-root operation.

Optional live-provider commands are `npm run test:live:ai` and `npm run test:live:delivery`. They use private configured provider keys with synthetic inputs; the latter sends only to Resend's official simulation address and Postman's public echo receiver. These are not default CI steps and do not verify a real customer's mailbox or webhook.

## Production schema review prerequisite

An authorized administrator can privately obtain a schema-only export, for example `supabase db dump --remote --schema public,storage --file coverage/formsetu-audit/schema-review.sql`, then compare tables, SQL types, foreign keys/cascades, indexes, grants, functions, RLS and storage configuration with the candidate. Validate it in a separate disposable project before requesting rollout approval. OpenAPI column metadata alone cannot establish these policies or constraints. No production schema export, reset, migration or data read was performed here.


## Phase 3 infrastructure review ? 5 December 2026

Read-only production metadata reconfirmed seven missing RPCs. Production policies/constraints/storage grants and Vercel configuration remain unverified because administrator catalog access and Vercel project access are unavailable. New catalog and migration-manifest gates passed on the isolated stack; negative privilege/RLS/bucket/RPC/digest cases were rejected. Local compatibility preflight, lint and types passed. Application code/dependencies did not change; the prior full application regression remains the baseline.

Fresh legacy public smoke: 12/13. New `--candidate-contract` smoke: 11/14, correctly failing worker 404, old portal 400 versus required 401, and absent CSP. The candidate provides these behaviors locally; exact live commit needs Vercel verification. Both isolated restore rehearsals failed on managed realtime/Vault permissions, so recovery is still unverified. No production writes, push, merge or deploy occurred. F05/F26/F28/F32 remain partial. **NOT PRODUCTION READY.**

See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for schema differences, exact new commits and verification; [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) contains the consolidated access checklist, rollout order, downtime risks and rollback requirements.


## Phase 4 update - 5 December 2026

Local full-database recovery now passes with synthetic nonempty data, exact function/owner/ACL/RLS/catalog comparison, restored cross-account role checks and separately checksummed Storage byte backups. Existing local administrator permissions were used; policies were not weakened. This supersedes Phase 3 local restore failures. It is a same-cluster rehearsal, not hosted production recovery or a new Auth/Storage service acceptance test. Official CLI split backups also succeeded locally.

Supabase CLI is unauthenticated; Vercel CLI is logged out; project linkage and required secure access settings remain absent. Enforced read-only production catalog export is blocked, exit 2. No new production audit/preflight or repeated public smoke was claimed. The last candidate smoke result remains 11/14; exact deployed commit/configuration is unverified. Database-first compatibility is unsafe to assume: old main writes duplicate file metadata and serves public certificates. F05/F26/F28/F32 remain partial. **NOT PRODUCTION READY.**

See [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md) for scope, checksums and new commits, and [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for precise access commands and coordinated release/recovery gates. No cloud writes, push, merge or deployment occurred.
