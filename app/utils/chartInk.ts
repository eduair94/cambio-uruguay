/** What the wrapper lends a chart: the text colour and the hairline of the theme around it. */
export interface ChartInk {
  color: string
  borderColor: string
}

type Part = Record<string, unknown>
type Axis = Part & { ticks?: Part; grid?: Part; border?: Part; title?: Part }

/**
 * Out of the box Chart.js paints a chart in #666 with 10 % black gridlines: axes nobody could read
 * on the dark theme, on every page that did not write its own colours. The canvas cannot inherit
 * CSS, so the wrapper (`.chart-container`) declares both as theme tokens and they are read here.
 */
export function chartInk(wrapper: Element): ChartInk {
  const style = getComputedStyle(wrapper)
  return { color: style.color, borderColor: style.borderTopColor }
}

/**
 * The page's options over the theme's ink: a page that sets its own colour keeps it.
 *
 * The legend reads `options.color`, but the axes do NOT: Chart.js routes ticks, titles and
 * gridlines to the library-wide defaults, so each axis gets the ink written on it. `x` and `y` are
 * always there, declared by the page or not.
 */
export function withChartInk<T extends object>(wrapper: Element, options: T) {
  const { color, borderColor } = chartInk(wrapper)
  const declared = (options as { scales?: Record<string, Axis | undefined> }).scales ?? {}
  const scales = Object.fromEntries(
    Object.entries({ x: {}, y: {}, ...declared }).map(([id, axis = {}]: [string, Axis?]) => [
      id,
      {
        ...axis,
        ticks: { color, ...axis.ticks },
        title: { color, ...axis.title },
        grid: { color: borderColor, ...axis.grid },
        border: { color: borderColor, ...axis.border },
      },
    ])
  )
  return { color, borderColor, ...options, scales }
}
