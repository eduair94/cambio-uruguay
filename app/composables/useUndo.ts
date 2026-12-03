/**
 * Delete now, with six seconds to change your mind: the rule for everything that can come back
 * (DESIGN.md, «Deleting»). `<UndoSnackbar :undo="undo" />` draws the notice.
 *
 * The item leaves the screen at once. What lives on the server is deleted when the notice closes
 * (`commit`), so «Deshacer» gives back the very same record, with its date, instead of a copy.
 * Leaving the page, or deleting another item, also commits. A `commit` that fails puts the item back
 * and says so: until 2026-12-03 the account page dropped it from the screen even when the server had
 * kept it.
 */
export interface UndoOffer {
  /** What was deleted: «Alerta eliminada». */
  text: string
  /** Puts it back on the screen (and in the browser's storage, when that is where it lives). */
  undo: () => void
  /** The deletion on the server, if there is one. */
  commit?: () => Promise<unknown>
  /** The notice when `commit` fails. */
  failed?: string
}

export function useUndo() {
  const open = ref(false)
  const text = ref('')
  const canUndo = ref(false)
  /** One per notice: a second deletion gets its own six seconds. */
  const round = ref(0)
  let pending: UndoOffer | null = null

  async function settle() {
    const current = pending
    pending = null
    canUndo.value = false
    if (!current?.commit) return
    try {
      await current.commit()
    } catch {
      current.undo()
      // Never over the «Deshacer» of a later deletion.
      if (!current.failed || pending) return
      text.value = current.failed
      round.value++
      open.value = true
    }
  }
  function offer(next: UndoOffer) {
    void settle()
    pending = next
    text.value = next.text
    canUndo.value = true
    round.value++
    open.value = true
  }
  /** The notice ran out: from here on the deletion is final. */
  function close() {
    open.value = false
    void settle()
  }
  function undo() {
    const current = pending
    pending = null
    canUndo.value = false
    open.value = false
    current?.undo()
  }

  const leave = () => void settle()
  onMounted(() => window.addEventListener('pagehide', leave))
  onBeforeUnmount(() => {
    window.removeEventListener('pagehide', leave)
    leave()
  })

  return { open, text, canUndo, round, offer, undo, close }
}
