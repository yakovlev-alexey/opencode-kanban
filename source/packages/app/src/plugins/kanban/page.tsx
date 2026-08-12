import { useDialog } from "@opencode-ai/ui/context/dialog"
import { Icon as IconV2 } from "@opencode-ai/ui/v2/icon"
import { IconButtonV2 } from "@opencode-ai/ui/v2/icon-button-v2"
import { createMemo, createSignal, For, Show } from "solid-js"
import { useLanguage } from "@/context/language"
import { useTabs } from "@/context/tabs"
import { KanbanConfigDialog } from "./config-dialog"
import { useKanbanCopy } from "./copy"
import { useKanban } from "./context"
import { placeKanbanSession } from "./placement"
import {
  UNMATCHED_COLUMN_ID,
  UNMATCHED_SWIMLANE_ID,
  type KanbanColumn,
  type KanbanSession,
  type KanbanSwimlane,
} from "./types"

type BoardColumn = KanbanColumn & { system?: true }
type BoardSwimlane = KanbanSwimlane & { system?: true }
let draggingSessionKey: string | undefined

function statusClass(status: KanbanSession["status"]) {
  if (status === "busy") return "bg-v2-state-fg-success"
  if (status === "retry") return "bg-v2-state-fg-warning"
  return "bg-v2-icon-icon-muted"
}

function SessionCard(props: { item: KanbanSession }) {
  const kanban = useKanban()
  const tabs = useTabs()
  const language = useLanguage()
  const copy = useKanbanCopy()
  const placement = createMemo(() => placeKanbanSession(kanban.config, props.item))
  const updated = () => props.item.session.time.updated ?? props.item.session.time.created
  const statusLabel = () =>
    copy(
      props.item.status === "busy"
        ? "kanban.status.busy"
        : props.item.status === "retry"
          ? "kanban.status.retry"
          : "kanban.status.idle",
    )

  const open = () => {
    const tab = tabs.addSessionTab({ server: props.item.server, sessionId: props.item.session.id })
    tabs.select(tab)
  }

  return (
    <article
      draggable
      tabIndex={0}
      role="button"
      class="group cursor-pointer rounded-lg border border-v2-border-border-muted bg-v2-background-bg-layer-02 p-3 text-left shadow-sm outline-none transition-colors hover:bg-v2-background-bg-layer-03 focus-visible:border-v2-border-border-strong"
      onClick={open}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return
        event.preventDefault()
        open()
      }}
      onDragStart={(event) => {
        draggingSessionKey = props.item.key
        event.dataTransfer?.setData("application/x-opencode-kanban-session", props.item.key)
        if (event.dataTransfer) event.dataTransfer.effectAllowed = "move"
      }}
      onDragEnd={() => {
        draggingSessionKey = undefined
      }}
      aria-label={copy("kanban.card.open", { title: props.item.session.title, server: props.item.serverName })}
      data-kanban-card={props.item.key}
      data-session-id={props.item.session.id}
    >
      <div class="flex items-start gap-2">
        <span class={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${statusClass(props.item.status)}`} aria-hidden="true" />
        <span class="sr-only">{statusLabel()}</span>
        <div class="min-w-0 flex-1">
          <h3 class="line-clamp-2 text-13-medium text-v2-text-text-base">{props.item.session.title}</h3>
          <p class="mt-1 truncate text-11-regular text-v2-text-text-muted">
            {props.item.project?.title ?? copy("kanban.unmatchedProject")}
          </p>
        </div>
        <details
          class="relative"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <summary
            class="list-none rounded px-1 text-v2-text-text-faint opacity-0 hover:bg-v2-overlay-simple-overlay-hover group-hover:opacity-100 focus:opacity-100"
            aria-label={copy("kanban.card.move")}
          >
            •••
          </summary>
          <div class="absolute right-0 z-30 mt-1 flex w-56 flex-col gap-2 rounded-lg border border-v2-border-border-muted bg-v2-background-bg-base p-3 shadow-lg">
            <label class="flex flex-col gap-1 text-11-regular text-v2-text-text-muted">
              {copy("kanban.column")}
              <select
                class="rounded border border-v2-border-border-muted bg-v2-background-bg-layer-01 px-2 py-1 text-12-regular text-v2-text-text-base"
                value={placement().manualColumn ? placement().columnId : "auto"}
                onChange={(event) => {
                  const value = event.currentTarget.value
                  if (value === "auto") kanban.actions.resetColumn(props.item.key)
                  else kanban.actions.move(props.item, { columnId: value })
                }}
              >
                <option value="auto">{copy("kanban.auto")}</option>
                <For each={kanban.config.columns}>{(column) => <option value={column.id}>{column.title}</option>}</For>
              </select>
            </label>
            <label class="flex flex-col gap-1 text-11-regular text-v2-text-text-muted">
              {copy("kanban.swimlane")}
              <select
                class="rounded border border-v2-border-border-muted bg-v2-background-bg-layer-01 px-2 py-1 text-12-regular text-v2-text-text-base"
                value={placement().manualSwimlane ? placement().swimlaneId : "auto"}
                onChange={(event) => {
                  const value = event.currentTarget.value
                  if (value === "auto") kanban.actions.resetSwimlane(props.item.key)
                  else kanban.actions.move(props.item, { swimlaneId: value })
                }}
              >
                <option value="auto">{copy("kanban.auto")}</option>
                <For each={kanban.config.swimlanes}>
                  {(swimlane) => <option value={swimlane.id}>{swimlane.title}</option>}
                </For>
              </select>
            </label>
          </div>
        </details>
      </div>
      <div class="mt-3 flex items-center justify-between gap-2 text-10-regular text-v2-text-text-faint">
        <span class="truncate">{props.item.serverName}</span>
        <span class="shrink-0">{new Date(updated()).toLocaleDateString(language.intl())}</span>
      </div>
      <Show when={placement().manualColumn || placement().manualSwimlane}>
        <div class="mt-2 flex flex-wrap gap-1">
          <Show when={placement().manualColumn}>
            <span class="rounded bg-v2-background-bg-layer-04 px-1.5 py-0.5 text-10-regular text-v2-text-text-muted">
              {copy("kanban.override.column")}
            </span>
          </Show>
          <Show when={placement().manualSwimlane}>
            <span class="rounded bg-v2-background-bg-layer-04 px-1.5 py-0.5 text-10-regular text-v2-text-text-muted">
              {copy("kanban.override.swimlane")}
            </span>
          </Show>
        </div>
      </Show>
    </article>
  )
}

function BoardCell(props: { column: BoardColumn; swimlane: BoardSwimlane; items: KanbanSession[] }) {
  const kanban = useKanban()
  const copy = useKanbanCopy()
  const [draggingOver, setDraggingOver] = createSignal(false)
  const acceptsColumn = () => !props.column.system
  const acceptsSwimlane = () => !props.swimlane.system
  const acceptsDrop = () => acceptsColumn() || acceptsSwimlane()

  return (
    <div
      class="min-h-36 border-r border-t border-v2-border-border-muted bg-v2-background-bg-base p-2"
      classList={{ "bg-v2-background-bg-layer-01": draggingOver() }}
      onDragEnter={(event) => {
        if (!acceptsDrop()) return
        event.preventDefault()
        setDraggingOver(true)
      }}
      onDragOver={(event) => {
        if (!acceptsDrop()) return
        event.preventDefault()
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move"
      }}
      onDragLeave={(event) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
        setDraggingOver(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDraggingOver(false)
        const key = event.dataTransfer?.getData("application/x-opencode-kanban-session") || draggingSessionKey
        const item = kanban.sessions().find((session) => session.key === key)
        if (!item) return
        kanban.actions.move(item, {
          columnId: acceptsColumn() ? props.column.id : undefined,
          swimlaneId: acceptsSwimlane() ? props.swimlane.id : undefined,
        })
      }}
      data-kanban-cell={`${props.swimlane.id}\0${props.column.id}`}
      data-column-id={props.column.id}
      data-swimlane-title={props.swimlane.title}
      role="group"
      aria-label={copy("kanban.cell", { column: props.column.title, swimlane: props.swimlane.title })}
    >
      <div class="flex flex-col gap-2">
        <For each={props.items}>{(item) => <SessionCard item={item} />}</For>
      </div>
    </div>
  )
}

export function KanbanPage() {
  const kanban = useKanban()
  const copy = useKanbanCopy()
  const dialog = useDialog()
  const columns = createMemo<BoardColumn[]>(() => [
    ...kanban.config.columns,
    { id: UNMATCHED_COLUMN_ID, title: copy("kanban.unmatchedColumn"), rules: [], system: true },
  ])
  const swimlanes = createMemo<BoardSwimlane[]>(() => [
    ...kanban.config.swimlanes,
    { id: UNMATCHED_SWIMLANE_ID, title: copy("kanban.unmatchedSwimlane"), rules: [], system: true },
  ])
  const placements = createMemo(() =>
    Map.groupBy(kanban.sessions(), (item) => {
      const placement = placeKanbanSession(kanban.config, item)
      return `${placement.swimlaneId}\0${placement.columnId}`
    }),
  )
  const countInColumn = (columnId: string) =>
    kanban.sessions().filter((item) => placeKanbanSession(kanban.config, item).columnId === columnId).length
  const gridStyle = () => ({
    "grid-template-columns": `208px repeat(${columns().length}, minmax(260px, 1fr))`,
    "min-width": `${208 + columns().length * 260}px`,
  })

  return (
    <div class="flex h-full min-h-0 w-full flex-col overflow-hidden bg-v2-background-bg-deep text-v2-text-text-base">
      <div class="flex shrink-0 items-center justify-between gap-4 px-5 py-4">
        <div>
          <h1 class="text-16-medium">{copy("kanban.title")}</h1>
          <p class="mt-0.5 text-12-regular text-v2-text-text-muted">
            {copy("kanban.sessionCount", { count: kanban.sessions().length })}
          </p>
        </div>
        <IconButtonV2
          type="button"
          size="large"
          variant="ghost-muted"
          icon={<IconV2 name="settings-gear" />}
          onClick={() => dialog.show(() => <KanbanConfigDialog />)}
          aria-label={copy("kanban.config.title")}
        />
      </div>

      <Show when={kanban.errors().length > 0}>
        <div class="mx-5 mb-3 rounded-lg border border-v2-state-border-danger bg-v2-state-bg-danger px-3 py-2 text-12-regular text-v2-state-fg-danger">
          {copy("kanban.partialFailure", {
            servers: kanban
              .errors()
              .map((item) => item.name)
              .join(", "),
          })}
        </div>
      </Show>

      <Show
        when={kanban.ready() && kanban.config.initialized && kanban.settled()}
        fallback={
          <div class="flex flex-1 items-center justify-center text-13-regular text-v2-text-text-muted">
            {copy("kanban.loading")}
          </div>
        }
      >
        <Show
          when={kanban.sessions().length > 0}
          fallback={
            <div class="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
              <p class="text-14-medium">{copy("kanban.empty.title")}</p>
              <p class="max-w-md text-12-regular text-v2-text-text-muted">{copy("kanban.empty.description")}</p>
            </div>
          }
        >
          <div class="min-h-0 flex-1 overflow-auto px-5 pb-5">
            <div class="grid overflow-hidden rounded-xl border border-v2-border-border-muted" style={gridStyle()}>
              <div class="sticky left-0 top-0 z-30 bg-v2-background-bg-layer-02 px-3 py-2 text-11-medium text-v2-text-text-muted">
                {copy("kanban.swimlanesAndColumns")}
              </div>
              <For each={columns()}>
                {(column) => (
                  <div class="sticky top-0 z-20 flex items-center justify-between gap-2 border-l border-v2-border-border-muted bg-v2-background-bg-layer-02 px-3 py-2">
                    <span class="truncate text-12-medium">{column.title}</span>
                    <span class="rounded-full bg-v2-background-bg-layer-04 px-2 py-0.5 text-10-regular text-v2-text-text-muted">
                      {countInColumn(column.id)}
                    </span>
                  </div>
                )}
              </For>
              <For each={swimlanes()}>
                {(swimlane) => (
                  <>
                    <div class="sticky left-0 z-10 border-t border-v2-border-border-muted bg-v2-background-bg-layer-02 p-3">
                      <div class="text-12-medium">{swimlane.title}</div>
                      <div class="mt-1 text-10-regular text-v2-text-text-faint">
                        {copy("kanban.sessionCount", {
                          count: kanban
                            .sessions()
                            .filter((item) => placeKanbanSession(kanban.config, item).swimlaneId === swimlane.id)
                            .length,
                        })}
                      </div>
                    </div>
                    <For each={columns()}>
                      {(column) => (
                        <BoardCell
                          column={column}
                          swimlane={swimlane}
                          items={placements().get(`${swimlane.id}\0${column.id}`) ?? []}
                        />
                      )}
                    </For>
                  </>
                )}
              </For>
            </div>
          </div>
        </Show>
      </Show>
    </div>
  )
}
