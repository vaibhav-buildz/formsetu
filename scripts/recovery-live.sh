#!/usr/bin/env bash
set -euo pipefail
umask 077
ulimit -c 0
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)

fail() { printf 'BLOCKED: %s\n' "$*" >&2; exit 1; }

preflight() {
  [[ $(uname -s) == Linux && -r /proc/swaps ]] || fail 'Boot the Linux live environment first'
  grep -qw 'boot=casper' /proc/cmdline || fail 'Ubuntu live boot marker absent'
  grep -Eqw 'persistent|persistent-path=[^ ]+' /proc/cmdline && fail 'Persistent boot option present'
  [[ $(findmnt -n -o FSTYPE /) == overlay ]] || fail 'Unexpected live root filesystem'
  [[ $(wc -l </proc/swaps) -eq 1 ]] || fail 'Swap is active'
  [[ ${FORMSETU_RECOVERY_APPROVED_LIVE_SESSION:-} == yes ]] || fail 'Review crash, overlay and mount isolation before attesting the live session'
  root=$(realpath -e -- "${FORMSETU_RECOVERY_DIR:?Set the encrypted recovery directory}")
  [[ -d $root && $(stat -c '%u:%a' -- "$root") == "$UID:700" ]] || fail 'Recovery directory must be owned by this UID and mode 0700'
  device=$(findmnt -n -o SOURCE --target "$root")
  [[ $device == /dev/mapper/* || $device == /dev/dm-* ]] || fail 'Recovery directory is not on a mapper'
  [[ $(lsblk -dn -o TYPE -- "$device") == crypt ]] || fail 'Recovery mapper is not crypt'
  awk '/MemTotal|MemAvailable/ {print}' /proc/meminfo
  df -h -- "$root" /
  printf 'PASS: live boot marker, swap and encrypted destination checks\n'
}

case "${1:-help}" in
  preflight) preflight ;;
  manifest) cd -- "$repo"; node scripts/verify-release-manifest.mjs ;;
  synthetic)
    preflight
    compose=$(realpath -e -- "${FORMSETU_SYNTHETIC_COMPOSE:?Set the reviewed synthetic Compose file}")
    [[ $compose == "$root"/synthetic/* ]] || fail 'Synthetic configuration is outside its dedicated directory'
    stack=(docker compose --project-name formsetu-recovery-synthetic --project-directory "$(dirname -- "$compose")" -f "$compose")
    "${stack[@]}" config --format json | python3 -c '
import json, pathlib, sys
d = json.load(sys.stdin)
root = pathlib.Path(sys.argv[1]).resolve()
def check(condition):
    if not condition:
        sys.exit("BLOCKED: synthetic Compose must use internal networking and contained bind mounts without host publication or privileged services")
check(all(n.get("internal") is True and not n.get("external") for n in d.get("networks", {}).values()))
for service in d["services"].values():
    check(not any(service.get(k) for k in ("ports", "privileged", "network_mode", "pid", "ipc", "devices", "cap_add", "extra_hosts", "volumes_from", "build", "configs", "secrets")))
    check(bool(service.get("networks")))
    check(service.get("logging", {}).get("driver") == "none")
    for mount in service.get("volumes", []):
        check(mount["type"] == "bind" and pathlib.Path(mount["source"]).resolve().is_relative_to(root))
' "$root/synthetic"
    "${stack[@]}" up --detach --pull never
    "${stack[@]}" ps
    ;;
  backup)
    preflight
    [[ ${FORMSETU_RECOVERY_EXPORT_APPROVED:-} == yes ]] || fail 'Production export has not been approved'
    cd -- "$repo"
    exec bash scripts/backup-recovery-database.sh
    ;;
  verify-archive)
    preflight
    [[ $# == 2 ]] || fail 'Supply a database backup directory under the recovery root'
    bundle=$(realpath -e -- "$2")
    [[ $bundle == "$root"/db-backup.* ]] || fail 'Backup directory is outside the recovery root'
    cd -- "$bundle"
    [[ -f database.dump && ! -L database.dump && -f database.sha256 && ! -L database.sha256 ]] || fail 'Missing regular archive or manifest'
    read -r digest file extra < database.sha256
    [[ $digest =~ ^[a-f0-9]{64}$ && $file == database.dump && -z $extra ]] || fail 'Unexpected checksum manifest'
    sha256sum --check database.sha256
    pg_restore --list database.dump >/dev/null
    ;;
  help|-h|--help)
    printf '%s\n' 'Usage: bash scripts/recovery-live.sh {preflight|manifest|synthetic|backup|verify-archive DIRECTORY}' \
      'Read reports/testing/UBUNTU_LIVE_RECOVERY.md before running any recovery phase.' ;;
  *) fail 'Unknown recovery phase' ;;
esac
