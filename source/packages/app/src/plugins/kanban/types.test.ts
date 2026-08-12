import { describe, expect, test } from "bun:test"
import { emptyKanbanConfig, normalizeKanbanConfig } from "./types"

describe("Kanban config normalization", () => {
  test("falls back to safe defaults for an invalid root", () => {
    expect(normalizeKanbanConfig("invalid")).toEqual(emptyKanbanConfig())
  })

  test("keeps valid manual-only targets and preferences", () => {
    expect(
      normalizeKanbanConfig({
        version: 0,
        initialized: true,
        columns: [{ id: "manual-column", title: "Manual", rules: [] }],
        swimlanes: [{ id: "manual-lane", title: "Manual lane", rules: [] }],
        assignments: {
          session: {
            column: { columnId: "manual-column", statusAtMove: "retry" },
            swimlane: { swimlaneId: "manual-lane" },
          },
        },
        prefs: { ageDays: null, includeSubagents: true },
      }),
    ).toEqual({
      version: 1,
      initialized: true,
      columns: [{ id: "manual-column", title: "Manual", rules: [] }],
      swimlanes: [{ id: "manual-lane", title: "Manual lane", rules: [] }],
      assignments: {
        session: {
          column: { columnId: "manual-column", statusAtMove: "retry" },
          swimlane: { swimlaneId: "manual-lane" },
        },
      },
      prefs: { ageDays: null, includeSubagents: true },
    })
  })

  test("recovers valid fields and drops invalid targets and assignments", () => {
    expect(
      normalizeKanbanConfig({
        initialized: true,
        columns: [
          { id: "doing", title: "Doing", rules: [{ status: "busy" }, { status: "unknown" }] },
          { id: "doing", title: "Duplicate", rules: [] },
          { id: "system:unmatched-column", title: "Reserved", rules: [] },
          null,
        ],
        swimlanes: [{ id: "project", title: "Project", rules: [{ projectKey: "server\0project" }, {}] }],
        assignments: {
          valid: {
            column: { columnId: "doing", statusAtMove: "busy" },
            swimlane: { swimlaneId: "missing" },
          },
          invalid: { column: { columnId: "missing", statusAtMove: "idle" } },
        },
        prefs: { ageDays: 7, includeSubagents: "yes" },
      }),
    ).toEqual({
      version: 1,
      initialized: true,
      columns: [{ id: "doing", title: "Doing", rules: [{ status: "busy" }] }],
      swimlanes: [{ id: "project", title: "Project", rules: [{ projectKey: "server\0project" }] }],
      assignments: { valid: { column: { columnId: "doing", statusAtMove: "busy" }, swimlane: undefined } },
      prefs: { ageDays: 30, includeSubagents: false },
    })
  })
})
