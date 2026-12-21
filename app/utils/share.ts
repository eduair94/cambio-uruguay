// Framework-agnostic social-share helpers. PURE module (no Vue/Nuxt runtime) so
// it is unit-tested in plain Node via vitest and shared by the ShareButtons
// component. Drives referral traffic: every share links back to the page.

/** Networks we expose share buttons for, in display order (WhatsApp first — UY). */
export type ShareNetwork = 'whatsapp' | 'facebook' | 'twitter' | 'reddit' | 'telegram' | 'linkedin'

/** What to share: the canonical page URL, a short title and, optionally, the page's key fact. */
export interface ShareTarget {
  url: string
  text: string
  /**
   * One line with what the page tells (a rate, a price range, the filters of a search). Goes in
   * the networks whose message the sender sends as is (WhatsApp, Telegram, e-mail): the person
   * who gets it learns something before opening the link, which is what makes it worth sending.
   * Public networks (X, Reddit) keep the title only: there the sender writes their own words.
   */
  summary?: string
}

/** The message a person forwards in a chat: title, the key fact when there is one, and the link. */
export function shareMessage(target: ShareTarget): string {
  const summary = target.summary?.trim()
  return [target.text.trim(), summary && summary !== target.text.trim() ? summary : '', target.url]
    .filter(Boolean)
    .join('\n')
}

/** Build the per-network share URLs for a given target. */
export function buildShareLinks(target: ShareTarget): Record<ShareNetwork, string> {
  const url = encodeURIComponent(target.url)
  const text = encodeURIComponent(target.text)
  const message = encodeURIComponent(shareMessage(target))
  const chat = shareMessage({ ...target, url: '' })
  return {
    // WhatsApp packs text + url in one message (no native url param).
    whatsapp: `https://wa.me/?text=${message}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    twitter: `https://twitter.com/intent/tweet?text=${text}&url=${url}`,
    // Reddit's submit form fills the link and the title; the sender picks the community.
    reddit: `https://www.reddit.com/submit?url=${url}&title=${text}`,
    // Telegram appends `text` under the link preview.
    telegram: `https://t.me/share/url?url=${url}&text=${encodeURIComponent(chat)}`,
    // LinkedIn reads title and image from the page's own Open Graph tags.
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
  }
}

/** A mail draft with the same message as the chat networks. Not a network: it has no brand. */
export function buildShareMail(target: ShareTarget): string {
  return `mailto:?subject=${encodeURIComponent(target.text)}&body=${encodeURIComponent(shareMessage(target))}`
}

/** UI metadata for each network: brand name (the button text) and icon. */
export const SHARE_NETWORKS: ReadonlyArray<{ id: ShareNetwork; name: string; icon: string }> = [
  { id: 'whatsapp', name: 'WhatsApp', icon: 'mdi-whatsapp' },
  { id: 'facebook', name: 'Facebook', icon: 'mdi-facebook' },
  { id: 'twitter', name: 'X', icon: 'mdi-twitter' },
  { id: 'reddit', name: 'Reddit', icon: 'mdi-reddit' },
  // `$telegram`: dropped from MDI 7 and re-added as a Vuetify alias.
  { id: 'telegram', name: 'Telegram', icon: '$telegram' },
  { id: 'linkedin', name: 'LinkedIn', icon: 'mdi-linkedin' },
]
