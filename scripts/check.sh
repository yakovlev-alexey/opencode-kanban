#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
checkout="${1:-$PWD}"

"$script_dir/apply.sh" --check-only "$checkout"

printf '\nVerification commands (run from the OpenCode checkout):\n'
printf '  bun install\n'
printf '  %s/verify-dev.sh %s\n' "$script_dir" "$checkout"
printf '  %s/verify-dev.sh --full --e2e %s\n' "$script_dir" "$checkout"
