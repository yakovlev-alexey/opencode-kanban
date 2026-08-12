# Verification

Baseline: `anomalyco/opencode@1f94d8a3c86b67f4f49a0e341de74e9188381b3a`  
Implementation commits in the development checkout: `4cb5a65`, `5827b72`, `e324ad2`, `fd74102`

## Passed

- Patch checksum: `sha256:f0c330bc99f2398f791783b575eb79f70669f50efa35d5c314b39f57706eae6f`.
- Prettier on every changed TypeScript/TSX file.
- `git diff --check`.
- Oxlint on the plugin and Kanban E2E: zero errors; one existing `createSimpleContext` unbound-method pattern warning.
- Full monorepo typecheck: 30/30 packages.
- App E2E typecheck.
- Kanban, static registry, config-normalization, and i18n parity tests: 19 passed, 0 failed.
- Official app unit suite: 735 passed; one unrelated baseline/environment failure remains in `desktop-native.test.ts` because this macOS Intl runtime maps `pa-PK` to `en` instead of `pa`.
- Official browser unit suite: 41 passed, 0 failed.
- Kanban Chromium E2E: 1 passed. It covers automatic busy/retry placement, card drag/drop, configuration, persistence, a `busy` → `idle` transition resetting only the column override, returning the swimlane to Automatic, and native session navigation.
- Desktop, 390 px responsive, and dark-theme visual inspection.
- `scripts/apply.sh --check-only` against a second clean baseline checkout.
- Actual application of the exported patch against that checkout, followed by a clean reverse check.
- All 20 files changed by the patch are published under `source/` and match the patched OpenCode checkout byte-for-byte.
- `scripts/setup-dev.sh --skip-install` prepared an isolated checkout and local development branch from the pinned baseline.
- `scripts/refresh-release.sh` reproduced the same 20-file source snapshot, patch SHA-256, and clean applicability without modifying the checkout index.
- `scripts/verify-dev.sh --full --e2e` passed, including 30/30 monorepo typechecks, 19/19 focused tests, 41/41 browser tests, and the Chromium user story.
- The GitHub Actions workflow parses as valid YAML and repeats core verification plus a zero-diff release reproducibility check.

## Screenshots

- [`screenshots/kanban-board-desktop.png`](screenshots/kanban-board-desktop.png)
- [`screenshots/kanban-board-mobile.png`](screenshots/kanban-board-mobile.png)
- [`screenshots/kanban-board-dark.png`](screenshots/kanban-board-dark.png)
- [`screenshots/kanban-config-desktop.png`](screenshots/kanban-config-desktop.png)
