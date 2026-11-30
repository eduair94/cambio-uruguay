// Lo relevado a mano de cada entidad, proyectado para el bloque «Cómo cambiar en <casa>».
//
// SÓLO DEL LADO DEL SERVIDOR. Importa `casasDirectory.ts` (3.000 líneas de reputación relevada),
// que el sitio mantiene fuera de los paquetes de la portada y de las páginas de cotización. Lo
// consume `server/api/casa-profile/[origin].get.ts`; el componente recibe unos pocos KB de JSON.
//
// DOS FUENTES, Y NO SE MEZCLAN:
//   - `CASAS_REPUTATION` (puntos a favor y en contra, año de fundación): el relevamiento de la
//     comparativa `/casas-de-cambio`, con su fecha `CASAS_LAST_RESEARCHED` y sus fuentes allá.
//   - `CASA_ACCESS` (pasos, comisiones y límites para TOMAR el precio): sólo lo que la propia
//     entidad publica, con el enlace y el día en que se leyó. Una entidad sin entrada no tiene
//     nada inventado: el bloque muestra los pasos genéricos de su canal y nada más.

import { CASAS_LAST_RESEARCHED, CASAS_REPUTATION } from './casasDirectory'
import { categoryForOrigin, type OriginCategory } from './exchangeChannel'

export interface CasaAccessSource {
  label: string
  url: string
}

/** Cómo se toma el precio de una entidad, según lo que ella misma publica. */
export interface CasaAccessProfile {
  /** Los pasos, en orden. Reemplazan a los genéricos del canal. */
  steps: string[]
  /** Comisiones y límites que rodean al cambio (cargar, retirar, transferir). */
  costs: { label: string; value: string }[]
  /** Aclaraciones que no son un paso ni un costo. */
  notes: string[]
  sources: CasaAccessSource[]
  /** Día en que se leyeron las fuentes, `AAAA-MM-DD`. */
  checkedOn: string
}

/**
 * Entidades cuyo acceso se leyó de su propia fuente.
 *
 * Prex, 30/11/2026: portada de prexcard.com («Comprá y vendé dólares 24/7», «Cargá pesos o dólares
 * desde cualquier banco o Abitab», el pie legal con Econstar y Fortigold) y su Cartilla de uso
 * (la tabla de cargos, comisiones y tarifas, y el párrafo de límites de carga). La cartilla no
 * lista ninguna comisión por cambiar moneda, y el texto dice exactamente eso: que no la lista.
 */
export const CASA_ACCESS: Readonly<Record<string, CasaAccessProfile>> = {
  prex: {
    steps: [
      'Pedí tu cuenta Prex desde la app o la web: se solicita con un formulario y no tiene costo de solicitud, de mantenimiento ni de renovación.',
      'Cargá pesos o dólares desde cualquier banco o en Abitab. Por banco, una carga de menos de $ 1.500 o US$ 50 paga comisión; por encima es gratis.',
      'En la app, comprá o vendé dólares: Prex lo ofrece las 24 horas, todos los días. El precio que ves en esta página es el que Prex le muestra a un usuario con la sesión iniciada.',
      'Los dólares quedan en tu cuenta Prex: los gastás con la tarjeta, los transferís o los retirás en efectivo, cada cosa con el costo de la tabla de abajo.',
    ],
    costs: [
      {
        label: 'Cambiar moneda',
        value:
          'La cartilla de Prex no lista una comisión por el cambio: lo que pagás es la diferencia entre compra y venta.',
      },
      {
        label: 'Cargar saldo',
        value:
          'Gratis desde US$ 50 o $ 1.500 por banco, y desde US$ 50 o $ 500 por red de cobranza. Por debajo: US$ 1,97 + IVA en dólares; en pesos, $ 56,56 + IVA por banco o $ 34,60 + IVA por red.',
      },
      {
        label: 'Retirar efectivo',
        value:
          'En cajero en Uruguay, US$ 3 + IVA si retirás dólares o $ 45 + IVA si retirás pesos. En una red de cobranza, US$ 1,90 + IVA o $ 35 + IVA.',
      },
      {
        label: 'Transferir a un banco',
        value:
          '$ 45 en pesos o US$ 1,90 en dólares por transferencia, IVA incluido. A Itaú y entre cuentas Prex, gratis.',
      },
      {
        label: 'Límites de carga',
        value:
          'Hasta US$ 10.000 por carga y por día, y US$ 15.000 acumulados; para pasar ese tope Prex pide información adicional.',
      },
    ],
    notes: [
      'Según el propio sitio de Prex, la cuenta la emite Econstar S.A. y la conversión de divisas la realiza Fortigold S.A.; las dos figuran como reguladas y supervisadas por el Banco Central del Uruguay.',
    ],
    sources: [
      { label: 'Cartilla de uso de Prex', url: 'https://www.prexcard.com/html/cartillaUso' },
      { label: 'Prex — sitio oficial', url: 'https://www.prexcard.com/' },
    ],
    checkedOn: '2026-11-30',
  },
}

/** Lo que el bloque necesita de una entidad además de sus cotizaciones. */
export interface CasaProfile {
  origin: string
  category: OriginCategory
  /** Año de fundación, o null si el relevamiento no lo encontró. */
  founded: string | null
  strengths: string[]
  weaknesses: string[]
  /** Fecha del relevamiento de puntos a favor y en contra; null si no hay ninguno. */
  researchedOn: string | null
  access: CasaAccessProfile | null
}

/** Cuántos puntos de cada lado se muestran: el resto está en la comparativa. */
const MAX_POINTS = 4

/**
 * Un monto no se parte entre el signo y la cifra: en un teléfono «$ 1.500» quedaba con el «$» al
 * final de un renglón y el número en el siguiente. El espacio pasa a ser de no separación al
 * armar el perfil, así los textos de arriba se siguen leyendo y editando con espacios comunes.
 */
const keepAmounts = (text: string): string => text.replace(/(\$) (?=\d)/g, '$1\u00A0')

function keepAccessAmounts(access: CasaAccessProfile): CasaAccessProfile {
  return {
    ...access,
    steps: access.steps.map(keepAmounts),
    costs: access.costs.map(cost => ({ label: cost.label, value: keepAmounts(cost.value) })),
    notes: access.notes.map(keepAmounts),
  }
}

/**
 * El perfil de una entidad. Nunca falla: un origen que el relevamiento no conoce devuelve su
 * categoría (una casa de cambio, salvo que `ORIGIN_CATEGORY` diga otra cosa) y listas vacías, y el
 * bloque se dibuja igual con los pasos de su canal.
 */
export function buildCasaProfile(origin: string): CasaProfile {
  const reputation = CASAS_REPUTATION.find(entry => entry.code === origin)
  const strengths = (reputation?.strengths ?? []).slice(0, MAX_POINTS)
  const weaknesses = (reputation?.weaknesses ?? []).slice(0, MAX_POINTS)
  return {
    origin,
    category: reputation?.category ?? categoryForOrigin(origin),
    founded: reputation?.founded ?? null,
    strengths,
    weaknesses,
    researchedOn: strengths.length || weaknesses.length ? CASAS_LAST_RESEARCHED : null,
    access: CASA_ACCESS[origin] ? keepAccessAmounts(CASA_ACCESS[origin]) : null,
  }
}
