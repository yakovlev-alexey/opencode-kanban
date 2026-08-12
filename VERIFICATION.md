# Verification

Baseline: `anomalyco/opencode@1f94d8a3c86b67f4f49a0e341de74e9188381b3a`  
Implementation commit in the development checkout: `4cb5a65`

## Passed

- Patch checksum: `sha256:201fcf4f455d48bde6a6bbf98c1e48f3eb0ef59ef202719a0e6e5e231194228b`.
- Prettier on every changed TypeScript/TSX file.
- `git diff --check`.
- Oxlint on the plugin and Kanban E2E: zero errors; one existing `createSimpleContext` unbound-method pattern warning.
- Full monorepo typecheck: 30/30 packages.
- App E2E typecheck.
- Kanban, static registry, and i18n parity tests: 13 passed, 0 failed.
- Full app unit suite: 729 passed; one unrelated baseline/environment failure remains in `desktop-native.test.ts` because this macOS Intl runtime maps `pa-PK` to `en` instead of `pa`.
- Kanban Chromium E2E: 1 passed. It covers automatic busy/retry placement, card drag/drop, configuration, persistent reload state, and native session navigation.
- Desktop and 390 px responsive visual inspection.
- `scripts/apply.sh --check-only` against a second clean baseline checkout.
- Actual application of the exported patch against that checkout, followed by a clean reverse check.

## Screenshots

- [`screenshots/kanban-board-desktop.png`](screenshots/kanban-board-desktop.png)
- [`screenshots/kanban-board-mobile.png`](screenshots/kanban-board-mobile.png)
- [`screenshots/kanban-config-desktop.png`](screenshots/kanban-config-desktop.png)
