# Isolated database and recovery testing

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

Use only the already authorized disposable local stack. Supabase CLI 3.5.0, Docker Linux engine, Node 24.x, Playwright 1.62.1 browsers and OpenSSL were verified. Local Auth confirms emails through Mailpit; API/DB/Mailpit ports are 54321/54322/54324. Generated keys, TLS files, traces, SQL exports and archives stay under ignored coverage/formsetu-audit.

On an empty disposable local schema only, apply supabase/tests/baseline.sql, every supabase/migrations SQL file in manifest order (now ten), then supabase/tests/storage.sql. The inferred baseline is not a production migration. Never apply production-contract.sql outside the guarded scratch runner: it intentionally contains vulnerable legacy policies as test inputs.

Private local Supabase status JSON must be UTF-8 without a BOM at coverage/formsetu-audit/supabase-local-env.json; the runners consume its API_URL/ANON_KEY/SERVICE_ROLE_KEY and reject non-loopback targets. Avoid Windows PowerShell 5's default UTF-16 redirection. No local status key should be printed in chat or committed.

Run:

```powershell
node scripts/verify-release-manifest.mjs
npm run test:db
node scripts/test-production-security-migration.mjs
node scripts/test-storage-isolation.mjs
node scripts/rehearse-local-recovery.mjs
```

The schema replica clones LOCAL managed platform schemas/roles, replaces only its scratch public contract with the audited schema-only fixture (no production data), reproduces leaks before migration, applies all ten files and verifies RPC/role/storage closure. The actual Storage runner uses two real local identities and real bytes. The recovery runner seeds nonempty synthetic data, dumps/restores using the existing local managed administrator, compares all relevant metadata and thirteen table hashes, tests real role visibility, and preserves owners/grants/RLS/triggers. It creates a unique scratch database and cleans owned identities/assets/database; it has no cloud target switch.

Native Windows Firefox is unusable on this host. The official version-matched non-root Linux browser server passed all workflows; no application credentials/files are mounted and only the local test origin port is tunneled:

```powershell
docker --context desktop-linux run -d --rm --init --name formsetu-firefox-qa --user pwuser --workdir /home/pwuser --shm-size=1g -p 127.0.0.1:4445:4445 mcr.microsoft.com/playwright:v1.62.1-noble /bin/sh -c "npx --yes playwright@1.62.1 run-server --port 4445 --host 0.0.0.0"
$env:FORMSETU_FIREFOX_WS_ENDPOINT='ws://127.0.0.1:4445/'
npm run verify
docker --context desktop-linux stop formsetu-firefox-qa
```

Wait for the listening message. The digest used is sha256:dcc5531e97840b9b5e794f2814476b21571c5124a3fca2267d73041f56e7580e. The real runner builds a production artifact with a private local font fixture and HTTPS proxy at 3443/Next 3100. The coordinator then runs the separate standard build with actual fonts and startup verification. All ten final stages passed under migration 10.

Recovery archive/checksums and exact scope are in REMEDIATION_REPORT.md. Local same-cluster recovery is successful; actual production-backup cross-project/Auth/Storage recovery remains a release gate. The user deferred hosted-target creation for approval. Service logins and read-only production audit are now complete; historical authentication/restore failures are superseded within this stated scope. Do not push the local config to production.

## Collaboration checks

Apply migration 11 in manifest order on the disposable database. Run `node scripts/test-form-collaboration.mjs` for isolated role and invitation coverage. The full coordinator runs that check and the Team Workspace browser workflow. The production-contract runner also exercises all eleven migrations in a separate scratch database.
