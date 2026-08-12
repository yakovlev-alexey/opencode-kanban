# OpenCode Kanban

Kanban is a bundled client plugin for the current OpenCode web/desktop application. It adds a pinned Kanban item to the V2 titlebar and a `/kanban` route that combines sessions from every connected OpenCode server.

OpenCode does not currently expose a runtime web/desktop UI plugin API, so this deliverable is a small, reproducible source patch rather than a post-build dynamic extension. The patch includes a generic static client-plugin registry; the Kanban feature itself remains isolated under `packages/app/src/plugins/kanban`.

![Kanban board](screenshots/kanban-board-desktop.png)

Additional captures: [dark theme](screenshots/kanban-board-dark.png), [390 px layout](screenshots/kanban-board-mobile.png), and [configuration dialog](screenshots/kanban-config-desktop.png).

## Repository map

- [`source/`](source/) — browseable snapshot of every OpenCode source file represented by the patch.
- [`source/packages/app/src/plugins/kanban/`](source/packages/app/src/plugins/kanban/) — isolated Kanban feature code.
- [`DEVELOPMENT.md`](DEVELOPMENT.md) — reproducible setup, edit, test, and release workflow.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — pull-request checklist for continued development.
- [`docs/superpowers/specs/2026-08-12-opencode-kanban-design.md`](docs/superpowers/specs/2026-08-12-opencode-kanban-design.md) — product and technical specification.
- [`patches/opencode-kanban.patch`](patches/opencode-kanban.patch) — authoritative installation artifact.
- [`VERIFICATION.md`](VERIFICATION.md) — verification record.

## Features

- One board for sessions from all connected servers.
- Automatic ordered column rules based on `busy`, `retry`, and `idle` session status.
- Automatic ordered swimlane rules based on server-qualified projects.
- Manual card drag-and-drop across configured columns and swimlanes.
- Keyboard-accessible move controls on every card.
- A manual column override lasts until the next actual status type change.
- A manual swimlane override persists until explicitly returned to Automatic.
- System Unmatched column and swimlane for sessions without a matching rule.
- Drag-and-drop or arrow reordering of configured columns and swimlanes.
- Local-only state, Russian and English copy, age filtering, and optional child/subagent sessions.
- Safe local-config normalization and assignment cleanup when a session is deleted.
- Clicking a card opens the native OpenCode session tab on the correct server.

## Compatibility

This bundle is pinned deliberately. Apply it only to the baseline in [`compatibility.json`](compatibility.json):

- repository: `anomalyco/opencode`
- branch: `dev`
- commit: `1f94d8a3c86b67f4f49a0e341de74e9188381b3a`
- app/plugin version: `1.18.16`
- Bun: `1.3.14`

The helper refuses a different commit instead of attempting a risky fuzzy patch.

## Personal installation

Prerequisites: Git, `jq`, and Bun 1.3.14.

```bash
mkdir opencode-with-kanban
cd opencode-with-kanban

git clone https://github.com/yakovlev-alexey/opencode-kanban.git
git clone https://github.com/anomalyco/opencode.git
cd opencode
git checkout 1f94d8a3c86b67f4f49a0e341de74e9188381b3a

../opencode-kanban/scripts/check.sh "$PWD"
../opencode-kanban/scripts/apply.sh "$PWD"
bun install --frozen-lockfile
bun run --cwd packages/app typecheck
```

The script runs `git apply --check` first. It does not reset the checkout or overwrite unrelated changes.

For continued development instead of a one-time installation, use the automated workflow in [`DEVELOPMENT.md`](DEVELOPMENT.md):

```bash
./scripts/setup-dev.sh
```

To start the web client:

```bash
bun run --cwd packages/app dev
```

To start the desktop client from source:

```bash
bun run --cwd packages/desktop dev
```

To produce a local desktop installer/package instead:

```bash
bun run --cwd packages/desktop build
bun run --cwd packages/desktop package
```

The packaged artifact is written under `packages/desktop/dist`. It is a separate locally built OpenCode application; the patch cannot modify an already installed stock binary.

## Patch preflight

On a clean checkout at the pinned commit, this verifies the checksum and checks whether the patch can be applied without changing the checkout:

```bash
../opencode-kanban/scripts/check.sh "$PWD"
```

The exact checks used for this release are recorded in [`VERIFICATION.md`](VERIFICATION.md).

## Uninstall

Run this only while the patch is still applied and before editing the same lines:

```bash
../opencode-kanban/scripts/apply.sh --reverse "$PWD"
```

The reverse path also performs `git apply --check` first.

## Local state

Configuration and manual assignments use OpenCode's device-local persistence target:

```text
Persist.global("plugin.kanban.v1")
```

Nothing is written to an OpenCode server. State is not synchronized between devices. Session and project identities are server-qualified, so equal IDs from different connected servers cannot collide.

Persisted values are normalized on read: unsupported statuses, reserved or duplicate target IDs, malformed rules, and assignments to missing targets are dropped while valid fields are retained.

## Assignment semantics

- Automatic rules are evaluated in visible order; the first matching target wins.
- Moving a card to a configured column stores `{ columnId, statusAtMove }`. Repeated events of the same status type, including retry-attempt changes, preserve the override. A different status type clears it and automatic rules run again.
- Moving a card to a configured swimlane stores `{ swimlaneId }` without a status dependency. It persists across status changes and reloads.
- The card menu can return either dimension to Automatic independently.
- Unmatched is a system fallback, not a manual destination. Cards can be dragged out of it.

## Known limitations

- The UI is registered only for OpenCode's V2/new layout, matching the current titlebar design.
- A transient status change that happens entirely while the client is closed and returns to the original type before reopening cannot be observed; the stored column override therefore remains.
- V2 session listing currently requires a full paginated scan per connected server. The board refreshes from server events and also polls as a recovery path.
- Runtime installation into a stock prebuilt OpenCode binary is not supported; rebuild/run OpenCode from the patched source checkout.
