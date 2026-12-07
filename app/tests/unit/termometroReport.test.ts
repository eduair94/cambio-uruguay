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
  isTrendDay,
  MARKET_TRENDS_AUTOS_AGE_NOTE,
  MARKET_TRENDS_FIRST_REPORT,
  MARKET_TRENDS_SEASONAL_NOTE,
  moverRateCopy,
  moverRows,
  reportCoverageNote,
  reportPageFailure,
  reportMonthLabel,
  reportPath,
  reportTitle,
  reportWindowNote,
  sanitizeTrendReport,
  trendLinkPath,
  TREND_MATERIALITY_PER_MONTH,
  TREND_REPORT_MIN_N,
  type MarketTrendReport,
  type MoverRow,
  type TrendLink,
} from '../../utils/marketTrends'
import {
  TWEET_LIMIT,
  X_SEASONAL_NOTE_SHORT,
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
    // The FX series are older: the "10 semanas" is said of the three markets only.
    expect(reportCoverageNote(MARKET_TRENDS_FIRST_REPORT)).toContain(
      'en alquileres, viviendas y autos'
    )
  })

  it('las cifras son la tendencia de la ventana, no el cambio contra el mes anterior', () => {
    expect(reportWindowNote(REPORT)).toBe(
      'Las cifras son la tendencia estimada en los últimos 60 o 90 días en los mercados y 90 días en las cotizaciones, no el cambio de octubre a noviembre.'
    )
    expect(reportWindowNote({ ...REPORT, headlines: [REPORT.headlines[1]!] })).toBe(
      'Las cifras son la tendencia estimada en los últimos 60 días en los mercados, no el cambio de octubre a noviembre.'
    )
    expect(reportWindowNote({ ...REPORT, month: '2027-01' })).toContain('de diciembre a enero')
    expect(reportWindowNote(EMPTY)).toBeNull()
    expect(reportWindowNote(null)).toBeNull()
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
    expect(src).toMatch(/if \(failure\)[\s\S]*setResponseStatus\(event, failure\.statusCode\)/)
    expect(src).toContain('createError({ ...failure, fatal: true })')
    expect(reportPageFailure(null, null)).toEqual({
      statusCode: 404,
      statusMessage: 'Informe no encontrado',
    })
  })

  it('dice qué miden las cifras, la temporada de la costa y la edad de los autos', () => {
    expect(src).toContain('reportWindowNote(report.value)')
    expect(src).toContain('{{ windowNote }}')
    // Always on the page, not only when a coastal headline made it.
    expect(src).toMatch(/<p class="[^"]*">\{\{ MARKET_TRENDS_SEASONAL_NOTE \}\}<\/p>/)
    expect(src).toContain('{{ MARKET_TRENDS_AUTOS_AGE_NOTE }}')
    expect(MARKET_TRENDS_SEASONAL_NOTE).toBe(
      'En Maldonado y Rocha el verano mueve los alquileres en dólares: es temporada, no necesariamente tendencia.'
    )
    expect(MARKET_TRENDS_AUTOS_AGE_NOTE).toContain('pierde valor a medida que envejece')
    // "Precios pedidos" is said of the three markets, not of the quotes.
    expect(src.replace(/\s+/g, ' ')).toContain(
      'En alquileres, viviendas y autos son precios pedidos en avisos'
    )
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
      // The seasonal caveat is the shared constant (asserted in "la composición, la edad…").
      '{{ MARKET_TRENDS_SEASONAL_NOTE }}',
    ])
      expect(src.replace(/\s+/g, ' '), phrase).toContain(phrase)
  })

  it('sin resumen, una línea cierta antes de la primera corrida y si la lectura falla', () => {
    expect(src).toContain('Todavía no hay datos para mostrar. Volvé más tarde')
    expect(src).not.toContain('la primera corrida todavía no')
  })

  it('las listas ordenadas por avisos no dicen «lo que más sube»', () => {
    expect(src).not.toMatch(/Lo que más (sube|baja)/)
    expect(src).toContain('Suben, de las series con más avisos')
    expect(src).toContain('Bajan, de las series con más avisos')
  })

  it('la composición, la edad de los autos y desde cuándo, dichos con su alcance', () => {
    const flat = src.replace(/\s+/g, ' ')
    expect(flat).toContain('ajustada por composición cuando las subcohortes alcanzan')
    expect(flat).not.toContain('la mediana ajustada por la composición')
    expect(src).toContain('{{ MARKET_TRENDS_AUTOS_AGE_NOTE }}')
    expect(src).toContain('{{ MARKET_TRENDS_SEASONAL_NOTE }}')
    expect(flat).toContain('Las series diarias de alquileres, viviendas y autos empiezan el')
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

  it('la salvedad de temporada acompaña a un alquiler en dólares de Maldonado o Rocha', () => {
    const coastal = {
      ...REPORT,
      headlines: [
        {
          text: 'Alquileres en Punta del Este, Maldonado (en dólares): subieron 9,1 % en 60 días',
          vertical: 'alquiler' as const,
          seriesKey: 'alquiler|USD|todas|any|b:maldonado:punta-del-este',
          n: 320,
          ratePerMonth: 0.045,
          windowDays: 60,
          link: {
            kind: 'barrio' as const,
            department: 'Maldonado',
            neighborhood: 'Punta del Este',
          },
        },
        REPORT.headlines[0]!,
      ],
    }
    const li = termometroPost(coastal)
    expect(li.text).toContain(MARKET_TRENDS_SEASONAL_NOTE)
    expect(aiTellsIn(li.text)).toEqual([])
    expect(termometroPost(REPORT).text).not.toContain('temporada')
    const tweet = termometroTweet(coastal)
    expect(tweetLength(xMessage(tweet))).toBeLessThanOrEqual(TWEET_LIMIT)
    expect(tweet.text).toContain('Punta del Este')
    expect(
      tweet.text.includes(MARKET_TRENDS_SEASONAL_NOTE) || tweet.text.includes(X_SEASONAL_NOTE_SHORT)
    ).toBe(true)
    expect(aiTellsIn(tweet.text)).toEqual([])
    expect(termometroTweet(REPORT).text).not.toContain('temporada')
    // A coastal headline too long to carry even the short caveat is skipped, never tweeted bare.
    const long = {
      ...coastal,
      headlines: [
        {
          ...coastal.headlines[0]!,
          text: 'Alquileres de apartamentos de 4 o más dormitorios en La Barra de Maldonado, Maldonado (en dólares): subieron 12,4 % en 60 días',
        },
      ],
    }
    const t = termometroTweet(long)
    expect(tweetLength(xMessage(t))).toBeLessThanOrEqual(TWEET_LIMIT)
    expect(t.text).not.toContain('La Barra')
    expect(t.text).toContain('noviembre de 2026')
    const longThenFx = { ...long, headlines: [...long.headlines, REPORT.headlines[0]!] }
    const t2 = termometroTweet(longThenFx)
    expect(t2.text).toContain('El dólar subió')
    expect(t2.text).not.toContain('La Barra')
    // A shorter coastal headline that only fits with the short caveat gets the short one.
    const mid = {
      ...coastal,
      headlines: [
        {
          ...coastal.headlines[0]!,
          text: 'Alquileres de apartamentos de 3 dormitorios en Punta del Este, Maldonado (en dólares): subieron 9,1 % en 60 días',
        },
      ],
    }
    const t3 = termometroTweet(mid)
    expect(tweetLength(xMessage(t3))).toBeLessThanOrEqual(TWEET_LIMIT)
    expect(t3.text).toContain('Punta del Este')
    expect(t3.text).toContain('temporada')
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

// Fix round 1: the models are `strict: false`, so every field a page or a feed reads can be missing
// or of the wrong type. Nothing may throw during SSR or take a whole feed down.
describe('un documento roto no rompe nada', () => {
  const bad = (link: unknown) => link as TrendLink

  it('trendLinkPath devuelve null ante un enlace incompleto', () => {
    expect(trendLinkPath(bad({ kind: 'barrio', department: 'Montevideo' }))).toBeNull()
    expect(trendLinkPath(bad({ kind: 'barrio', neighborhood: 'Pocitos' }))).toBeNull()
    expect(trendLinkPath(bad({ kind: 'modelo' }))).toBeNull()
    expect(trendLinkPath(bad({ kind: 'cotizacion' }))).toBeNull()
    expect(trendLinkPath(bad({ kind: 'cotizacion', code: 42 }))).toBeNull()
    expect(trendLinkPath(bad({ kind: 'cotizacion', code: 'XXX' }))).toBeNull()
    expect(trendLinkPath(bad({ kind: 'evolucion', vertical: 'barcos' }))).toBeNull()
    expect(trendLinkPath(bad({ kind: 'otra' }))).toBeNull()
    expect(trendLinkPath(null)).toBeNull()
    expect(headlineLinkPath(bad({ link: { kind: 'modelo' } }))).toBeNull()
    expect(headlineLinkPath(null)).toBeNull()
  })

  it('los que más se mueven sin enlace, etiqueta o ritmo no se muestran', () => {
    const good: MoverRow = {
      key: 'autos|USD|m:toyota-hilux',
      label: 'Toyota Hilux',
      vertical: 'autos',
      verdict: 'baja',
      ratePerMonth: -0.01,
      windowDays: 60,
      n: 120,
      link: { kind: 'modelo', slug: 'toyota-hilux' },
    }
    const rows = [
      { ...good, link: bad({ kind: 'modelo' }) },
      { ...good, label: undefined as unknown as string },
      { ...good, ratePerMonth: Number.NaN },
      null as unknown as MoverRow,
      good,
      { ...good, key: 'x', vertical: 'alquiler' as const },
    ]
    expect(moverRows(rows, 'autos', 3).map(r => r.path)).toEqual([
      '/autos-usados-uruguay/precios/toyota-hilux',
    ])
    expect(moverRows(undefined, 'autos', 3)).toEqual([])
  })

  it('conteos y fechas sólo con campos válidos', () => {
    expect(countsCopy({ eligible: 3 } as never)).toBeNull()
    expect(isTrendDay('2026-11-30')).toBe(true)
    for (const v of [undefined, null, 20261130, '30/11/2026', '2026-11'])
      expect(isTrendDay(v)).toBe(false)
  })

  it('sanitizeTrendReport: el mes sale de la clave, y sin clave válida no hay informe', () => {
    expect(sanitizeTrendReport({ ...REPORT, key: 'noviembre' })).toBeNull()
    expect(sanitizeTrendReport({ ...REPORT, headlines: 'x' })).toBeNull()
    expect(sanitizeTrendReport(null)).toBeNull()
    const fixed = sanitizeTrendReport({
      ...REPORT,
      month: undefined,
      counts: undefined,
      headlines: [...REPORT.headlines, { text: 7 }, null],
    })!
    expect(fixed.month).toBe('2026-11')
    expect(fixed.headlines).toHaveLength(REPORT.headlines.length)
    expect(fixed.counts).toEqual({})
  })

  it('un informe roto no tira los feeds: el loader lo valida y los constructores no fallan', () => {
    const src = readFileSync(
      join(__dirname, '..', '..', 'server', 'utils', 'marketTrendReport.ts'),
      'utf8'
    )
    expect(src).toContain('sanitizeTrendReport(doc)')
    const fixed = sanitizeTrendReport({ ...REPORT, month: 123 })!
    expect(() =>
      termometroXItem(fixed, new Date(Date.parse(REPORT.generatedAt) + 1000))
    ).not.toThrow()
    expect(termometroXItem(fixed, new Date(Date.parse(REPORT.generatedAt) + 1000))!.guid).toBe(
      'cambio-uruguay-termometro-2026-11'
    )
    expect(pickLinkedinPost('2026-12-02', null, fixed).path).toBe(reportPath('2026-11'))
    // Sin `generatedAt` el informe no tiene día: ni post ni tuit, y nada se rompe.
    const undated = { ...fixed, generatedAt: undefined as unknown as string }
    expect(termometroXItem(undated, new Date())).toBeNull()
    expect(() => pickLinkedinPost('2026-12-02', null, undated)).not.toThrow()
    for (const route of ['x.xml.ts', 'linkedin.xml.ts']) {
      const feed = readFileSync(
        join(__dirname, '..', '..', 'server', 'routes', 'feeds', route),
        'utf8'
      )
      expect(feed, route).toMatch(
        /try \{[\s\S]*(termometroXItem|pickLinkedinPost\(date, usd, report\))/
      )
    }
  })
})

describe('el informe cuando la base falla', () => {
  it('Mongo caído es 503, no 404; sin informe es 404', () => {
    expect(reportPageFailure({ statusCode: 503 }, null)?.statusCode).toBe(503)
    expect(reportPageFailure({}, null)?.statusCode).toBe(503)
    expect(reportPageFailure({ statusCode: 404 }, null)?.statusCode).toBe(404)
    expect(reportPageFailure(null, null)?.statusCode).toBe(404)
    expect(reportPageFailure(null, REPORT)).toBeNull()
  })

  it('la API contesta 503 y la página lo propaga', () => {
    const api = readFileSync(
      join(__dirname, '..', '..', 'server', 'api', 'market-trends', 'report', '[month].get.ts'),
      'utf8'
    )
    expect(api).toMatch(/catch \{[\s\S]*statusCode: 503/)
    const src = page('[mes].vue')
    expect(src).toContain('reportPageFailure(error.value, report.value)')
    expect(src).toContain('sanitizeTrendReport(data.value?.report)')
    expect(src).toContain('setResponseStatus(event, failure.statusCode)')
  })

  it('la portada sólo dibuja fechas y el último informe si son válidos', () => {
    const src = page('index.vue')
    expect(src).toContain('isTrendDay(summary.value?.dataAsOf)')
    expect(src).toContain('isReportMonth(summary.value?.latestReport)')
    expect(src).toContain('moverRows(summary.value?.movers?.up')
    expect(src).not.toMatch(/marketDay\(summary\.dataAsOf\)/)
  })
})
