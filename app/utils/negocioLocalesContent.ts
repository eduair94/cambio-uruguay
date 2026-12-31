// Los textos fijos de /donde-abrir-un-restaurante-uruguay: qué preguntar, preguntas frecuentes, fuentes y qué sigue.
//
// Los portales publican locales sin decir para qué sirven, y las guías de «abrir un restaurante» no traen cifras de acá.
import type { ContentPageMeta } from './contentPage'
import { PREMISES_PATH } from './negocioLocales'
import { NICHES_PATH } from './negocioNichos'

const FOOD_PERMIT_URL = 'https://www.gub.uy/tramites/habilitacion-local-runaev'
const FIRE_PERMIT_URL = 'https://www.impo.com.uy/bases/decretos/372-2023'
const SURVIVAL_URL =
  'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/1%20-%20Proporcion%20de%20empresas%20sobrevivientes.pdf'

export const PREMISES_ASK: readonly string[] = [
  '**La salida de humo.** Si hay un ducto hasta la azotea o si te dejan ponerlo. En un edificio puede hacer falta el permiso de los demás dueños.',
  '**El reglamento del edificio.** Muchos no dejan poner comida. Pedilo por escrito.',
  '**La luz y el gas.** Si tiene corriente trifásica y cuánta potencia. Un horno o una freidora no andan con la de una casa.',
  '**El desagüe.** Si tiene cámara de grasa y cuántos baños hay.',
  `**La habilitación.** Preguntá en la Intendencia si en esa dirección se puede. El [registro de locales de comida](${FOOD_PERMIT_URL}) y [Bomberos](${FIRE_PERMIT_URL}) son aparte.`,
  '**La llave.** Si la piden además del alquiler, preguntá qué incluye: equipos, habilitaciones y clientes no son lo mismo.',
  '**La gente que pasa.** Andá un martes al mediodía y un viernes a la noche. Contá cuántos pasan y cuántos entran a comer cerca.',
]

export const PREMISES_PAGE: ContentPageMeta = {
  path: PREMISES_PATH,
  title: 'Dónde abrir un restaurante: locales y cuentas',
  h1: 'Dónde abrir un restaurante en Uruguay',
  description:
    'Cada local en alquiler o en venta, con la comida que cerraría mejor ahí: cuánto hay que poner, cuánto dejaría por mes y cuántos compiten cerca.',
  eyebrow: 'ANÁLISIS',
  icon: 'mdi-silverware-variant',
  crumb: 'Dónde abrir un restaurante',
  parents: [{ label: 'Dónde abrir un negocio', path: NICHES_PATH }],
  type: 'website',
  verifiedAt: '2026-12-31',
  card: {
    title: 'Dónde abrir un restaurante',
    subtitle: 'Qué comida cerraría mejor en cada local',
    tag: 'ANÁLISIS',
  },
  sources: [
    { label: 'Google Maps', url: 'https://www.google.com/maps', publisher: 'Google' },
    {
      label: 'Oficinas, bancos, centros de salud y playas (ODbL)',
      url: 'https://www.openstreetmap.org/copyright',
      publisher: '© colaboradores de OpenStreetMap',
    },
    {
      label: 'Viajes en ómnibus por parada, octubre de 2026',
      url: 'https://catalogodatos.gub.uy/dataset/intendencia-montevideo-viajes-realizados-en-los-omnibus-del-sistema-de-transporte-metropolitano',
      publisher: 'Intendencia de Montevideo',
    },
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
      label: 'Cuántas empresas siguen abiertas a los tres años',
      url: SURVIVAL_URL,
      publisher: 'INE',
    },
    {
      label: 'Habilitación de locales de comida (RUNAEV)',
      url: FOOD_PERMIT_URL,
      publisher: 'gub.uy',
    },
    {
      label: 'Decreto 372/023: habilitación de Bomberos',
      url: FIRE_PERMIT_URL,
      publisher: 'IMPO',
    },
  ],
  faqs: [
    {
      id: 'de-cien',
      question: '¿Qué quiere decir «cubrirían los costos 60 de 100»?',
      answer:
        'Pensá en cien locales como ése, con ese alquiler y en esa cuadra. Sesenta venderían lo que hace falta para pagar todo y el sueldo del dueño.\nEl cálculo mira cuánto varían las ventas entre locales del mismo tipo. No sabe si vas a cocinar bien ni si vas a tener buen precio.',
    },
    {
      id: 'cierran',
      question: 'Si cierran 67 de cada 100, ¿por qué acá las chances son más altas?',
      answer:
        'Porque la cuenta toma como típico lo que venden los que siguen abiertos. Los que vendían menos ya cerraron y no los vemos.\nTambién supone que el local ya se hizo conocido. Los primeros meses se vende menos: por eso en «hay que poner» hay plata para aguantarlos.',
    },
    {
      id: 'aviso',
      question: '¿El local sirve seguro para comida?',
      answer:
        'No. Sacamos los avisos que dicen que no, y marcamos los que dicen que ya fue de comida o que sirve.\nLa mayoría no dice nada. En ésos hay que preguntar por el ducto, la corriente trifásica y el reglamento del edificio.',
    },
    {
      id: 'punto',
      question: '¿El punto del mapa es exacto?',
      answer:
        'No siempre. Muchos portales marcan la cuadra o el centro de la zona, y no la puerta.\nAntes de creer en los vecinos o en los ómnibus de un local, fijate en el aviso que la dirección sea ésa.',
    },
    {
      id: 'comprar',
      question: '¿Me conviene comprar el local o alquilarlo?',
      answer:
        'Al comprar no pagás alquiler y te queda más por mes, pero hay que poner mucha más plata.\nSi es tu primer local de comida, alquilar deja salir antes: si no funciona, dejás el alquiler y no tenés que vender una propiedad.',
    },
    {
      id: 'verano',
      question: '¿Y en Punta del Este, Piriápolis o La Paloma?',
      answer:
        'Ahí casi todo se vende en verano, y las opiniones de Google también son de esos meses. Por eso no sumamos ventas por tener una buena cuadra.\nPreguntá cuánto vende el lugar en julio antes de pagar un alquiler anual.',
    },
    {
      id: 'actualiza',
      question: '¿Cada cuánto se actualiza?',
      answer:
        'Los locales y las cuentas, todos los días. Los negocios que compiten se vuelven a leer cada cinco semanas. Los sueldos, los impuestos y los precios de equipos son de diciembre de 2026.',
    },
  ],
  related: [
    { to: NICHES_PATH, label: 'Qué otros negocios faltan en cada zona' },
    { to: '/negocios-uruguay', label: 'Los locales de comida que ya hay' },
    { to: '/que-empresa-abrir-uruguay', label: 'Qué tipo de empresa te conviene abrir' },
    { to: '/cuanto-cuesta-un-empleado-uruguay', label: 'Cuánto cuesta un empleado' },
  ],
}
