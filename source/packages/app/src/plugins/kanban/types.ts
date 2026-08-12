import type { Session } from "@opencode-ai/sdk/v2/client"
import type { ServerConnection } from "@/context/server"

export type KanbanStatus = "busy" | "retry" | "idle"

export type KanbanColumn = {
  id: string
  title: string
  rules: Array<{ status: KanbanStatus }>
}

export type KanbanSwimlane = {
  id: string
  title: string
  rules: Array<{ projectKey: string }>
}

export type KanbanAssignment = {
  column?: {
    columnId: string
    statusAtMove: KanbanStatus
  }
  swimlane?: {
    swimlaneId: string
  }
}

export type KanbanConfig = {
  version: 1
  initialized: boolean
  columns: KanbanColumn[]
  swimlanes: KanbanSwimlane[]
  assignments: Record<string, KanbanAssignment | undefined>
  prefs: {
    ageDays: 30 | 90 | 180 | null
    includeSubagents: boolean
  }
}

export type KanbanProject = {
  key: string
  server: ServerConnection.Key
  id?: string
  worktree: string
  title: string
}

export type KanbanSession = {
  key: string
  server: ServerConnection.Key
  serverName: string
  session: Session
  status: KanbanStatus
  project?: KanbanProject
}

export const UNMATCHED_COLUMN_ID = "system:unmatched-column"
export const UNMATCHED_SWIMLANE_ID = "system:unmatched-swimlane"

export const qualifiedKey = (server: ServerConnection.Key, id: string) => `${server}\0${id}`

export const emptyKanbanConfig = (): KanbanConfig => ({
  version: 1,
  initialized: false,
  columns: [],
  swimlanes: [],
  assignments: {},
  prefs: {
    ageDays: 30,
    includeSubagents: false,
  },
})

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : undefined)
const status = (value: unknown): value is KanbanStatus => value === "busy" || value === "retry" || value === "idle"
const configuredAge = (value: unknown): value is KanbanConfig["prefs"]["ageDays"] =>
  value === 30 || value === 90 || value === 180 || value === null

export function normalizeKanbanConfig(value: unknown): KanbanConfig {
  const defaults = emptyKanbanConfig()
  if (!record(value)) return defaults

  const seenColumns = new Set<string>()
  const columns = (Array.isArray(value.columns) ? value.columns : []).flatMap<KanbanColumn>((entry) => {
    if (!record(entry)) return []
    const id = text(entry.id)
    const title = text(entry.title)
    if (!id || !title || id.startsWith("system:") || seenColumns.has(id)) return []
    seenColumns.add(id)
    const rules = (Array.isArray(entry.rules) ? entry.rules : []).flatMap<KanbanColumn["rules"][number]>((rule) => {
      if (!record(rule) || !status(rule.status)) return []
      return [{ status: rule.status }]
    })
    return [{ id, title, rules }]
  })

  const seenSwimlanes = new Set<string>()
  const swimlanes = (Array.isArray(value.swimlanes) ? value.swimlanes : []).flatMap<KanbanSwimlane>((entry) => {
    if (!record(entry)) return []
    const id = text(entry.id)
    const title = text(entry.title)
    if (!id || !title || id.startsWith("system:") || seenSwimlanes.has(id)) return []
    seenSwimlanes.add(id)
    const rules = (Array.isArray(entry.rules) ? entry.rules : []).flatMap<KanbanSwimlane["rules"][number]>((rule) => {
      if (!record(rule)) return []
      const projectKey = text(rule.projectKey)
      return projectKey ? [{ projectKey }] : []
    })
    return [{ id, title, rules }]
  })

  const assignments: KanbanConfig["assignments"] = {}
  if (record(value.assignments)) {
    for (const [key, entry] of Object.entries(value.assignments)) {
      if (!record(entry)) continue
      const column = record(entry.column)
        ? {
            columnId: text(entry.column.columnId),
            statusAtMove: status(entry.column.statusAtMove) ? entry.column.statusAtMove : undefined,
          }
        : undefined
      const swimlane = record(entry.swimlane) ? { swimlaneId: text(entry.swimlane.swimlaneId) } : undefined
      const validColumn =
        column?.columnId && column.statusAtMove && seenColumns.has(column.columnId)
          ? { columnId: column.columnId, statusAtMove: column.statusAtMove }
          : undefined
      const validSwimlane =
        swimlane?.swimlaneId && seenSwimlanes.has(swimlane.swimlaneId) ? { swimlaneId: swimlane.swimlaneId } : undefined
      if (validColumn || validSwimlane) assignments[key] = { column: validColumn, swimlane: validSwimlane }
    }
  }

  const prefs = record(value.prefs) ? value.prefs : {}
  return {
    version: 1,
    initialized: typeof value.initialized === "boolean" ? value.initialized : defaults.initialized,
    columns,
    swimlanes,
    assignments,
    prefs: {
      ageDays: configuredAge(prefs.ageDays) ? prefs.ageDays : defaults.prefs.ageDays,
      includeSubagents:
        typeof prefs.includeSubagents === "boolean" ? prefs.includeSubagents : defaults.prefs.includeSubagents,
    },
  }
}

export function seedKanbanConfig(projects: KanbanProject[]): KanbanConfig {
  return {
    ...emptyKanbanConfig(),
    initialized: true,
    columns: [
      { id: "column:doing", title: "Doing", rules: [{ status: "busy" }] },
      { id: "column:retry", title: "Retry", rules: [{ status: "retry" }] },
      { id: "column:done", title: "Done", rules: [{ status: "idle" }] },
    ],
    swimlanes: projects.map((project) => ({
      id: `swimlane:${project.key}`,
      title: project.title,
      rules: [{ projectKey: project.key }],
    })),
  }
}
