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

### Windows recovery preparation

The host reports Windows Home Single Language, x64, build 26300 (26H2). C: has 65.3 GiB free and D: has 209.3 GiB free. Docker Desktop uses WSL2 and reports `/var/lib/docker` as its data root. That filesystem has not been verified to reside on encrypted storage. Keep the existing Docker engine and its workloads in place. Validate any separate recovery engine or volume arrangement with synthetic data, including encrypted database and object paths, and check temporary files, logs and dumps before importing production data.

The official VeraCrypt 1.26.31 x64 MSI passed Windows Authenticode verification for IDRIX SARL. Observed SHA-256: `6B0DBCC1D6910EC9F045689DD29172B4AE825B5FDCDAE1A2D5F1E5B692782265`. This is a locally measured digest. The elevated installer launched and completion was still pending at the last check. Container creation requires local private password entry. Use the VeraCrypt wizard to create a standard encrypted file container at `D:\FormSetu-Recovery.hc`, with AES, SHA-512, NTFS and an initial 10 GiB allocation, then mount as R:. This is provisional capacity until the backup, object export and restored-stack footprint are measured. Do not select any physical drive or partition in the creation wizard.

The FormSetu session pooler resolves over IPv4 and TCP connects. A credential-free PostgreSQL TLS handshake failed certificate validation with `SELF_SIGNED_CERT_IN_CHAIN` using the current client trust store. This probe did not test authentication. Retrieve the official CA from FormSetu Dashboard > Database Settings > SSL Configuration and use hostname and CA validation for the read-only probe. Git exclusion is confirmed for `.env.recovery`. No production data was exported or restored.

### Verified FormSetu database connection

Downloaded the public CA from the URL linked by [Supabase's database token documentation](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/integrations/build-a-supabase-oauth-integration/database-token-access-for-trusted-partners.mdx). `psql` authenticated against the FormSetu session pooler with `sslmode=verify-full`. `BEGIN READ ONLY; SHOW transaction_read_only; ROLLBACK;` returned `on`. The CA and credentials stayed out of Git. The installed VeraCrypt wizard passed Windows Authenticode verification for IDRIX SARL and was opened for private password entry. The container mount and encrypted recovery stack remain pending. No production backup or restore ran.

### Encrypted local persistence verified

Windows reports R: as a VeraCrypt device with NTFS and approximately 10 GiB available at setup. `R:\FormSetu-Recovery` has inheritance disabled and allows only the current recovery operator and SYSTEM. The recovery path is recorded in ignored local configuration. Docker Desktop shared an encrypted bind directory successfully. A synthetic PostgreSQL 17 cluster initialized there, and a fail-fast check read both inserted rows from a second fresh container. The PostgreSQL log was confirmed on R:. Both test processes used an isolated network namespace with no network, disabled Docker logging, a read-only container filesystem, and a memory-backed temporary directory. This verifies the database bind arrangement, not a full Supabase recovery stack. Verify the remaining service mounts, object storage, temporary paths and host spill/dump behavior before importing production data. Production backup and restore remain pending.

### Host spill check before production import

R: remained mounted. Docker Desktop's Docker data and WSL root VHDX files reside on C:. WSL exposed a 4 GiB swap device. Windows reported a 3,968 MiB pagefile on C:, crash dump mode 3 with `C:\WINDOWS\Minidump`, and a C: temporary directory. Docker's default log driver is `local`. The VeraCrypt bind test protects the tested files on R: but does not protect these host paths. Treat unverified spill paths as a stop condition for any production data. An isolated recovery host must protect its entire working set, including VM and Docker state, paging, dump and temporary paths. Do not change existing host-wide paging, WSL or dump settings as part of this rehearsal.

Database credential rotation remains unconfirmed. The earlier verified read-only TLS login demonstrates connectivity only. Before the next production login, obtain rotation confirmation from the production operator and verify the updated connection in strict TLS mode. Confirm database and Storage snapshot consistency before export. No production backup, object export, restore or migration rehearsal ran in this milestone.
