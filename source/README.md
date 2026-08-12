# Patch source snapshot

This directory mirrors every OpenCode file added or modified by `patches/opencode-kanban.patch`. Paths below `source/` are the original paths relative to the OpenCode repository root.

## Provenance

- OpenCode baseline: `1f94d8a3c86b67f4f49a0e341de74e9188381b3a`
- OpenCode app/plugin version: `1.18.16`
- Current patch checksum: [`../compatibility.json`](../compatibility.json)
- License: MIT; see [`../LICENSE`](../LICENSE).

The `.patch` file remains the authoritative installation artifact. This snapshot exists so the implementation can be reviewed and linked directly on GitHub. `scripts/refresh-release.sh` regenerates both from a development checkout.

## Code map

- [`packages/app/src/plugins/kanban/`](packages/app/src/plugins/kanban/) — Kanban vertical slice: data loading, placement rules, persistence, UI, configuration, commands, localization, and tests.
- [`packages/app/src/plugins/client-plugin.tsx`](packages/app/src/plugins/client-plugin.tsx) — static client-plugin registry.
- [`packages/app/src/plugins/client-plugin-route.ts`](packages/app/src/plugins/client-plugin-route.ts) — route matching helper.
- [`packages/app/src/app.tsx`](packages/app/src/app.tsx) — provider, command, and route registration.
- [`packages/app/src/components/titlebar.tsx`](packages/app/src/components/titlebar.tsx) — pinned titlebar destination integration.
- [`packages/app/src/context/layout.tsx`](packages/app/src/context/layout.tsx) — plugin-compatible layout route type.
- [`packages/app/e2e/user-story/kanban.spec.ts`](packages/app/e2e/user-story/kanban.spec.ts) — real-app Chromium user story.

The complete design and behavior contract is in the [Kanban specification](../docs/superpowers/specs/2026-08-12-opencode-kanban-design.md).

## Recreate this tree

Apply the patch to the pinned OpenCode baseline. The resulting changed files are byte-for-byte equal to the corresponding files in this directory:

```bash
# Run from the opencode-kanban repository root.
git clone https://github.com/anomalyco/opencode.git work/opencode
git -C work/opencode checkout 1f94d8a3c86b67f4f49a0e341de74e9188381b3a
./scripts/apply.sh "$PWD/work/opencode"
```
