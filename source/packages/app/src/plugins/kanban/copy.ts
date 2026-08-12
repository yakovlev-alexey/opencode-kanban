import { useLanguage } from "@/context/language"

const english = {
  "kanban.title": "Kanban",
  "kanban.command.open": "Open Kanban",
  "kanban.loading": "Loading sessions…",
  "kanban.sessionCount": "{{count}} sessions",
  "kanban.partialFailure": "Some servers could not be loaded: {{servers}}",
  "kanban.empty.title": "No sessions to show",
  "kanban.empty.description": "Try a wider time range or connect an OpenCode server with sessions.",
  "kanban.unmatchedColumn": "Unmatched column",
  "kanban.unmatchedSwimlane": "Unmatched swimlane",
  "kanban.unmatchedProject": "Unmatched project",
  "kanban.swimlanesAndColumns": "Swimlanes / columns",
  "kanban.column": "Column",
  "kanban.swimlane": "Swimlane",
  "kanban.auto": "Automatic",
  "kanban.override.column": "column override until status change",
  "kanban.override.swimlane": "persistent swimlane override",
  "kanban.card.open": "Open session {{title}} on {{server}}",
  "kanban.card.move": "Move session",
  "kanban.cell": "Column {{column}}, swimlane {{swimlane}}",
  "kanban.status.busy": "Busy",
  "kanban.status.retry": "Retry",
  "kanban.status.idle": "Idle",
  "kanban.config.title": "Configure Kanban",
  "kanban.config.description":
    "Ordered rules use the first matching column or swimlane. Cards can still be moved manually.",
  "kanban.config.columns": "Columns",
  "kanban.config.swimlanes": "Swimlanes",
  "kanban.config.sessions": "Sessions",
  "kanban.config.firstMatch": "Drag to set priority. The first matching status rule wins.",
  "kanban.config.laneOverride":
    "Project rules are automatic; a manual swimlane move persists until returned to Automatic.",
  "kanban.config.addColumn": "Add column",
  "kanban.config.addSwimlane": "Add swimlane",
  "kanban.config.newColumn": "New column",
  "kanban.config.newSwimlane": "New swimlane",
  "kanban.config.columnName": "Column name",
  "kanban.config.swimlaneName": "Swimlane name",
  "kanban.config.statusRules": "Automatic status rules",
  "kanban.config.projectRules": "Automatic project rules",
  "kanban.config.manualOnly": "Manual only — no automatic rule",
  "kanban.config.moveUp": "Move up",
  "kanban.config.moveDown": "Move down",
  "kanban.config.remove": "Remove",
  "kanban.config.age": "Updated within",
  "kanban.config.days": "{{count}} days",
  "kanban.config.allTime": "All time",
  "kanban.config.includeSubagents": "Include child/subagent sessions",
} as const

type KanbanCopyKey = keyof typeof english

const russian: Record<KanbanCopyKey, string> = {
  "kanban.title": "Kanban",
  "kanban.command.open": "Открыть Kanban",
  "kanban.loading": "Загружаем сессии…",
  "kanban.sessionCount": "Сессий: {{count}}",
  "kanban.partialFailure": "Не удалось загрузить некоторые серверы: {{servers}}",
  "kanban.empty.title": "Нет сессий для отображения",
  "kanban.empty.description": "Выберите больший период или подключите сервер OpenCode с сессиями.",
  "kanban.unmatchedColumn": "Без подходящей колонки",
  "kanban.unmatchedSwimlane": "Без подходящего свимлейна",
  "kanban.unmatchedProject": "Проект не определён",
  "kanban.swimlanesAndColumns": "Свимлейны / колонки",
  "kanban.column": "Колонка",
  "kanban.swimlane": "Свимлейн",
  "kanban.auto": "Автоматически",
  "kanban.override.column": "колонка до смены статуса",
  "kanban.override.swimlane": "постоянный свимлейн",
  "kanban.card.open": "Открыть сессию {{title}} на сервере {{server}}",
  "kanban.card.move": "Переместить сессию",
  "kanban.cell": "Колонка {{column}}, свимлейн {{swimlane}}",
  "kanban.status.busy": "В работе",
  "kanban.status.retry": "Повтор",
  "kanban.status.idle": "Готово",
  "kanban.config.title": "Настроить Kanban",
  "kanban.config.description":
    "Правила применяются по порядку: используется первая подходящая колонка или свимлейн. Карточки можно перемещать вручную.",
  "kanban.config.columns": "Колонки",
  "kanban.config.swimlanes": "Свимлейны",
  "kanban.config.sessions": "Сессии",
  "kanban.config.firstMatch": "Перетаскивайте для изменения приоритета. Срабатывает первое правило статуса.",
  "kanban.config.laneOverride":
    "Правила проектов работают автоматически; ручной перенос в свимлейн сохраняется до возврата в автоматический режим.",
  "kanban.config.addColumn": "Добавить колонку",
  "kanban.config.addSwimlane": "Добавить свимлейн",
  "kanban.config.newColumn": "Новая колонка",
  "kanban.config.newSwimlane": "Новый свимлейн",
  "kanban.config.columnName": "Название колонки",
  "kanban.config.swimlaneName": "Название свимлейна",
  "kanban.config.statusRules": "Автоматические правила статуса",
  "kanban.config.projectRules": "Автоматические правила проекта",
  "kanban.config.manualOnly": "Только вручную — автоматических правил нет",
  "kanban.config.moveUp": "Переместить выше",
  "kanban.config.moveDown": "Переместить ниже",
  "kanban.config.remove": "Удалить",
  "kanban.config.age": "Обновлены за",
  "kanban.config.days": "{{count}} дней",
  "kanban.config.allTime": "Всё время",
  "kanban.config.includeSubagents": "Показывать дочерние сессии и субагентов",
}

export function useKanbanCopy() {
  const language = useLanguage()
  return (key: KanbanCopyKey, params?: Record<string, string | number>) => {
    const dictionary = language.locale() === "ru" ? russian : english
    return Object.entries(params ?? {}).reduce(
      (value, [name, replacement]) => value.replaceAll(`{{${name}}}`, String(replacement)),
      dictionary[key],
    )
  }
}
