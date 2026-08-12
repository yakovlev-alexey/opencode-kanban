import { describe, expect, test } from "bun:test"
import type { SessionV2Info } from "@opencode-ai/sdk/v2/client"
import { loadKanbanSessions, normalizeKanbanSession, sessionWithinAge } from "./data"

const raw = (id: string, parentID?: string): SessionV2Info => ({
  id,
  projectID: "project",
  parentID,
  title: id,
  location: { directory: "/repo" },
  subpath: "",
  cost: 0,
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  agent: "build",
  model: { id: "model", providerID: "provider" },
  time: { created: 100, updated: 200 },
})

describe("Kanban session loading", () => {
  test("excludes child sessions unless requested", () => {
    expect(normalizeKanbanSession(raw("child", "parent"), false)).toEqual([])
    expect(normalizeKanbanSession(raw("child", "parent"), true)[0]?.id).toBe("child")
  })

  test("loads a V2 page", async () => {
    const result = await loadKanbanSessions(
      async () => ({ data: { data: [raw("root"), raw("child", "root")], cursor: {} } }),
      false,
    )
    expect(result.map((item) => item.id)).toEqual(["root"])
  })

  test("filters by update age", () => {
    const [item] = normalizeKanbanSession(raw("root"), false)
    expect(sessionWithinAge(item, null, 1_000)).toBe(true)
    expect(sessionWithinAge(item, 30, 31 * 24 * 60 * 60 * 1_000)).toBe(false)
  })
})
