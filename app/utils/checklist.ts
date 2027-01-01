// A list the reader ticks, in groups: what `components/TickChecklist.vue` draws and what it stores.
// PURE module. Each page brings its own groups; the ticks live in the reader's browser
// (`composables/useStoredChecklist.ts`) and never reach a server.

export interface ChecklistItem {
  /** What the browser stores: never changed and never reused once published. */
  readonly id: string
  readonly title: string
  readonly text: string
  /** Where to do it, under the item. A path of this site or an https address. */
  readonly link?: { readonly label: string; readonly to: string }
}

export interface ChecklistGroup<Item extends ChecklistItem = ChecklistItem> {
  readonly id: string
  readonly title: string
  readonly icon: string
  readonly items: readonly Item[]
}

const SITE = 'https://cambio-uruguay.com'

export const checklistIds = (groups: readonly ChecklistGroup[]): string[] =>
  groups.flatMap(group => group.items.map(item => item.id))

/** What the browser had stored, reduced to items that exist today. */
export function sanitizeChecklist(groups: readonly ChecklistGroup[], raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const known = new Set(checklistIds(groups))
  return [...new Set(raw)].filter((id): id is string => typeof id === 'string' && known.has(id))
}

/** The items still open as a message to paste in a chat. Empty when everything is ticked. */
export function pendingChecklistText(
  groups: readonly ChecklistGroup[],
  checked: readonly string[],
  message: { readonly heading: string; readonly path: string }
): string {
  const open = groups
    .map(group => ({
      title: group.title,
      items: group.items.filter(item => !checked.includes(item.id)),
    }))
    .filter(group => group.items.length)
  if (!open.length) return ''
  return [
    message.heading,
    ...open.map(group =>
      [`\n${group.title}`, ...group.items.map(item => `- ${item.title}`)].join('\n')
    ),
    `\n${SITE}${message.path}`,
  ].join('\n')
}
