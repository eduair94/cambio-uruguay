// Alertas de cotización sin cuenta: se pide con el correo y se activa desde el correo.
//
// Hasta el 1/12/2026 una alerta exigía entrar con Google y un correo verificado por Firebase. La
// tarjeta del final de la página la ofrecía igual, y quien no quería una cuenta se iba sin nada. La
// alerta sin cuenta es la misma Alert (mismo evaluador, mismo correo, misma baja en un clic) con
// `uid = email:<hash>` y el correo guardado aparte; lo único nuevo es la doble confirmación, que es
// lo que prueba que la dirección es de quien la escribió (el mismo contrato que el newsletter y los
// avisos por tema).
//
// Puro salvo `node:crypto`: el endpoint (server/api/alerts/subscribe.post.ts) pone la base y el correo.
import { createHash } from 'node:crypto'
import type { AlertDoc } from '../models/Alert'
import { renderEmail } from '../../utils/emailTemplate'

export type GuestLang = 'es' | 'en' | 'pt'
export type GuestIntent = 'sell' | 'buy'

export const GUEST_ALERT_LIMITS = Object.freeze({
  /** Alertas (confirmadas o no) por dirección: más que esto es una lista, no un aviso. */
  perAddress: 5,
  /** Entre dos correos de confirmación a la misma dirección. */
  resendAfterMs: 2 * 60_000,
  /** Lo que vive una alerta que nadie confirmó. */
  pendingTtlMs: 48 * 60 * 60_000,
  /** Correos de confirmación por día, sumando todas las direcciones: el techo de un ataque. */
  confirmationsPerDay: 300,
})

export const GUEST_CURRENCIES = ['USD', 'EUR', 'BRL', 'ARS'] as const
export type GuestCurrency = (typeof GUEST_CURRENCIES)[number]

/**
 * Las dos alertas que pide casi todo el mundo, con nombres de persona: vender (la casa te PAGA al
 * menos X: mejor compra ≥ X) y comprar (te COBRA como mucho X: mejor venta ≤ X). Las otras dos
 * combinaciones siguen en /cuenta.
 */
export function guestAlertRule(intent: GuestIntent): Pick<AlertDoc, 'kind' | 'op'> {
  return intent === 'sell' ? { kind: 'bestBuy', op: '>=' } : { kind: 'bestSell', op: '<=' }
}

/** Uid de la alerta sin cuenta. Los de Firebase son alfanuméricos: `:` no choca con ninguno. */
export function guestUid(email: string): string {
  return `email:${createHash('sha256').update(email).digest('hex').slice(0, 40)}`
}

export function normalizeGuestLang(value: unknown): GuestLang {
  return value === 'en' || value === 'pt' ? value : 'es'
}

export interface GuestAlertInput {
  currency: GuestCurrency
  intent: GuestIntent
  target: number
}

/** Valida lo que manda el formulario. Null si algo no es una alerta posible. */
export function parseGuestAlert(body: unknown): GuestAlertInput | null {
  const b = (body ?? {}) as Record<string, unknown>
  const currency = String(b.currency ?? '')
  const intent = String(b.intent ?? '')
  const target = Number(b.target)
  if (!(GUEST_CURRENCIES as readonly string[]).includes(currency)) return null
  if (intent !== 'sell' && intent !== 'buy') return null
  // Un precio de cotización: positivo y con a lo sumo cuatro decimales de sentido.
  if (!Number.isFinite(target) || target <= 0 || target > 100_000) return null
  return {
    currency: currency as GuestCurrency,
    intent,
    target: Math.round(target * 10_000) / 10_000,
  }
}

export const GUEST_ALERT_COPY = {
  es: {
    sell: (c: string, t: string) => `te paguen al menos $ ${t} por cada ${c}`,
    buy: (c: string, t: string) => `te cobren como máximo $ ${t} por cada ${c}`,
    subject: 'Confirmá tu alerta — Cambio Uruguay',
    heading: 'Confirmá tu alerta',
    body: (what: string) =>
      `Te vamos a avisar a este correo cuando alguna casa de cambio ${what}. Tocá el botón para activarla.`,
    cta: 'Activar la alerta',
    ignore:
      'Si no la pediste vos, ignorá este correo: sin confirmar no te llega nada y se borra sola.',
    pageConfirm: 'Activar tu alerta',
    pageConfirmBody: (what: string) =>
      `Te vamos a avisar por correo cuando alguna casa de cambio ${what}.`,
    pageDone: 'Listo: la alerta está activa',
    pageDoneBody:
      'Te escribimos cuando se cumpla. Cada aviso trae un enlace para dejar de recibirla.',
    pageMissing: 'Este enlace ya no sirve',
    pageMissingBody:
      'Venció (una alerta sin confirmar dura 48 horas) o la alerta ya no existe. Podés pedirla de nuevo desde cualquier página del sitio.',
    pageUnavailable: 'No pudimos activarla ahora',
    pageUnavailableBody: 'Probá de nuevo en unos minutos con el mismo enlace.',
    home: 'Ir a Cambio Uruguay',
  },
  en: {
    sell: (c: string, t: string) => `pays you at least $ ${t} per ${c}`,
    buy: (c: string, t: string) => `charges you at most $ ${t} per ${c}`,
    subject: 'Confirm your alert — Cambio Uruguay',
    heading: 'Confirm your alert',
    body: (what: string) =>
      `We'll email you when an exchange house ${what}. Tap the button to turn it on.`,
    cta: 'Turn on the alert',
    ignore:
      "If you didn't ask for it, ignore this email: nothing is sent until you confirm, and it is deleted on its own.",
    pageConfirm: 'Turn on your alert',
    pageConfirmBody: (what: string) => `We'll email you when an exchange house ${what}.`,
    pageDone: 'Done: the alert is on',
    pageDoneBody: 'We will write when it happens. Every notice has a link to stop it.',
    pageMissing: 'This link no longer works',
    pageMissingBody:
      'It expired (an unconfirmed alert lasts 48 hours) or the alert no longer exists. You can ask for it again from any page of the site.',
    pageUnavailable: "We couldn't turn it on right now",
    pageUnavailableBody: 'Try again in a few minutes with the same link.',
    home: 'Go to Cambio Uruguay',
  },
  pt: {
    sell: (c: string, t: string) => `pagar pelo menos $ ${t} por ${c}`,
    buy: (c: string, t: string) => `cobrar no máximo $ ${t} por ${c}`,
    subject: 'Confirme seu alerta — Cambio Uruguay',
    heading: 'Confirme seu alerta',
    body: (what: string) =>
      `Vamos avisar neste e-mail quando alguma casa de câmbio ${what}. Toque no botão para ativá-lo.`,
    cta: 'Ativar o alerta',
    ignore:
      'Se não foi você, ignore este e-mail: sem confirmar nada é enviado, e ele é apagado sozinho.',
    pageConfirm: 'Ativar seu alerta',
    pageConfirmBody: (what: string) =>
      `Vamos avisar por e-mail quando alguma casa de câmbio ${what}.`,
    pageDone: 'Pronto: o alerta está ativo',
    pageDoneBody: 'Escrevemos quando acontecer. Cada aviso traz um link para parar de recebê-lo.',
    pageMissing: 'Este link não funciona mais',
    pageMissingBody:
      'Expirou (um alerta sem confirmar dura 48 horas) ou o alerta não existe mais. Você pode pedi-lo de novo em qualquer página do site.',
    pageUnavailable: 'Não conseguimos ativá-lo agora',
    pageUnavailableBody: 'Tente de novo em alguns minutos com o mesmo link.',
    home: 'Ir para o Cambio Uruguay',
  },
} as const

/** "te paguen al menos $ 41,5 por cada USD", en el idioma pedido. */
export function guestAlertWhat(
  alert: Pick<AlertDoc, 'currency' | 'kind' | 'target'>,
  lang: GuestLang
): string {
  const c = GUEST_ALERT_COPY[lang]
  const target = alert.target.toLocaleString(lang === 'en' ? 'en-US' : `${lang}-UY`, {
    maximumFractionDigits: 4,
  })
  return alert.kind === 'bestBuy' ? c.sell(alert.currency, target) : c.buy(alert.currency, target)
}

export function buildGuestAlertConfirmEmail(
  lang: GuestLang,
  confirmUrl: string,
  what: string
): { subject: string; html: string; text: string } {
  const c = GUEST_ALERT_COPY[lang]
  const body = c.body(what)
  // La plantilla común de los correos del sitio (utils/emailTemplate.ts), como el newsletter.
  const { html, text } = renderEmail({
    lang,
    preheader: body,
    title: c.heading,
    intro: body,
    cta: { href: confirmUrl, label: c.cta },
    footer: { reason: c.ignore },
  })
  return { subject: c.subject, html, text }
}
