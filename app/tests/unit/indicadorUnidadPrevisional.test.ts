import { describe, expect, it } from 'vitest'
import {
  EQUIVALENCE_AMOUNTS,
  equivalenceTable,
  indicatorFromSlug,
  liveIndicatorReading,
} from '../../utils/indicators'
import type { ExchangeRate } from '../../types/api'

/**
 * `/indicadores/unidad-previsional`, publicada el 2026-11-29.
 *
 * La UP es la tercera unidad que el BCU difunde junto a la UI y la UR, y era la única de las tres
 * que este sitio LEÍA todos los días sin publicar en ninguna parte: `GET /` trae la fila
 * `bcu`/`UP` desde siempre y no había página que la mostrara.
 *
 * TODO LO QUE AFIRMA LA PÁGINA, Y DÓNDE SE LEYÓ (2026-11-29):
 *
 * - La crea la **Ley N° 19.608**, promulgada el 13/4/2018 y publicada el 19/4/2018
 *   (https://www.impo.com.uy/bases/leyes/19608-2018, y el articulado completo en
 *   https://www.bps.gub.uy/bps/file/16270/1/ley-19608-articulado-completo.pdf). Tiene tres
 *   artículos y nada más.
 * - Art. 1: valor inicial `$ 1,00` el último día calendario del mes de entrada en vigencia.
 * - Art. 2: «la UP variará diariamente hasta acumular la misma variación que haya acumulado el
 *   Índice Medio de Salarios Nominales durante el mes inmediato anterior». La fórmula toma el IMSN
 *   de los meses M-2 y M-3, que ya están publicados: de ahí que el valor de TODO el mes se conozca
 *   de antemano.
 * - Art. 3: el **INE** administra la unidad y da a publicidad su valor diario.
 * - El boletín del INE de **noviembre de 2026** (versión IN-ECO-UP-2026-M-11-v1.0) está fechado
 *   «Montevideo, 30 de octubre de 2026» y trae un valor para cada uno de los 30 días. Para el
 *   29/11/2026 dice **1,82054**, que es exactamente lo que devolvió la fila del BCU ese día.
 * - NINGUNA fuente oficial dice en qué se usa la UP: ni la ley, ni el boletín del INE (que
 *   reproduce los mismos tres artículos), ni la Recopilación de Normas de Seguros del BCU —que
 *   expresa la reserva de las rentas vitalicias previsionales en Unidades REAJUSTABLES—, ni el
 *   texto de la Ley N° 20.130 (reforma previsional de 2023), que no la nombra ni una vez. Por eso
 *   la página cambia el título «¿Para qué se usa?» en vez de rellenarlo.
 */
const up = indicatorFromSlug('unidad-previsional')!

describe('el indicador Unidad Previsional', () => {
  it('existe, lee su valor vivo del BCU y se muestra con los 5 decimales del INE', () => {
    expect(up).not.toBeNull()
    expect(up.code).toBe('UP')
    expect(up.abbr).toBe('UP')
    // El INE publica 1,82054: con 4 decimales la página redondearía el número oficial.
    expect(up.decimals).toBe(5)
  })

  it('cita la Ley N° 19.608 con sus dos fechas y no finge un decreto de valor', () => {
    expect(up.createdBy?.act).toBe('Ley N° 19.608')
    expect(up.createdBy?.promulgated).toBe('2018-04-13')
    expect(up.createdBy?.published).toBe('2018-04-19')
    expect(up.createdBy?.url).toBe('https://www.impo.com.uy/bases/leyes/19608-2018')
    // `legal` es para un valor que fija un decreto (la BPC). La UP no tiene uno.
    expect(up.legal).toBeUndefined()
  })

  it('no publica un uso que ninguna norma declara, y deja los enlaces de lo revisado', () => {
    expect(up.usedFor).toEqual([])
    expect(up.useUnknown).toBeDefined()
    expect(up.useUnknown!.heading).toContain('no lo dicen')
    expect(up.useUnknown!.checked.map(s => s.url)).toEqual([
      'https://www.impo.com.uy/bases/leyes/19608-2018',
      'https://www.bps.gub.uy/bps/file/16270/1/ley-19608-articulado-completo.pdf',
      'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/UP/2026/UP%20Noviembre%202026.pdf',
      'https://www.impo.com.uy/bases/leyes/20130-2023',
    ])
  })

  it('dice que sigue a los salarios y nunca que sigue a la inflación', () => {
    const copy = `${up.whatItIs} ${up.shortDef} ${up.howUpdated}`
    expect(copy).toContain('Índice Medio de Salarios Nominales')
    expect(copy).toContain('Ley N° 19.608')
    expect(copy).toContain('Instituto Nacional de Estadística')
    // El error que la página existe para no cometer: confundirla con la UI.
    expect(up.shortDef).toMatch(/no a la inflación/)
  })

  it('su descripción entra en el SERP y su `shortDef` no es el índice de la página', () => {
    expect(up.shortDef.length).toBeLessThanOrEqual(155)
    expect(up.shortDef).toMatch(/UP/)
  })

  it('tabula montos del orden en el que cae un contrato escrito en UP', () => {
    const amounts = EQUIVALENCE_AMOUNTS['unidad-previsional']!
    expect(amounts.length).toBeGreaterThanOrEqual(8)
    expect(amounts[0]).toBe(1)
    // 1 UP son menos de dos pesos: una tabla que se corta en 100 no contesta nada.
    expect(Math.max(...amounts)).toBeGreaterThanOrEqual(10000)
    // Con el valor del 29/11/2026, 1.000 UP son $ 1.820,54.
    const rows = equivalenceTable([1000], 1.82054)
    expect(rows[0]).toEqual({ units: 1000, pesos: 1820.54 })
  })

  it('publica la lectura del BCU y nunca el valor de referencia como si fuera de hoy', () => {
    const row = {
      origin: 'bcu',
      code: 'UP',
      buy: 1.82054,
      sell: 1.82054,
      date: '2026-11-29T03:00:00.000Z',
    } as unknown as ExchangeRate
    expect(liveIndicatorReading([row], up)).toEqual({
      value: 1.82054,
      date: '2026-11-29T03:00:00.000Z',
    })
    // Sin fila del BCU no hay número del día: la referencia no se disfraza de lectura viva.
    expect(liveIndicatorReading([], up)).toBeNull()
  })
})
