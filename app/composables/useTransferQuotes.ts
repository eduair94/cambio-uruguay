import type { ExchangeRate } from '~/types/api'
import { ACCOUNT_ONLY_TYPES } from '~/utils/exchangeChannel'
import { TRANSFER_SCHEDULES, type TransferSchedule } from '~/utils/transferFees'

export interface TransferQuote {
  buy: number | null
  sell: number | null
  type: string
}

/**
 * La cotización del canal por el que se opera.
 *
 * Un banco publica DOS dólares bajo el mismo origen: el de mostrador y el de
 * cuenta (`TRANSFERENCIA` / `EBROU`). Quien mueve plata entre cuentas opera desde
 * su cuenta, así que la comparación honesta es contra el segundo. La diferencia
 * entre los dos, en el mismo banco, suele ser mayor que toda la comisión de la ruta.
 */
export function pickTransferQuote(
  rows: readonly ExchangeRate[],
  origin: string
): TransferQuote | null {
  const list = rows.filter(r => r.origin === origin && r.code === 'USD')
  const account = list.find(r => ACCOUNT_ONLY_TYPES.has(r.type ?? ''))
  const plain = list.find(r => !(r.type ?? ''))
  const chosen = account ?? plain ?? null
  if (!chosen) return null
  return {
    buy: typeof chosen.buy === 'number' ? chosen.buy : null,
    sell: typeof chosen.sell === 'number' ? chosen.sell : null,
    type: chosen.type ?? '',
  }
}

/**
 * Cotizaciones de las instituciones del tarifario de transferencias, compartidas por
 * `/comisiones-de-transferencia-uruguay` y `/cambiar-dolares-itau-prex-uruguay`, que
 * tienen que decir el mismo número para el mismo banco.
 */
export function useTransferQuotes() {
  const { rows, pending } = useExchangeRates(['USD'])
  const { frozenFor } = useFrozenQuotes()

  const quoteFor = (origin: string): TransferQuote | null =>
    pickTransferQuote(rows.value ?? [], origin)

  const withQuote = computed(() =>
    TRANSFER_SCHEDULES.map(s => ({ schedule: s, quote: quoteFor(s.origin) })).filter(
      (x): x is { schedule: TransferSchedule; quote: TransferQuote & { buy: number } } =>
        x.quote !== null && x.quote.buy !== null
    )
  )

  /** Aviso si la pizarra de `origin` lleva días quieta; `null` si se mueve o no hay datos. */
  const frozenNoticeFor = (origin: string, label: string): string | null => {
    const q = quoteFor(origin)
    if (!q) return null
    const entry = frozenFor(origin, 'USD', q.type)
    if (!entry) return null
    return `La cotización de ${label} lleva ${entry.days} días publicando el mismo número. Una pizarra quieta puede ser un precio real, pero también puede ser un tablero que dejó de actualizarse: confirmá antes de mover el dinero.`
  }

  return { quoteFor, withQuote, frozenNoticeFor, pending }
}
