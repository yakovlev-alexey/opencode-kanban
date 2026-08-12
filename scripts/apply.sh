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
expected_sha="$(jq -r '.sha256' "$metadata_file")"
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

if command -v shasum >/dev/null 2>&1; then
  actual_sha="$(shasum -a 256 "$patch_file" | awk '{print $1}')"
elif command -v sha256sum >/dev/null 2>&1; then
  actual_sha="$(sha256sum "$patch_file" | awk '{print $1}')"
else
  printf 'shasum or sha256sum is required to verify the patch.\n' >&2
  exit 1
fi

if [[ "$actual_sha" != "$expected_sha" ]]; then
  printf 'Patch checksum mismatch.\n' >&2
  printf '  expected: %s\n' "$expected_sha" >&2
  printf '  actual:   %s\n' "$actual_sha" >&2
  exit 1
fi

apply_args=(-p0 --binary --whitespace=nowarn)
if [[ "$reverse" == true ]]; then
  apply_args+=(--reverse)
fi

git -C "$checkout" apply "${apply_args[@]}" --check "$patch_file"

if [[ "$check_only" == true ]]; then
  printf 'Patch applies cleanly to %s.\n' "$checkout"
  exit 0
fi

git -C "$checkout" apply "${apply_args[@]}" "$patch_file"
if [[ "$reverse" == true ]]; then
  printf 'Reversed %s in %s.\n' "$patch_rel" "$checkout"
else
  printf 'Applied %s to %s.\n' "$patch_rel" "$checkout"
fi
