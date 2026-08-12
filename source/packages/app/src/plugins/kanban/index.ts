import type { ClientPluginDefinition } from "../client-plugin"
import { KANBAN_ROUTE } from "../client-plugin-route"
import { KanbanCommands } from "./commands"
import { KanbanProvider } from "./context"
import { KanbanPage } from "./page"
import { KanbanTitlebarItem } from "./titlebar-item"

export const kanbanPlugin = {
  id: "kanban",
  Provider: KanbanProvider,
  routes: [{ path: KANBAN_ROUTE, component: KanbanPage }],
  TitlebarItem: KanbanTitlebarItem,
  Commands: KanbanCommands,
} satisfies ClientPluginDefinition
