import { Route } from "@solidjs/router"
import { Dynamic } from "solid-js/web"
import type { Component, JSX, ParentProps } from "solid-js"
import { For } from "solid-js"
import { kanbanPlugin } from "./kanban"
export { matchClientPluginRoute } from "./client-plugin-route"

export type ClientPluginRoute = {
  path: string
  component: Component
}

export type ClientPluginDefinition = {
  id: string
  Provider?: Component<ParentProps>
  routes?: ClientPluginRoute[]
  TitlebarItem?: Component
  Commands?: Component
}

const clientPlugins = [kanbanPlugin] satisfies ClientPluginDefinition[]

export function ClientPluginProviders(props: ParentProps) {
  const providers = clientPlugins.flatMap((plugin) => (plugin.Provider ? [plugin.Provider] : []))

  const ProviderAt = (providerProps: { index: number }): JSX.Element => {
    const Provider = providers[providerProps.index]
    if (!Provider) return props.children
    return (
      <Dynamic component={Provider}>
        <ProviderAt index={providerProps.index + 1} />
      </Dynamic>
    )
  }

  return <ProviderAt index={0} />
}

export function ClientPluginRoutes() {
  return (
    <For each={clientPlugins.flatMap((plugin) => plugin.routes ?? [])}>
      {(route) => <Route path={route.path} component={route.component} />}
    </For>
  )
}

export function ClientPluginTitlebarItems() {
  return (
    <For each={clientPlugins.flatMap((plugin) => (plugin.TitlebarItem ? [plugin.TitlebarItem] : []))}>
      {(Item) => <Dynamic component={Item} />}
    </For>
  )
}

export function ClientPluginCommands() {
  return (
    <For each={clientPlugins.flatMap((plugin) => (plugin.Commands ? [plugin.Commands] : []))}>
      {(Commands) => <Dynamic component={Commands} />}
    </For>
  )
}
