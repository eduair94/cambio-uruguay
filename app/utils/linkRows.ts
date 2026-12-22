/** One row of `components/LinkRows.vue`: a link the layout draws under the page. */
export interface LinkRow {
  /** The route without locale, for the click event. */
  readonly to: string
  /** What the anchor carries: the localized path, with its query. */
  readonly href: string
  readonly label: string
  /** MDI icon at the start of the row. */
  readonly icon?: string
  /** A second line: the section or the kind of page. */
  readonly meta?: string
}
