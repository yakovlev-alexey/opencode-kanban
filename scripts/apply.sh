#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf 'Usage: %s [--check-only] [--reverse] [OPENCODE_CHECKOUT]\n' "$0"
}

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bundle_dir="$(cd "$script_dir/.." && pwd)"
metadata_file="$bundle_dir/compatibility.json"
check_only=false
reverse=false
checkout=""

while (($#)); do
  case "$1" in
    --check-only)
      check_only=true
      ;;
    --reverse)
      reverse=true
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

checkout="${checkout:-$PWD}"

if ! command -v jq >/dev/null 2>&1; then
  printf 'jq is required to read %s.\n' "$metadata_file" >&2
  exit 1
fi

if [[ ! -f "$checkout/packages/app/package.json" ]] || [[ ! -f "$checkout/packages/plugin/package.json" ]]; then
  printf 'Not an OpenCode checkout: %s\n' "$checkout" >&2
  exit 1
fi

if ! git -C "$checkout" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  printf 'Not a Git worktree: %s\n' "$checkout" >&2
  exit 1
fi

expected_commit="$(jq -r '.upstream.commit' "$metadata_file")"
patch_rel="$(jq -r '.patch' "$metadata_file")"
patch_file="$bundle_dir/$patch_rel"
head_commit="$(git -C "$checkout" rev-parse HEAD)"

if [[ "$head_commit" != "$expected_commit" ]]; then
  printf 'Unsupported OpenCode baseline.\n' >&2
  printf '  expected: %s\n' "$expected_commit" >&2
  printf '  actual:   %s\n' "$head_commit" >&2
  exit 1
fi

if [[ ! -s "$patch_file" ]]; then
  printf 'Patch is missing or empty: %s\n' "$patch_file" >&2
  exit 1
fi

apply_args=(--binary --whitespace=nowarn)
if [[ "$reverse" == true ]]; then
  apply_args+=(--reverse)
fi

git -C "$checkout" apply "${apply_args[@]}" --check "$patch_file"

if [[ "$check_only" == true ]]; then
  printf 'Patch applies cleanly to %s.\n' "$checkout"
  exit 0
fi

git -C "$checkout" apply "${apply_args[@]}" "$patch_file"
printf 'Applied %s to %s.\n' "$patch_rel" "$checkout"
