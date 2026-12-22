// app/utils/marketingConsent.ts
//
// Permission to receive PROMOTIONAL email (docs/app/USUARIOS_Y_APORTES.md): news of the site, its own
// offers and those of companies that support it, and asks to support the site. Every other list of
// the site (newsletter, topic notices, alerts) is permission for that one thing and never stretches
// to this (Ley 18.331, arts. 9 and 21; Decreto 414/009).
//
// What makes the permission valid, and so what is stored with each one: a separate, UNTICKED box;
// the exact words the person agreed to (`MARKETING_CONSENT_VERSION` + its text, kept per record);
// when and where (`source`, `path`); and a one-click way out in every email. The text is versioned:
// changing what it promises means a new version, and the old records keep the words they agreed to.
// Pure: shared by the forms, the API and the tests.

export const MARKETING_CONSENT_VERSION = '2026-12-22'

export type MarketingLang = 'es' | 'en' | 'pt'

/**
 * The label of the box, word for word what is stored as agreed. Two lines on a desktop form at most:
 * it names what is sent, how often and that the address is not shared. How to leave is said next to
 * it by the form (`newsletter.consent`) and by every email.
 */
export const MARKETING_CONSENT_TEXT: Readonly<Record<MarketingLang, string>> = Object.freeze({
  es: 'Quiero novedades, pedidos de apoyo y promociones del sitio o de empresas que lo apoyan. Máximo dos por mes; no compartimos mi correo.',
  en: 'I want news, offers from the site or companies that support it, and requests to support it. At most two a month; my address is never shared.',
  pt: 'Quero novidades, pedidos de apoio e promoções do site ou de empresas que o apoiam. No máximo dois por mês; meu e-mail não é compartilhado.',
})

/** Where the box was ticked: measured, and kept as proof of the permission. */
export const MARKETING_SOURCES = ['newsletter-form', 'account'] as const
export type MarketingSource = (typeof MARKETING_SOURCES)[number]

export type MarketingStatus = 'pending' | 'granted' | 'withdrawn'

export function marketingLang(raw: unknown): MarketingLang {
  return raw === 'en' || raw === 'pt' ? raw : 'es'
}

/** A path of the site, or null: kept as «where», never a full URL someone typed. */
export function consentPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const path = raw.split(/[?#]/)[0]!.slice(0, 200)
  return /^\/(?!\/)[\w\-/.%]*$/.test(path) ? path : null
}

export function isMarketingSource(raw: unknown): raw is MarketingSource {
  return typeof raw === 'string' && (MARKETING_SOURCES as readonly string[]).includes(raw)
}

/**
 * What a record keeps as proof. Built in one place so a record never stores a text that is not the
 * one of its version.
 */
export function consentProof(lang: MarketingLang, source: MarketingSource, path: string | null) {
  return {
    textVersion: MARKETING_CONSENT_VERSION,
    text: MARKETING_CONSENT_TEXT[lang],
    lang,
    source,
    path,
  }
}
