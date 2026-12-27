import { describe, expect, it } from 'vitest'

import { aguinaldoProporcional } from '../../utils/aguinaldo'
import { JORNALES_MINIMOS_EN_EL_ANIO } from '../../utils/despido'
import { LICENCIA_BASE_DIAS } from '../../utils/salarioVacacional'
import { REQUIREMENTS } from '../../utils/unemploymentBenefit'
import {
  ZAFRAL_CHEQUEOS,
  ZAFRAL_CORE_IDEA,
  ZAFRAL_DISCLAIMER,
  ZAFRAL_FAQ,
  ZAFRAL_PARTIDAS,
  ZAFRAL_SE_LIQUIDA,
  ZAFRAL_SOURCES,
  ZAFRAL_VERIFIED_AT,
  aguinaldoDeLaTemporada,
} from '../../utils/trabajoZafral'

/**
 * Los datos de `/trabajo-zafral-uruguay`.
 *
 * Lo que este archivo compra NO es que el texto esté bien escrito: es que las cifras de la página
 * sigan siendo las de los catálogos que ya están verificados. La página existe porque la respuesta
 * para un zafral es una COMBINACIÓN de cuatro páginas que ya existen, y el modo de fallar de una
 * combinación es separarse de sus partes en silencio — el día que alguien corrija los 20 días de
 * licencia, los 100 jornales de la Ley 12.597 o el requisito del jornalero del seguro de paro en su
 * archivo, esta página seguiría publicando el número viejo sin que nada se ponga rojo.
 *
 * Por eso cada aserción de abajo compara contra el otro módulo y no contra una constante escrita
 * acá: un test que repitiera el número sería la segunda copia que el problema consiste en tener.
 */
describe('las cifras de trabajo zafral salen de los catálogos verificados', () => {
  it('la licencia nombra los días que fija `salarioVacacional.ts`', () => {
    const licencia = ZAFRAL_PARTIDAS.find(partida => partida.id === 'licencia')
    expect(licencia).toBeDefined()
    expect(licencia!.regla).toContain(`${LICENCIA_BASE_DIAS} días`)
    expect(licencia!.corta).toContain(`${LICENCIA_BASE_DIAS} días`)
  })

  it('el despido nombra el mínimo de jornales que fija `despido.ts`', () => {
    const despido = ZAFRAL_PARTIDAS.find(partida => partida.id === 'despido')
    expect(despido).toBeDefined()
    expect(despido!.regla).toContain(`${JORNALES_MINIMOS_EN_EL_ANIO} jornales`)
  })

  it('el seguro de paro cita textual el requisito del jornalero de `unemploymentBenefit.ts`', () => {
    const jornalero = REQUIREMENTS.find(requisito => /por jornal/i.test(requisito.label))
    expect(jornalero, 'cambió el rótulo de la fila del jornalero').toBeDefined()
    const paro = ZAFRAL_PARTIDAS.find(partida => partida.id === 'paro')
    expect(paro!.regla).toContain(jornalero!.detail)
    // La misma cita entra en la pregunta frecuente, por el mismo motivo.
    const faq = ZAFRAL_FAQ.find(entrada => /seguro de paro/i.test(entrada.question))
    expect(faq!.answer).toContain(jornalero!.detail)
  })

  it('el aguinaldo de la temporada es el proporcional de `aguinaldo.ts`, no una cuenta propia', () => {
    for (const cobrado of [0, 1, 12, 100, 123_456, 987_654]) {
      expect(aguinaldoDeLaTemporada(cobrado)).toBe(aguinaldoProporcional(cobrado))
    }
  })

  it('lo que se liquida se deriva de las partidas y no se escribe de nuevo', () => {
    expect(ZAFRAL_SE_LIQUIDA).toEqual(
      ZAFRAL_PARTIDAS.filter(partida => partida.corresponde === 'si').map(
        partida => partida.partida
      )
    )
    // Son tres: aguinaldo, licencia y salario vacacional. La indemnización NO está.
    expect(ZAFRAL_SE_LIQUIDA).toHaveLength(3)
    expect(ZAFRAL_SE_LIQUIDA.join(' ')).not.toMatch(/indemnizaci/i)
  })
})

describe('la página afirma lo que puede sostener, y nada más', () => {
  it('la indemnización por despido se publica como un «no», con la palabra del MTSS', () => {
    const despido = ZAFRAL_PARTIDAS.find(partida => partida.id === 'despido')
    expect(despido!.corresponde).toBe('no')
    expect(despido!.regla).toContain('los trabajadores zafrales')
  })

  it('el seguro de paro no se afirma ni se niega: depende de los jornales', () => {
    const paro = ZAFRAL_PARTIDAS.find(partida => partida.id === 'paro')
    expect(paro!.corresponde).toBe('depende')
  })

  /**
   * NINGÚN MONTO. Es la regla que el encabezado de `trabajoZafral.ts` declara y la que más fácil se
   * rompe al agregar un párrafo: lo que cobra cada persona sale de su jornal. Se buscan importes en
   * pesos y en dólares; los números que SÍ se permiten son los de la norma (20 días, 100 jornales,
   * 12.590, 150 jornales…), que no llevan signo de moneda.
   */
  it('no publica ningún importe', () => {
    const texto = [
      ZAFRAL_CORE_IDEA,
      ZAFRAL_DISCLAIMER,
      ...ZAFRAL_PARTIDAS.flatMap(partida => [partida.corta, partida.regla]),
      ...ZAFRAL_CHEQUEOS.map(chequeo => chequeo.detalle),
      ...ZAFRAL_FAQ.flatMap(entrada => [entrada.question, entrada.answer]),
    ].join('\n')
    expect(texto).not.toMatch(/\$\s?\d/)
    expect(texto).not.toMatch(/US\$|UYU|pesos\s+\d/i)
  })

  it('cada partida manda a la página que la explica entera, y esa ruta existe en el sitio', () => {
    const RUTAS = new Set([
      '/cuando-se-cobra-el-aguinaldo-uruguay',
      '/salario-vacacional-uruguay',
      '/indemnizacion-por-despido-uruguay',
      '/seguro-de-paro-uruguay',
    ])
    for (const partida of ZAFRAL_PARTIDAS) {
      expect(partida.pagina, partida.id).not.toBeNull()
      expect(RUTAS.has(partida.pagina!), `${partida.id} → ${partida.pagina}`).toBe(true)
    }
  })
})

describe('las fuentes son oficiales, únicas y fechadas', () => {
  /** Los dominios que `AGENTS.md` declara válidos para una afirmación sobre Uruguay. */
  const DOMINIOS = ['impo.com.uy', 'gub.uy', 'bps.gub.uy']

  it('cada fuente es una URL https de un dominio oficial', () => {
    for (const fuente of ZAFRAL_SOURCES) {
      expect(fuente.url.startsWith('https://'), fuente.url).toBe(true)
      expect(
        DOMINIOS.some(dominio => new URL(fuente.url).hostname.endsWith(dominio)),
        fuente.url
      ).toBe(true)
      expect(fuente.label.trim().length, fuente.url).toBeGreaterThan(20)
    }
  })

  it('no hay fuentes repetidas', () => {
    const urls = ZAFRAL_SOURCES.map(fuente => fuente.url)
    expect([...new Set(urls)]).toHaveLength(urls.length)
  })

  it('las dos páginas del MTSS que sostienen la página están entre las fuentes', () => {
    const urls = ZAFRAL_SOURCES.map(fuente => fuente.url).join('\n')
    expect(urls).toContain('/derecho-laboral-uruguayo/despido-regimen-comun')
    expect(urls).toContain('/derecho-laboral-uruguayo/regimen-licencia')
  })

  it('la fecha de verificación es un día real y no está en el futuro', () => {
    expect(ZAFRAL_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const verificado = new Date(`${ZAFRAL_VERIFIED_AT}T00:00:00Z`)
    expect(Number.isNaN(verificado.getTime())).toBe(false)
    expect(verificado.getTime()).toBeLessThanOrEqual(Date.now())
  })
})

describe('la forma de los catálogos', () => {
  it('las cinco partidas tienen id único y los tres campos de texto', () => {
    expect(ZAFRAL_PARTIDAS).toHaveLength(5)
    const ids = ZAFRAL_PARTIDAS.map(partida => partida.id)
    expect([...new Set(ids)]).toHaveLength(ids.length)
    for (const partida of ZAFRAL_PARTIDAS) {
      expect(partida.partida.length, partida.id).toBeGreaterThan(5)
      expect(partida.corta.length, partida.id).toBeGreaterThan(15)
      expect(partida.regla.length, partida.id).toBeGreaterThan(80)
    }
  })

  it('los chequeos y las preguntas tienen contenido', () => {
    expect(ZAFRAL_CHEQUEOS.length).toBeGreaterThanOrEqual(4)
    for (const chequeo of ZAFRAL_CHEQUEOS) {
      expect(chequeo.detalle.length, chequeo.id).toBeGreaterThan(80)
    }
    expect(ZAFRAL_FAQ.length).toBeGreaterThanOrEqual(4)
    for (const entrada of ZAFRAL_FAQ) {
      expect(entrada.question.endsWith('?'), entrada.question).toBe(true)
      expect(entrada.answer.length, entrada.question).toBeGreaterThan(80)
    }
  })

  // Ley 12.840, art. 3: la excepción faltaba en los dos textos hasta el 27/12/2026.
  it('el aguinaldo proporcional dice cuándo no se cobra', () => {
    const texts = [
      ZAFRAL_PARTIDAS.find(partida => partida.id === 'aguinaldo')!.regla,
      ZAFRAL_FAQ.find(entrada => entrada.question.includes('aguinaldo'))!.answer,
    ]
    for (const text of texts) expect(text).toContain('salvo despido por notoria mala conducta')
  })
})
