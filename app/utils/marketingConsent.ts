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

export const MARKETING_CONSENT_VERSION = '2026-12-11'

export type MarketingLang = 'es' | 'en' | 'pt'

/** The label of the box, word for word what is stored as agreed. */
export const MARKETING_CONSENT_TEXT: Readonly<Record<MarketingLang, string>> = Object.freeze({
  es: 'Quiero recibir por correo novedades de Cambio Uruguay, promociones propias o de empresas que lo apoyan y pedidos de apoyo al sitio. Como mucho dos por mes; no compartimos mi correo y me doy de baja con un clic.',
  en: 'I want to receive Cambio Uruguay news, its own offers or those of companies that support it, and requests to support the site by email. At most two a month; my address is never shared and I can unsubscribe in one click.',
  pt: 'Quero receber por e-mail novidades do Cambio Uruguay, promoções próprias ou de empresas que o apoiam e pedidos de apoio ao site. No máximo dois por mês; meu e-mail não é compartilhado e posso cancelar com um clique.',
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
