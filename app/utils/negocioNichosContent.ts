// Los textos fijos de /donde-abrir-un-negocio-uruguay: preguntas, fuentes y qué sigue.
import type { ContentPageMeta } from './contentPage'
import { NICHES_PATH } from './negocioNichos'

export const PHARMACY_LAW_URL = 'https://www.impo.com.uy/bases/decretos-ley/15703-1985/6'
export const OPTICIAN_PERMIT_URL =
  'https://www.gub.uy/tramites/habilitacion-establecimientos-casas-opticas'

export const NICHES_PAGE: ContentPageMeta = {
  path: NICHES_PATH,
  title: 'Dónde abrir un negocio en Uruguay: qué falta por zona',
  h1: 'Dónde abrir un negocio en Uruguay',
  description:
    'Qué rubro falta en cada barrio de Montevideo y ciudad del interior: ferreterías, dentistas, veterinarias, gimnasios y más, con mapa y locales en alquiler.',
  eyebrow: 'ANÁLISIS',
  icon: 'mdi-store-search-outline',
  crumb: 'Dónde abrir un negocio',
  parents: [{ label: 'Negocios de Uruguay', path: '/negocios-uruguay' }],
  type: 'website',
  verifiedAt: '2026-12-30',
  card: {
    title: 'Dónde abrir un negocio en Uruguay',
    subtitle: 'Qué rubro falta en cada barrio y ciudad',
    tag: 'ANÁLISIS',
  },
  sources: [
    { label: 'Google Maps', url: 'https://www.google.com/maps', publisher: 'Google' },
    {
      label: 'Población del Censo 2023 por localidad y barrio',
      url: 'https://www.gub.uy/instituto-nacional-estadistica/politicas-y-gestion/tabulados-hogares-poblacion-censo-2023',
      publisher: 'INE',
    },
    {
      label: 'Dónde vive la gente adentro de cada zona, 2025 (CC BY 4.0)',
      url: 'https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2025/URY/v1/100m/constrained/',
      publisher: 'WorldPop, Universidad de Southampton',
    },
    {
      label: 'Decreto-ley 15.703, artículo 6: distancia y habitantes por farmacia',
      url: PHARMACY_LAW_URL,
      publisher: 'IMPO',
    },
    {
      label: 'Habilitación de casas de óptica',
      url: OPTICIAN_PERMIT_URL,
      publisher: 'Ministerio de Salud Pública',
    },
  ],
  faqs: [
    {
      id: 'seguro',
      question: '¿Si una zona aparece como «Falta», me va a ir bien ahí?',
      answer:
        'No lo sabemos. Quiere decir que hay menos negocios que en zonas con la misma gente y el mismo comercio.\nPuede ser una oportunidad. También puede ser que los vecinos compren en otro lado, que otros hayan cerrado o que no se consiga local. Recorré la zona antes de firmar un alquiler.',
    },
    {
      id: 'calculo',
      question: '¿Cómo saben cuántos negocios tendría que haber?',
      answer:
        'Lo aprendemos de las otras 139 zonas. Miramos cuántos hay según dos cosas:\n- Habitantes: cuánta gente vive ahí.\n- Comercio: cuántos negocios de los otros nueve rubros ya hay.\nEl Centro tiene pocos vecinos y mucho movimiento; por eso no alcanza con contar habitantes.',
    },
    {
      id: 'faltan-negocios',
      question: 'Conozco un negocio de la zona que no está contado. ¿Por qué?',
      answer:
        'Contamos los que Google Maps muestra. El que no tiene ficha no aparece, y eso pasa más en los barrios con menos comercio.\nSi en una zona muchos trabajan sin ficha, ahí puede faltar menos de lo que decimos.',
    },
    {
      id: 'farmacias',
      question: '¿Por qué en casi todas las ciudades la ley no deja abrir una farmacia?',
      answer:
        'Porque donde ya hay dos o más, una nueva se autoriza sólo si hay más de 5.000 habitantes por cada farmacia de la ciudad. Uruguay tiene cerca de una cada 3.300.\nAdemás tiene que quedar a 300 metros o más de las otras.',
      link: { label: 'Leer el artículo en IMPO', to: PHARMACY_LAW_URL },
    },
    {
      id: 'rubros',
      question: '¿Van a sumar otros rubros?',
      answer:
        'Sí, a medida que entren al directorio de negocios. Hoy comparamos diez: dentistas, ferreterías, farmacias, veterinarias, gomerías, cerrajerías, ópticas, gimnasios, peluquerías y barberías.',
    },
    {
      id: 'actualiza',
      question: '¿Cada cuánto se actualiza?',
      answer:
        'La cuenta se rehace todos los días. La lista de negocios se vuelve a leer cada cinco semanas y los locales en alquiler, todos los días.',
    },
  ],
  related: [
    { to: '/negocios-uruguay', label: 'Los negocios que ya hay, rubro por rubro' },
    { to: '/que-empresa-abrir-uruguay', label: 'Qué tipo de empresa te conviene abrir' },
    {
      to: '/ideas-de-negocio-para-retomar-uruguay',
      label: 'Ideas de negocio que otros dejaron por la mitad',
    },
    { to: '/alquileres-uruguay?type=local', label: 'Locales comerciales en alquiler' },
  ],
}
