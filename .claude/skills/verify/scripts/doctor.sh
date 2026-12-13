#!/usr/bin/env bash
# Read-only health check: is this verify instance worth driving?
#   doctor.sh [PORT]   (no PORT: check every instance under .verify/run)
# Exit 0 only if every checked instance is healthy.
set -uo pipefail
source "$(dirname "$0")/common.sh"

check() {
  local port="$1" dir pid scenario url owner cwd page api body totals expected_api
  dir="$(instance_dir "$port")"
  echo "== port $port"
  if [ ! -d "$dir" ]; then
    echo "FAIL no instance dir $dir: not launched by verify (refusing to drive it)"
    return 1
  fi
  pid=$(cat "$dir/pid" 2>/dev/null)
  scenario=$(cat "$dir/scenario" 2>/dev/null)
  url=$(cat "$dir/url" 2>/dev/null)
  echo "   scenario=$scenario pid=$pid url=$url log=$dir/server.log"

  pid_alive "$pid" || { echo "FAIL process $pid is not running (stale: run stop.sh $port)"; return 1; }
  owner=$(listener_pid "$port")
  [ "$owner" = "$pid" ] || { echo "FAIL port $port is held by pid '${owner:-none}', not our pid $pid"; return 1; }
  cwd=$(pid_cwd "$pid")
  [ "$cwd" = "$REPO_ROOT" ] || { echo "FAIL pid $pid runs from '$cwd', not $REPO_ROOT"; return 1; }
  echo "ok  pid $pid owns $port and runs from this checkout ($(git -C "$REPO_ROOT" rev-parse --short HEAD)$(git -C "$REPO_ROOT" diff --quiet || echo ', dirty'))"

  page=$(curl -s --max-time 30 "$url/")
  echo "$page" | grep -q '<title>Storage volume waste review</title>' ||
    { echo "FAIL GET / did not serve the app shell"; return 1; }
  echo "ok  GET / serves the app shell"

  expected_api="200"
  [ "$scenario" = "load-error" ] && expected_api="500"
  api=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$url/api/volumes")
  body=$(curl -s --max-time 30 "$url/api/volumes")
  [ "$api" = "$expected_api" ] ||
    { echo "FAIL GET /api/volumes -> $api, scenario $scenario expects $expected_api"; return 1; }
  totals=$(echo "$body" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const b=JSON.parse(s);console.log(b.totals?JSON.stringify(b.totals):JSON.stringify(b.error))})')
  echo "ok  GET /api/volumes -> $api $totals"

  if grep -q -E 'Error|error' "$dir/server.log"; then
    echo "warn server.log mentions errors:"
    grep -E 'Error|error' "$dir/server.log" | tail -5 | sed 's/^/     /'
  fi
}

status=0
if [ $# -gt 0 ]; then
  check "$1" || status=1
else
  shopt -s nullglob
  dirs=("$RUN_DIR"/*)
  [ ${#dirs[@]} -eq 0 ] && { echo "No verify instances running. Start one with launch.sh."; exit 1; }
  for d in "${dirs[@]}"; do check "$(basename "$d")" || status=1; done
fi
exit $status
