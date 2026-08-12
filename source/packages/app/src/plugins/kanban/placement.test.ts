import { describe, expect, test } from "bun:test"
import type { Session } from "@opencode-ai/sdk/v2/client"
import { ServerConnection } from "@/context/server"
import { moveKanbanSession, placeKanbanSession, pruneExpiredColumnOverrides } from "./placement"
import { emptyKanbanConfig, qualifiedKey, type KanbanConfig, type KanbanSession } from "./types"

const session = (status: KanbanSession["status"] = "busy"): KanbanSession => ({
  key: "server\0session",
  server: ServerConnection.Key.make("server"),
  serverName: "Local",
  status,
  session: {
    id: "session",
    slug: "session",
    projectID: "project",
    directory: "/repo",
    title: "Test",
    version: "dev",
    time: { created: 1, updated: 1 },
  } satisfies Session,
  project: {
    key: "server\0project",
    server: ServerConnection.Key.make("server"),
    id: "project",
    worktree: "/repo",
    title: "Repo",
  },
})

const config = (): KanbanConfig => ({
  ...emptyKanbanConfig(),
  initialized: true,
  columns: [
    { id: "first", title: "First", rules: [{ status: "busy" }] },
    { id: "second", title: "Second", rules: [{ status: "busy" }] },
  ],
  swimlanes: [
    { id: "project", title: "Project", rules: [{ projectKey: "server\0project" }] },
    { id: "later", title: "Later", rules: [{ projectKey: "server\0project" }] },
  ],
})

describe("Kanban placement", () => {
  test("uses the first matching automatic rules", () => {
    expect(placeKanbanSession(config(), session())).toMatchObject({ columnId: "first", swimlaneId: "project" })
  })

  test("keeps a manual column only for the status at move", () => {
    const item = session()
    const next = config()
    next.assignments[item.key] = moveKanbanSession(next, item, { columnId: "second" })
    expect(placeKanbanSession(next, item)).toMatchObject({ columnId: "second", manualColumn: true })
    expect(placeKanbanSession(next, session("idle"))).toMatchObject({
      columnId: "system:unmatched-column",
      manualColumn: false,
    })
  })

  test("keeps a retry column override when only the retry attempt changes", () => {
    const item = session("retry")
    const next = config()
    next.assignments[item.key] = moveKanbanSession(next, item, { columnId: "second" })
    expect(placeKanbanSession(next, { ...item, status: "retry" })).toMatchObject({
      columnId: "second",
      manualColumn: true,
    })
  })

  test("keeps a manual swimlane after a status change", () => {
    const item = session()
    const next = config()
    next.assignments[item.key] = moveKanbanSession(next, item, { swimlaneId: "later" })
    expect(placeKanbanSession(next, session("idle"))).toMatchObject({ swimlaneId: "later", manualSwimlane: true })
  })

  test("prunes only an expired column override", () => {
    const next = config()
    next.assignments[session().key] = {
      column: { columnId: "second", statusAtMove: "busy" },
      swimlane: { swimlaneId: "later" },
    }
    next.assignments.other = { column: { columnId: "second", statusAtMove: "busy" } }
    expect(pruneExpiredColumnOverrides(next, [session("idle")])).toEqual({
      [session().key]: { column: undefined, swimlane: { swimlaneId: "later" } },
      other: { column: { columnId: "second", statusAtMove: "busy" } },
    })
  })

  test("places missing matches into both Unmatched regions", () => {
    expect(placeKanbanSession(config(), { ...session("idle"), project: undefined })).toEqual({
      columnId: "system:unmatched-column",
      swimlaneId: "system:unmatched-swimlane",
      manualColumn: false,
      manualSwimlane: false,
    })
  })

  test("keeps equal raw IDs on different servers distinct", () => {
    expect(qualifiedKey(ServerConnection.Key.make("first"), "same")).not.toBe(
      qualifiedKey(ServerConnection.Key.make("second"), "same"),
    )
  })
})
