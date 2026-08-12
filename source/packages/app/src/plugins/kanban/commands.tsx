import { useNavigate } from "@solidjs/router"
import { useCommand } from "@/context/command"
import { useLanguage } from "@/context/language"
import { useSettings } from "@/context/settings"
import { useKanbanCopy } from "./copy"

export function KanbanCommands() {
  const command = useCommand()
  const language = useLanguage()
  const copy = useKanbanCopy()
  const settings = useSettings()
  const navigate = useNavigate()

  command.register("plugin-kanban", () => {
    if (!settings.general.newLayoutDesigns()) return []
    return [
      {
        id: "kanban.open",
        title: copy("kanban.command.open"),
        category: language.t("command.category.view"),
        onSelect: () => navigate("/kanban"),
      },
    ]
  })

  return null
}
