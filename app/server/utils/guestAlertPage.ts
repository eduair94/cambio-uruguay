// La página del enlace del correo de la alerta sin cuenta (/api/alerts/confirm). Aparte de
// guestAlerts.ts a propósito: ese archivo arma un correo, y emailTemplate.test.ts exige que un
// archivo que arma correos no escriba markup propio. Esto no es un correo, es una página.
import { GUEST_ALERT_COPY, type GuestLang } from './guestAlerts'

const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!
  )

export const validGuestConfirmToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[a-f\d]{48}$/.test(token)

export type GuestConfirmState = 'confirm' | 'done' | 'missing' | 'unavailable'

/**
 * La página del enlace del correo. El GET sólo pregunta y el POST activa: los filtros de correo
 * abren los enlaces, y uno que activara solo convertiría cualquier dirección escrita por un bot
 * en una alerta confirmada. Sin scripts (la dirección lleva el token).
 */
export function guestConfirmHtml(
  lang: GuestLang,
  state: GuestConfirmState,
  token: string,
  what: string,
  action = '/api/alerts/confirm'
): string {
  const c = GUEST_ALERT_COPY[lang]
  const title = {
    confirm: c.pageConfirm,
    done: c.pageDone,
    missing: c.pageMissing,
    unavailable: c.pageUnavailable,
  }[state]
  const body = {
    confirm: c.pageConfirmBody(what),
    done: c.pageDoneBody,
    missing: c.pageMissingBody,
    unavailable: c.pageUnavailableBody,
  }[state]
  const prefix = lang === 'es' ? '' : `/${lang}`
  const form =
    state === 'confirm' && validGuestConfirmToken(token)
      ? `<form method="post" action="${action}?token=${token}"><button type="submit">${esc(c.cta)}</button></form>`
      : ''
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} · Cambio Uruguay</title><style>html{color-scheme:light dark;font-family:system-ui,sans-serif}body{margin:0;padding:24px}main{max-width:580px;margin:8vh auto}h1{font-size:1.8rem;line-height:1.25}p{line-height:1.7}button,a{min-height:44px;display:inline-flex;align-items:center;font:inherit}button{padding:10px 18px;border-radius:8px;cursor:pointer;background:#16c784;color:#fff;border:0;font-weight:700}form{margin:24px 0}a{color:LinkText}</style></head><body><main><h1>${esc(title)}</h1><p>${esc(body)}</p>${form}<a href="${prefix}/">${esc(c.home)}</a></main></body></html>`
}
