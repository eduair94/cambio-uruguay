// One-off transactional emails whose sender lives in a Nitro task or store (rate alerts, the
// ad-free receipt). The builders are here, pure, so they can be unit-tested and previewed without
// Nitro, Mongo or Firebase; the senders keep deciding who gets them and when.
import { renderEmail } from './emailTemplate'

export interface TransactionalEmail {
  subject: string
  html: string
  text: string
}

/**
 * A rate alert that fired. `cancelUrl` is the alert's one-click unsubscribe (also sent as the
 * List-Unsubscribe header by the task); null when its token could not be read, and then the email
 * still goes out with the account link only.
 */
export function rateAlertEmail(opts: {
  subject: string
  body: string
  accountUrl: string
  cancelUrl: string | null
  /** Alerta sin cuenta (server/utils/guestAlerts.ts): no hay panel de alertas al que mandarla. */
  guest?: boolean
}): TransactionalEmail {
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: opts.body,
    title: opts.subject,
    intro: opts.body,
    cta: { href: opts.accountUrl, label: opts.guest ? 'Ver la cotización' : 'Ver mis alertas' },
    footer: {
      reason: opts.guest
        ? 'Recibís este correo porque pediste y confirmaste esta alerta de cotización en cambio-uruguay.com.'
        : 'Recibís este correo porque creaste esta alerta de cotización en cambio-uruguay.com.',
      ...(opts.cancelUrl
        ? {
            unsubscribe: {
              href: opts.cancelUrl,
              label: 'Dejar de recibir esta alerta por correo',
            },
          }
        : {}),
    },
  })
  return { subject: opts.subject, html, text }
}

/** The thank-you for an approved ad-free contribution (server/utils/adFreeStore.ts). */
export function adFreeThanksEmail(opts: {
  /** Already formatted: `$ 400`, `US$ 10`. */
  amount: string
  provider: string
  /** Already formatted, in Spanish: `1 de diciembre de 2027`. */
  until: string
  pageUrl: string
}): TransactionalEmail {
  const subject = 'Gracias por tu aporte: tu cuenta no tiene anuncios'
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: `Tu cuenta no tiene anuncios hasta el ${opts.until}.`,
    title: 'Gracias por apoyar Cambio Uruguay',
    intro: [
      'Recibimos tu aporte de ',
      { text: opts.amount, strong: true },
      ` por ${opts.provider}. Tu cuenta no tiene anuncios hasta el `,
      { text: opts.until, strong: true },
      ', en todos los dispositivos donde inicies sesión.',
    ],
    blocks: [
      {
        type: 'paragraph',
        content: 'No es una suscripción: no se renueva sola y no vamos a cobrarte nada más.',
      },
      { type: 'paragraph', content: `El comprobante del pago te lo manda ${opts.provider}.` },
      { type: 'button', href: opts.pageUrl, label: 'Ver tus aportes' },
      {
        type: 'paragraph',
        tone: 'muted',
        content:
          'Si querés que te devolvamos el aporte, respondé este correo dentro de los 5 días hábiles.',
      },
    ],
    footer: {
      reason: 'Recibís este correo porque hiciste un aporte sin anuncios en cambio-uruguay.com.',
    },
  })
  return { subject, html, text }
}
