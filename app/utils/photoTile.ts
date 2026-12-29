/** One card of `components/PhotoTiles.vue`: something the reader can pick, with its photo. */
export interface PhotoTile {
  readonly key: string
  readonly title: string
  /** Where the whole card goes, already in the reader's language. Without it, it is not a link. */
  readonly href?: string | null
  readonly photo?: string | null
  /** Another photo of the same thing, for when the first one does not load. */
  readonly backup?: string | null
  /** What the photo shows, when the title does not say it. */
  readonly alt?: string
  /** One or two words over the photo: what sets this one apart. */
  readonly badge?: string
  /** The figure under the name. A page with more to say uses the default slot instead. */
  readonly value?: string
  readonly note?: string
}
