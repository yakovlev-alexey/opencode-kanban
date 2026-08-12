import { describe, expect, test } from "bun:test"
import { matchClientPluginRoute } from "./client-plugin-route"

describe("client plugin registry", () => {
  test("matches the bundled Kanban route exactly", () => {
    expect(matchClientPluginRoute("/kanban")).toBe("kanban")
    expect(matchClientPluginRoute("/kanban/other")).toBeUndefined()
    expect(matchClientPluginRoute("/")).toBeUndefined()
  })
})
