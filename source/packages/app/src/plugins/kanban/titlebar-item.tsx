import { useLocation, useNavigate } from "@solidjs/router"
import { Icon as IconV2 } from "@opencode-ai/ui/v2/icon"
import { IconButtonV2 } from "@opencode-ai/ui/v2/icon-button-v2"
import { TooltipV2 } from "@opencode-ai/ui/v2/tooltip-v2"
import { useKanbanCopy } from "./copy"

export function KanbanTitlebarItem() {
  const copy = useKanbanCopy()
  const location = useLocation()
  const navigate = useNavigate()
  const active = () => location.pathname === "/kanban"

  return (
    <TooltipV2 placement="bottom" value={copy("kanban.title")} class="shrink-0">
      <IconButtonV2
        type="button"
        variant="ghost-muted"
        size="large"
        class="!w-9 shrink-0"
        icon={<IconV2 name="status" />}
        state={active() ? "pressed" : undefined}
        onClick={() => navigate("/kanban")}
        aria-label={copy("kanban.title")}
        aria-pressed={active()}
      />
    </TooltipV2>
  )
}
