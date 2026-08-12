# OpenCode Kanban Client Plugin Implementation Plan

Date: 2026-08-12

Design: `docs/superpowers/specs/2026-08-12-opencode-kanban-design.md`

## Objective

Produce a tested patch for the current OpenCode desktop/web application that adds a bundled Kanban client plugin, a pinned V2 title-bar destination, hybrid automatic/manual session placement, multi-server aggregation, local persistence, configuration, drag-and-drop, keyboard movement, and native session navigation.

## Working model

- Develop against a pinned clean checkout of `anomalyco/opencode` `dev` in `work/opencode`.
- Keep the user-facing deliverable repository small: documentation, compatibility metadata, application patch, and helper scripts live in `outputs/opencode-kanban`.
- Do not add runtime dependencies; use OpenCode's existing Solid, V2 UI, TanStack Query, persistence, and `@dnd-kit/solid` stack.
- Preserve upstream conventions and avoid unrelated refactors.
- Commit coherent milestones in the temporary upstream checkout, then export one reproducible patch.

## Task 1: Pin and verify the upstream baseline

Deliverable files:

- `compatibility.json`
- `scripts/apply.sh`
- `scripts/check.sh`

Steps:

1. Clone the current OpenCode `dev` branch into `work/opencode` and record its commit SHA and app/plugin versions.
2. Create an `opencode-kanban` task branch in that checkout.
3. Add compatibility metadata containing repository URL, branch, commit SHA, OpenCode app version, and supported patch format version.
4. Add a non-destructive apply script that:
   - validates it is run from an OpenCode checkout;
   - validates the expected baseline or reports the mismatch;
   - runs `git apply --check` before applying;
   - never resets or overwrites unrelated user changes.
5. Add a check script that performs patch applicability and lists the exact verification commands.
6. Verify both scripts with `bash -n` and against the pinned checkout.

## Task 2: Add the static client-plugin host

Upstream files to create:

- `packages/app/src/plugins/client-plugin.tsx`
- `packages/app/src/plugins/client-plugin.test.ts`

Upstream files to modify:

- `packages/app/src/app.tsx`
- `packages/app/src/context/layout.tsx`
- `packages/app/src/components/titlebar.tsx`

Steps:

1. Write focused tests for:
   - unique plugin IDs;
   - route matching;
   - route descriptor lookup;
   - title-bar item ordering;
   - command aggregation.
2. Define a small static `ClientPlugin` descriptor with provider, route, pinned title-bar item, and command capabilities.
3. Add a compile-time registry that initially contains only Kanban.
4. Extend `LayoutRoute` with a plugin-route variant and make `currentRoute` resolve registered plugin paths before legacy directory decoding.
5. Render registered plugin providers inside the existing global app provider tree.
6. Render registered routes only under the V2 application layout; legacy layout must continue behaving unchanged.
7. Render registered pinned title-bar items between Home and the session tab strip.
8. Register plugin commands through the existing command provider.
9. Run the host tests and the existing layout/title-bar tests.

## Task 3: Implement qualified identities and pure placement rules

Upstream files to create:

- `packages/app/src/plugins/kanban/kanban-types.ts`
- `packages/app/src/plugins/kanban/kanban-placement.ts`
- `packages/app/src/plugins/kanban/kanban-placement.test.ts`

Steps:

1. Write failing table-driven tests for:
   - server-qualified session and project keys;
   - first matching column and swimlane;
   - multiple OR rules in one target;
   - manual-only targets;
   - temporary column overrides;
   - status-type invalidation;
   - repeated same-type and retry-attempt events;
   - persistent swimlane overrides;
   - independent axis overrides;
   - deleted targets;
   - both Unmatched fallbacks;
   - duplicate raw IDs on different servers;
   - absent status mapping to idle;
   - absent project mapping to Unmatched.
2. Define slice-local domain types and stable key helpers using a NUL separator.
3. Implement a pure resolver returning effective coordinates, placement modes, and the minimal cleanup mutation required for stale overrides.
4. Keep rule evaluation deterministic and free of UI/persistence dependencies.
5. Run only the placement test file until green, then run the app unit-test subset covering the slice.

## Task 4: Implement versioned local persistence

Upstream files to create:

- `packages/app/src/plugins/kanban/kanban-persistence.ts`
- `packages/app/src/plugins/kanban/kanban-persistence.test.ts`
- `packages/app/src/plugins/kanban/kanban-context.tsx`

Steps:

1. Write tests for:
   - default column creation;
   - one-time project swimlane seeding;
   - valid V1 round trip;
   - partial recovery of malformed fields;
   - invalid rule and target cleanup;
   - version migration;
   - unrecoverable-root backup behavior;
   - assignment deletion on confirmed session deletion;
   - assignment retention when filtering or disconnecting a server.
2. Implement explicit runtime validation and migration without adding a dependency.
3. Store state through `Persist.global("plugin.kanban.v1")`.
4. Implement the one-time seed transaction after the first multi-server load settles.
5. Expose focused context actions:
   - replace configuration draft on Save;
   - move one or both card axes;
   - clear one or both overrides;
   - invalidate a column override after a status-type transition;
   - delete session assignments;
   - remove a target and repair affected assignments.
6. Make immediate assignment writes optimistic and report persistence failures through the existing toast surface.
7. Run persistence/context unit tests.

## Task 5: Aggregate sessions across connected servers

Upstream files to create:

- `packages/app/src/plugins/kanban/kanban-sessions.ts`
- `packages/app/src/plugins/kanban/kanban-sessions.test.ts`

Existing upstream helpers to reuse where appropriate:

- `packages/app/src/context/global.tsx`
- `packages/app/src/context/global-sync/home-session-index.ts`
- `packages/app/src/pages/home/home-sessions-controller.tsx`
- `packages/app/src/utils/server-compat.ts`

Steps:

1. Write integration-style tests with fake server contexts for:
   - two ready servers;
   - duplicate session/project IDs across servers;
   - initial loading settlement;
   - partial failure and stale data;
   - connect, disconnect, and reconnect;
   - create, update, delete, and status changes;
   - root-only and include-subagents modes;
   - age filtering without assignment deletion;
   - server/project display labels.
2. Build one query/resource per connected server through existing compatibility APIs and query clients.
3. Reuse existing reduced session events instead of creating another SSE connection.
4. Normalize sessions into the Kanban view model and status type.
5. Treat missing active status as idle.
6. Track the previous status type per qualified session so only a real type transition invalidates the column override.
7. Preserve last in-memory data as visibly stale on a temporary server failure.
8. Sort sessions by most recent update before cell grouping.
9. Run aggregator tests and related existing home-session-index tests.

## Task 6: Integrate the Kanban plugin route and native navigation

Upstream files to create:

- `packages/app/src/plugins/kanban/kanban-plugin.tsx`
- `packages/app/src/plugins/kanban/kanban-page.tsx`
- `packages/app/src/plugins/kanban/kanban-navigation.test.ts`

Steps:

1. Register `/kanban`, its provider, pinned title-bar item, and command through the new client-plugin host.
2. Add a command-palette action with an appropriate keybinding only if it does not conflict with existing bindings; otherwise expose the command without a default binding.
3. Add the current-route pressed state and back/forward history behavior.
4. Implement card navigation using `tabs.addSessionTab`, `tabs.select`, and the existing server-aware route helpers.
5. Test opening a session from a non-active server and selecting an already-open tab without duplication.
6. Test that Home and ordinary tabs retain their previous behavior.

## Task 7: Build the board, cells, and cards

Upstream files to create:

- `packages/app/src/plugins/kanban/kanban-board.tsx`
- `packages/app/src/plugins/kanban/kanban-cell.tsx`
- `packages/app/src/plugins/kanban/kanban-card.tsx`
- `packages/app/src/plugins/kanban/kanban-board.test.tsx`

Steps:

1. Add the page-owned board layout matching the approved ASCII design:
   - header controls;
   - sticky swimlane labels;
   - ordered columns;
   - conditional system Unmatched row/column;
   - horizontal and vertical scrolling.
2. Render cards with available title, project, server, relative time, model, summary, status, and placement indicators.
3. Add loading, empty, disconnected, unavailable, partial, and stale states.
4. Add card context actions using existing V2 menu/dialog primitives.
5. Add semantic labels and predictable focus order.
6. Verify cell counts and grouping with component integration tests rather than snapshotting implementation markup.

## Task 8: Add two-dimensional drag-and-drop and keyboard movement

Upstream files to create:

- `packages/app/src/plugins/kanban/kanban-dnd.ts`
- `packages/app/src/plugins/kanban/kanban-move-dialog.tsx`
- focused tests colocated with board/context behavior

Steps:

1. Use `@dnd-kit/solid` pointer sensors, activation thresholds, droppable cell identities, auto-scroll, and reduced-motion handling.
2. Prevent interactive card controls from starting a drag.
3. On drop, compare source and destination and write only changed axes.
4. Use current status at drop time for `statusAtMove`.
5. Clear a redundant override when the destination equals the automatic target.
6. Disallow Unmatched as a manual destination while allowing cards to leave it.
7. Add a keyboard-accessible Move dialog using the same context action as pointer DnD.
8. Restore focus to the moved card when it remains visible.
9. Cover single-axis, dual-axis, status-during-drag, canceled drag, and keyboard movement behavior.

## Task 9: Build the configuration workflow

Upstream files to create:

- `packages/app/src/plugins/kanban/kanban-config-dialog.tsx`
- `packages/app/src/plugins/kanban/kanban-config-target.tsx`
- `packages/app/src/plugins/kanban/kanban-config-dialog.test.tsx`

Steps:

1. Create a draft-backed V2 dialog with separate ordered column and swimlane sections.
2. Support add, rename, remove, reorder, and rule editing.
3. Restrict column conditions to session status and swimlane conditions to server-qualified project.
4. Show server/project labels and retain unavailable project rules with an `Unavailable` marker.
5. Show Unmatched counts.
6. Add age and include-subagents preferences.
7. Require confirmation when deleting targets with assignments.
8. Make Save atomic and Cancel lossless.
9. Test first-match reorder effects, manual-only targets, unavailable projects, deletion repair, Save, and Cancel.

## Task 10: Add localization, accessibility, and responsive polish

Upstream files to modify:

- `packages/app/src/i18n/en.ts`
- `packages/app/src/i18n/ru.ts`
- additional locale files only where project typing requires them; other locales fall back to English through the existing language loader
- relevant Kanban components

Steps:

1. Add English source strings and Russian translations for Kanban UI.
2. Keep `Kanban` as a product label where appropriate.
3. Add accessible names containing card title, effective column, effective swimlane, server when needed, and placement modes.
4. Verify visible text is not the sole carrier of status or placement meaning.
5. Add pressed state, tooltips, dialog labels, focus management, and reduced-motion behavior.
6. Verify narrow viewport sticky labels and horizontal scrolling.
7. Run relevant component tests and accessibility assertions.

## Task 11: Add E2E fixtures and workflows

Upstream files to create or modify:

- `packages/app/e2e/fixtures/kanban.ts`
- `packages/app/e2e/kanban.spec.ts`
- existing E2E server fixture files as minimally required

Steps:

1. Seed at least two connected fake servers with distinct and colliding raw IDs, projects, sessions, summaries, and statuses.
2. Exercise:
   - title-bar navigation to Kanban;
   - configuration and target reorder;
   - pointer movement;
   - keyboard movement;
   - column reset on status-type change;
   - swimlane persistence across the same change;
   - Return to automatic per axis;
   - Unmatched behavior;
   - partial-server failure;
   - navigation to the correct server-qualified native session tab.
3. Capture desktop and narrow screenshots in light and dark themes.
4. Run the focused Kanban E2E spec on a non-default dev-server port.
5. Stop all background servers after verification.

## Task 12: Verify, package, and document the patch

Deliverable files:

- `patches/opencode-kanban.patch`
- `README.md`
- updated `compatibility.json`
- updated `scripts/apply.sh`
- updated `scripts/check.sh`

Steps:

1. Run formatting on every changed upstream file.
2. Run:
   - focused Kanban unit and integration tests;
   - affected existing app tests;
   - app typecheck;
   - E2E typecheck;
   - focused Kanban E2E;
   - app build only if required to validate bundled route registration after typecheck and tests.
3. Inspect the application in a browser and capture the planned screenshots.
4. Review the upstream diff for unrelated changes, generated state, secrets, caches, and dependency changes.
5. Commit the completed upstream change with a short imperative English message.
6. Export a binary-safe patch against the pinned upstream commit.
7. Test `git apply --check` and actual application of the exported patch in a second clean checkout.
8. Document prerequisites, compatibility, apply, build, test, update/rebase, uninstall/reverse, local-state location, and known limitations.
9. Commit the deliverable repository contents.

## Completion audit

Before declaring completion, verify every acceptance criterion in the design against authoritative evidence:

- source diff for host, route, title bar, local-only persistence, rules, and navigation;
- unit/integration output for placement and persistence semantics;
- E2E output for user workflows and multi-server behavior;
- screenshots for current OpenCode styling and responsive layouts;
- clean-application proof for the distributable patch;
- clean git status in both the upstream development checkout and deliverable repository.

Any unverified criterion remains incomplete even if adjacent tests pass.
