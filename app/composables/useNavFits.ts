// app/composables/useNavFits.ts
import type { Ref } from 'vue'

/**
 * Whether the desktop navigation row fits in the app bar.
 *
 * The row is shown from the `lg` breakpoint (1280 px), but a breakpoint measures the window, not
 * the words: with the browser's text at 200 % the entries ran past the bar and «Mapa», «Más» and
 * the whole account cluster ended up cut off (WCAG 1.4.4, site-audit 2026-12-08), and a longer
 * translation does the same at normal size. So the row is measured: when its content is wider
 * than the room it has, the layout hides it and shows the menu button instead, which opens the
 * drawer with every entry.
 *
 * The row can only be measured while it is shown, so each check shows it, reads the two widths and
 * decides, all inside one animation frame: the browser never paints the state in between. The
 * check runs on a frame and not inside the ResizeObserver callback, because changing an observed
 * box from that callback is what makes the browser report a resize loop.
 *
 * Hiding the row is itself a resize, so a check only runs when something that sets the answer
 * changed: the width of the bar, the width of the boxes beside the row, or the root font size.
 *
 * @param row    the `<nav>` of the row; it has to be allowed to shrink (`min-width: 0`), so its
 *               own width is the room it has and its scroll width is what it needs.
 * @param bar    the bar that holds the row.
 * @param beside the boxes that share the bar with the row (logo, actions).
 */
export function useNavFits(
  row: Ref<HTMLElement | null>,
  bar: Ref<HTMLElement | null>,
  beside: Ref<HTMLElement | null>
) {
  const cramped = ref(false)
  let observer: ResizeObserver | null = null
  let frame = 0
  let lastInputs = ''

  function inputs() {
    const rootFont = getComputedStyle(document.documentElement).fontSize
    return `${bar.value?.clientWidth}|${beside.value?.offsetWidth}|${rootFont}`
  }

  async function measure(force: boolean) {
    frame = 0
    const el = row.value
    if (!el) return
    const now = inputs()
    if (!force && now === lastInputs) return
    lastInputs = now
    if (cramped.value) {
      cramped.value = false
      await nextTick()
    }
    // Hidden below `lg`: nothing to measure and nothing to hide.
    if (el.clientWidth === 0) return
    cramped.value = el.scrollWidth > el.clientWidth + 1
  }

  function schedule(force = false) {
    if (frame) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => void measure(force))
  }

  onMounted(() => {
    observer = new ResizeObserver(() => schedule())
    for (const box of [bar, beside]) if (box.value) observer.observe(box.value)
    schedule(true)
    // The webfont is wider than its fallback: measure again once it is in.
    document.fonts?.ready.then(() => schedule(true)).catch(() => {})
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    if (frame) cancelAnimationFrame(frame)
  })

  return { cramped }
}
