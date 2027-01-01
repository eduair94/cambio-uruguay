// One-off transactional emails whose sender lives in a Nitro task or store (rate alerts, the
// ad-free receipt). The builders are here, pure, so they can be unit-tested and previewed without
// Nitro, Mongo or Firebase; the senders keep deciding who gets them and when.
import { renderEmail } from './emailTemplate'
import {
  WITHDRAWAL_LABEL,
  WITHDRAWAL_LAW_URL,
  WITHDRAWAL_PATH,
  withdrawalMoment,
  type WithdrawalRequest,
} from './withdrawal'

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

/** The legal link, on the same site as the page the email already points to. */
const withdrawalLink = (pageUrl: string) => ({
  text: WITHDRAWAL_LABEL,
  href: new URL(WITHDRAWAL_PATH, pageUrl).toString(),
})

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
      { type: 'heading', text: 'Si te arrepentís' },
      {
        type: 'paragraph',
        content: [
          'Te devolvemos el aporte completo. Podés solicitar la devolución con el ',
          withdrawalLink(opts.pageUrl),
          ' o respondé este correo. Tenés 10 días corridos si pagaste desde el 1/1/2027, o 5 días hábiles si pagaste antes. Es tu derecho por la ',
          { text: 'Ley 17.250, artículo 16', href: WITHDRAWAL_LAW_URL },
          '.',
        ],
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
          'Si preferís usar otra cuenta, escribinos desde la página de contacto del sitio. Si no hiciste este pago, ignorá este correo: alguien escribió mal su dirección.',
      },
      {
        type: 'paragraph',
        tone: 'muted',
        content: [
          'Si te arrepentiste del aporte, podés solicitar la devolución con el ',
          withdrawalLink(opts.pageUrl),
          '. Tenés 10 días corridos si pagaste desde el 1/1/2027, o 5 días hábiles si pagaste antes.',
        ],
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

interface StoredRequest extends WithdrawalRequest {
  reference: string
  createdAt: Date
  locale: string
}

const COPY = {
  es: {
    dates: 'es-UY',
    subject: 'Recibimos tu solicitud de devolución',
    title: 'Recibimos tu solicitud de devolución',
    intro: ['Usaste el ', ' de cambio-uruguay.com. Guardá este correo como comprobante.'],
    facts: ['Número', 'Fecha y hora (Uruguay)', 'Correo'],
    next: 'Una persona va a buscar tu compra y hacer el reembolso a mano. Si falta un dato, te escribimos a este correo.',
    monthly: [
      'Esta solicitud no cancela tu aporte mensual. Podés cancelarlo en ',
      'la página de tu aporte',
    ],
    limits:
      'Este comprobante dice que recibimos la solicitud. No dice si hay una compra con este correo. Si no la hiciste vos, escribinos desde la página de contacto del sitio.',
    reason:
      'Recibís este correo porque alguien pidió la devolución de una compra en cambio-uruguay.com con esta dirección.',
  },
  en: {
    dates: 'en-GB',
    subject: 'We received your withdrawal request',
    title: 'We received your request',
    intro: ['You used the ', ' of cambio-uruguay.com. Keep this email as your receipt.'],
    facts: ['Number', 'Date and time (Uruguay)', 'Email'],
    next: 'A person will look for your purchase and make the refund by hand. If something is missing, we will write to this address.',
    monthly: [
      'This request does not cancel a monthly contribution. You can cancel it yourself on ',
      'your contribution page',
    ],
    limits:
      'This receipt says that we received the request. It does not say whether this address has a purchase. If it was not you, write to us from the contact page of the site.',
    reason:
      'You got this email because someone asked for the refund of a purchase on cambio-uruguay.com with this address.',
  },
  pt: {
    dates: 'pt-BR',
    subject: 'Recebemos seu pedido de arrependimento',
    title: 'Recebemos seu pedido',
    intro: ['Você usou o ', ' do cambio-uruguay.com. Guarde este e-mail como comprovante.'],
    facts: ['Número', 'Data e hora (Uruguai)', 'E-mail'],
    next: 'Uma pessoa vai procurar sua compra e fazer a devolução à mão. Se faltar um dado, escrevemos para este e-mail.',
    monthly: [
      'Este pedido não cancela sozinho uma contribuição mensal. Você pode cancelá-la na ',
      'página da sua contribuição',
    ],
    limits:
      'Este comprovante diz que recebemos o pedido. Não diz se há uma compra com este e-mail. Se não foi você, escreva para nós pela página de contato do site.',
    reason:
      'Você recebeu este e-mail porque alguém pediu a devolução de uma compra no cambio-uruguay.com com este endereço.',
  },
} as const

/**
 * The buyer's receipt of a «Botón de arrepentimiento» request. Anybody can type any address, so the
 * payment and the comment are not repeated here: this email never carries a stranger's words.
 */
export function withdrawalCopyEmail(request: StoredRequest, siteUrl: string): TransactionalEmail {
  const lang = request.locale === 'en' || request.locale === 'pt' ? request.locale : 'es'
  const copy = COPY[lang]
  const page = (path: string) => `${siteUrl}${lang === 'es' ? '' : `/${lang}`}${path}`
  const { html, text } = renderEmail({
    lang,
    preheader: `${copy.facts[0]}: ${request.reference}`,
    title: copy.title,
    intro: [copy.intro[0], { text: WITHDRAWAL_LABEL, href: page(WITHDRAWAL_PATH) }, copy.intro[1]],
    blocks: [
      {
        type: 'facts',
        rows: [
          [copy.facts[0], request.reference],
          [copy.facts[1], withdrawalMoment(request.createdAt, copy.dates)],
          [copy.facts[2], request.email],
        ],
      },
      { type: 'paragraph', content: copy.next },
      {
        type: 'paragraph',
        content: [
          copy.monthly[0],
          { text: copy.monthly[1], href: page('/cuenta/sin-publicidad') },
          '.',
        ],
      },
      { type: 'paragraph', tone: 'muted', content: copy.limits },
    ],
    footer: { reason: copy.reason },
  })
  return { subject: `${copy.subject} (${request.reference})`, html, text }
}

/** The owner's notice of the same request, with what is needed to find the payment and refund it. */
export function withdrawalNoticeEmail(request: StoredRequest): TransactionalEmail {
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: `Solicitud ${request.reference}: buscá el pago y hacé la devolución a mano.`,
    title: 'Pidieron la devolución de una compra',
    blocks: [
      {
        type: 'facts',
        rows: [
          ['Número', request.reference],
          ['Fecha y hora (Uruguay)', withdrawalMoment(request.createdAt)],
          ['Correo', request.email],
          ['Referencia del pago', request.payment || '—'],
          ['Idioma', request.locale],
        ],
      },
      ...(request.comment
        ? [{ type: 'paragraph' as const, content: request.comment, preserveLines: true }]
        : []),
      {
        type: 'list',
        ordered: true,
        items: [
          'Buscá el pago en Mercado Pago o PayPal. Comprobá que es de esta persona: cualquiera puede escribir un correo ajeno.',
          'Hacé la devolución a mano. La ley pide restituir de inmediato lo pagado.',
          'Si es un aporte mensual, cancelá también la suscripción.',
          'Respondé este correo: la respuesta le llega al comprador.',
        ],
      },
      {
        type: 'paragraph',
        tone: 'muted',
        content: ['Norma: ', { text: 'Ley 17.250, artículo 16', href: WITHDRAWAL_LAW_URL }, '.'],
      },
    ],
    footer: {
      reason: `Te llega porque alguien usó el «${WITHDRAWAL_LABEL}» de cambio-uruguay.com.`,
    },
  })
  return { subject: `[Cambio Uruguay] ${WITHDRAWAL_LABEL}: ${request.reference}`, html, text }
}
