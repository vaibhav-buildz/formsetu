#!/usr/bin/env bash
# Run inside a reviewed nonpersistent Linux live session, as the recovery operator.
set -euo pipefail
umask 077
ulimit -c 0

: "${FORMSETU_RECOVERY_DIR:?Set an existing private directory on the encrypted volume}"
: "${PGHOST:?Set the confirmed FormSetu session pooler host}"
: "${PGSSLROOTCERT:?Set the path to the official Supabase CA}"
[[ "$PGHOST" =~ ^aws-[a-z0-9-]+\.pooler\.supabase\.com$ ]]
[[ "${PGUSER:-}" == postgres.kytxignbmzdznvpawaio ]]
[[ "${PGPORT:-5432}" == 5432 && "${PGDATABASE:-postgres}" == postgres ]]
[[ -z "${PGHOSTADDR:-}" && -z "${PGSERVICE:-}" && -z "${PGPASSWORD:-}" ]]
[[ -r "$PGSSLROOTCERT" ]]
[[ $(wc -l </proc/swaps) -eq 1 ]]
root=$(realpath -e -- "$FORMSETU_RECOVERY_DIR")
[[ -d "$root" && $(stat -c '%u:%a' -- "$root") == "$UID:700" ]]
device=$(findmnt -n -o SOURCE --target "$root")
[[ "$device" == /dev/mapper/* || "$device" == /dev/dm-* ]]
[[ $(lsblk -dn -o TYPE -- "$device") == crypt ]]
[[ ${FORMSETU_RECOVERY_APPROVED_LIVE_SESSION:-} == yes ]]

export PGSSLMODE=verify-full PGGSSENCMODE=disable PGCONNECT_TIMEOUT=10
export PGOPTIONS='-c default_transaction_read_only=on'
export PGPORT=5432 PGDATABASE=postgres TMPDIR="$root"
bundle=$(mktemp -d -- "$root/db-backup.XXXXXXXX")
cd -- "$bundle"

# One pg_dump process gives the selected schemas one database snapshot. This
# archive is evidence and restore input, not a script to replay unreviewed.
# Read diagnostics only within the approved encrypted directory.
pg_dump --format=custom --schema=public --schema=auth --schema=storage \
  --file=database.dump.part 2>backup-private.log
pg_restore --list database.dump.part > contents-private.txt 2>>backup-private.log
mv -- database.dump.part database.dump
sha256sum database.dump > database.sha256
sha256sum --check database.sha256
printf '%s\n' 'Database archive verified. Storage bytes and cross-service consistency require separate evidence.'
