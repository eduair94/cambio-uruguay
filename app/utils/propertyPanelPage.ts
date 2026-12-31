// Content of `/panel-inmobiliario`. PURE module: no Vue or Nuxt, relative imports only.
import type { ContentPageMeta } from './contentPage'
import { PROPERTY_PANEL_PATH } from './propertyPanel'

export const PROPERTY_PANEL_PAGE: ContentPageMeta = {
  path: PROPERTY_PANEL_PATH,
  title: 'Panel para dueños e inmobiliarias',
  description:
    'Seguí tus propiedades o las de una inmobiliaria: si están en precio, cuánto suelen tardar en irse y qué hace la competencia en cada zona.',
  h1: 'Panel para dueños e inmobiliarias',
  eyebrow: 'ALQUILER Y VENTA',
  icon: 'mdi-home-analytics',
  lead: 'Seguí tus propiedades, o todo lo que publica una inmobiliaria. Ves si están en precio, cuánto llevan publicadas y qué pasa en su zona.',
  verifiedAt: '2026-12-31',
  sources: [
    {
      label: 'Alquileres publicados que comparamos',
      url: 'https://cambio-uruguay.com/alquileres-uruguay',
      publisher: 'Cambio Uruguay',
    },
    {
      label: 'Ventas publicadas que comparamos',
      url: 'https://cambio-uruguay.com/venta-viviendas-uruguay',
      publisher: 'Cambio Uruguay',
    },
  ],
  faqs: [
    {
      id: 'precio',
      question: '¿Es gratis?',
      answer:
        'Sí, para diez propiedades y una inmobiliaria. El plan Completo sigue cien propiedades y cinco inmobiliarias, y el plan Empresa, mil y treinta.',
    },
    {
      id: 'por-encima',
      question: '¿Cuándo una propiedad está por encima de lo estimado?',
      answer:
        'Cuando pide al menos 15 % más que las parecidas. Una diferencia menor puede ser error del cálculo.',
    },
    {
      id: 'semanas',
      question: '¿De dónde salen las semanas que faltarían?',
      answer:
        'De cuánto tardaron en irse de cada portal los avisos parecidos que llevaban el mismo tiempo publicados. Es de alquileres: de ventas todavía no hay historia suficiente.',
    },
    {
      id: 'mia',
      question: '¿Tengo que ser el dueño para seguir una propiedad?',
      answer:
        'No. El panel lee avisos públicos y cualquiera puede seguirlos. Nadie se entera de lo que seguís.',
    },
    {
      id: 'actualizacion',
      question: '¿Cada cuánto se actualiza?',
      answer: 'Una vez por día. Un aviso nuevo aparece al día siguiente.',
    },
  ],
  related: [
    { to: '/cuanto-vale-mi-propiedad-uruguay', label: 'Cuánto pedir por una propiedad' },
    { to: '/web-para-tu-casa-uruguay', label: 'Una web para tu casa de temporada' },
    { to: '/inmobiliarias-uruguay', label: 'Inmobiliarias y sus avisos' },
  ],
}
