#!/usr/bin/env bash
# Run verify journeys against one instance started by launch.sh.
#   journeys.sh PORT [--project laptop|phone] [--grep TEXT] [extra playwright args]
# Only journeys tagged with the instance's scenario (@normal, @empty, ...) run.
# Evidence goes to .verify/evidence/<timestamp>-<scenario>-port<PORT>/.
set -euo pipefail
source "$(dirname "$0")/common.sh"

[ $# -ge 1 ] || { sed -n '2,5p' "$0"; exit 2; }
port="$1"; shift
"$SKILL_DIR/scripts/doctor.sh" "$port" >/dev/null || {
  echo "doctor failed for port $port; run scripts/doctor.sh $port for details" >&2
  exit 1
}
dir="$(instance_dir "$port")"
scenario=$(cat "$dir/scenario")

grep_text=""
args=()
while [ $# -gt 0 ]; do
  case "$1" in
    --grep) grep_text="$2"; shift 2 ;;
    *) args+=("$1"); shift ;;
  esac
done
# Lookaheads: the title must carry the scenario tag AND contain the grep text.
pattern="(?=.*@$scenario\\b)"
[ -n "$grep_text" ] && pattern="$pattern(?=.*$grep_text)"

out="$EVIDENCE_DIR/$(date +%Y%m%d-%H%M%S)-$scenario-port$port"
mkdir -p "$out"
echo "evidence: $out" >&2

cd "$REPO_ROOT"
set +e
VERIFY_URL="$(cat "$dir/url")" VERIFY_EVIDENCE="$out" VERIFY_SCENARIO="$scenario" \
  node_modules/.bin/playwright test \
  --config .claude/skills/verify/playwright.verify.config.ts \
  --grep "$pattern" ${args[@]+"${args[@]}"}
status=$?
set -e
cp "$dir/server.log" "$out/server.log"
echo "evidence: $out (report: bunx playwright show-report $out/report)" >&2
exit $status
