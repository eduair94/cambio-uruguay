// /juegos-hechos-en-uruguay: los juegos de estudios y desarrolladores uruguayos. La lista sale de la
// misma colección que las apps (`hechasenuyapps`) y la sirve /api/apps-hechas?coleccion=juegos
// (utils/appsHechasDirectory.ts); acá está lo que la página dice alrededor.
//
// Qué entra: un juego publicado o anunciado, con una fuente propia (su web o su ficha de tienda), y
// algo que lo ubique en Uruguay. Cada ficha dice cuál de los escalones de `HechaEnUyOrigin` es.
import type { PageLink } from './contentPage'
import type { PageSeo } from './pageSeo'
import { JUEGOS_HECHOS_EN_UY_PATH } from './appsHechasEnUruguay'

export const JUEGOS_HECHOS_PAGE = {
  path: JUEGOS_HECHOS_EN_UY_PATH,
  title: 'Videojuegos uruguayos: juegos hechos acá',
  description:
    'De Kingdom Rush al truco: juegos de estudios y desarrolladores de Uruguay para PC, celular y navegador, con su precio en pesos y dónde jugarlos.',
  crumb: 'Juegos hechos en Uruguay',
  type: 'website',
  verifiedAt: '2026-12-23',
  keywords: ['videojuegos uruguayos', 'juegos uruguayos', 'estudios de videojuegos uruguay'],
  card: {
    title: 'Juegos hechos por uruguayos',
    subtitle: 'Para PC, celular y navegador, con su precio en pesos y dónde jugarlos',
    tag: 'LISTA',
  },
  sources: [
    {
      label: 'Cámara Uruguaya de Videojuegos',
      url: 'https://cavi.uy/',
      publisher: 'CAVI',
    },
    {
      label: 'El país se consolida como exportador global de videojuegos (24/4/2026)',
      url: 'https://www.uruguayxxi.gub.uy/es/noticias/articulo/uruguay-juega-en-serio-el-pais-se-consolida-como-exportador-global-de-videojuegos/',
      publisher: 'Uruguay XXI',
    },
  ],
} as const satisfies PageSeo

export const JUEGOS_HECHOS_RELATED: readonly PageLink[] = Object.freeze([
  {
    to: '/apps-hechas-en-uruguay',
    label: 'Apps hechas en Uruguay',
    note: 'Lo que no es un juego: ómnibus, gastos, cine y herramientas de desarrolladores de acá.',
  },
  {
    to: '/mercado-it-uruguay',
    label: 'El mercado IT según r/CharruaDevs',
    note: 'Cómo ve la comunidad el trabajo en software en Uruguay.',
  },
  {
    to: '/computadoras-usadas-uruguay',
    label: 'Computadoras usadas',
    note: 'Qué se pide hoy por una PC para jugar, pieza por pieza.',
  },
])
