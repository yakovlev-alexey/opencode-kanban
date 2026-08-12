#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
checkout="${1:-$PWD}"

"$script_dir/apply.sh" --check-only "$checkout"

printf '\nVerification commands (run from the OpenCode checkout):\n'
printf '  bun install\n'
printf '  bun run --cwd packages/app typecheck\n'
printf '  bun run --cwd packages/app test:unit\n'
printf '  bun run --cwd packages/app typecheck:e2e\n'
printf '  bun run --cwd packages/app test:e2e -- kanban\n'
