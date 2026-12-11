// La página del enlace del correo de la alerta sin cuenta (/api/alerts/confirm). Aparte de
// guestAlerts.ts a propósito: ese archivo arma un correo, y emailTemplate.test.ts exige que un
// archivo que arma correos no escriba markup propio. Esto no es un correo, es una página.
import { actionPageHtml } from './actionPage'
import { GUEST_ALERT_COPY, type GuestLang } from './guestAlerts'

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
  return actionPageHtml({
    lang,
    title,
    body,
    form:
      state === 'confirm' && validGuestConfirmToken(token)
        ? { action: `${action}?token=${token}`, label: c.cta }
        : null,
    link: { href: `${prefix}/`, label: c.home },
  })
}
