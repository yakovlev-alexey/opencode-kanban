#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf 'Usage: %s [--skip-install] [--branch NAME] [OPENCODE_CHECKOUT]\n' "$0"
}

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bundle_dir="$(cd "$script_dir/.." && pwd)"
metadata_file="$bundle_dir/compatibility.json"
skip_install=false
branch="kanban-dev"
checkout=""

while (($#)); do
  case "$1" in
    --skip-install)
      skip_install=true
      ;;
    --branch)
      shift
      if (($# == 0)); then
        printf 'Missing value for --branch.\n' >&2
        usage >&2
        exit 2
      fi
      branch="$1"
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

for command in git jq; do
  if ! command -v "$command" >/dev/null 2>&1; then
    printf '%s is required.\n' "$command" >&2
    exit 1
  fi
done

repository="${OPENCODE_KANBAN_UPSTREAM:-$(jq -r '.upstream.repository' "$metadata_file")}"
baseline="$(jq -r '.upstream.commit' "$metadata_file")"
expected_bun="$(jq -r '.versions.bun' "$metadata_file")"
created=false

if [[ ! -e "$checkout" ]]; then
  mkdir -p "$(dirname "$checkout")"
  git clone "$repository" "$checkout"
  created=true
fi

if ! git -C "$checkout" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  printf 'Not a Git worktree: %s\n' "$checkout" >&2
  exit 1
fi
if [[ ! -f "$checkout/packages/app/package.json" ]]; then
  printf 'Not an OpenCode checkout: %s\n' "$checkout" >&2
  exit 1
fi
if ! git -C "$checkout" cat-file -e "$baseline^{commit}" 2>/dev/null; then
  printf 'Pinned OpenCode commit is missing from %s: %s\n' "$checkout" "$baseline" >&2
  exit 1
fi
if [[ "$created" == true ]]; then
  git -C "$checkout" switch --detach "$baseline"
fi

head_commit="$(git -C "$checkout" rev-parse HEAD)"
if [[ "$head_commit" != "$baseline" ]]; then
  printf 'Checkout HEAD must be the pinned baseline before initial setup.\n' >&2
  printf '  expected: %s\n' "$baseline" >&2
  printf '  actual:   %s\n' "$head_commit" >&2
  exit 1
fi

kanban_entry="$checkout/packages/app/src/plugins/kanban/index.ts"
if [[ ! -f "$kanban_entry" ]]; then
  if [[ -n "$(git -C "$checkout" status --porcelain)" ]]; then
    printf 'Checkout has unrelated changes; refusing to apply the development baseline.\n' >&2
    exit 1
  fi

  current_branch="$(git -C "$checkout" branch --show-current)"
  if [[ "$current_branch" != "$branch" ]]; then
    if git -C "$checkout" show-ref --verify --quiet "refs/heads/$branch"; then
      git -C "$checkout" switch "$branch"
    else
      git -C "$checkout" switch -c "$branch" "$baseline"
    fi
  fi
  "$script_dir/apply.sh" "$checkout"
else
  printf 'Kanban sources are already present in %s; leaving them unchanged.\n' "$checkout"
fi

if [[ "$skip_install" == false ]]; then
  if ! command -v bun >/dev/null 2>&1; then
    printf 'Bun %s is required. Install it or rerun with --skip-install.\n' "$expected_bun" >&2
    exit 1
  fi
  actual_bun="$(bun --version)"
  if [[ "$actual_bun" != "$expected_bun" ]]; then
    printf 'Unsupported Bun version.\n' >&2
    printf '  expected: %s\n' "$expected_bun" >&2
    printf '  actual:   %s\n' "$actual_bun" >&2
    exit 1
  fi
  bun install --cwd "$checkout" --frozen-lockfile
fi

printf '\nDevelopment checkout is ready: %s\n' "$checkout"
printf 'Start desktop: bun run --cwd %s/packages/desktop dev\n' "$checkout"
printf 'Start web:     bun run --cwd %s/packages/app dev\n' "$checkout"
printf 'Verify:        %s/verify-dev.sh %s\n' "$script_dir" "$checkout"
