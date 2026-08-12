#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf 'Usage: %s [--e2e] [--full] [OPENCODE_CHECKOUT]\n' "$0"
}

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bundle_dir="$(cd "$script_dir/.." && pwd)"
manifest="$bundle_dir/source-files.txt"
metadata_file="$bundle_dir/compatibility.json"
run_e2e=false
run_full=false
checkout=""

while (($#)); do
  case "$1" in
    --e2e)
      run_e2e=true
      ;;
    --full)
      run_full=true
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    -* )
      printf 'Unknown option: %s\n' "$1" >&2
      usage >&2
      exit 2
      ;;
    *)
      if [[ -n "$checkout" ]]; then
        printf 'Only one OpenCode checkout may be provided.\n' >&2
        usage >&2
        exit 2
      fi
      checkout="$1"
      ;;
  esac
  shift
done

checkout="${checkout:-$bundle_dir/work/opencode}"

if ! command -v jq >/dev/null 2>&1; then
  printf 'jq is required.\n' >&2
  exit 1
fi
expected_bun="$(jq -r '.versions.bun' "$metadata_file")"

if ! command -v bun >/dev/null 2>&1; then
  printf 'Bun %s is required.\n' "$expected_bun" >&2
  exit 1
fi
actual_bun="$(bun --version)"
if [[ "$actual_bun" != "$expected_bun" ]]; then
  printf 'Unsupported Bun version: expected %s, got %s.\n' "$expected_bun" "$actual_bun" >&2
  exit 1
fi
if [[ ! -f "$checkout/packages/app/package.json" ]]; then
  printf 'Not an OpenCode checkout: %s\n' "$checkout" >&2
  exit 1
fi

printf 'Checking formatting...\n'
(cd "$checkout" && xargs bun x prettier --check < "$manifest")

printf '\nChecking lint...\n'
(
  cd "$checkout"
  bun x oxlint \
    packages/app/src/plugins/kanban \
    packages/app/src/plugins/client-plugin-route.ts \
    packages/app/src/plugins/client-plugin.test.ts \
    packages/app/src/plugins/client-plugin.tsx \
    packages/app/e2e/user-story/kanban.spec.ts
)

printf '\nChecking app and E2E types...\n'
bun run --cwd "$checkout/packages/app" typecheck
bun run --cwd "$checkout/packages/app" typecheck:e2e

printf '\nRunning focused Kanban tests...\n'
(
  cd "$checkout/packages/app"
  bun test --conditions=solid --preload ./happydom.ts \
    src/i18n/parity.test.ts \
    src/plugins/kanban \
    src/plugins/client-plugin.test.ts
)

if [[ "$run_full" == true ]]; then
  printf '\nRunning full monorepo typecheck and browser tests...\n'
  bun run --cwd "$checkout" typecheck
  bun run --cwd "$checkout/packages/app" test:browser
fi

if [[ "$run_e2e" == true ]]; then
  printf '\nRunning Kanban Chromium E2E...\n'
  (
    cd "$checkout/packages/app"
    bun x playwright test e2e/user-story/kanban.spec.ts --project=chromium --workers=1
  )
fi

printf '\nDevelopment verification passed.\n'
