#!/usr/bin/env bash
# Stop verify instances this skill started. Never touches evidence.
#   stop.sh PORT [PORT...]   or   stop.sh --all
set -uo pipefail
source "$(dirname "$0")/common.sh"

stop_one() {
  local port="$1" dir pid
  dir="$(instance_dir "$port")"
  [ -d "$dir" ] || { echo "port $port: no verify instance (left alone)"; return 0; }
  pid=$(cat "$dir/pid" 2>/dev/null)
  if pid_alive "$pid"; then
    kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null
    for _ in $(seq 1 20); do pid_alive "$pid" || break; sleep 0.25; done
    pid_alive "$pid" && { kill -KILL -- "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null; }
  fi
  # Keep the server log with the evidence before the run dir goes.
  mkdir -p "$EVIDENCE_DIR/server-logs"
  [ -f "$dir/server.log" ] &&
    cp "$dir/server.log" "$EVIDENCE_DIR/server-logs/$(date +%Y%m%d-%H%M%S)-port$port-$(cat "$dir/scenario" 2>/dev/null).log"
  rm -rf "$dir"
  if [ -n "$(listener_pid "$port")" ]; then
    echo "port $port: still held by pid $(listener_pid "$port") after stop"
    return 1
  fi
  echo "port $port: stopped (pid $pid)"
}

[ $# -eq 0 ] && { sed -n '2,3p' "$0"; exit 2; }
status=0
if [ "$1" = "--all" ]; then
  shopt -s nullglob
  for d in "$RUN_DIR"/*; do stop_one "$(basename "$d")" || status=1; done
else
  for p in "$@"; do stop_one "$p" || status=1; done
fi
echo "evidence kept in $EVIDENCE_DIR"
exit $status
