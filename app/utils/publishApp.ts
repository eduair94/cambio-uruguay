// Content of `/publicar-app-uruguaya`. PURE module: no Vue or Nuxt, relative imports only.
//
// The address to send somebody who made an app, a website or a game here and wants people to find it.
// The form was only at the foot of the directory. What gets in is what the daily review of the
// directory asks of every project (classes/apps-uy/fichas/README.md).

import type { AppsHechasCard } from './appsHechasDirectory'
import { HECHAS_EN_UY_PATH, HECHAS_EN_UY_THREAD } from './appsHechasEnUruguay'
import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import type { PhotoTile } from './photoTile'
import type { FeedbackLine } from './siteFeedback'

export const PUBLISH_APP_PATH = '/publicar-app-uruguaya'

/** Day the rules below were last checked against the ones of the directory. */
export const PUBLISH_APP_VERIFIED_AT = '2027-01-01'

/** What the form asks for besides «Qué hace» and the email. */
export const PUBLISH_APP_LINES: readonly FeedbackLine[] = [
  {
    key: 'name',
    label: 'Nombre de la app, web o juego',
    placeholder: 'Ej.: Ómnibus Ya',
    error: 'Decinos cómo se llama.',
  },
  {
    key: 'link',
    label: 'Enlace a su web o a su tienda',
    placeholder: 'Ej.: omnibusya.uy',
    error: 'Revisá el enlace: tiene que abrir su web o su ficha de tienda.',
    link: true,
  },
]

export const PUBLISH_APP_PROMPT = {
  label: '¿Qué hace y para quién?',
  placeholder: 'Ej.: muestra dónde viene el ómnibus y avisa cuando falta poco. Gratis, en Android.',
} as const

export const PUBLISH_APP_RULES = [
  {
    topic: 'Qué es',
    yes: 'Una app, una web, un juego, una herramienta o una biblioteca de código.',
    no: 'Una consultora, un curso, una vacante o un portafolio personal.',
  },
  {
    topic: 'Si se puede usar',
    yes: 'Cualquiera la abre y la usa hoy, gratis o pagando. Un juego entra antes de salir si ya tiene su ficha de Steam.',
    no: 'Una lista de espera, una beta cerrada o una demo sin terminar.',
  },
  {
    topic: 'Quién está detrás',
    yes: 'Su web o su tienda dicen qué empresa, marca o persona la hace.',
    no: 'Una web sin firma, o una recién creada de la que no hay otra señal: ni tienda, ni reseñas, ni menciones.',
  },
  {
    topic: 'De dónde es',
    yes: 'La hicieron uruguayos o está hecha para Uruguay, y se ve en su web, en su tienda o donde la presentaste.',
    no: 'Un proyecto de afuera sin relación con el país.',
  },
  {
    topic: 'Que no haga daño',
    yes: 'Hace lo que dice, sin engañar a quien la usa.',
    no: 'Apuestas, préstamos, criptomonedas, promesas de ganancias, contenido para adultos, datos personales de otros o copias de una marca.',
  },
] as const

export const PUBLISH_APP_STEPS = [
  {
    title: 'Nos mandás el enlace',
    text: 'Con el nombre y una frase alcanza. No hay que registrarse.',
  },
  {
    title: 'La revisamos en su web o en su tienda',
    text: 'Miramos que funcione, qué hace, cuánto sale, qué datos pide y de dónde es.',
  },
  {
    title: 'Escribimos su ficha',
    text: 'Sale de lo que dice tu propia web: qué hace, para quién, precio y plataformas.',
  },
  {
    title: 'Queda en el directorio',
    text: 'Con un enlace directo a tu web y a tus tiendas. Si dejaste tu correo, te contestamos.',
  },
] as const

/** The newest of the list that have a picture: what the page shows as an example. */
export function publishAppExamples(
  items: readonly Pick<AppsHechasCard, 'id' | 'name' | 'image'>[],
  localePath: (path: string) => string = path => path,
  count = 4
): PhotoTile[] {
  return items
    .filter(item => item.image)
    .slice(0, count)
    .map(item => ({
      key: item.id,
      title: item.name,
      href: localePath(`${HECHAS_EN_UY_PATH}/${item.id}`),
      photo: item.image!.src,
      alt: `La pantalla de ${item.name}`,
    }))
}

export const PUBLISH_APP_SOURCES: readonly PageSource[] = [
  {
    label: 'El hilo con el que empezó la lista',
    url: HECHAS_EN_UY_THREAD.url,
    publisher: HECHAS_EN_UY_THREAD.subreddit,
  },
]

export const PUBLISH_APP_FAQS: readonly FaqItem[] = [
  {
    id: 'cuanto-sale',
    question: '¿Cuánto sale aparecer?',
    answer: 'Nada. Tampoco se paga para salir primero, y los enlaces no son de afiliados.',
  },
  {
    id: 'cuanto-demora',
    question: '¿Cuánto demora?',
    answer:
      'Miramos proyectos nuevos todos los días, pero no te prometemos una fecha. Si dejás tu correo, te avisamos cuando esté publicada o te decimos qué le falta.',
  },
  {
    id: 'de-otra-persona',
    question: '¿Puedo mandar la app de otra persona?',
    answer:
      'Sí, si ya es pública. La ficha dice qué hace la app y no nombra a la persona que la hizo. Sólo nombra a un estudio o a una marca cuando su web lo dice.',
  },
  {
    id: 'solo-github',
    question: '¿Y si sólo está en GitHub?',
    answer:
      'Entra si el repositorio es de una organización. El de un perfil personal no lo enlazamos, porque publicaría el nombre de quien la hizo: ahí hace falta una web o una ficha de tienda.',
  },
  {
    id: 'corregir',
    question: '¿Cómo corrijo o saco una ficha?',
    answer:
      'Al pie de cada ficha hay un formulario para avisar qué cambió. También podés usar el de esta página y pedir que la saquemos.',
  },
]

export const PUBLISH_APP_PAGE: ContentPageMeta = {
  path: PUBLISH_APP_PATH,
  title: 'Publicá tu app uruguaya, gratis',
  description:
    'Mandá tu app, web o juego hecho en Uruguay. Lo revisamos y, si encaja, queda en el directorio con su ficha y su enlace. Gratis y sin crear una cuenta.',
  h1: 'Publicá tu app uruguaya, gratis',
  eyebrow: 'APPS HECHAS EN URUGUAY',
  icon: 'mdi-rocket-launch-outline',
  lead: 'Mandanos tu app, tu web o tu juego. Lo revisamos y, si encaja, queda en el directorio con su ficha y un enlace directo. Es gratis y no hace falta una cuenta.',
  verifiedAt: PUBLISH_APP_VERIFIED_AT,
  sources: PUBLISH_APP_SOURCES,
  faqs: PUBLISH_APP_FAQS,
  related: [
    { to: HECHAS_EN_UY_PATH, label: 'Las apps y webs que ya están' },
    { to: '/juegos-hechos-en-uruguay', label: 'Los juegos que ya están' },
    { to: '/nichos-de-apps-uruguay', label: 'Qué app falta en Uruguay' },
    { to: '/que-empresa-abrir-uruguay', label: 'Qué empresa abrir si empezás a cobrar' },
  ],
}
