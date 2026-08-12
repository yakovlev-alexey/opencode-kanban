# Developing OpenCode Kanban

This repository is a development companion to the pinned OpenCode monorepo, not a standalone application. The runnable code lives in a full OpenCode checkout; this repository keeps the specification, browseable source snapshot, installation patch, and reproducibility tools.

## Development model

```text
opencode-kanban/
├── source/                 reviewable source snapshot
├── patches/                installable patch
├── docs/                   product and technical specification
├── scripts/                setup, verification, and export tools
└── work/opencode/          ignored runnable OpenCode checkout
```

During an edit cycle, `work/opencode` is the working source of truth because it has the complete monorepo and hot reload. At release time, `scripts/refresh-release.sh` copies the manifest-owned files into `source/`, regenerates the patch from the pinned baseline through a temporary Git index, updates its checksum, and checks applicability in a temporary clean worktree.

The canonical list of exported paths is [`source-files.txt`](source-files.txt). Add or remove entries there when the patch starts owning another OpenCode file.

## Prerequisites

- Git;
- `jq`;
- Bun `1.3.14` exactly;
- system prerequisites required by the OpenCode desktop package when running Electron.

The required versions and upstream baseline are machine-readable in [`compatibility.json`](compatibility.json).

## Initial setup

Clone this repository and run:

```bash
git clone https://github.com/yakovlev-alexey/opencode-kanban.git
cd opencode-kanban
./scripts/setup-dev.sh
```

By default this creates `work/opencode`, creates a local `kanban-dev` branch at the pinned OpenCode commit, applies the current patch, and installs frozen dependencies.

Options:

```bash
# Prepare a different checkout path.
./scripts/setup-dev.sh ../opencode

# Create another local branch name.
./scripts/setup-dev.sh --branch feature/kanban ../opencode

# Skip dependency installation, useful for patch/tooling checks.
./scripts/setup-dev.sh --skip-install

# Use an internal mirror or local clone instead of GitHub.
OPENCODE_KANBAN_UPSTREAM=/path/to/opencode.git ./scripts/setup-dev.sh --skip-install
```

The script refuses an unsupported HEAD or an unrelated dirty checkout. It does not reset or overwrite existing work.

## Run the application

Desktop with hot reload:

```bash
bun run --cwd work/opencode/packages/desktop dev
```

Web client:

```bash
bun run --cwd work/opencode/packages/app dev
```

The Kanban route is `/kanban`. The titlebar destination is registered only in the V2/new layout.

## Edit the feature

The isolated product slice is:

```text
work/opencode/packages/app/src/plugins/kanban/
```

- `page.tsx` owns the board, cells, cards, DnD, and native navigation;
- `config-dialog.tsx` owns column/swimlane configuration and ordering;
- `context.tsx` aggregates servers, statuses, projects, events, and local persistence;
- `placement.ts` contains pure auto/manual placement semantics;
- `types.ts` contains config types, defaults, and persisted-state normalization;
- `copy.ts` contains English and Russian feature copy;
- `data.ts` contains paginated session loading and filters.

Static integration with OpenCode is under `packages/app/src/plugins/client-plugin*`, with small registration changes in `app.tsx`, `components/titlebar.tsx`, and `context/layout.tsx`.

Behavioral changes should also update the [design specification](docs/superpowers/specs/2026-08-12-opencode-kanban-design.md) and the relevant focused or E2E test.

## Verify changes

Fast development verification:

```bash
./scripts/verify-dev.sh
```

This checks formatting for every exported file, scoped lint for the plugin and E2E, app and E2E types, i18n parity, client-plugin routing, config normalization, data loading, and placement semantics.

Add the complete monorepo typecheck and browser unit suite:

```bash
./scripts/verify-dev.sh --full
```

Add the real Chromium Kanban user story:

```bash
./scripts/verify-dev.sh --e2e
```

Both may be combined:

```bash
./scripts/verify-dev.sh --full --e2e
```

Pass an explicit checkout as the final argument when not using `work/opencode`.

## Refresh source and patch artifacts

After verification:

```bash
./scripts/refresh-release.sh
git diff --check
git status --short
git diff
```

The refresh command:

1. reads the current files listed in `source-files.txt` from the development checkout;
2. constructs a temporary Git index based on the pinned commit, so the checkout index is not staged or modified;
3. writes `patches/opencode-kanban.patch` with repository-relative paths;
4. copies the same files to `source/`;
5. updates `compatibility.json` with the patch SHA-256;
6. creates a temporary clean OpenCode worktree and confirms that the new patch applies.

Commit the resulting changes in this repository only after reviewing the diff. Update `VERIFICATION.md` when check counts or known upstream failures change.

## Add or remove an owned file

For a newly modified OpenCode file, add its repository-relative path to `source-files.txt`. The refresh command will then include it in both artifacts.

If an owned file is intentionally deleted, remove it from the manifest and regenerate the patch manually for that release; the refresh command requires every manifest entry to exist so accidental deletions fail safely.

## Upgrade the OpenCode baseline

Baseline upgrades are intentionally manual because OpenCode integration points evolve:

1. create a clean checkout at the new upstream commit;
2. apply or port the Kanban changes and resolve integration conflicts;
3. update `upstream.commit`, app/plugin versions, and Bun in `compatibility.json`;
4. run `verify-dev.sh --full --e2e`;
5. run `refresh-release.sh` against the upgraded checkout;
6. repeat the clean apply/reverse check and update `VERIFICATION.md`.

Do not make the installer fuzzy across arbitrary OpenCode revisions. A rejected incompatible baseline is safer than a partially applied UI integration.

## Publishing

Use a feature branch in this repository, commit the refreshed source, patch, metadata, tests, and documentation together, then open a pull request into `main`. Never commit `work/`, dependencies, test reports, credentials, or local persistence data.

GitHub Actions repeats the pinned-checkout setup, core verification, release refresh, and a zero-diff reproducibility check for every pull request and push to `main`.
