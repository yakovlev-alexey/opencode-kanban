# OpenCode Kanban Client Plugin Design

Date: 2026-08-12

## Summary

OpenCode Kanban is a bundled client plugin for the current OpenCode desktop and web application. It adds a pinned Kanban destination to the current V2 title bar and a `/kanban` application route. The board combines sessions from every connected OpenCode server, shows root sessions by default, groups them into configurable columns and swimlanes, and opens the corresponding native OpenCode session tab when a card is selected.

The feature supports hybrid automatic and manual placement:

- column rules match the current OpenCode session status;
- swimlane rules match a server-qualified OpenCode project;
- a manual column move lasts until the session status type changes;
- a manual swimlane move lasts until the user explicitly returns that axis to automatic placement;
- the first matching rule in visual order wins;
- sessions without a matching rule appear in non-configurable `Unmatched` regions.

All Kanban configuration and assignments remain on the local device. They are never written to an OpenCode server.

## Context and constraints

The current terminal plugin API exposes custom routes and UI slots, but the desktop/web application has no public runtime API for top-level routes or title-bar destinations. A genuine desktop/web Kanban tab therefore requires a client patch and a rebuilt OpenCode application.

The implementation will add a small static client-plugin host to `packages/app` and register Kanban at build time. This is a bundled client plugin, not an npm plugin that can be installed into an already-built OpenCode desktop binary.

The target is the current V2 desktop/web interface represented by the OpenCode `dev` branch and `@opencode-ai/plugin` 1.18.x source layout as inspected on 2026-08-12. The patch must stay isolated so it can be rebased as OpenCode evolves.

## Goals

- Add a pinned Kanban destination between Home and ordinary session tabs.
- Add a first-class `/kanban` route that participates in normal browser and desktop navigation history.
- Display sessions from all currently connected OpenCode servers, with child/subagent sessions hidden by default.
- Configure ordered columns with zero or more status rules.
- Configure ordered swimlanes with zero or more project rules.
- Support manual-only columns and swimlanes by allowing entries with no rules.
- Support pointer and keyboard movement of cards.
- Preserve native OpenCode behavior when opening a session.
- Use current OpenCode V2 tokens, components, spacing, typography, themes, and responsive conventions.
- Work with partial data when one or more servers are unavailable.
- Provide focused unit, integration, and end-to-end coverage.

## Non-goals

- Modifying OpenCode server session metadata or storage.
- Synchronizing Kanban state between devices or browser profiles.
- Adding Kanban to the terminal TUI.
- Displaying child or subagent sessions by default.
- Implementing arbitrary boolean expressions, scripts, regular expressions, or cross-axis conditions in rules.
- Replacing the native OpenCode session tabs or session page.
- Dynamically loading untrusted UI plugin code into an already-built desktop/web client.

## Distribution model

The deliverable consists of:

1. A small reusable static client-plugin host patch for OpenCode `packages/app`.
2. An isolated Kanban plugin module registered through that host.
3. An application patch and documented build/install workflow for a compatible OpenCode source checkout.
4. Tests and fixtures that exercise the plugin inside the OpenCode app package.

No OpenCode server patch or database migration is required.

## User experience

### Navigation

The V2 title bar contains a pinned Kanban button after Home and before ordinary tabs:

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Home  [Kanban]  [Fix auth ×] [Refactor API ×]  [+]            ⚙  ?     │
└──────────────────────────────────────────────────────────────────────────┘
```

The button:

- navigates to `/kanban`;
- shows a pressed state while the route is active;
- has an accessible name and tooltip;
- can be activated from the command palette;
- does not enter the reorderable/closable session tab strip.

Opening a card creates or selects a normal session tab using the card's server key and session ID, then navigates through the existing server-aware session route.

### Board

The desktop layout uses sticky swimlane labels and horizontally arranged columns:

```text
┌───────────────────┬────────────────────┬────────────────────┬────────────────────┐
│                   │ Doing           3 │ Review           1 │ Done             7 │
│                   │ auto: busy         │ auto: retry        │ auto: idle          │
├───────────────────┼────────────────────┼────────────────────┼────────────────────┤
│ Core              │ [Fix auth]         │                    │ [Update docs]      │
│ project: core     │                    │                    │                    │
├───────────────────┼────────────────────┼────────────────────┼────────────────────┤
│ Website           │                    │ [Add billing]      │ [SEO pass]         │
│ project: website  │                    │                    │                    │
├───────────────────┼────────────────────┼────────────────────┼────────────────────┤
│ Later             │ [Refactor API]     │                    │                    │
│ manual only       │                    │                    │                    │
├───────────────────┼────────────────────┼────────────────────┼────────────────────┤
│ Unmatched       1 │                    │                    │ [Unmatched session]│
└───────────────────┴────────────────────┴────────────────────┴────────────────────┘
```

The board header contains:

- session count;
- filters;
- configuration action;
- refresh action;
- partial-server warning when applicable.

Each card shows, when available:

- session title;
- project name;
- server name when more than one server is connected;
- relative update time;
- model;
- additions, deletions, and changed file count;
- status indicator;
- automatic/manual placement indicators.

Placement indicators mean:

- automatic column and swimlane;
- temporary manual column;
- persistent manual swimlane;
- both manual states.

The card context menu provides:

- Open session;
- Move to column;
- Move to swimlane;
- Return column to automatic;
- Return swimlane to automatic;
- Return both axes to automatic.

On narrow viewports the label column remains sticky and the board scrolls horizontally. The page must remain usable without relying on hover.

### Configuration dialog

The dialog edits a draft. Changes become active only after `Save`; `Cancel` discards the draft.

```text
┌ Configure Kanban ───────────────────────────────────────────────────────┐
│ COLUMNS                                           first match wins      │
│ ⋮⋮ Doing     Session status is busy                         Remove      │
│ ⋮⋮ Review    Session status is retry                        Remove      │
│ ⋮⋮ Done      Session status is idle                         Remove      │
│ + Add column                              Unmatched column: 1           │
│                                                                        │
│ SWIMLANES                                         first match wins      │
│ ⋮⋮ Core       Project is Server A / opencode                 Remove      │
│ ⋮⋮ Website    Project is Server B / website                  Remove      │
│ ⋮⋮ Later      No rules; manual placement only                Remove      │
│ + Add swimlane                            Unmatched swimlane: 0         │
│                                                                        │
│ Session age  Last 30 days      Include subagents  Off                  │
│                                                   Cancel  Save          │
└────────────────────────────────────────────────────────────────────────┘
```

Columns and swimlanes can be reordered. Their visual order is also rule priority. A column may contain multiple status rules, and a swimlane may contain multiple project rules. Rules inside the same target are OR conditions.

Deleting a target with manual assignments requires confirmation. Confirming clears overrides that reference the deleted target, commits the remaining configuration, and recomputes affected cards. Automatic cards are always recomputed from the remaining rules.

The initial configuration is seeded once, after the first multi-server load has settled:

- `Doing` matches `busy`;
- `Retry` matches `retry`;
- `Done` matches `idle`;
- one swimlane is created for every project observed during first-run initialization, with a server-qualified project rule.

Projects first observed after initialization are placed in `Unmatched` until the user assigns them to a rule. This keeps later behavior deterministic and makes uncovered projects visible.

## Client plugin host

The OpenCode app patch introduces a deliberately small, static registry:

```text
ClientPluginRegistry
├── providers
├── routes
├── titlebarItems
└── commands
```

A client plugin descriptor contains:

- a unique ID;
- optional provider component;
- route descriptors;
- title-bar item descriptors;
- command descriptors.

The registry is compiled with the app. It does not download or evaluate runtime code. The host owns placement in core UI, routing, lifecycle, and access to stable app capabilities. Kanban owns only feature behavior.

The minimum existing integration points are:

1. `AppInterface`/provider composition: mount registered plugin providers under the existing global providers.
2. `Routes`: render registered routes inside the V2 application layout.
3. `Titlebar`: render registered pinned title-bar items between Home and the session tab strip.
4. `CommandProvider`: expose registered plugin commands.

The host API passed to Kanban includes only the capabilities it needs:

- connected server list and server contexts;
- current route and navigation;
- session-tab actions;
- existing persistence adapter;
- dialog/toast access;
- language lookup;
- current V2 theme through normal component context.

Kanban must not import mutable internals from unrelated product slices when the host can pass a narrow capability instead.

## Feature boundaries

The Kanban module is organized as one vertical product slice:

```text
kanban/
├── kanban-plugin.tsx          plugin descriptor and host wiring
├── kanban-page.tsx            page-owned layout
├── kanban-board.tsx           grid and DnD composition
├── kanban-card.tsx            card rendering and actions
├── kanban-config-dialog.tsx   configuration workflow
├── kanban-context.tsx         reactive feature state
├── kanban-sessions.ts         multi-server aggregation
├── kanban-placement.ts        pure placement resolver
├── kanban-persistence.ts      schema, defaults, migration
├── kanban-types.ts            slice-local contracts
└── focused test files
```

Files may be split further when implementation details justify it, but no barrel file or broad shared abstraction is introduced.

## Data model

### Qualified identities

IDs from different OpenCode servers are never assumed to be globally unique.

```ts
type ServerKey = string
type SessionKey = `${ServerKey}\u0000${string}`
type ProjectKey = `${ServerKey}\u0000${string}`
```

Display labels remain separate from stable qualified keys. Renaming a server or project does not break rules.

### Configuration

Conceptually, persisted data has this shape:

```ts
type KanbanConfigV1 = {
  version: 1
  initialized: boolean
  columns: Array<{
    id: string
    title: string
    rules: Array<{ kind: "status"; status: "busy" | "retry" | "idle" }>
  }>
  swimlanes: Array<{
    id: string
    title: string
    rules: Array<{ kind: "project"; projectKey: ProjectKey }>
  }>
  assignments: Record<
    SessionKey,
    {
      column?: {
        columnId: string
        statusAtMove: "busy" | "retry" | "idle"
      }
      swimlane?: {
        swimlaneId: string
      }
    }
  >
  preferences: {
    ageDays: 30 | 90 | 180 | null
    includeSubagents: boolean
  }
}
```

`ageDays: null` means all available sessions. The default is 30 days. The default for `includeSubagents` is false.

Configuration is stored using `Persist.global("plugin.kanban.v1")`. This shares settings between OpenCode windows on one device where the platform supports it, while remaining local and unsynchronized. Server-qualified keys allow the single local board to cover every connected server safely.

### Normalized session

The aggregator maps each server's data to a view model containing:

- qualified session key;
- server key and display name;
- original session object;
- effective status (`idle` when absent from the active status map);
- qualified project key and display name when resolvable;
- derived card metadata;
- server availability state.

## Placement rules

Rules are resolved independently per axis.

### Column placement

```text
1. Read the session's current status type.
2. If a column override exists and statusAtMove equals the current type, use it.
3. If an override exists and the type differs, remove that override.
4. Scan columns from top to bottom and use the first column with a matching status rule.
5. Otherwise use the system Unmatched column.
```

Only transitions between `busy`, `retry`, and `idle` invalidate a manual column. A repeated event of the same type does not. A changed retry attempt without a type change does not.

When the application was closed during an unobserved transition, the persisted `statusAtMove` is compared with the first current status after reconnect. If the type differs, the override is cleared. If the type returned to the original value before reconnect, OpenCode exposes no durable transition history, so the override remains.

### Swimlane placement

```text
1. If a swimlane override exists and its target still exists, use it.
2. Scan swimlanes from top to bottom and use the first matching ProjectKey rule.
3. Otherwise use the system Unmatched swimlane.
```

A session status change never clears a swimlane override. Only an explicit automatic action, target deletion, session deletion, or invalid persisted target clears it.

### Unmatched regions

`Unmatched column` and `Unmatched swimlane` are system-owned fallback targets:

- they cannot be renamed, reordered, or deleted;
- they appear only when needed, except their counts remain visible in configuration;
- they cannot be selected as manual drop targets;
- cards can be dragged out of them;
- cards return to them whenever no automatic or valid manual placement exists.

## Drag-and-drop and keyboard behavior

The board uses the OpenCode dependency `@dnd-kit/solid` and existing V2 interaction patterns.

On a completed drop:

- if only the column changes, write a column override with the latest status type at drop time;
- if only the swimlane changes, write a persistent swimlane override;
- if both coordinates change, write both overrides;
- if the destination equals the automatic coordinate for an axis, clear that axis's override rather than storing a redundant override;
- persist the assignment immediately and optimistically.

If the session status changes during a drag, the current status at drop time is authoritative. The resolver runs after the drop transaction.

Keyboard users can focus a card, open its Move action, select a column and/or swimlane, and confirm. This path uses the same assignment operation as pointer DnD. Focus returns to the moved card when it remains visible.

## Multi-server aggregation

The plugin consumes existing app-level server contexts and sync stores so it does not create duplicate event streams.

For each connected server it obtains:

- root sessions when `includeSubagents` is false, or root and child sessions when it is true;
- active session status map;
- project list;
- session lifecycle and status updates already reduced into the server context.

The aggregator merges normalized sessions and sorts cards by most recently updated within each cell. A manual move does not create a separately persisted sort order.

When multiple servers are connected, cards show a server label. Project selectors show `server / project`. Clicking a card uses its server key to create/select the correct session tab and server-aware route.

Changing the connected-server list adds or removes that server's current cards without deleting its local rules or assignments. Reconnecting restores their applicability.

## Reactive data flow

```text
connected ServerCtx stores
        │
        ├── sessions
        ├── status maps
        ├── projects
        └── availability
        │
        ▼
multi-server normalization
        │
        ▼
pure placement resolver ◀── persisted config and assignments
        │
        ▼
board view model
        │
        ├── pointer/keyboard move ──▶ assignment update
        ├── configuration save ─────▶ config replacement
        └── card open ──────────────▶ native session tabs/navigation
```

Relevant session lifecycle effects are:

- creation adds a card;
- update refreshes title, project, time, model, and summary metadata;
- deletion removes the card and its persisted assignment;
- an actual status-type change invalidates only the temporary column override;
- a project change recomputes only automatic swimlane placement.

## Filtering

The persistent configuration controls age and child-session inclusion. The first release intentionally shows every session that passes those two filters; server, project, status, and text filters can be added later as transient view state without altering rules or assignments.

Filtering a card out never deletes its assignment. Age-filtered sessions retain assignments so they can return correctly when the filter changes.

## Persistence and migration

Persistence uses the existing OpenCode `persisted` helper and a versioned migration function.

Requirements:

- validate object shape, IDs, rule kinds, status values, preferences, and referenced targets;
- migrate known older versions without losing valid rules or assignments;
- discard only invalid fields where partial recovery is possible;
- when the root value cannot be recovered, initialize safe defaults;
- never send active state to a server;
- remove assignments on confirmed session deletion;
- retain rules and assignments for temporarily disconnected servers;
- avoid deleting assignments merely because a session falls outside the current age filter.

Configuration dialog Save is one logical state replacement. Card assignment updates are smaller immediate writes.

## Loading and error handling

Each connected server request has three relevant states:

- loading;
- ready;
- unavailable;

One failing server does not block ready servers. The header shows a compact warning naming affected servers. Query retries occur on reconnect and through the polling recovery path.

The page distinguishes loading from a settled empty board. The empty board covers:

- no matching sessions under current filters;
- no connected servers;
- all connected servers unavailable.

The existing OpenCode persistence helper keeps the in-memory board usable if browser storage is unavailable. Server load failures never roll back local drag-and-drop assignments.

Unexpected render failures are contained by the existing app error boundary. Expected per-server and configuration errors are represented in the feature state and do not throw through the entire application.

## Accessibility

- The Kanban destination is a labeled button with pressed state.
- Board cells and cards have accessible names containing column, swimlane, title, server when needed, and placement mode.
- Every DnD operation has the keyboard Move equivalent.
- Status and manual-placement state are never communicated by color alone.
- Focus order follows swimlane order, then column order, then card recency.
- Dialog controls use native labels and existing OpenCode V2 components.
- Horizontal scrolling does not trap keyboard focus.
- Reduced-motion preferences disable nonessential DnD animation.

## Visual design

The plugin uses current OpenCode V2 components and tokens rather than copying their computed colors:

- deep background for application chrome;
- base/raised surfaces for lanes, cells, and cards;
- muted borders and pressed/hover tokens;
- current 13 px title-bar typography and V2 text hierarchy;
- existing icons and tooltips;
- theme-reactive light and dark rendering.

No standalone CSS reset, alternate typography system, or fixed light/dark palette is introduced.

## Testing strategy

### Static checks

- OpenCode TypeScript checks for every touched package.
- Existing formatting and linting for changed files.
- Patch applicability verification against the pinned compatible OpenCode revision.

### Focused unit tests

The pure placement resolver covers:

- first-match ordering;
- temporary column override retention;
- column invalidation on status-type change;
- retry-attempt changes without invalidation;
- permanent swimlane override;
- independent axes;
- target deletion;
- automatic placement into both Unmatched regions;
- duplicate raw IDs on different servers;
- missing project placement.

Config-normalization tests cover defaults, valid manual-only round trips, partial recovery, version normalization, and invalid target cleanup.

### Integration and UI tests

Pure loaders/resolvers and a browser E2E backed by a fake OpenCode server cover:

- server-qualified identities used by aggregation;
- session pagination, age filtering, and child-session filtering;
- status changes and retry-status retention;
- initial project swimlane seeding;
- ordered first-match rules and atomic configuration Save;
- malformed local-state recovery;
- opening the correct server-qualified native session tab.

### End-to-end tests

Browser E2E tests exercise the actual OpenCode app route and UI:

1. Open Kanban through the real app route with its pinned title-bar item visible.
2. Configure columns and swimlanes.
3. Move a card between cells with pointer DnD.
4. Perform the equivalent keyboard move.
5. Emit a status change and verify only the column override resets.
6. Verify the manual swimlane remains.
7. Return each axis to automatic.
8. Verify Unmatched behavior in the focused placement tests.
9. Click a card and verify the server-qualified native session tab and route.

Visual verification captures wide and narrow viewports in light and dark themes. The same shared application route and title-bar destination are bundled into OpenCode web and desktop builds.

## Acceptance criteria

The feature is complete when all of the following are demonstrated in the current patched OpenCode app:

1. A pinned Kanban destination exists in the V2 desktop/web title bar and opens `/kanban`.
2. The board shows sessions from every connected server subject to configured age and subagent filters, with root sessions as the default.
3. Cards are grouped by ordered automatic status rules and ordered automatic project rules.
4. Manual-only columns and swimlanes work.
5. First matching target wins for each axis.
6. Sessions without a matching placement appear in system Unmatched regions.
7. Pointer and keyboard moves can change either or both axes.
8. A manual column persists until the status type changes and then returns to automatic placement.
9. A manual swimlane survives status changes until explicitly returned to automatic placement.
10. Card selection opens the correct native session on the correct server.
11. Configuration and assignments survive application reload locally without server writes.
12. Failure of one server leaves other servers usable and visibly reports partial data.
13. The board matches current OpenCode V2 visual conventions in light, dark, wide, and narrow layouts.
14. Feature-scoped static, unit, E2E, semantic-accessibility, and visual checks described above pass; any unrelated upstream/environment failure is documented.

## Development and release workflow

Continued development runs inside a complete checkout of the pinned OpenCode monorepo. The distribution repository owns a manifest of touched paths, a browseable source snapshot, and a generated patch. Tooling must bootstrap the compatible checkout, run focused/full verification, export through a temporary Git index without staging the developer's work, update the patch checksum, and verify clean applicability in a temporary baseline worktree. The patch and source snapshot must be produced from the same working files.

## Implementation risks

### Upstream client churn

The OpenCode app is evolving. Limit the patch to a static registry and three core integration points, keep Kanban in one vertical slice, pin a compatible upstream revision, and include an automated patch applicability check.

### Cross-server API differences

Connected servers may expose different protocol versions. Consume the app's existing compatibility layer and normalized server contexts rather than calling version-specific endpoints directly from UI components.

### Large session sets

Default to 30 days, exclude subagents, memoize normalization and placement, and render scrollable board regions. If measurement shows a need, introduce list virtualization inside cells without changing placement semantics.

### Drag-and-drop in a two-dimensional scroll area

Use the already adopted DnD library, explicit droppable cell identities, activation thresholds, auto-scroll boundaries, and E2E coverage for horizontal and vertical movement. Maintain the keyboard Move workflow as a complete alternative.

### Missed status transitions while the client is closed

OpenCode does not expose durable status transition history. Compare `statusAtMove` with the first current status after reconnect and document that an unobserved transition back to the same type cannot invalidate the override.
