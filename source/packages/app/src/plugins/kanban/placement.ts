import { UNMATCHED_COLUMN_ID, UNMATCHED_SWIMLANE_ID, type KanbanConfig, type KanbanSession } from "./types"

export type KanbanPlacement = {
  columnId: string
  swimlaneId: string
  manualColumn: boolean
  manualSwimlane: boolean
}

export function placeKanbanSession(config: KanbanConfig, item: KanbanSession): KanbanPlacement {
  const assignment = config.assignments[item.key]
  const manualColumn =
    assignment?.column?.statusAtMove === item.status &&
    config.columns.some((column) => column.id === assignment.column?.columnId)
      ? assignment.column
      : undefined
  const automaticColumn = config.columns.find((column) => column.rules.some((rule) => rule.status === item.status))
  const manualSwimlane = config.swimlanes.some((swimlane) => swimlane.id === assignment?.swimlane?.swimlaneId)
    ? assignment?.swimlane
    : undefined
  const automaticSwimlane = config.swimlanes.find((swimlane) =>
    swimlane.rules.some((rule) => rule.projectKey === item.project?.key),
  )

  return {
    columnId: manualColumn?.columnId ?? automaticColumn?.id ?? UNMATCHED_COLUMN_ID,
    swimlaneId: manualSwimlane?.swimlaneId ?? automaticSwimlane?.id ?? UNMATCHED_SWIMLANE_ID,
    manualColumn: !!manualColumn,
    manualSwimlane: !!manualSwimlane,
  }
}

export function moveKanbanSession(
  config: KanbanConfig,
  item: KanbanSession,
  destination: { columnId?: string; swimlaneId?: string },
) {
  const current = config.assignments[item.key] ?? {}
  const column = destination.columnId ? { columnId: destination.columnId, statusAtMove: item.status } : current.column
  const swimlane = destination.swimlaneId ? { swimlaneId: destination.swimlaneId } : current.swimlane
  return { ...current, column, swimlane }
}

export function pruneExpiredColumnOverrides(config: KanbanConfig, sessions: KanbanSession[]) {
  const byKey = new Map(sessions.map((item) => [item.key, item.status]))
  return Object.fromEntries(
    Object.entries(config.assignments).flatMap(([key, assignment]) => {
      if (!assignment) return []
      const status = byKey.get(key)
      if (!assignment.column || status === undefined || assignment.column.statusAtMove === status)
        return [[key, assignment]]
      const next = { ...assignment, column: undefined }
      return next.swimlane ? [[key, next]] : []
    }),
  )
}
