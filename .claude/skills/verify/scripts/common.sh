# Shared paths for the verify helpers. Sourced, not executed.
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
SKILL_DIR="$REPO_ROOT/.claude/skills/verify"
VERIFY_DIR="$REPO_ROOT/.verify"
RUN_DIR="$VERIFY_DIR/run"           # one dir per live instance, removed by stop.sh
EVIDENCE_DIR="$VERIFY_DIR/evidence" # proof artifacts, never removed by stop.sh
SCENARIOS="normal empty load-error save-error slow"

# Ports the user's own sessions use: never launch or drive on these.
RESERVED_PORTS="3000 4173"

instance_dir() { echo "$RUN_DIR/$1"; }

listener_pid() { lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null | head -1; }

pid_alive() { [ -n "$1" ] && kill -0 "$1" 2>/dev/null; }

pid_cwd() { lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p'; }
