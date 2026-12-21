// Avisos de descuentos nuevos sin cuenta (/descuentos-con-tarjeta-uruguay): se piden con el correo
// y se activan desde el correo.
//
// Hasta el 21/12/2026 el diálogo «Avisos de descuentos nuevos» sólo ofrecía «Entrar para activar
// los avisos»: quien no quería una cuenta se iba sin nada, como pasaba con las alertas de
// cotización antes del 1/12 (server/utils/guestAlerts.ts). El aviso sin cuenta es el mismo
// documento de BankosUserCards (misma tarea diaria, mismo correo, misma baja en un clic) con
// `uid = email:<hash>`; lo nuevo es la doble confirmación, que es lo que prueba que la dirección es
// de quien la escribió. Push no: un dispositivo sin cuenta no tiene dueño que lo maneje.
//
// Puro: el endpoint pone la base y el correo.
import { renderEmail } from '../../utils/emailTemplate'
import { BANKOS_BANK_BY_ID, bankIdsForCards, sanitizeCardIds } from '../../utils/bankos'
import { sanitizeAlertDepartments } from '../../utils/alertDepartments'
import { listInSpanish } from '../../utils/casaCoverage'

export const BANKOS_GUEST_LIMITS = Object.freeze({
  /** Entre dos correos de confirmación a la misma dirección. */
  resendAfterMs: 2 * 60_000,
  /** Lo que vive un pedido que nadie confirmó. */
  pendingTtlMs: 48 * 60 * 60_000,
  /** Correos de confirmación por día, sumando todas las direcciones: el techo de un ataque. */
  confirmationsPerDay: 300,
})

export interface BankosGuestRequest {
  cards: string[]
  alertDepartments: string[]
}

/** Lo que manda el formulario: tarjetas conocidas (al menos una) y departamentos. Null si no. */
export function parseBankosGuestRequest(body: unknown): BankosGuestRequest | null {
  const b = (body ?? {}) as Record<string, unknown>
  const cards = sanitizeCardIds(b.cards)
  if (!cards.length) return null
  return { cards, alertDepartments: sanitizeAlertDepartments(b.alertDepartments) }
}

/** «Itaú, Santander y BROU»: los emisores de esas tarjetas, como los nombra la página. */
export function bankosGuestBanksLabel(cards: readonly string[]): string {
  const names = bankIdsForCards([...cards]).map(id => BANKOS_BANK_BY_ID[id]?.name ?? id)
  return listInSpanish(names)
}

/** Dónde: «en Montevideo y Canelones», o «en todo Uruguay». */
export function bankosGuestWhereLabel(departments: readonly string[]): string {
  return departments.length ? `en ${listInSpanish(departments)}` : 'en todo Uruguay'
}

/** Lo que se va a avisar, en una oración: el correo y la página del enlace dicen lo mismo. */
export function bankosGuestWhat(request: BankosGuestRequest): string {
  return `Una vez por día, si aparece, cambia o vuelve un descuento de ${bankosGuestBanksLabel(
    request.cards
  )} ${bankosGuestWhereLabel(request.alertDepartments)}, te escribimos con el comercio y el descuento.`
}

export function bankosGuestConfirmEmail(
  confirmUrl: string,
  request: BankosGuestRequest
): { subject: string; html: string; text: string } {
  const what = bankosGuestWhat(request)
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: what,
    title: 'Confirmá tus avisos de descuentos',
    intro: what,
    cta: { href: confirmUrl, label: 'Activar los avisos' },
    footer: {
      reason:
        'Si no los pediste vos, ignorá este correo: sin confirmar no te llega nada y el pedido se borra solo.',
    },
  })
  return { subject: 'Confirmá tus avisos de descuentos — Cambio Uruguay', html, text }
}

/** ¿Es un suscriptor sin cuenta? Los uid de Firebase son alfanuméricos: `:` no choca con ninguno. */
export const isGuestBankosUid = (uid: string): boolean => uid.startsWith('email:')

/**
 * A dónde va el correo de un suscriptor. Sin cuenta: la dirección que confirmó. Con cuenta: null,
 * y la tarea la lee de Firebase al mandar (verificada, nunca guardada acá).
 */
export function guestRecipient(sub: { uid: string; guestEmail?: string | null }): string | null {
  if (!isGuestBankosUid(sub.uid)) return null
  const email = String(sub.guestEmail ?? '').trim()
  return email || null
}
