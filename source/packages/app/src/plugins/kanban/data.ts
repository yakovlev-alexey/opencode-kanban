import type { Session, SessionV2Info, V2SessionListResponse } from "@opencode-ai/sdk/v2/client"

const PAGE_LIMIT = 5_000

type SessionPage = { data?: V2SessionListResponse }

export async function loadKanbanSessions(
  list: (
    input: { limit: number; order: "desc"; cursor?: string },
    options: { signal?: AbortSignal },
  ) => Promise<SessionPage>,
  includeSubagents: boolean,
  signal?: AbortSignal,
) {
  const sessions: Session[] = []
  let cursor: string | undefined

  for (;;) {
    const response = await list({ limit: PAGE_LIMIT, order: "desc", ...(cursor ? { cursor } : {}) }, { signal })
    const page = response.data
    if (!page) throw new Error("OpenCode returned an empty session page")
    sessions.push(...page.data.flatMap((item) => normalizeKanbanSession(item, includeSubagents)))
    if (page.data.length < PAGE_LIMIT || !page.cursor.next) return sessions
    cursor = page.cursor.next
  }
}

export function normalizeKanbanSession(session: SessionV2Info, includeSubagents: boolean): Session[] {
  if (typeof session.time.archived === "number") return []
  if (!includeSubagents && session.parentID) return []
  return [
    {
      id: session.id,
      slug: session.id,
      projectID: session.projectID,
      workspaceID: session.location.workspaceID,
      directory: session.location.directory,
      path: session.subpath,
      parentID: session.parentID,
      cost: session.cost,
      tokens: session.tokens,
      title: session.title,
      agent: session.agent,
      model: session.model,
      version: "",
      time: session.time,
    },
  ]
}

export function sessionWithinAge(session: Session, ageDays: number | null, now = Date.now()) {
  if (ageDays === null) return true
  const updated = session.time.updated ?? session.time.created
  return updated >= now - ageDays * 24 * 60 * 60 * 1_000
}
