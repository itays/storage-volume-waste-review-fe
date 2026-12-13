#!/usr/bin/env bash
# Start an isolated dev server for verification and wait until it is usable.
#   launch.sh [normal|empty|load-error|save-error|slow] [--port N]
# Prints the instance URL on the last line of stdout.
set -euo pipefail
source "$(dirname "$0")/common.sh"

scenario="normal"
port=""
while [ $# -gt 0 ]; do
  case "$1" in
    --port) port="$2"; shift 2 ;;
    -h | --help) sed -n '2,4p' "$0"; exit 0 ;;
    *) scenario="$1"; shift ;;
  esac
done
case " $SCENARIOS " in
  *" $scenario "*) ;;
  *) echo "Unknown scenario '$scenario'. Use one of: $SCENARIOS" >&2; exit 2 ;;
esac

if [ ! -x "$REPO_ROOT/node_modules/.bin/vite" ]; then
  echo "node_modules missing: running bun install" >&2
  (cd "$REPO_ROOT" && bun install --frozen-lockfile) >&2
fi

if [ -z "$port" ]; then
  port=4310
  while [ -n "$(listener_pid "$port")" ] || [ -d "$(instance_dir "$port")" ]; do
    port=$((port + 1))
  done
fi
case " $RESERVED_PORTS " in
  *" $port "*) echo "Port $port belongs to the user's own session. Pick another." >&2; exit 2 ;;
esac
if [ -n "$(listener_pid "$port")" ]; then
  echo "Port $port is already in use by pid $(listener_pid "$port"). Not touching it." >&2
  exit 1
fi

dir="$(instance_dir "$port")"
mkdir -p "$dir"
url="http://127.0.0.1:$port"
echo "$scenario" >"$dir/scenario"
echo "$url" >"$dir/url"

# DEMO_SCENARIO is read by the server on every request; "normal" means unset.
demo=""
[ "$scenario" != "normal" ] && demo="$scenario"

cd "$REPO_ROOT"
# set -m: the job gets its own process group, so stop.sh can kill the whole tree.
# The outer 2>/dev/null drops bash's harmless "setpgid: Operation not permitted"
# when launch.sh runs inside $(...); the server's own output still goes to the log.
{
  set -m
  env -u DEMO_SCENARIO ${demo:+DEMO_SCENARIO=$demo} \
    nohup node_modules/.bin/vite dev \
    --config .claude/skills/verify/scripts/vite.verify.config.ts \
    --host 127.0.0.1 --port "$port" --strictPort \
    >"$dir/server.log" 2>&1 </dev/null &
  pid=$!
  set +m
} 2>/dev/null
echo "$pid" >"$dir/pid"

expected_api="200"
[ "$scenario" = "load-error" ] && expected_api="500"

deadline=$((SECONDS + 120))
while :; do
  if ! pid_alive "$pid"; then
    echo "Server exited during startup. Log:" >&2
    tail -40 "$dir/server.log" >&2
    rm -rf "$dir"
    exit 1
  fi
  page=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$url/" || true)
  api=$(curl -s -o "$dir/ready-api.json" -w '%{http_code}' --max-time 30 "$url/api/volumes" || true)
  if [ "$page" = "200" ] && [ "$api" = "$expected_api" ] &&
    curl -s --max-time 30 "$url/" | grep -q '<title>Storage volume waste review</title>'; then
    break
  fi
  if [ $SECONDS -ge $deadline ]; then
    echo "Not ready after 120s (GET / -> $page, GET /api/volumes -> $api, want $expected_api). Log:" >&2
    tail -40 "$dir/server.log" >&2
    exit 1
  fi
  sleep 1
done

echo "ready: scenario=$scenario pid=$pid log=$dir/server.log" >&2
echo "$url"
