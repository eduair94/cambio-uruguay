// La portada del termómetro del mercado y su informe mensual (`/termometro-del-mercado-uruguay` y
// `/termometro-del-mercado-uruguay/<AAAA-MM>`), y el post de cada informe en LinkedIn y en X.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pickLinkedinPost, termometroPost, termometroPostDate } from '../../utils/linkedinPosts'
import {
  countsCopy,
  headlineLinkPath,
  isReportMonth,
  MARKET_TRENDS_FIRST_REPORT,
  moverRateCopy,
  reportCoverageNote,
  reportMonthLabel,
  reportPath,
  reportTitle,
  TREND_MATERIALITY_PER_MONTH,
  TREND_REPORT_MIN_N,
  type MarketTrendReport,
} from '../../utils/marketTrends'
import {
  TWEET_LIMIT,
  X_TERMOMETRO_DAYS,
  termometroTweet,
  termometroXItem,
  tweetLength,
  xMessage,
} from '../../utils/xPosts'
import { aiTellsIn, routeExists } from './helpers/socialCopy'

const root = (...parts: string[]) =>
  readFileSync(join(__dirname, '..', '..', '..', 'classes', ...parts), 'utf8')
const page = (name: string) =>
  readFileSync(join(__dirname, '..', '..', 'pages', 'termometro-del-mercado-uruguay', name), 'utf8')

const withBrand = (title: string) => `${title} | Cambio Uruguay`

const REPORT: MarketTrendReport = {
  key: '2026-11',
  month: '2026-11',
  dataAsOf: '2026-11-30',
  generatedAt: '2026-12-01T13:40:00.000Z',
  headlines: [
    {
      text: 'El dólar subió 1,2 % en 90 días y está en el 15 % más alto del último año',
      vertical: 'fx',
      seriesKey: 'fx|USD',
      n: 0,
      ratePerMonth: 0.004,
      windowDays: 90,
      link: { kind: 'cotizacion', code: 'USD' },
    },
    {
      text: 'Alquileres en pesos en todo el país: subieron 1,8 % en 60 días',
      vertical: 'alquiler',
      seriesKey: 'alquiler|UYU|todas|any|uy',
      n: 9_120,
      ratePerMonth: 0.009,
      windowDays: 60,
      link: { kind: 'evolucion', vertical: 'alquiler' },
    },
    {
      text: 'Viviendas de 2 dormitorios en Pocitos: bajaron 2,4 % en 90 días',
      vertical: 'alquiler',
      seriesKey: 'alquiler|UYU|apartamento|2|b:montevideo:pocitos',
      n: 410,
      ratePerMonth: -0.008,
      windowDays: 90,
      link: { kind: 'barrio', department: 'Montevideo', neighborhood: 'Pocitos' },
    },
  ],
  counts: {
    alquiler: { sube: 3, baja: 1, sinTendencia: 12, eligible: 16 },
    venta: { sube: 0, baja: 0, sinTendencia: 4, eligible: 4 },
    autos: { sube: 1, baja: 2, sinTendencia: 30, eligible: 33 },
    fx: { sube: 1, baja: 0, sinTendencia: 3, eligible: 4 },
  },
}

const EMPTY: MarketTrendReport = {
  ...REPORT,
  headlines: [
    {
      text: 'Ningún mercado se movió de forma clara este mes',
      vertical: null,
      seriesKey: null,
      n: 0,
      ratePerMonth: 0,
      windowDays: 0,
      link: null,
    },
  ],
}

describe('el mes del informe', () => {
  it('acepta sólo AAAA-MM con un mes real', () => {
    for (const ok of ['2026-11', '2026-12', '2027-01']) expect(isReportMonth(ok), ok).toBe(true)
    for (const bad of [
      '2026-13',
      '2026-00',
      '2026-1',
      '26-11',
      '2026-11-01',
      'noviembre',
      '',
      null,
    ])
      expect(isReportMonth(bad), String(bad)).toBe(false)
  })

  it('el título dice el mes en castellano y entra en 60 caracteres con la marca', () => {
    expect(reportMonthLabel('2026-11')).toBe('noviembre de 2026')
    expect(reportTitle('2026-11')).toContain('noviembre de 2026')
    for (let m = 1; m <= 12; m++) {
      const month = `2026-${String(m).padStart(2, '0')}`
      expect(withBrand(reportTitle(month)).length, month).toBeLessThanOrEqual(60)
    }
  })

  it('sólo el primer informe dice que cubre unas 10 semanas, desde el 18/9/2026', () => {
    expect(reportCoverageNote(MARKET_TRENDS_FIRST_REPORT)).toMatch(
      /10 semanas.*18\/09\/2026|10 semanas.*18\/9\/2026/
    )
    expect(reportCoverageNote('2026-12')).toBeNull()
  })

  it('las constantes copian a classes/markettrends', () => {
    expect(root('markettrends', 'refresh.ts')).toContain(
      `FIRST_REPORT_MONTH = "${MARKET_TRENDS_FIRST_REPORT}";`
    )
    expect(root('markettrends', 'types.ts')).toContain(
      `TREND_REPORT_MIN_N = ${TREND_REPORT_MIN_N};`
    )
    expect(root('markettrends', 'types.ts')).toContain(
      `TREND_MATERIALITY_PER_MONTH = ${TREND_MATERIALITY_PER_MONTH};`
    )
  })
})

describe('la página del informe', () => {
  const src = page('[mes].vue')

  it('valida el mes antes de pedir nada', () => {
    expect(src).toMatch(/validate:[\s\S]*isReportMonth\(/)
  })

  it('un mes sin informe es 404, con el estado HTTP puesto en el SSR', () => {
    expect(src).toMatch(/if \(!report\.value\)[\s\S]*setResponseStatus\(event, 404\)/)
    expect(src).toContain('statusCode: 404')
  })

  it('el título sale de reportTitle (el mes en castellano)', () => {
    expect(src).toContain('reportTitle(mes.value)')
    expect(src).toMatch(/Foto congelada al/)
    expect(src).toContain('reportCoverageNote(')
  })

  it('cada titular con serie enlaza a su página; "ningún mercado" no enlaza', () => {
    expect(headlineLinkPath(REPORT.headlines[1]!)).toBe('/evolucion-precio-alquileres-uruguay')
    expect(headlineLinkPath(REPORT.headlines[0]!)).toBe('/cotizacion/dolar')
    expect(headlineLinkPath(EMPTY.headlines[0]!)).toBeNull()
  })
})

describe('la portada', () => {
  const src = page('index.vue')

  it('sin resumen dibuja el método y una línea de "todavía no hay datos"', () => {
    expect(src).toContain('Todavía no hay datos')
    expect(src).toMatch(/v-if="!summary"/)
    // El método y el FAQ quedan fuera del bloque condicionado al resumen.
    const methodAt = src.indexOf('Cómo lo medimos')
    expect(methodAt).toBeGreaterThan(src.indexOf('</template>\n\n    <section'))
  })

  it('dice lo que el método promete', () => {
    for (const phrase of [
      'Mann-Kendall',
      'Newey-West',
      'comparaciones múltiples',
      'precios pedidos',
      'En Maldonado y Rocha el verano mueve los alquileres en dólares: es temporada, no',
    ])
      expect(src.replace(/\s+/g, ' '), phrase).toContain(phrase)
  })

  it('el título entra en 60 caracteres con la marca', () => {
    const title = src.match(/const title = '([^']+)'/)![1]!
    expect(withBrand(title).length).toBeLessThanOrEqual(60)
  })
})

describe('copias de la portada', () => {
  it('el ritmo usa la convención del veredicto', () => {
    expect(moverRateCopy({ ratePerMonth: 0.0123, windowDays: 60 })).toBe(
      '+1,2 % por mes (últimos 60 días)'
    )
  })

  it('los conteos, en singular y plural, y nada sin series', () => {
    expect(countsCopy({ sube: 1, baja: 2, sinTendencia: 3, eligible: 6 })).toBe(
      '1 sube, 2 bajan y 3 sin tendencia clara, de 6 con datos suficientes.'
    )
    expect(countsCopy({ sube: 0, baja: 0, sinTendencia: 0, eligible: 0 })).toBeNull()
    expect(countsCopy(null)).toBeNull()
  })
})

describe('el post de cada informe', () => {
  it('LinkedIn: sale el día siguiente al que se escribió, enlazando el informe', () => {
    expect(termometroPostDate(REPORT)).toBe('2026-12-02')
    const post = pickLinkedinPost('2026-12-02', null, REPORT)
    expect(post.id).toBe('termometro-2026-11')
    expect(post.path).toBe(reportPath('2026-11'))
    expect(routeExists('/termometro-del-mercado-uruguay')).toBe(true)
    expect(post.text).toContain('noviembre de 2026')
    expect(post.text).toContain('Pocitos: bajaron 2,4 % en 90 días')
    expect(aiTellsIn(post.text)).toEqual([])
    // Otro día, la rotación de siempre.
    expect(pickLinkedinPost('2026-12-03', null, REPORT).id).not.toBe('termometro-2026-11')
  })

  it('LinkedIn: un mes sin titulares lo dice sin inventar uno', () => {
    const post = termometroPost(EMPTY)
    expect(post.text).toContain('ningún mercado que seguimos se movió de forma clara')
    expect(post.card?.r).toBeUndefined()
    expect(aiTellsIn(post.text)).toEqual([])
  })

  it('X: los titulares que entren en 280, con la URL del informe', () => {
    const tweet = termometroTweet(REPORT)
    expect(tweetLength(xMessage(tweet))).toBeLessThanOrEqual(TWEET_LIMIT)
    expect(xMessage(tweet)).toContain(
      'https://cambio-uruguay.com/termometro-del-mercado-uruguay/2026-11'
    )
    expect(tweet.text).toContain('El dólar subió 1,2 %')
    expect(aiTellsIn(tweet.text)).toEqual([])
    const long = {
      ...REPORT,
      headlines: Array.from({ length: 8 }, (_, i) => ({
        ...REPORT.headlines[2]!,
        seriesKey: `k${i}`,
        text: `Viviendas de 3 dormitorios en el barrio número ${i} de Montevideo: bajaron 2,4 % en 90 días`,
      })),
    }
    expect(tweetLength(xMessage(termometroTweet(long)))).toBeLessThanOrEqual(TWEET_LIMIT)
  })

  it('X: un ítem por informe, la semana siguiente a que se escribió', () => {
    const at = Date.parse(REPORT.generatedAt)
    expect(termometroXItem(REPORT, new Date(at - 1))).toBeNull()
    const item = termometroXItem(REPORT, new Date(at + 3_600_000))!
    expect(item.guid).toBe('cambio-uruguay-termometro-2026-11')
    expect(item.card.r?.[0]?.[0]).toBe('El dólar')
    expect(termometroXItem(REPORT, new Date(at + (X_TERMOMETRO_DAYS + 1) * 86_400_000))).toBeNull()
    expect(termometroXItem(null, new Date(at))).toBeNull()
  })
})
