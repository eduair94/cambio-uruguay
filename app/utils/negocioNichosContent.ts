// Los textos fijos de /donde-abrir-un-negocio-uruguay: preguntas, fuentes y qué sigue.
import type { ContentPageMeta } from './contentPage'
import { NICHES_PATH } from './negocioNichos'

export const PHARMACY_LAW_URL = 'https://www.impo.com.uy/bases/decretos-ley/15703-1985/6'
export const OPTICIAN_PERMIT_URL =
  'https://www.gub.uy/tramites/habilitacion-establecimientos-casas-opticas'

export const NICHES_PAGE: ContentPageMeta = {
  path: NICHES_PATH,
  title: 'Dónde abrir un negocio en Uruguay por zona',
  h1: 'Dónde abrir un negocio en Uruguay',
  description:
    'Qué rubro falta en cada barrio y ciudad, cuánto cuesta abrirlo, cuánto dejaría por mes y en cuánto se recupera, con locales en alquiler y en venta.',
  eyebrow: 'ANÁLISIS',
  icon: 'mdi-store-search-outline',
  crumb: 'Dónde abrir un negocio',
  parents: [{ label: 'Negocios de Uruguay', path: '/negocios-uruguay' }],
  type: 'website',
  verifiedAt: '2026-12-30',
  card: {
    title: 'Dónde abrir un negocio en Uruguay',
    subtitle: 'Qué falta en cada zona y cuánto dejaría',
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
      id: 'cuentas',
      question: '¿De dónde sale cuánto dejaría un negocio?',
      answer:
        'De sumar y restar lo que se sabe de cada parte:\n- Ventas: lo que gastan los hogares en el rubro y los precios publicados, ajustados por el ingreso de la zona y por cuántos ya hay.\n- Alquiler y compra: los avisos de locales de la zona, según el tamaño.\n- Sueldos: el mínimo del laudo de cada rubro, con aportes y aguinaldo.\n- Impuestos: los de 2027, con el régimen que le conviene a esa empresa.\n- Equipos y obra: precios publicados en Uruguay.\nCada rubro dice qué fuentes usa y qué es lo más flojo de su cuenta.',
    },
    {
      id: 'precision',
      question: '¿Qué tan precisa es?',
      answer:
        'Sirve para comparar y para saber qué preguntar, no para decidir sola. Ningún negocio publica sus ventas, y entre dos locales iguales la diferencia es enorme: por eso mostramos un rango.\nSi conseguís un alquiler real o un presupuesto, cambiá esos números en la página y se vuelve a calcular.',
    },
    {
      id: 'no-cierra',
      question: '¿Por qué en tantas zonas no llega a cubrir el sueldo del dueño?',
      answer:
        'Porque la cuenta es la de un local nuevo que hace todo en regla: paga alquiler de mercado, sueldos con aportes e impuestos.\nMuchos de los que ya están abiertos tienen el local propio, trabajan en familia o pagan un alquiler viejo. También hay muchos que cierran: de cada 100 comercios que abren, 56 no llegan a los tres años.',
    },
    {
      id: 'comprar',
      question: '¿Conviene comprar el local o alquilarlo?',
      answer:
        'Al elegir un rubro y una zona mostramos las dos cosas. Comprar ahorra el alquiler, y ese ahorro rinde entre 6 % y 10 % por año sobre lo que cuesta el local.\nPero hay que poner mucha más plata y queda toda en un solo lugar. Si el negocio no anda, un alquiler se deja; un local hay que venderlo.',
    },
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
        'Lo aprendemos de las otras 139 zonas. Miramos cuántos hay según dos cosas:\n- Habitantes: cuánta gente vive ahí.\n- Comercio: cuántos negocios de los otros rubros ya hay.\nEl Centro tiene pocos vecinos y mucho movimiento; por eso no alcanza con contar habitantes.',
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
    },
    {
      id: 'rubros',
      question: '¿Van a sumar otros rubros?',
      answer:
        'Sí, a medida que entren al directorio de negocios. Hoy están en la cuenta dentistas, ferreterías, farmacias, veterinarias, gomerías, cerrajerías, ópticas, gimnasios, peluquerías, barberías y carnicerías.',
    },
    {
      id: 'actualiza',
      question: '¿Cada cuánto se actualiza?',
      answer:
        'La cuenta se rehace todos los días. La lista de negocios se vuelve a leer cada cinco semanas y los locales en alquiler y en venta, todos los días. Los sueldos, impuestos y precios de equipos son de diciembre de 2026.',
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
