#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf 'Usage: %s [OPENCODE_CHECKOUT]\n' "$0"
}

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bundle_dir="$(cd "$script_dir/.." && pwd)"
manifest="$bundle_dir/source-files.txt"
metadata_file="$bundle_dir/compatibility.json"
checkout=""

while (($#)); do
  case "$1" in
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
if [[ ! -f "$checkout/packages/app/package.json" ]]; then
  printf 'Not an OpenCode checkout: %s\n' "$checkout" >&2
  exit 1
fi

baseline="$(jq -r '.upstream.commit' "$metadata_file")"
patch_rel="$(jq -r '.patch' "$metadata_file")"
patch_file="$bundle_dir/$patch_rel"

if ! git -C "$checkout" cat-file -e "$baseline^{commit}" 2>/dev/null; then
  printf 'Pinned OpenCode commit is missing from %s: %s\n' "$checkout" "$baseline" >&2
  exit 1
fi

while IFS= read -r path; do
  if [[ -z "$path" ]]; then continue; fi
  if [[ ! -f "$checkout/$path" ]]; then
    printf 'Manifest source is missing: %s\n' "$checkout/$path" >&2
    exit 1
  fi
done < "$manifest"

task_tmp_dir="$(mktemp -d)"
clean_worktree="$task_tmp_dir/clean"
cleanup() {
  if [[ -e "$clean_worktree/.git" ]]; then
    git -C "$checkout" worktree remove --force "$clean_worktree" >/dev/null 2>&1 || true
  fi
  rm -rf "$task_tmp_dir"
}
trap cleanup EXIT

temp_index="$task_tmp_dir/index"
GIT_INDEX_FILE="$temp_index" git -C "$checkout" read-tree "$baseline"
GIT_INDEX_FILE="$temp_index" git -C "$checkout" add --pathspec-from-file="$manifest"
GIT_INDEX_FILE="$temp_index" git -C "$checkout" diff --cached --binary --no-prefix --abbrev=7 "$baseline" --output="$patch_file"

while IFS= read -r path; do
  if [[ -z "$path" ]]; then continue; fi
  mkdir -p "$bundle_dir/source/$(dirname "$path")"
  cp "$checkout/$path" "$bundle_dir/source/$path"
done < "$manifest"

while IFS= read -r tracked_source; do
  relative_path="${tracked_source#source/}"
  if grep -Fqx "$relative_path" "$manifest"; then continue; fi
  rm "$bundle_dir/$tracked_source"
  printf 'Removed stale source snapshot: %s\n' "$tracked_source"
done < <(git -C "$bundle_dir" ls-files source/packages)

if command -v shasum >/dev/null 2>&1; then
  patch_sha="$(shasum -a 256 "$patch_file" | awk '{print $1}')"
elif command -v sha256sum >/dev/null 2>&1; then
  patch_sha="$(sha256sum "$patch_file" | awk '{print $1}')"
else
  printf 'shasum or sha256sum is required.\n' >&2
  exit 1
fi

jq --arg sha "$patch_sha" '.sha256 = $sha' "$metadata_file" > "$task_tmp_dir/compatibility.json"
mv "$task_tmp_dir/compatibility.json" "$metadata_file"

git -C "$checkout" worktree add --detach "$clean_worktree" "$baseline" >/dev/null
"$script_dir/apply.sh" --check-only "$clean_worktree"
git -C "$checkout" worktree remove --force "$clean_worktree" >/dev/null

printf '\nRelease artifacts refreshed.\n'
printf '  source files: %s\n' "$(wc -l < "$manifest" | tr -d ' ')"
printf '  patch:        %s\n' "$patch_file"
printf '  sha256:       %s\n' "$patch_sha"
printf '\nReview git diff, update the spec/verification record when behavior changed, then commit this repository.\n'
