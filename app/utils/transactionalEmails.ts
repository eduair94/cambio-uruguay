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
          'Si querés que te devolvamos el aporte, respondé este correo. Tenés 10 días corridos si pagaste desde el 1/1/2027, o 5 días hábiles si pagaste antes.',
      },
    ],
    footer: {
      reason: 'Recibís este correo porque hiciste un aporte sin anuncios en cambio-uruguay.com.',
    },
  })
  return { subject, html, text }
}

/**
 * Before the ad-free period ends (server/tasks/adfree/reminders.ts): 30 and 3 days before. A
 * contribution never renews itself, so this is the only way a reader learns the ads are coming back.
 * Information about the service bought, without pressure: no countdown, no «last chance».
 */
export function adFreeExpiryEmail(opts: {
  /** Already formatted, in Spanish: `1 de diciembre de 2027`. */
  until: string
  daysLeft: number
  pageUrl: string
}): TransactionalEmail {
  const when = opts.daysLeft <= 1 ? 'mañana' : `en ${opts.daysLeft} días`
  const subject = `Tu cuenta sin anuncios vence el ${opts.until}`
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: `Tu aporte deja de cubrir la cuenta ${when}. No se renueva solo.`,
    title: 'Tu período sin anuncios está por terminar',
    intro: [
      'Tu aporte cubre la cuenta hasta el ',
      { text: opts.until, strong: true },
      `, ${when}. Después vas a ver anuncios de nuevo, como cualquier lector.`,
    ],
    blocks: [
      {
        type: 'paragraph',
        content:
          'No se renueva solo y no vamos a cobrarte nada. Si querés seguir sin anuncios, un aporte nuevo suma otros 12 meses desde el día en que termina el actual: no perdés los días que te quedan.',
      },
      { type: 'button', href: opts.pageUrl, label: 'Ver los planes' },
      {
        type: 'paragraph',
        tone: 'muted',
        content:
          'Si no querés renovar, no tenés que hacer nada. Gracias por haber sostenido el sitio este año.',
      },
    ],
    footer: {
      reason:
        'Recibís este correo porque hiciste un aporte sin anuncios en cambio-uruguay.com y está por vencer.',
    },
  })
  return { subject, html, text }
}

/**
 * Paid without an account and never activated (server/tasks/adfree/reminders.ts): the payer gave
 * money and still sees the ads. One email, to the address the provider reports.
 */
export function adFreeActivateEmail(opts: {
  /** Already formatted: `$ 199`, `US$ 5`. */
  amount: string
  provider: string
  /** The address the payment came with: signing in with it activates the contribution. */
  email: string
  pageUrl: string
}): TransactionalEmail {
  const subject = 'Falta un paso para activar tu aporte'
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: 'Tu pago se acreditó. Iniciá sesión y tu cuenta queda sin anuncios.',
    title: 'Tu pago se acreditó: falta activarlo',
    intro: [
      'Recibimos tu aporte de ',
      { text: opts.amount, strong: true },
      ` por ${opts.provider}. ¡Gracias! Para que el sitio quede sin anuncios falta ponerlo en una cuenta.`,
    ],
    blocks: [
      {
        type: 'paragraph',
        content: [
          'Iniciá sesión con este mismo correo, ',
          { text: opts.email, strong: true },
          ', y se activa solo. No tenés que pagar nada más.',
        ],
      },
      { type: 'button', href: opts.pageUrl, label: 'Activar mi aporte' },
      {
        type: 'paragraph',
        tone: 'muted',
        content:
          'Si preferís usar otra cuenta o querés que te devolvamos el aporte, escribinos desde la página de contacto del sitio. Si no hiciste este pago, ignorá este correo: alguien escribió mal su dirección.',
      },
    ],
    footer: {
      reason:
        'Recibís este correo porque hiciste un aporte en cambio-uruguay.com sin iniciar sesión. Es el único aviso por ese pago.',
    },
  })
  return { subject, html, text }
}

/**
 * The payment that did not finish (server/tasks/adfree/reminders.ts): one email, only to whoever
 * ticked «avisame si el pago no se completa» at checkout. Never a second one.
 */
export function adFreeUnpaidEmail(opts: {
  /** Already formatted: `$ 590`, `US$ 15`. */
  amount: string
  provider: string
  pageUrl: string
}): TransactionalEmail {
  const subject = 'Tu aporte no se completó'
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: `El pago de ${opts.amount} por ${opts.provider} no llegó a aprobarse.`,
    title: 'El pago de tu aporte no se completó',
    intro: [
      'Empezaste un aporte de ',
      { text: opts.amount, strong: true },
      ` por ${opts.provider} y el pago no llegó a aprobarse, así que no te cobramos nada.`,
    ],
    blocks: [
      {
        type: 'paragraph',
        content:
          'Si fue un problema con la tarjeta o se cerró la página, podés volver a intentarlo cuando quieras. Si cambiaste de idea, no tenés que hacer nada.',
      },
      { type: 'button', href: opts.pageUrl, label: 'Volver al aporte' },
      {
        type: 'paragraph',
        tone: 'muted',
        content: 'Te escribimos una sola vez, porque lo pediste al pagar. No vas a recibir otro.',
      },
    ],
    footer: {
      reason:
        'Recibís este correo porque al empezar un aporte en cambio-uruguay.com pediste que te avisáramos si el pago no se completaba.',
    },
  })
  return { subject, html, text }
}
