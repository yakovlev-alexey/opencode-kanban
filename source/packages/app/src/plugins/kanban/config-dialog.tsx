import { Button } from "@opencode-ai/ui/button"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { Dialog } from "@opencode-ai/ui/dialog"
import { Switch } from "@opencode-ai/ui/switch"
import { For, Show } from "solid-js"
import { createStore, produce } from "solid-js/store"
import { useLanguage } from "@/context/language"
import { uuid } from "@/utils/uuid"
import { useKanbanCopy } from "./copy"
import { useKanban } from "./context"
import type { KanbanColumn, KanbanStatus, KanbanSwimlane } from "./types"

function reorder<T>(items: T[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = items.slice()
  const [item] = next.splice(from, 1)
  if (item !== undefined) next.splice(to, 0, item)
  return next
}

function OrderButtons(props: { index: number; length: number; onMove: (to: number) => void }) {
  const copy = useKanbanCopy()
  return (
    <div class="flex shrink-0 gap-1">
      <button
        type="button"
        class="h-7 w-7 rounded hover:bg-v2-overlay-simple-overlay-hover disabled:opacity-30"
        disabled={props.index === 0}
        onClick={() => props.onMove(props.index - 1)}
        aria-label={copy("kanban.config.moveUp")}
      >
        ↑
      </button>
      <button
        type="button"
        class="h-7 w-7 rounded hover:bg-v2-overlay-simple-overlay-hover disabled:opacity-30"
        disabled={props.index === props.length - 1}
        onClick={() => props.onMove(props.index + 1)}
        aria-label={copy("kanban.config.moveDown")}
      >
        ↓
      </button>
    </div>
  )
}

export function KanbanConfigDialog() {
  const kanban = useKanban()
  const dialog = useDialog()
  const language = useLanguage()
  const copy = useKanbanCopy()
  const [draft, setDraft] = createStore({
    columns: kanban.config.columns.map((column) => ({ ...column, rules: column.rules.map((rule) => ({ ...rule })) })),
    swimlanes: kanban.config.swimlanes.map((swimlane) => ({
      ...swimlane,
      rules: swimlane.rules.map((rule) => ({ ...rule })),
    })),
    prefs: { ...kanban.config.prefs },
  })
  let draggedColumn = -1
  let draggedSwimlane = -1

  const moveColumn = (from: number, to: number) => setDraft("columns", reorder(draft.columns, from, to))
  const moveSwimlane = (from: number, to: number) => setDraft("swimlanes", reorder(draft.swimlanes, from, to))

  const toggleStatus = (index: number, status: KanbanStatus, checked: boolean) => {
    setDraft(
      "columns",
      index,
      "rules",
      produce((rules) => {
        const current = rules.findIndex((rule) => rule.status === status)
        if (checked && current === -1) rules.push({ status })
        if (!checked && current !== -1) rules.splice(current, 1)
      }),
    )
  }

  const toggleProject = (index: number, projectKey: string, checked: boolean) => {
    setDraft(
      "swimlanes",
      index,
      "rules",
      produce((rules) => {
        const current = rules.findIndex((rule) => rule.projectKey === projectKey)
        if (checked && current === -1) rules.push({ projectKey })
        if (!checked && current !== -1) rules.splice(current, 1)
      }),
    )
  }

  const save = () => {
    kanban.actions.setColumns(draft.columns as KanbanColumn[])
    kanban.actions.setSwimlanes(draft.swimlanes as KanbanSwimlane[])
    kanban.actions.setAgeDays(draft.prefs.ageDays)
    kanban.actions.setIncludeSubagents(draft.prefs.includeSubagents)
    dialog.close()
  }

  return (
    <Dialog title={copy("kanban.config.title")} description={copy("kanban.config.description")} size="x-large">
      <div class="flex max-h-[72vh] flex-col gap-6 overflow-y-auto px-6 pb-5 text-v2-text-text-base">
        <section class="flex flex-col gap-3" aria-labelledby="kanban-columns-heading">
          <div class="flex items-center justify-between gap-4">
            <div>
              <h2 id="kanban-columns-heading" class="text-14-medium">
                {copy("kanban.config.columns")}
              </h2>
              <p class="text-12-regular text-v2-text-text-muted">{copy("kanban.config.firstMatch")}</p>
            </div>
            <Button
              size="small"
              variant="secondary"
              onClick={() =>
                setDraft("columns", draft.columns.length, {
                  id: `column:${uuid()}`,
                  title: copy("kanban.config.newColumn"),
                  rules: [],
                })
              }
            >
              {copy("kanban.config.addColumn")}
            </Button>
          </div>
          <div class="flex flex-col gap-2">
            <For each={draft.columns}>
              {(column, index) => (
                <div
                  draggable
                  onDragStart={() => (draggedColumn = index())}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => moveColumn(draggedColumn, index())}
                  class="rounded-lg border border-v2-border-border-muted bg-v2-background-bg-layer-01 p-3"
                >
                  <div class="flex items-center gap-2">
                    <span aria-hidden="true" class="cursor-grab text-v2-text-text-faint">
                      ⋮⋮
                    </span>
                    <input
                      class="min-w-0 flex-1 rounded border border-v2-border-border-muted bg-v2-background-bg-base px-2 py-1.5 text-13-regular outline-none focus:border-v2-border-border-strong"
                      value={column.title}
                      onInput={(event) => setDraft("columns", index(), "title", event.currentTarget.value)}
                      aria-label={copy("kanban.config.columnName")}
                    />
                    <OrderButtons
                      index={index()}
                      length={draft.columns.length}
                      onMove={(to) => moveColumn(index(), to)}
                    />
                    <button
                      type="button"
                      class="rounded px-2 py-1 text-12-regular text-v2-state-fg-danger hover:bg-v2-overlay-simple-overlay-hover"
                      onClick={() => setDraft("columns", (items) => items.filter((item) => item.id !== column.id))}
                    >
                      {copy("kanban.config.remove")}
                    </button>
                  </div>
                  <fieldset class="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    <legend class="mb-1 text-12-regular text-v2-text-text-muted">
                      {copy("kanban.config.statusRules")}
                    </legend>
                    <For each={["busy", "retry", "idle"] as const}>
                      {(status) => (
                        <label class="flex items-center gap-2 text-12-regular">
                          <input
                            type="checkbox"
                            checked={column.rules.some((rule) => rule.status === status)}
                            onChange={(event) => toggleStatus(index(), status, event.currentTarget.checked)}
                          />
                          {copy(`kanban.status.${status}`)}
                        </label>
                      )}
                    </For>
                  </fieldset>
                  <Show when={column.rules.length === 0}>
                    <p class="mt-2 text-12-regular text-v2-text-text-faint">{copy("kanban.config.manualOnly")}</p>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </section>

        <section
          class="flex flex-col gap-3 border-t border-v2-border-border-muted pt-5"
          aria-labelledby="kanban-lanes-heading"
        >
          <div class="flex items-center justify-between gap-4">
            <div>
              <h2 id="kanban-lanes-heading" class="text-14-medium">
                {copy("kanban.config.swimlanes")}
              </h2>
              <p class="text-12-regular text-v2-text-text-muted">{copy("kanban.config.laneOverride")}</p>
            </div>
            <Button
              size="small"
              variant="secondary"
              onClick={() =>
                setDraft("swimlanes", draft.swimlanes.length, {
                  id: `swimlane:${uuid()}`,
                  title: copy("kanban.config.newSwimlane"),
                  rules: [],
                })
              }
            >
              {copy("kanban.config.addSwimlane")}
            </Button>
          </div>
          <div class="flex flex-col gap-2">
            <For each={draft.swimlanes}>
              {(swimlane, index) => (
                <div
                  draggable
                  onDragStart={() => (draggedSwimlane = index())}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => moveSwimlane(draggedSwimlane, index())}
                  class="rounded-lg border border-v2-border-border-muted bg-v2-background-bg-layer-01 p-3"
                >
                  <div class="flex items-center gap-2">
                    <span aria-hidden="true" class="cursor-grab text-v2-text-text-faint">
                      ⋮⋮
                    </span>
                    <input
                      class="min-w-0 flex-1 rounded border border-v2-border-border-muted bg-v2-background-bg-base px-2 py-1.5 text-13-regular outline-none focus:border-v2-border-border-strong"
                      value={swimlane.title}
                      onInput={(event) => setDraft("swimlanes", index(), "title", event.currentTarget.value)}
                      aria-label={copy("kanban.config.swimlaneName")}
                    />
                    <OrderButtons
                      index={index()}
                      length={draft.swimlanes.length}
                      onMove={(to) => moveSwimlane(index(), to)}
                    />
                    <button
                      type="button"
                      class="rounded px-2 py-1 text-12-regular text-v2-state-fg-danger hover:bg-v2-overlay-simple-overlay-hover"
                      onClick={() => setDraft("swimlanes", (items) => items.filter((item) => item.id !== swimlane.id))}
                    >
                      {copy("kanban.config.remove")}
                    </button>
                  </div>
                  <fieldset class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <legend class="mb-1 text-12-regular text-v2-text-text-muted">
                      {copy("kanban.config.projectRules")}
                    </legend>
                    <For each={kanban.projects()}>
                      {(project) => (
                        <label class="flex min-w-0 items-center gap-2 text-12-regular">
                          <input
                            type="checkbox"
                            checked={swimlane.rules.some((rule) => rule.projectKey === project.key)}
                            onChange={(event) => toggleProject(index(), project.key, event.currentTarget.checked)}
                          />
                          <span class="truncate">{project.title}</span>
                        </label>
                      )}
                    </For>
                  </fieldset>
                  <Show when={swimlane.rules.length === 0}>
                    <p class="mt-2 text-12-regular text-v2-text-text-faint">{copy("kanban.config.manualOnly")}</p>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </section>

        <section class="flex flex-col gap-3 border-t border-v2-border-border-muted pt-5">
          <h2 class="text-14-medium">{copy("kanban.config.sessions")}</h2>
          <label class="flex items-center justify-between gap-4 text-13-regular">
            {copy("kanban.config.age")}
            <select
              class="rounded border border-v2-border-border-muted bg-v2-background-bg-base px-2 py-1.5"
              value={draft.prefs.ageDays ?? "all"}
              onChange={(event) => {
                const value = event.currentTarget.value
                const ageDays = value === "30" ? 30 : value === "90" ? 90 : value === "180" ? 180 : null
                setDraft("prefs", "ageDays", ageDays)
              }}
            >
              <option value="30">{copy("kanban.config.days", { count: 30 })}</option>
              <option value="90">{copy("kanban.config.days", { count: 90 })}</option>
              <option value="180">{copy("kanban.config.days", { count: 180 })}</option>
              <option value="all">{copy("kanban.config.allTime")}</option>
            </select>
          </label>
          <label class="flex items-center justify-between gap-4 text-13-regular">
            {copy("kanban.config.includeSubagents")}
            <Switch
              checked={draft.prefs.includeSubagents}
              onChange={(checked) => setDraft("prefs", "includeSubagents", checked)}
            />
          </label>
        </section>

        <div class="flex justify-end gap-2 border-t border-v2-border-border-muted pt-4">
          <Button variant="ghost" size="large" onClick={() => dialog.close()}>
            {language.t("common.cancel")}
          </Button>
          <Button variant="primary" size="large" onClick={save}>
            {language.t("common.save")}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
