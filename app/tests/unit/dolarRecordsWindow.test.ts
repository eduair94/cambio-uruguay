import { describe, expect, it } from 'vitest'
import en from '../../i18n/locales/json/en.json'
import es from '../../i18n/locales/json/es.json'
import pt from '../../i18n/locales/json/pt.json'
import { DOLLAR_TREND_PERIOD_MONTHS } from '../../utils/dollarSeries'

/**
 * `/dolar/records` publica el máximo, el mínimo y el promedio de la serie que
 * `useDollarTrend()` pide al backend, y esa serie son los últimos
 * `DOLLAR_TREND_PERIOD_MONTHS` meses — medido el 2026-11-29 contra
 * `/evolution/bcu/USD/BILLETE?period=6`: 135 puntos, del 29/5/2026 al 27/11/2026.
 *
 * Hasta ese día la página llamaba a eso «Máximo histórico», «All-time high» y
 * «Mínimo histórico», y su descripción prometía además «valor de hace un año».
 * Las dos cosas eran falsas por el mismo motivo: con seis meses de serie el
 * máximo del período no es el máximo histórico del dólar en Uruguay, y
 * `computeRecords` sólo resuelve `yearAgo` con un punto a menos de 31 días de
 * hace un año, que una ventana de seis meses nunca contiene — el recuadro no se
 * dibujó NUNCA y el SERP leía la promesa igual.
 *
 * Este test condena las dos formas de que vuelva a pasar: que el texto afirme
 * una ventana que no es la que se pide, y que alguien mueva la ventana dejando
 * el texto donde estaba.
 */
const LOCALES = { es, en, pt } as Record<string, { dolarRecords: Record<string, string> }>

/** Lo que el recuadro y el snippet NO pueden afirmar sobre una ventana acotada. */
const AFIRMACIONES_PROHIBIDAS = [
  /hist[oó]ric/i,
  /all[- ]time/i,
  /\brecord/i,
  /\brecorde/i,
  /hace un año/i,
  /one year ago/i,
  /um ano atrás/i,
]

/** Las claves que describen la ventana ante el lector o ante el buscador. */
const CLAVES_DE_VENTANA = [
  'title',
  'subtitle',
  'max',
  'min',
  'noData',
  'metaTitle',
  'metaDescription',
]

describe('la copia de /dolar/records no afirma más de lo que su ventana contiene', () => {
  it(`nombra los ${DOLLAR_TREND_PERIOD_MONTHS} meses que pide, en los tres idiomas`, () => {
    for (const [code, messages] of Object.entries(LOCALES)) {
      const { metaTitle, metaDescription, subtitle, title } = messages.dolarRecords
      for (const [key, text] of Object.entries({ title, subtitle, metaTitle, metaDescription })) {
        expect(text, `${code}.${key} no nombra la ventana`).toContain(
          String(DOLLAR_TREND_PERIOD_MONTHS)
        )
      }
    }
  })

  it('no dice «histórico», «all-time» ni «hace un año» en ninguna clave de ventana', () => {
    const ofensores: string[] = []
    for (const [code, messages] of Object.entries(LOCALES)) {
      for (const key of CLAVES_DE_VENTANA) {
        const text = messages.dolarRecords[key]
        expect(text, `falta ${code}.dolarRecords.${key}`).toBeTypeOf('string')
        for (const pattern of AFIRMACIONES_PROHIBIDAS) {
          if (pattern.test(text!)) ofensores.push(`${code}.${key}: ${text} (${pattern})`)
        }
      }
    }
    expect(ofensores, ofensores.join('\n')).toEqual([])
  })

  it('el título de catálogo entra en el SERP con la marca y no repite al H1', () => {
    for (const [code, messages] of Object.entries(LOCALES)) {
      const { metaTitle, metaDescription, title } = messages.dolarRecords
      expect(`${metaTitle} | Cambio Uruguay`.length, `${code}.metaTitle`).toBeLessThanOrEqual(60)
      expect(metaDescription!.length, `${code}.metaDescription`).toBeLessThanOrEqual(155)
      // El defecto que traía: el `<title>` era el H1 entero, que se escribe para
      // la pantalla y no para el renglón que el SERP imprime.
      expect(metaTitle, `${code}.metaTitle repite el H1`).not.toBe(title)
    }
  })
})
