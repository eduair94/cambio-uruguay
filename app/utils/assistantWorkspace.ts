// A page that brings the assistant inside: besides the site's tools, the chat gets the page's own,
// which run in the browser and act on what the visitor is looking at (`utils/pcAssistant.ts` picks
// the parts of a PC). `AssistantBubble` is the floating button that opens it.
import type { McpTool } from './geminiChat'

export interface WorkspaceResult {
  /** What the model reads. */
  text: string
  isError: boolean
  /** Structured data for the chat's cards; a workspace shows its results on the page itself. */
  data: Record<string, unknown> | null
}

export interface AssistantWorkspace {
  /** Names the conversation this tab has open here, apart from the one of /asistente-ia. */
  id: string
  title: string
  lead: string
  suggestions: readonly { text: string; kicker: string; icon: string }[]
  /** The site's tools that help here: fewer than in /asistente-ia, so the model picks better. */
  mcpUrl: string
  tools: readonly McpTool[]
  /** The progress line of each tool while it runs. */
  statuses: Readonly<Record<string, string>>
  /** Rules for the model and what is on screen now. Read again on every question. */
  instructions: () => string
  /** `signal`: the visitor stopped the answer, and nothing on the page may change after that. */
  call: (
    name: string,
    args: Record<string, unknown>,
    signal?: AbortSignal
  ) => Promise<WorkspaceResult>
}
