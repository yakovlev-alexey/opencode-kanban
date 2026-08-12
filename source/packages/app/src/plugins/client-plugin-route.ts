export const KANBAN_ROUTE = "/kanban"

const routes = [{ path: KANBAN_ROUTE, pluginId: "kanban" }] as const

export function matchClientPluginRoute(pathname: string) {
  return routes.find((route) => route.path === pathname)?.pluginId
}
