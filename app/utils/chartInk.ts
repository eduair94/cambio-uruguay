/** What the wrapper lends a chart: the text colour and the hairline of the theme around it. */
export interface ChartInk {
  color: string
  borderColor: string
}

/**
 * Chart.js paints ticks, legend and axis titles with `options.color` and gridlines with
 * `options.borderColor`, and out of the box those are #666 and 10 % black: axes nobody could read
 * on the dark theme, on every page that did not write its own colours. The canvas cannot inherit
 * CSS, so the wrapper (`.chart-container`) declares both as theme tokens and they are read here.
 */
export function chartInk(wrapper: Element): ChartInk {
  const style = getComputedStyle(wrapper)
  return { color: style.color, borderColor: style.borderTopColor }
}

/** The page's options over the theme's ink: a page that sets its own colour keeps it. */
export function withChartInk<T extends object>(wrapper: Element, options: T): ChartInk & T {
  return { ...chartInk(wrapper), ...options }
}
