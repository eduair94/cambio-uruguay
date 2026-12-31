// Content of `/web-para-tu-casa-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// The site's own service: a website for a home its owner rents by season. What it includes and its
// price were set by the owner of this site on 2026-12-30. Whoever asks for it leaves a contact; the
// request is private (server/models/HolidayHomeSiteRequest.ts) and no phone of ours is published.

import { looksLikeEmail } from './carSellRequest'
import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import type { PhotoTile } from './photoTile'

/** Day every figure below was read from its source. */
export const HOLIDAY_HOME_SITE_VERIFIED_AT = '2026-12-30'

export const HOLIDAY_HOME_SITE_SOURCES: readonly PageSource[] = [
  {
    label: 'Casa Allegra, la web de ejemplo',
    url: 'https://casaallegra.uy/',
    publisher: 'Casa Allegra',
  },
]

export const HOLIDAY_HOME_SITE_FAQS: readonly FaqItem[] = [
  {
    id: 'precio',
    question: '¿US$ 250 es el precio final?',
    answer:
      'Sí: la web, el recorrido 3D y el dominio .uy del primer año. No hay comisión por reserva.',
  },
  {
    id: 'dominio',
    question: '¿Qué pasa con el dominio después del primer año?',
    answer: 'Se renueva aparte. Antes de empezar te decimos cuánto sale y a nombre de quién queda.',
  },
  {
    id: 'airbnb',
    question: '¿Tengo que dejar Airbnb o Booking?',
    answer:
      'No. La web se suma: sirve para mandarla por WhatsApp y para quien te busca por tu nombre.',
  },
  {
    id: 'plano',
    question: '¿Qué hace falta para el recorrido 3D?',
    answer:
      'Fotos de cada ambiente y las medidas, o un plano. El 3D es aproximado y la página lo dice.',
  },
  {
    id: 'datos',
    question: '¿Quién ve los datos que dejo?',
    answer: 'Sólo nosotros, para contestarte. No se publican ni se le pasan a nadie.',
  },
]

export const HOLIDAY_HOME_SITE_PAGE: ContentPageMeta = {
  path: '/web-para-tu-casa-uruguay',
  title: 'Web para tu casa de temporada, con 3D',
  description:
    'Una página sólo de tu casa, con fotos, precios, fechas y un recorrido 3D para caminarla. US$ 250 en total, con el dominio .uy del primer año.',
  h1: 'Una web propia para tu casa de temporada, con recorrido 3D',
  eyebrow: 'ALQUILER DE TEMPORADA',
  icon: 'mdi-home-heart',
  lead: 'Una página sólo de tu casa: fotos, precios, fechas y un recorrido 3D para caminarla. Sale US$ 250 en total, con el dominio .uy del primer año.',
  verifiedAt: HOLIDAY_HOME_SITE_VERIFIED_AT,
  sources: HOLIDAY_HOME_SITE_SOURCES,
  faqs: HOLIDAY_HOME_SITE_FAQS,
  related: [
    {
      to: '/registro-alquiler-turistico-uruguay',
      label: 'Si tenés que inscribirte en el Ministerio de Turismo',
    },
    { to: '/alquiler-de-temporada-uruguay', label: 'Las reglas del contrato de temporada' },
  ],
}

const EXAMPLE_URL = 'https://casaallegra.uy/'

/** The example, by parts: each picture is a capture of that site. */
export const HOLIDAY_HOME_SITE_EXAMPLE: readonly PhotoTile[] = [
  {
    key: 'recorrido',
    title: 'Se camina en 3D',
    note: 'Por dentro y por fuera, desde el teléfono',
    href: `${EXAMPLE_URL}recorrido-3d`,
    photo: '/img/web-para-tu-casa/recorrido-3d.webp',
    alt: 'El frente de Casa Allegra en su recorrido 3D',
  },
  {
    key: 'portada',
    title: 'Tiene su propia cara',
    note: 'Nombre, dibujo y colores de esa casa',
    href: EXAMPLE_URL,
    photo: '/img/web-para-tu-casa/portada.webp',
    alt: 'La portada de Casa Allegra: la casa dibujada bajo su nombre',
  },
  {
    key: 'fechas',
    title: 'Fechas y precios',
    note: 'Qué está libre y cuánto sale la noche',
    href: `${EXAMPLE_URL}#fechas`,
    photo: '/img/web-para-tu-casa/fechas-y-precios.webp',
    alt: 'El calendario de enero de Casa Allegra, con las noches libres y su precio',
  },
  {
    key: 'fotos',
    title: 'Las fotos, grandes',
    note: 'Ordenadas por ambiente',
    href: EXAMPLE_URL,
    photo: '/img/web-para-tu-casa/piscina.webp',
    alt: 'La piscina de Casa Allegra',
  },
]

export const HOLIDAY_HOME_SITE_STEPS = [
  { title: 'Nos dejás tus datos', text: 'Tu nombre, un contacto y dónde queda la casa.' },
  {
    title: 'Nos pasás fotos y medidas',
    text: 'Te decimos cuáles faltan. Sirve un plano, aunque sea a mano.',
  },
  { title: 'La ves antes de publicar', text: 'La recorrés y pedís cambios. Nada sale sin tu sí.' },
  {
    title: 'Queda en internet',
    text: 'Con su dirección .uy, para mandarla por WhatsApp o ponerla en tus avisos.',
  },
] as const

export const HOLIDAY_HOME_SITE_REQUEST_PATH = '/api/web-para-tu-casa'

export interface HolidayHomeSiteRequest {
  name: string
  /** WhatsApp or email, as the person wrote it: many owners live abroad. */
  contact: string
  place: string
  /** The advert or the social profile of the home, if it has one. */
  link: string
}
export type HolidayHomeSiteRequestError = 'name' | 'contact' | 'place' | 'link'

const line = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''

function linkOf(value: string): string | null {
  if (!value) return ''
  // «@micasa»: how a person writes their Instagram.
  const handle = /^@([\w.]{1,30})$/.exec(value)?.[1]
  if (handle) return `https://www.instagram.com/${handle}/`
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
    return /\.[a-z][a-z0-9-]*$/i.test(url.hostname) && !url.username ? url.toString() : null
  } catch {
    return null
  }
}

/** One check for the form and the server: the clean request, or the first field that is wrong. */
export function holidayHomeSiteRequestOf(
  body: Record<string, unknown>
): { request: HolidayHomeSiteRequest } | { error: HolidayHomeSiteRequestError } {
  const name = line(body.name, 80)
  if (name.length < 2) return { error: 'name' }
  const contact = line(body.contact, 120)
  const digits = contact.replace(/\D/g, '')
  const phone = /^[+\d\s().-]+$/.test(contact) && digits.length >= 8 && digits.length <= 15
  if (!phone && !looksLikeEmail(contact)) return { error: 'contact' }
  const place = line(body.place, 120)
  if (place.length < 3) return { error: 'place' }
  const link = linkOf(line(body.link, 500))
  if (link === null) return { error: 'link' }
  return { request: { name, contact, place, link } }
}

export const HOLIDAY_HOME_SITE_REQUEST_MESSAGES: Record<HolidayHomeSiteRequestError, string> = {
  name: 'Decinos cómo te llamás.',
  contact: 'Un WhatsApp con su código de área, o un correo.',
  place: 'Decinos en qué zona queda la casa.',
  link: 'Revisá el enlace, o dejalo vacío.',
}
