// What the job stores about a stopped project besides its evaluation (classes/incubadoras/types.ts is
// the mirror). Only types, and no imports: app/server/models reaches this file, and the backend's
// `tsc` compiles whatever the models reach with an older `lib` than the app's.

/** A fact with the sentence that proves it and the page it is in. */
export interface IdeaFact {
  text: string
  /** YYYY or YYYY-MM. A page without a date has the one it was read on: see `isUndated` in ideaPage.ts. */
  when: string
  quote: string
  url: string
}

export interface IdeaDossier {
  story: string
  reason: IdeaFact | null
  today: (IdeaFact & { status: 'active' | 'renamed' | 'closed' }) | null
  facts: IdeaFact[]
  /** The copies Internet Archive kept of its site, YYYY-MM. */
  archive: { first: string; last: string; url: string } | null
  /** YYYY-MM-DD. */
  researchedAt: string
}

export interface IdeaRecordEntry {
  label: string
  value: string
}
