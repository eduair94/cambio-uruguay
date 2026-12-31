// app/utils/boletoMontevideo.ts
// Datos de /precio-del-boleto-montevideo: lo que sale cada viaje en el transporte colectivo
// urbano de Montevideo, según la tabla que publica la Intendencia.
//
// POR QUÉ EXISTE: el sitio ya tenía página propia para cada costo de ANDAR EN AUTO —la nafta, la
// patente, las multas, los peajes, el IMESI de los eléctricos, el costo por mes de cada modo— y
// ninguna para el costo de NO tener auto, que es el que paga la mayoría. El boleto aparecía sólo
// como insumo de otras cuentas: `lowWage.ts` lo usa para «dos boletos por día, veintidós días»,
// `costOfLiving.ts` para el transporte del hogar y `transportAssumptions.ts` como una línea del
// comparador de modos. La pregunta que llega —cuánto sale el boleto, cuánto el de dos horas, qué
// paga un jubilado o un estudiante, cuánto más sale pagar en efectivo— no la contestaba ninguna.
//
// LO QUE DELIBERADAMENTE NO SE PUBLICA:
//
//   1. NINGUNA TARIFA DEL INTERIOR. El STM es el sistema de Montevideo; las tarifas urbanas de
//      cada departamento las fija su propia intendencia y las de larga distancia el MTOP: son otras
//      fuentes y otra página. La excepción, desde el 22/12/2026, es el SUBURBANO: sale de Montevideo
//      hacia Canelones y San José, quien pregunta por «el boleto» también pregunta por ése, y va en
//      su propia sección con su propia fuente (resolución del MTOP), nunca mezclado con la tabla IM.
//
//   2. NINGÚN PRECIO PROYECTADO. Entra una tarifa cuando la Intendencia la publica, con el día en
//      que empieza (`BOLETO_TABLAS`), y cambia sola ese día. Multiplicar por la inflación daría una
//      tabla verosímil y sería una cifra nuestra con cara de dato oficial.
//
//   3. NINGUNA ARMONIZACIÓN DE LA LÍNEA «DIFERENCIAL». La propia página oficial enumera dos
//      conjuntos de líneas distintos para el mismo boleto según cómo se pague (ver
//      `DIFERENCIAL_DISCREPANCIA`). Se reproducen los dos tal como están publicados y se dice que
//      no coinciden. Elegir uno "porque seguro es el bueno" sería inventar la respuesta a algo que
//      la fuente no responde.
//
// FUENTES PRIMARIAS, leídas el 2026-12-31 (ver `BOLETO_SOURCES`):
//   - Intendencia de Montevideo — «Ajuste anual del boleto del sistema urbano», del 30/12/2026: la
//     tarifa que rige desde la hora cero del 1/1/2027, con tarjeta y en efectivo, y las dos
//     devoluciones que siguen ($2 al usuario frecuente, $16 por boleto con la TUS, acumulables).
//   - Intendencia de Montevideo — «Tarifas del transporte colectivo urbano»: la tarifa de 2026, el
//     costo de las tarjetas, el mínimo de recarga, las líneas del diferencial y la tabla del boleto
//     TUS por tipo de viaje. Al 31/12/2026 seguía con los precios de 2026.

import { diaUruguay } from './salarioMinimoVigente'

export interface BoletoSource {
  readonly label: string
  readonly url: string
}

/** Fecha en la que se contrastó todo este archivo contra las fuentes oficiales. */
export const BOLETO_VERIFIED_AT = '2026-12-31'

export const BOLETO_SOURCE_URL =
  'https://montevideo.gub.uy/tipo/area-tematica/sistema-de-transporte-metropolitano/tarifas-del-transporte-colectivo-urbano'

export const BOLETO_AJUSTE_2027_URL =
  'https://montevideo.gub.uy/noticias/ajuste-anual-del-boleto-del-sistema-urbano'

export const BOLETO_SOURCES: readonly BoletoSource[] = Object.freeze([
  {
    label:
      'Intendencia de Montevideo — Ajuste anual del boleto del sistema urbano (tarifas desde el 1.º de enero de 2027)',
    url: BOLETO_AJUSTE_2027_URL,
  },
  {
    label:
      'Intendencia de Montevideo — Tarifas del transporte colectivo urbano (tarifas de 2026, tarjetas y boleto TUS)',
    url: BOLETO_SOURCE_URL,
  },
  {
    label: 'Intendencia de Montevideo — Locales de atención a usuarios STM',
    url: 'https://montevideo.gub.uy/areas-tematicas/movilidad/sistema-de-transporte-metropolitano/locales-de-atencion-usuarios-stm',
  },
])

/** Un renglón de la tabla oficial. `id` se comparte entre las dos formas de pago cuando existe en ambas. */
export interface Tarifa {
  readonly id: string
  /** El nombre tal como lo publica la Intendencia. */
  readonly label: string
  /** Pesos uruguayos. Puede tener centésimos: el estudiante y el prepago los tienen. */
  readonly precio: number
  /** Aclaración publicada en la propia tabla, cuando la trae. */
  readonly nota?: string
}

/** Lo que cuesta cada boleto desde un día, según cómo se pague. */
export interface TablaBoleto {
  /** Primer día en que rige, `AAAA-MM-DD`. */
  readonly desde: string
  /** El mismo día, escrito. */
  readonly desdeTexto: string
  /** La página de la Intendencia que publica estos precios. */
  readonly fuenteUrl: string
  /** Dinero electrónico o pospago. */
  readonly conTarjeta: readonly Tarifa[]
  /** No incluye estudiante ni prepago: la Intendencia no publica precio en efectivo para ellos. */
  readonly enEfectivo: readonly Tarifa[]
}

const NOTA_UNA_HORA = 'Habilita dos ómnibus urbanos, tres en los puntos de intercambio.'

/**
 * La página oficial enumera DOS conjuntos de líneas para el boleto diferencial, uno en la tabla de
 * tarjeta y otro en la de efectivo, y la de efectivo incluye dos líneas más (D 2 y D 3). No es un
 * error de lectura ni algo que esta página pueda resolver: son los dos textos publicados.
 */
export const DIFERENCIAL_DISCREPANCIA = Object.freeze({
  conTarjeta: 'D 1, 5, 8, 9, 10 y 11',
  enEfectivo: 'D 1, 2, 3, 5, 8, 9, 10 y 11',
  soloEnEfectivo: Object.freeze(['D 2', 'D 3']),
})

type Precios<Id extends string> = Readonly<Record<Id, number>>

/** Los renglones con tarjeta, en el orden de la tabla oficial para poder cotejarlos uno a uno. */
const conTarjeta = (
  p: Precios<
    | 'unaHora'
    | 'dosHoras'
    | 'jubiladoA'
    | 'jubiladoB'
    | 'estudianteA'
    | 'estudianteB'
    | 'zonal'
    | 'centrico'
    | 'prepago'
    | 'diferencial'
    | 'metropolitana'
  >
): readonly Tarifa[] =>
  Object.freeze([
    { id: 'una-hora', label: '1 hora', precio: p.unaHora, nota: NOTA_UNA_HORA },
    { id: 'dos-horas', label: '2 horas', precio: p.dosHoras },
    { id: 'jubilado-a', label: 'Jubilado categoría A', precio: p.jubiladoA },
    { id: 'jubilado-b', label: 'Jubilado categoría B', precio: p.jubiladoB },
    { id: 'estudiante-a', label: 'Estudiante categoría A', precio: p.estudianteA },
    { id: 'estudiante-b', label: 'Estudiante categoría B', precio: p.estudianteB },
    { id: 'zonal', label: 'Zonal', precio: p.zonal },
    { id: 'centrico', label: 'Céntrico', precio: p.centrico },
    {
      id: 'prepago-nominado',
      label: 'Prepago nominado (abono institucional)',
      precio: p.prepago,
    },
    {
      id: 'diferencial',
      label: 'Diferencial',
      precio: p.diferencial,
      nota: `Líneas ${DIFERENCIAL_DISCREPANCIA.conTarjeta}.`,
    },
    {
      id: 'combinacion-metropolitana',
      label: 'Combinación metropolitana',
      precio: p.metropolitana,
    },
  ])

/** Los renglones en efectivo, en el orden de la tabla oficial. */
const enEfectivo = (
  p: Precios<
    | 'unaHora'
    | 'dosHoras'
    | 'jubiladoA'
    | 'jubiladoB'
    | 'zonal'
    | 'centrico'
    | 'diferencial'
    | 'metropolitana'
  >
): readonly Tarifa[] =>
  Object.freeze([
    { id: 'una-hora', label: 'Común y 1 hora', precio: p.unaHora },
    { id: 'dos-horas', label: '2 horas', precio: p.dosHoras },
    { id: 'jubilado-a', label: 'Jubilado categoría A', precio: p.jubiladoA },
    { id: 'jubilado-b', label: 'Jubilado categoría B', precio: p.jubiladoB },
    { id: 'zonal', label: 'Zonal', precio: p.zonal },
    { id: 'centrico', label: 'Céntrico', precio: p.centrico },
    {
      id: 'diferencial',
      label: 'Diferencial',
      precio: p.diferencial,
      nota: `Líneas ${DIFERENCIAL_DISCREPANCIA.enEfectivo}.`,
    },
    {
      id: 'combinacion-metropolitana',
      label: 'Combinación metropolitana',
      precio: p.metropolitana,
    },
  ])

/**
 * Las tarifas publicadas, de la más vieja a la más nueva. La siguiente se agrega al final cuando la
 * Intendencia la publica, y el sitio entero la toma el día en que empieza. El precio de 1 hora con
 * tarjeta tiene su espejo en `BOLETO_STEPS` (classes/figures/bands.ts).
 */
export const BOLETO_TABLAS: readonly TablaBoleto[] = Object.freeze([
  {
    desde: '2026-01-05',
    desdeTexto: '5 de enero de 2026',
    fuenteUrl: BOLETO_SOURCE_URL,
    conTarjeta: conTarjeta({
      unaHora: 52,
      dosHoras: 78,
      jubiladoA: 14,
      jubiladoB: 23,
      estudianteA: 28.5,
      estudianteB: 39.9,
      zonal: 27,
      centrico: 38,
      prepago: 46.8,
      diferencial: 78,
      metropolitana: 80,
    }),
    enEfectivo: enEfectivo({
      unaHora: 64,
      dosHoras: 97,
      jubiladoA: 17,
      jubiladoB: 26,
      zonal: 34,
      centrico: 48,
      diferencial: 97,
      metropolitana: 80,
    }),
  },
  {
    desde: '2027-01-01',
    desdeTexto: '1.º de enero de 2027',
    fuenteUrl: BOLETO_AJUSTE_2027_URL,
    conTarjeta: conTarjeta({
      unaHora: 54.5,
      dosHoras: 83,
      jubiladoA: 15,
      jubiladoB: 25,
      estudianteA: 29.9,
      estudianteB: 41.9,
      zonal: 28,
      centrico: 40,
      prepago: 47,
      diferencial: 83,
      metropolitana: 82,
    }),
    enEfectivo: enEfectivo({
      unaHora: 68,
      dosHoras: 103,
      jubiladoA: 18,
      jubiladoB: 28,
      zonal: 36,
      centrico: 51,
      diferencial: 103,
      metropolitana: 82,
    }),
  },
])

/** La tarifa que rige en `now`, y la siguiente ya publicada, si hay. */
export function boletoEn(now: Date): { vigente: TablaBoleto; proxima: TablaBoleto | null } {
  const dia = diaUruguay(now)
  const i = Math.max(BOLETO_TABLAS.filter(t => t.desde <= dia).length - 1, 0)
  return { vigente: BOLETO_TABLAS[i]!, proxima: BOLETO_TABLAS[i + 1] ?? null }
}

/** El precio de un boleto dentro de una de las dos listas de una tabla. */
export const precioBoleto = (tarifas: readonly Tarifa[], id: string): number =>
  tarifas.find(t => t.id === id)!.precio

/**
 * La tarifa vigente para las páginas que usan el boleto como un dato más. Se resuelve al cargar el
 * módulo, como `SMN_HOY`: el servidor la toma en cada arranque y cada deploy lo reinicia. Una ruta de
 * la API usa `boletoEn(new Date())` en cada pedido.
 */
export const BOLETO_HOY = boletoEn(new Date()).vigente

export interface CambioBoleto {
  readonly id: string
  readonly label: string
  readonly tarjeta: { readonly antes: number; readonly despues: number }
  /** `null` cuando la Intendencia no publica ese boleto en efectivo. */
  readonly efectivo: { readonly antes: number; readonly despues: number } | null
}

/** Renglón por renglón, lo que cuesta cada boleto en dos tarifas publicadas. */
export function cambiosBoleto(antes: TablaBoleto, despues: TablaBoleto): CambioBoleto[] {
  const publicado = (tarifas: readonly Tarifa[], id: string) => tarifas.some(t => t.id === id)
  return despues.conTarjeta.map(({ id, label, precio }) => ({
    id,
    label,
    tarjeta: { antes: precioBoleto(antes.conTarjeta, id), despues: precio },
    efectivo:
      publicado(antes.enEfectivo, id) && publicado(despues.enEfectivo, id)
        ? {
            antes: precioBoleto(antes.enEfectivo, id),
            despues: precioBoleto(despues.enEfectivo, id),
          }
        : null,
  }))
}

/** Lo que cuesta la tarjeta, en viajes comunes, según cuántas veces la pediste. */
export const COSTO_TARJETAS = Object.freeze({
  corriente: Object.freeze([
    { vez: 'Primera vez', costo: 'Gratuita' },
    { vez: 'Segunda vez o más', costo: 'El precio de dos viajes comunes' },
  ]),
  especiales: Object.freeze([
    { vez: 'Primera vez', costo: 'El precio de un viaje común' },
    { vez: 'Segunda y tercera', costo: 'El precio de dos viajes comunes' },
    { vez: 'Cuarta y quinta', costo: 'El precio de cuatro viajes comunes' },
    { vez: 'Sexta y sucesivas', costo: 'El precio de seis viajes comunes' },
  ]),
  /** A qué tarjetas aplica la escala de arriba, en palabras de la Intendencia. */
  especialesAplicaA:
    'Estudiante, Jubilado, Gestión Social, Prepago Nominado, Organismo y Transporte',
})

/** Devolución al usuario o usuaria frecuente, a mes vencido, por cada boleto. */
export const DEVOLUCION_FRECUENTE = 2

/** Devolución por boleto con la tarjeta TUS, confirmada para 2027. Se suma a la de arriba. */
export const DEVOLUCION_TUS = 16

/** Mínimo de recarga de la tarjeta común, en pesos. */
export const RECARGA_MINIMA = 100

/** Un renglón de la tabla del boleto TUS (Tarjeta Uruguay Social, MIDES). */
export interface TarifaTus {
  readonly id: string
  readonly label: string
  readonly valorABordo: number
  readonly valorTus: number
  readonly devolucion: number
}

/**
 * El boleto TUS: la devolución a mes vencido para beneficiarias y beneficiarios de la Tarjeta
 * Uruguay Social del MIDES. Los tres números van juntos porque la tabla oficial los publica juntos,
 * y porque `devolucion` NO siempre es la resta de los otros dos: en el metropolitano saliente la
 * fuente publica $80, $59 y $21, y en el 2 horas $78, $55 y $23 (ahí sí cierra). Se transcriben
 * los tres valores publicados en vez de calcular uno a partir de los otros.
 *
 * Son los de 2026: el aviso del ajuste de 2027 sólo confirma los $16 por boleto (`DEVOLUCION_TUS`) y
 * no trae la tabla por tipo de viaje. La página lo dice mientras no se publique la nueva.
 */
export const TARIFAS_TUS: readonly TarifaTus[] = Object.freeze([
  { id: 'zonal', label: 'Zonal electrónico', valorABordo: 27, valorTus: 21, devolucion: 6 },
  { id: 'centrico', label: 'Céntrico electrónico', valorABordo: 38, valorTus: 25, devolucion: 13 },
  {
    id: 'una-hora',
    label: '1 hora electrónico (MVD)',
    valorABordo: 52,
    valorTus: 36,
    devolucion: 16,
  },
  {
    id: 'dos-horas',
    label: '2 horas electrónico (MVD)',
    valorABordo: 78,
    valorTus: 55,
    devolucion: 23,
  },
  {
    id: 'metropolitano-saliente',
    label: 'Metropolitano saliente electrónico',
    valorABordo: 80,
    valorTus: 59,
    devolucion: 21,
  },
])

// ---------------------------------------------------------------------------
// Suburbano (metropolitano): lo fija la Dirección Nacional de Transporte del MTOP, no la Intendencia
// ---------------------------------------------------------------------------

export const SUBURBANO_SOURCE_URL =
  'https://www.gub.uy/ministerio-transporte-obras-publicas/institucional/normativa/resolucion-sn026-ajuste-tarifas-transporte-suburbano-pasajeros'
export const SUBURBANO_SOURCE_LABEL =
  'MTOP, Dirección Nacional de Transporte — Resolución S/N/026 del 26 de noviembre de 2026: tarifas del transporte suburbano'
export const SUBURBANO_VIGENTE_DESDE = '2026-12-01'
export const SUBURBANO_VERIFIED_AT = '2026-12-22'

/** Un tramo de la resolución: hasta cuántos kilómetros y cuánto sale. */
export interface TramoSuburbano {
  readonly hastaKm: number
  readonly precio: number
}

/** Numeral 1.b: viajes que suben o bajan en Montevideo y cruzan el límite. El índice + 1 es el anillo. */
export const SUBURBANO_ANILLOS: readonly TramoSuburbano[] = Object.freeze([
  { hastaKm: 32, precio: 110 },
  { hastaKm: 40, precio: 131 },
  { hastaKm: 52, precio: 143 },
  { hastaKm: 60, precio: 158 },
  { hastaKm: 72, precio: 176 },
  { hastaKm: 84, precio: 200 },
  { hastaKm: 96, precio: 218 },
])

/** Numeral 1.a: recorridos enteramente fuera del departamento de Montevideo. */
export const SUBURBANO_FUERA_DE_MONTEVIDEO: readonly TramoSuburbano[] = Object.freeze([
  { hastaKm: 8, precio: 61 },
  { hastaKm: 16, precio: 72 },
  { hastaKm: 24, precio: 87 },
  { hastaKm: 28, precio: 91 },
  { hastaKm: 36, precio: 97 },
  { hastaKm: 44, precio: 107 },
  { hastaKm: 52, precio: 132 },
  { hastaKm: 60, precio: 143 },
])

/** Numeral 1.c: un solo viaje dentro de Montevideo en un ómnibus suburbano. */
export const SUBURBANO_PROTECCION = 89
/** Numeral 2: viaje mínimo de jubilados y pensionistas (Decreto 371/018). */
export const SUBURBANO_JUBILADOS_MINIMO = 47
/** Numeral 6: recargo por pagar en efectivo, y desde cuándo. */
export const SUBURBANO_RECARGO_EFECTIVO_PCT = 5
export const SUBURBANO_RECARGO_DESDE = '2027-03-01'

/** El supuesto declarado del costo mensual: ida y vuelta, cinco días por semana. */
export const VIAJES_POR_DIA = 2
export const DIAS_POR_MES = 22

/** Lo que sale un mes de ir y volver, al precio unitario que se le pase. */
export function costoMensual(
  precioUnitario: number,
  viajesPorDia: number = VIAJES_POR_DIA,
  diasPorMes: number = DIAS_POR_MES
): number {
  return Math.round(precioUnitario * viajesPorDia * diasPorMes * 100) / 100
}

export interface SobreprecioEfectivo {
  readonly id: string
  readonly label: string
  readonly conTarjeta: number
  readonly enEfectivo: number
  /** Pesos de diferencia por viaje. Cero cuando la tarifa es la misma. */
  readonly diferencia: number
  /** Proporción sobre el precio con tarjeta: 0,2308 es «23 % más caro». */
  readonly ratio: number
}

/**
 * Cuánto más sale pagar el mismo boleto en efectivo.
 *
 * Es el único cálculo propio de esta página y está hecho SÓLO con los dos números publicados de
 * cada renglón: ninguna tarifa sale de acá. Se comparan únicamente los `id` que existen en las dos
 * tablas —el estudiante y el prepago no tienen precio en efectivo publicado, así que no aparecen—,
 * y el orden es de mayor a menor sobreprecio relativo, que es lo que la pregunta quiere saber.
 */
export function sobrepreciosEfectivo(tabla: TablaBoleto): SobreprecioEfectivo[] {
  const porTarjeta = new Map(tabla.conTarjeta.map(t => [t.id, t]))
  return tabla.enEfectivo
    .flatMap(efectivo => {
      const tarjeta = porTarjeta.get(efectivo.id)
      if (!tarjeta) return []
      const diferencia = Math.round((efectivo.precio - tarjeta.precio) * 100) / 100
      return [
        {
          id: efectivo.id,
          label: tarjeta.label,
          conTarjeta: tarjeta.precio,
          enEfectivo: efectivo.precio,
          diferencia,
          ratio: diferencia / tarjeta.precio,
        },
      ]
    })
    .sort((a, b) => b.ratio - a.ratio || a.id.localeCompare(b.id))
}

/** Las tarifas con tarjeta que la tabla de efectivo no publica. */
export function soloConTarjeta(tabla: TablaBoleto): Tarifa[] {
  const enLosDos = new Set(tabla.enEfectivo.map(t => t.id))
  return tabla.conTarjeta.filter(t => !enLosDos.has(t.id))
}
