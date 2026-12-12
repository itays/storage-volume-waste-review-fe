#!/usr/bin/env bash
# PreToolUse hook: refuse any tool call that would read a .env file.
# Templates such as .env.example / .env.sample / .env.template stay readable.
set -euo pipefail

input=$(cat)
tool=$(jq -r '.tool_name // ""' <<<"$input")

case "$tool" in
  Read | Edit | Write | NotebookEdit) target=$(jq -r '.tool_input.file_path // ""' <<<"$input") ;;
  Grep | Glob) target=$(jq -r '[.tool_input.path, .tool_input.pattern, .tool_input.glob] | map(select(. != null)) | join(" ")' <<<"$input") ;;
  Bash) target=$(jq -r '.tool_input.command // ""' <<<"$input") ;;
  *) exit 0 ;;
esac

# Drop template mentions, then look for .env or .env.<anything> as a path component.
stripped=$(sed -E 's/\.env\.(example|sample|template)//g' <<<"$target")
if grep -Eq '(^|[^A-Za-z0-9_.-])\.env(\.[A-Za-z0-9_-]+)*($|[^A-Za-z0-9_.-])' <<<"$stripped"; then
  echo "Blocked: reading .env files is not allowed in this project." >&2
  exit 2
fi
exit 0
