import { createSimpleContext } from "@opencode-ai/ui/context"
import { useQueries } from "@tanstack/solid-query"
import { createEffect, createMemo, onCleanup, type ParentProps } from "solid-js"
import { createStore, produce, reconcile } from "solid-js/store"
import { useGlobal } from "@/context/global"
import { ServerConnection, serverName } from "@/context/server"
import { Persist, persisted } from "@/utils/persist"
import { loadKanbanSessions, sessionWithinAge } from "./data"
import { moveKanbanSession, pruneExpiredColumnOverrides } from "./placement"
import {
  emptyKanbanConfig,
  normalizeKanbanConfig,
  qualifiedKey,
  seedKanbanConfig,
  type KanbanColumn,
  type KanbanConfig,
  type KanbanProject,
  type KanbanSession,
  type KanbanSwimlane,
} from "./types"

const projectTitle = (worktree: string, name?: string) =>
  name ||
  worktree
    .replace(/[\\/]+$/, "")
    .split(/[\\/]/)
    .at(-1) ||
  worktree

export const { use: useKanban, provider: KanbanContextProvider } = createSimpleContext({
  name: "Kanban",
  gate: false,
  init: () => {
    const global = useGlobal()
    const [config, setConfig, , ready] = persisted(
      { ...Persist.global("plugin.kanban.v1"), migrate: normalizeKanbanConfig },
      createStore<KanbanConfig>(emptyKanbanConfig()),
    )

    const rows = createMemo(() =>
      global.servers.list().map((conn) => ({
        conn,
        key: ServerConnection.key(conn),
        ctx: global.ensureServerCtx(conn),
      })),
    )
    const projects = createMemo<KanbanProject[]>(() =>
      rows().flatMap(({ key, ctx }) => {
        const byKey = new Map(
          [...ctx.sync.data.project, ...ctx.projects.list()].map(
            (project) => [project.id ?? project.worktree, project] as const,
          ),
        )
        return [...byKey.values()].map((project) => ({
          key: qualifiedKey(key, project.id ?? project.worktree),
          server: key,
          id: project.id,
          worktree: project.worktree,
          title: projectTitle(project.worktree, project.name),
        }))
      }),
    )
    const projectByServerAndID = createMemo(
      () =>
        new Map(
          projects().flatMap((project) =>
            project.id ? [[qualifiedKey(project.server, project.id), project] as const] : [],
          ),
        ),
    )
    const projectByServerAndDirectory = createMemo(
      () => new Map(projects().map((project) => [qualifiedKey(project.server, project.worktree), project] as const)),
    )

    const loads = useQueries(() => ({
      queries: rows().map(({ key, ctx }) => ({
        queryKey: ["plugin", "kanban", "sessions", key, config.prefs.includeSubagents] as const,
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          loadKanbanSessions(
            (input, options) => ctx.sdk.client.v2.session.list(input, options),
            config.prefs.includeSubagents,
            signal,
          ),
        retry: false,
        staleTime: 30_000,
        refetchOnMount: true,
        refetchOnReconnect: true,
        refetchInterval: 30_000,
      })),
    }))
    const statusLoads = useQueries(() => ({
      queries: rows().map(({ key, ctx }) => ({
        queryKey: ["plugin", "kanban", "statuses", key] as const,
        queryFn: () => ctx.sdk.client.session.status().then((response) => response.data ?? {}),
        retry: false,
        staleTime: 5_000,
        refetchOnMount: true,
        refetchOnReconnect: true,
        refetchInterval: 5_000,
      })),
    }))
    const [eventStatuses, setEventStatuses] = createStore<Record<string, KanbanSession["status"] | undefined>>({})

    createEffect(() => {
      const disposers = rows().map(({ key, ctx }, index) =>
        ctx.sdk.event.listen((entry) => {
          const event = entry.details
          if (event.type === "session.status") {
            const status = event.properties.status.type
            setEventStatuses(qualifiedKey(key, event.properties.sessionID), status)
          }
          if (event.type === "session.deleted") {
            setConfig(
              "assignments",
              produce((assignments) => {
                delete assignments[qualifiedKey(key, event.properties.info.id)]
              }),
            )
          }
          if (
            event.type === "session.created" ||
            event.type === "session.updated" ||
            event.type === "session.deleted" ||
            event.type === "session.next.moved"
          ) {
            void loads[index]?.refetch()
          }
        }),
      )
      onCleanup(() => disposers.forEach((dispose) => dispose()))
    })

    const sessions = createMemo<KanbanSession[]>(() =>
      rows().flatMap(({ conn, key, ctx }, index) =>
        (loads[index]?.data ?? []).flatMap((session) => {
          if (!sessionWithinAge(session, config.prefs.ageDays)) return []
          const project =
            (session.projectID && projectByServerAndID().get(qualifiedKey(key, session.projectID))) ||
            projectByServerAndDirectory().get(qualifiedKey(key, session.directory))
          const eventStatus = eventStatuses[qualifiedKey(key, session.id)]
          const queriedStatus = statusLoads[index]?.data?.[session.id]?.type
          const syncedStatus = ctx.sync.session.data.session_status[session.id]?.type
          const rawStatus = eventStatus ?? queriedStatus ?? syncedStatus
          const status = rawStatus === "busy" || rawStatus === "retry" ? rawStatus : "idle"
          return [
            {
              key: qualifiedKey(key, session.id),
              server: key,
              serverName: serverName(conn),
              session,
              status,
              project,
            },
          ]
        }),
      ),
    )
    const settled = createMemo(
      () =>
        loads.length === rows().length &&
        loads.every((load) => !load.isPending) &&
        rows().every(({ ctx }) => ctx.sync.ready),
    )
    const errors = createMemo(() =>
      rows().flatMap((row, index) => {
        const error = loads[index]?.error ?? statusLoads[index]?.error
        return error ? [{ server: row.key, name: serverName(row.conn), error }] : []
      }),
    )

    createEffect(() => {
      if (!ready() || config.initialized || !settled()) return
      setConfig(reconcile(seedKanbanConfig(projects())))
    })

    createEffect(() => {
      if (!ready() || !config.initialized || !settled()) return
      const next = pruneExpiredColumnOverrides(config, sessions())
      if (JSON.stringify(next) === JSON.stringify(config.assignments)) return
      setConfig("assignments", reconcile(next))
    })

    const removeAssignmentPart = (key: string, part: "column" | "swimlane") => {
      setConfig(
        "assignments",
        produce((assignments) => {
          const assignment = assignments[key]
          if (!assignment) return
          delete assignment[part]
          if (!assignment.column && !assignment.swimlane) delete assignments[key]
        }),
      )
    }

    return {
      config,
      ready,
      sessions,
      projects,
      settled,
      errors,
      actions: {
        move(item: KanbanSession, destination: { columnId?: string; swimlaneId?: string }) {
          setConfig("assignments", item.key, moveKanbanSession(config, item, destination))
        },
        resetColumn(key: string) {
          removeAssignmentPart(key, "column")
        },
        resetSwimlane(key: string) {
          removeAssignmentPart(key, "swimlane")
        },
        setColumns(columns: KanbanColumn[]) {
          setConfig("columns", reconcile(columns))
          const ids = new Set(columns.map((column) => column.id))
          setConfig(
            "assignments",
            produce((assignments) => {
              for (const [key, assignment] of Object.entries(assignments)) {
                if (!assignment?.column || ids.has(assignment.column.columnId)) continue
                delete assignment.column
                if (!assignment.swimlane) delete assignments[key]
              }
            }),
          )
        },
        setSwimlanes(swimlanes: KanbanSwimlane[]) {
          setConfig("swimlanes", reconcile(swimlanes))
          const ids = new Set(swimlanes.map((swimlane) => swimlane.id))
          setConfig(
            "assignments",
            produce((assignments) => {
              for (const [key, assignment] of Object.entries(assignments)) {
                if (!assignment?.swimlane || ids.has(assignment.swimlane.swimlaneId)) continue
                delete assignment.swimlane
                if (!assignment.column) delete assignments[key]
              }
            }),
          )
        },
        setAgeDays(ageDays: KanbanConfig["prefs"]["ageDays"]) {
          setConfig("prefs", "ageDays", ageDays)
        },
        setIncludeSubagents(include: boolean) {
          setConfig("prefs", "includeSubagents", include)
        },
      },
    }
  },
})

export function KanbanProvider(props: ParentProps) {
  return <KanbanContextProvider>{props.children}</KanbanContextProvider>
}
