import type { ExchangeRate } from '~/types/api'
import { quotesForCurrency, rankUsableQuotes, type CurrencyCode } from '~/utils/currencyPages'
import { publicRates } from '~/utils/rateSource'

/**
 * Shared, SSR-friendly access to today's processed exchange rates for the
 * calculator / conversion tools. Fetches once (deduped by a fixed useAsyncData
 * key) and exposes best buy/sell helpers per currency code so several tools can
 * reuse the same data without each re-querying the API.
 */
export function useExchangeRates(codes?: readonly CurrencyCode[]) {
  const { getProcessedExchangeData } = useApiService()

  /**
   * Las monedas que esta página va a leer, o null para todas.
   *
   * Una página que sólo mira DOS números de UNA moneda no tiene por qué embarcar las 196 filas de
   * las dieciocho. Medido el 2026-09-03 en /convertir/100000-pesos-argentinos-a-pesos-uruguayos:
   * el bloque __NUXT_DATA__ pesa 41.029 b y `tool-exchange-rates` son 95.364 b de JSON; las 158
   * filas que no son ARS ocupan el 54 % del bloque. La fila del oro viaja y no se pinta.
   *
   * El filtro entra en la CLAVE del useAsyncData, si no dos consumidores con filtros distintos se
   * pisarían el caché. No compartir la clave es seguro acá: el único otro consumidor que monta el
   * layout es LazySearchPalette, y está dentro de <ClientOnly> y detrás de `v-if`, así que no corre
   * en SSR.
   */
  const wanted = codes?.length
    ? [...new Set(codes.map(code => String(code).toUpperCase()))].sort()
    : null

  // One fetch shared across every consumer on the page (calculator, trend
  // modules, tools) via the fixed key — useAsyncData dedupes by key. Uses
  // today's Montevideo date (the request that returns data) and keeps SSR on so
  // pages that render rates in their initial HTML stay server-rendered.
  const request = useAsyncData<ExchangeRate[]>(
    wanted ? `tool-exchange-rates-${wanted.join('-')}` : 'tool-exchange-rates',
    async () => {
      const date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' })
      const res = await getProcessedExchangeData(date)
      return (res?.exchangeData ?? []) as ExchangeRate[]
    },
    {
      // SIN `default`, a propósito (2026-12-18). Nuxt 4.4 da por buena una lectura que hidrata con
      // `data !== undefined` (asyncData.js: `fetchOnServer && isHydrating && data !== void 0` →
      // status «success» sin pedir nada), y un `default: () => []` deja `data = []` desde el
      // primer instante. Un consumidor dentro de <ClientOnly> monta mientras `isHydrating` sigue
      // en true, su clave no está en el payload del servidor, y con el default nunca pedía las
      // cotizaciones: el panel de /avanzado y el «Dólar hoy» de la portada mostraban «- / -» para
      // siempre. Sin default, `data` arranca en undefined y Nuxt hace la lectura. Todo lector de
      // `rows` ya usa `rows.value ?? []`. Lo vigila tests/unit/exchangeRatesFilter.test.ts.
      // El recorte va en `transform` y no en un computed: lo que se serializa en __NUXT_DATA__ es
      // lo que devuelve el transform, así que filtrar después no ahorraría un solo byte.
      transform: (rows: ExchangeRate[]) =>
        wanted ? rows.filter(row => wanted.includes(String(row.code).toUpperCase())) : rows,
    }
  )
  const { data, pending, error, refresh } = request

  /**
   * Resuelve cuando la lectura terminó (bien o mal: el handle de useAsyncData no rechaza).
   *
   * Para el render del servidor de una página que NO hace `await useExchangeRates()` y llena su
   * estado con un watcher: en SSR un watcher corre una sola vez, así que si la lectura era la más
   * lenta del render el HTML salía con el estado vacío (la home servía "Cargando..." sin la grilla
   * de mejores cotizaciones ni los enlaces a /historico). La home lo espera en `onServerPrefetch`.
   */
  const ready = async (): Promise<void> => {
    await request
  }

  // Public-obtainable quotes only: the headline price, the converter and the
  // tool conversions must never quote the BCU reference or an interbank/wholesale
  // rate (nobody can transact at those). SEO/casa pages keep using `rows`.
  const realRows = computed<ExchangeRate[]>(() => publicRates(data.value ?? []))

  /**
   * Las cotizaciones de una moneda con la corona ya puesta por `rankUsableQuotes`.
   *
   * `quotesForCurrency` corona la compra más alta y la venta más baja SIN mirar si el número es
   * alcanzable, y esa es la última superficie del sitio a la que le faltaba la regla: `/casas-de-cambio`,
   * `/pizarra`, las páginas de casa y la home ya descartan la pizarra que está a más de
   * OFF_MARKET_PCT de la mediana antes de coronar. El conversor no, y por eso el 2026-09-04 el
   * `<title>` de /convertir/50000-pesos-argentinos-a-pesos-uruguayos publicaba "≈ $ 7.500,00":
   * tomaba la compra de tradelix, 0,15, contra una mediana de 0,02 en un mercado de 40 casas. La
   * respuesta honesta era ~$ 1.000. El backend hace bien en conservar esa fila —`rate_plausibility`
   * la marca sospechosa y no la borra, porque es un precio publicado y no un error de parseo—; lo
   * que no puede pasar es que el sitio la anuncie como el mejor precio del mercado.
   */
  const rankedQuotes = (code: CurrencyCode) =>
    rankUsableQuotes(quotesForCurrency(realRows.value, code), code)

  /** Lowest positive sell price for a currency (best price to BUY it), or null. */
  const bestSell = (code: CurrencyCode): number | null =>
    rankedQuotes(code).find(q => q.bestSell)?.sell ?? null

  /** Highest positive buy price for a currency (best price to SELL it), or null. */
  const bestBuy = (code: CurrencyCode): number | null =>
    rankedQuotes(code).find(q => q.bestBuy)?.buy ?? null

  return { rows: data, realRows, pending, error, refresh, ready, bestSell, bestBuy }
}
