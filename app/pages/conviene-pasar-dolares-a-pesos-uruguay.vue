<template>
  <VContainer class="carry-page pb-8">
    <div class="mb-2">
      <VBtn
        :to="localePath('/cuenta-remunerada-uruguay')"
        variant="text"
        size="small"
        class="cu-btn-flush"
      >
        <VIcon start size="small">mdi-arrow-left</VIcon>
        Cuenta remunerada
      </VBtn>
    </div>

    <header class="carry-head">
      <ShareButtons corner />
      <h1 class="carry-title cu-page-title">
        ¿Te conviene pasar tus dólares a pesos para que rindan?
      </h1>
      <p class="carry-lead cu-lead">
        Calculá cuánto ganás —o perdés— dejando la plata en Prex Inversión Violeta o en Mercado
        Pago, contando lo que cuesta cambiar dos veces: vendés los dólares al precio de compra y los
        recomprás al de venta.
      </p>
    </header>

    <!-- Los cuatro datos -->
    <section class="carry-inputs" aria-label="Tus datos">
      <div class="in-cell in-amount">
        <VTextField
          v-model.number="usd"
          type="number"
          min="0"
          step="100"
          inputmode="decimal"
          label="Tus dólares"
          prefix="US$"
          variant="outlined"
          density="comfortable"
          hide-details
        />
      </div>

      <fieldset class="in-cell">
        <legend class="in-label">Meses</legend>
        <VBtnToggle
          v-model="months"
          mandatory
          density="comfortable"
          variant="outlined"
          divided
          class="in-toggle"
        >
          <VBtn v-for="m in MONTH_OPTIONS" :key="m" :value="m" :aria-label="monthLabel(m)">
            {{ m }}
          </VBtn>
        </VBtnToggle>
      </fieldset>

      <fieldset class="in-cell">
        <legend class="in-label">Dónde rinden los pesos</legend>
        <VBtnToggle
          v-model="productId"
          mandatory
          density="comfortable"
          variant="outlined"
          divided
          class="in-toggle"
        >
          <VBtn value="prex">Prex Violeta</VBtn>
          <VBtn value="mp">Mercado Pago</VBtn>
        </VBtnToggle>
      </fieldset>

      <fieldset class="in-cell">
        <legend class="in-label">
          Dónde cambiás<template v-if="venueId === 'manual'"> · con tu cotización</template>
        </legend>
        <VBtnToggle
          v-model="venueId"
          density="comfortable"
          variant="outlined"
          divided
          class="in-toggle"
        >
          <VBtn v-for="v in VENUE_BUTTONS" :key="v.id" :value="v.id">{{ v.short }}</VBtn>
        </VBtnToggle>
      </fieldset>
    </section>

    <VAlert v-if="noQuote" type="warning" variant="tonal" density="compact" class="mb-4">
      No hay cotización de hoy para {{ venue.name }}. Elegí otro lugar o cargá la compra y la venta
      a mano en «Ajustar».
    </VAlert>

    <!-- El viaje -->
    <section class="trip" aria-label="El viaje de tu plata">
      <div class="trip-stations">
        <article class="station">
          <div class="station-art art-vender" aria-hidden="true" />
          <h2 class="cu-eyebrow station-label">Vendés dólares</h2>
          <p class="station-figure">{{ noQuote ? '—' : uyu(r.pesosStart) }}</p>
          <p class="station-meta">
            {{
              noQuote ? 'sin cotización de hoy' : `a ${rate(quote.buy)} · compra ${quote.buyFrom}`
            }}
          </p>
        </article>

        <VIcon class="trip-arrow" aria-hidden="true">mdi-arrow-right</VIcon>

        <article class="station">
          <div class="station-art art-rinde" aria-hidden="true" />
          <h2 class="cu-eyebrow station-label">Rinden {{ monthLabel(months, true) }}</h2>
          <p class="station-figure">{{ noQuote ? '—' : uyu(r.pesosEnd) }}</p>
          <p class="station-meta">
            <template v-if="!noQuote">+ {{ uyu(r.interestUyu) }} · </template>{{ rateNote }}
          </p>
        </article>

        <VIcon class="trip-arrow" aria-hidden="true">mdi-arrow-right</VIcon>

        <article class="station">
          <div class="station-art art-volver" aria-hidden="true" />
          <h2 class="cu-eyebrow station-label">Volvés a dólares</h2>
          <p class="station-figure">{{ noQuote ? '—' : usdFmt(r.usdEnd) }}</p>
          <p class="station-meta">
            {{ noQuote ? 'sin cotización de hoy' : sellMeta }}
          </p>
        </article>

        <!-- El peaje: qué parte del plazo se va en pagar el spread -->
        <div v-if="!noQuote" class="toll" :class="{ 'toll--short': toll.shortfall }">
          <div
            class="toll-track"
            role="img"
            :aria-label="tollAria"
            :style="{ '--toll-share': toll.tollShare }"
          >
            <div class="toll-gain" />
            <div class="toll-paid" />
            <span v-if="!toll.shortfall" class="toll-mark-rail"><span class="toll-mark" /></span>
          </div>
          <div class="toll-legend">
            <span class="toll-key toll-key--paid">
              Spread de ida y vuelta: {{ pct(r.spreadPct) }}
              <template v-if="r.recoveryDays !== null">
                · se paga en {{ daysLabel(r.recoveryDays) }}
              </template>
              <template v-else> · con este rendimiento no se recupera</template>
            </span>
            <span v-if="!toll.shortfall" class="toll-key toll-key--gain">
              Lo que queda es ganancia
            </span>
            <span v-else class="toll-key toll-key--short">El plazo no alcanza a pagarlo</span>
          </div>
        </div>

        <p v-if="!noQuote" class="trip-source">
          Cotización de {{ quoteSource }}{{ quoteDate ? ` del ${quoteDate}` : ' de hoy' }}. Ni Prex
          ni Mercado Pago publican una tasa: el rendimiento parte de la del BCU.
          <VBtn variant="text" size="small" color="link" @click="openAdjust">Cambiarlo</VBtn>
        </p>

        <!-- Escenario del dólar -->
        <section class="scenario" aria-labelledby="scenario-h">
          <h2 id="scenario-h" class="cu-block-title scenario-title">
            ¿Y si el dólar se mueve hasta que vuelvas?
          </h2>
          <VChipGroup v-model="move" column selected-class="chip-on" class="scenario-chips">
            <VChip v-for="m in MOVE_OPTIONS" :key="m" :value="m" variant="outlined">
              {{ m === 0 ? 'Queda igual' : moveLabel(m, true) }}
            </VChip>
          </VChipGroup>
          <VSlider
            v-model="move"
            :min="-10"
            :max="10"
            :step="0.5"
            color="primary"
            thumb-label
            hide-details
            class="scenario-slider"
            aria-label="Cuánto se mueve el dólar, en por ciento"
          >
            <template #thumb-label="{ modelValue }">{{ signedPct(modelValue) }}</template>
          </VSlider>
        </section>
      </div>

      <!-- El veredicto -->
      <aside v-if="noQuote" class="verdict on-dark" aria-live="polite">
        <p class="verdict-line">Falta la cotización</p>
        <p class="verdict-foot">
          Sin la compra y la venta del dólar no hay ida y vuelta que calcular.
        </p>
      </aside>
      <aside v-else class="verdict on-dark" aria-live="polite">
        <p class="verdict-line">
          Con el dólar {{ move === 0 ? 'igual que hoy' : moveLabel(move) }}, volvés con
          <strong ref="verdictFigure" class="verdict-figure cu-section-title">{{
            usdFmt(r.usdEnd)
          }}</strong>
        </p>
        <p class="verdict-gain" :class="r.gainUsd >= 0 ? 'is-up' : 'is-down'">
          {{ signed(r.gainUsd, usdFmt) }}
          <span class="verdict-gain-pct"
            >{{ signedPct(r.roiPct) }} en {{ monthLabel(months, true) }}</span
          >
        </p>
        <dl class="verdict-ledger">
          <div>
            <dt>Ganancia en pesos</dt>
            <dd>{{ uyu(r.interestUyu) }}</dd>
          </div>
          <div>
            <dt>Costo del spread</dt>
            <dd>{{ usdFmt(r.spreadCostUsd) }}</dd>
          </div>
          <div>
            <dt>Dólar de equilibrio</dt>
            <dd>{{ rate(r.breakEvenSell) }}</dd>
          </div>
          <div>
            <dt>Si te quedás en pesos</dt>
            <dd>{{ signed(r.vsKeepingUyu, uyu) }}</dd>
          </div>
          <div v-if="r.annualizedPct !== null && months >= 6">
            <dt>Rendimiento anual en dólares</dt>
            <dd>{{ signedPct(r.annualizedPct) }}</dd>
          </div>
        </dl>
        <p class="verdict-foot">
          Ganás mientras al volver el dólar esté por debajo de {{ rate(r.breakEvenSell) }} ({{
            signedPct(r.breakEvenMovePct)
          }}
          contra hoy).
        </p>
      </aside>
    </section>

    <!-- Ajustes -->
    <VExpansionPanels id="ajustar" v-model="adjustOpen" variant="default" class="adjust mb-8" flat>
      <VExpansionPanel value="adjust">
        <VExpansionPanelTitle>
          <span class="adjust-title">Ajustar el rendimiento y las cotizaciones</span>
        </VExpansionPanelTitle>
        <VExpansionPanelText>
          <p class="adjust-note">
            Ni Prex ni Mercado Pago publican una tasa: la app muestra una referencia que cambia
            todos los días. Arrancamos con la Tasa de Política Monetaria del BCU ({{ TPM_LABEL }},
            comunicado del {{ fmtDate(TPM_CONFIRMED) }}), que es lo que sigue el papel que compran
            los dos fondos. Poné la que ves en tu app.
          </p>
          <div class="adjust-grid">
            <VTextField
              v-model.number="prexRate"
              type="number"
              step="0.1"
              label="Rendimiento anual neto, Prex Violeta"
              suffix="%"
              variant="outlined"
              density="comfortable"
              hide-details
            />
            <VTextField
              v-model.number="mpRate"
              type="number"
              step="0.1"
              label="Rendimiento anual neto, Mercado Pago"
              suffix="%"
              variant="outlined"
              density="comfortable"
              hide-details
            />
            <VTextField
              v-model.number="manualBuy"
              type="number"
              step="0.01"
              label="Compra a mano (te pagan por US$)"
              prefix="$"
              variant="outlined"
              density="comfortable"
              hide-details
              @update:model-value="venueId = 'manual'"
            />
            <VTextField
              v-model.number="manualSell"
              type="number"
              step="0.01"
              label="Venta a mano (pagás por US$)"
              prefix="$"
              variant="outlined"
              density="comfortable"
              hide-details
              @update:model-value="venueId = 'manual'"
            />
          </div>
        </VExpansionPanelText>
      </VExpansionPanel>
    </VExpansionPanels>

    <!-- Los dos lado a lado -->
    <section class="compare mb-8" aria-labelledby="compare-h">
      <h2 id="compare-h" class="section-title cu-section-title">Los dos lado a lado</h2>
      <p class="section-lead">
        Mismos dólares, mismo plazo, mismo cambio en {{ venue.name }} y el dólar
        {{ move === 0 ? 'quieto' : moveLabel(move) }}. Lo único que cambia es el rendimiento que
        cargaste para cada uno.
      </p>
      <VTable class="compare-table cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">Opción</th>
            <th scope="col">Rendimiento</th>
            <th scope="col">Pesos al final</th>
            <th scope="col">Volvés con</th>
            <th scope="col">Resultado</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in compareRows"
            :key="row.id"
            :class="{ 'is-current': row.id === productId }"
          >
            <th scope="row" data-label="Opción">{{ row.label }}</th>
            <td data-label="Rendimiento">
              {{ row.rate === null ? '—' : annualRateLabel(row.rate) }}
            </td>
            <td data-label="Pesos al final">{{ row.pesos === null ? '—' : uyu(row.pesos) }}</td>
            <td data-label="Volvés con">{{ row.usdEnd === null ? '—' : usdFmt(row.usdEnd) }}</td>
            <td data-label="Resultado" :class="!row.gain ? '' : row.gain > 0 ? 'is-up' : 'is-down'">
              {{ row.gain === null ? '—' : signed(row.gain, usdFmt) }}
            </td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <!-- Cómo leerlo -->
    <section class="explain mb-8" aria-labelledby="explain-h">
      <h2 id="explain-h" class="section-title cu-section-title">Cómo se hace la cuenta</h2>
      <div class="explain-cols">
        <div>
          <h3 class="explain-h3">El spread es un peaje fijo</h3>
          <p>
            Al vender dólares te pagan el precio de <strong>compra</strong> de la casa; al volver,
            pagás el de <strong>venta</strong>. Con el dólar quieto, la ida y vuelta inmediata ya
            pierde esa diferencia<template v-if="!noQuote"
              >: hoy en {{ venue.name }} es {{ pct(r.spreadPct) }}</template
            >. El rendimiento lo tiene que pagar antes de dejarte un peso de ganancia.
          </p>
        </div>
        <div>
          <h3 class="explain-h3">El rendimiento es de un fondo, no un interés</h3>
          <p>
            La Ley 19.210 prohíbe que el saldo de una billetera genere intereses: lo que rinde es un
            fondo de inversión al que tu plata se suscribe. No tiene garantía de capital ni lo cubre
            el seguro de depósitos. Detalle completo en
            <NuxtLink :to="localePath('/cuenta-remunerada-uruguay')">cuenta remunerada</NuxtLink>.
          </p>
        </div>
        <div>
          <h3 class="explain-h3">El dólar de equilibrio</h3>
          <p>
            Es el precio de venta al que el viaje queda en cero: tus pesos finales divididos entre
            tus dólares. Si al volver el dólar está más barato, ganás; si subió más que eso,
            perdiste en dólares aunque hayas ganado en pesos.
          </p>
        </div>
      </div>
      <p class="explain-foot">
        La cuenta capitaliza el rendimiento por día calendario a la tasa anual que cargaste, sin
        impuestos (los fondos de valores públicos están exonerados de IRPF). Prex acredita los
        rendimientos en días hábiles y el rescate puede demorar hasta 48 horas hábiles. Cotizaciones
        de hoy{{ quoteDate ? ` (${quoteDate})` : '' }}; datos de los productos revisados el
        {{ fmtDate(YIELD_LAST_REVIEWED) }}. Es una estimación informativa, no asesoramiento
        financiero.
      </p>
    </section>

    <!-- Preguntas -->
    <section class="faq mb-4" aria-labelledby="faq-h">
      <h2 id="faq-h" class="section-title cu-section-title">Preguntas frecuentes</h2>
      <VExpansionPanels variant="accordion" flat class="faq-panels">
        <VExpansionPanel v-for="f in faqs" :key="f.q">
          <VExpansionPanelTitle>{{ f.q }}</VExpansionPanelTitle>
          <!-- eslint-disable-next-line vue/no-v-html -- texto propio, sin entrada de usuario -->
          <VExpansionPanelText><p v-html="f.a" /></VExpansionPanelText>
        </VExpansionPanel>
      </VExpansionPanels>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { scrollMotion } from '~/utils/motionPresets'
import { VSlider } from 'vuetify/components'
import type { CurrencyQuote } from '~/utils/currencyPages'
import { channelQuote, quotesForCurrency, rankUsableQuotes } from '~/utils/currencyPages'
import { formatNumber, formatUSD, formatUYU } from '~/utils/format'
import { rollPizarra } from '~/utils/pizarraRoll'
import { computeCarry, tollSplit } from '~/utils/usdCarry'
import {
  annualRateLabel,
  TPM_CONFIRMED,
  TPM_LABEL,
  TPM_PCT,
  YIELD_LAST_REVIEWED,
} from '~/utils/yieldAccounts'

const localePath = useLocalePath()

// ── Cotizaciones en vivo (sólo USD) ──
const { realRows } = useExchangeRates(['USD'])

const usdQuotes = computed<CurrencyQuote[]>(() =>
  rankUsableQuotes(quotesForCurrency(realRows.value, 'USD'), 'USD')
)
// El BROU de la app (eBROU) no es una casa aparte: es la fila `type: 'EBROU'` de `origin: 'brou'`,
// y la pizarra de `quotesForCurrency` no la trae.
const byOrigin = (origin: string): { buy: number | null; sell: number | null } | null =>
  origin === 'ebrou'
    ? channelQuote(realRows.value, 'brou', 'EBROU', 'USD')
    : (usdQuotes.value.find(q => q.origin === origin) ?? null)

const quoteDate = computed(() => {
  const row = realRows.value.find(r => r.code === 'USD' && r.date)
  if (!row?.date) return ''
  const d = new Date(row.date)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('es-UY', {
        timeZone: 'America/Montevideo',
        day: 'numeric',
        month: 'long',
      })
})

// ── Entradas ──
const MONTH_OPTIONS = [1, 3, 6, 12, 24] as const
const MOVE_OPTIONS = [-5, -2, 0, 2, 5] as const

const usd = ref<number>(5000)
const months = ref<number>(12)
const productId = ref<'prex' | 'mp'>('prex')
const venueId = ref<'prex' | 'ebrou' | 'best' | 'manual'>('prex')
const move = ref<number>(0)
const prexRate = ref<number>(TPM_PCT)
const mpRate = ref<number>(TPM_PCT)
const manualBuy = ref<number | null>(null)
const manualSell = ref<number | null>(null)
const adjustOpen = ref<string | null>(null)

const annualRate = computed(() => (productId.value === 'prex' ? prexRate.value : mpRate.value) || 0)

// ── Dónde cambiás ──
interface VenueQuote {
  buy: number | null
  sell: number | null
  buyFrom: string
  sellFrom: string
}

const venueItems = computed(() => [
  { id: 'prex', label: 'En Prex', name: 'Prex' },
  { id: 'ebrou', label: 'En el BROU (app)', name: 'el BROU' },
  { id: 'best', label: 'En la mejor casa de hoy', name: 'la mejor casa de hoy' },
  { id: 'manual', label: 'Con mi cotización', name: 'tu cotización' },
])
const venue = computed(
  () => venueItems.value.find(v => v.id === venueId.value) ?? venueItems.value[0]!
)

const quote = computed<VenueQuote>(() => {
  if (venueId.value === 'manual') {
    return {
      buy: manualBuy.value || null,
      sell: manualSell.value || null,
      buyFrom: 'a mano',
      sellFrom: 'a mano',
    }
  }
  if (venueId.value === 'best') {
    const b = usdQuotes.value.find(q => q.bestBuy)
    const s = usdQuotes.value.find(q => q.bestSell)
    return {
      buy: b?.buy ?? null,
      sell: s?.sell ?? null,
      buyFrom: b?.name ?? '—',
      sellFrom: s?.name ?? '—',
    }
  }
  const q = byOrigin(venueId.value)
  const name = venueId.value === 'prex' ? 'Prex' : 'BROU'
  return { buy: q?.buy ?? null, sell: q?.sell ?? null, buyFrom: name, sellFrom: name }
})

const noQuote = computed(() => !quote.value.buy || !quote.value.sell)

// Al pasar a "con mi cotización" la primera vez, arranca de lo que estaba mirando.
watch(venueId, (next, prev) => {
  if (next !== 'manual' || manualBuy.value || manualSell.value) return
  const from = prev === 'best' ? null : byOrigin(prev ?? 'prex')
  manualBuy.value = from?.buy ?? usdQuotes.value.find(q => q.bestBuy)?.buy ?? null
  manualSell.value = from?.sell ?? usdQuotes.value.find(q => q.bestSell)?.sell ?? null
  adjustOpen.value = 'adjust'
})

// ── La cuenta ──
const days = computed(() => Math.round((months.value * 365) / 12))

function carryFor(rate: number) {
  return computeCarry({
    usd: usd.value || 0,
    days: days.value,
    annualNetPct: rate,
    buyNow: quote.value.buy ?? 0,
    sellNow: quote.value.sell ?? 0,
    dollarMovePct: move.value,
  })
}

const r = computed(() => carryFor(annualRate.value))
const VENUE_BUTTONS = [
  { id: 'prex', short: 'Prex' },
  { id: 'best', short: 'Mejor casa' },
  { id: 'ebrou', short: 'BROU' },
] as const

const rateNote = computed(() =>
  annualRate.value === TPM_PCT
    ? `${TPM_LABEL} anual, la tasa del BCU`
    : `${annualRateLabel(annualRate.value)} anual (tu dato)`
)

const quoteSource = computed(() =>
  venueId.value === 'manual'
    ? 'tu cotización'
    : venueId.value === 'best'
      ? `${quote.value.buyFrom} (compra) y ${quote.value.sellFrom} (venta)`
      : quote.value.buyFrom
)

function openAdjust() {
  adjustOpen.value = 'adjust'
  nextTick(() => document.getElementById('ajustar')?.scrollIntoView({ behavior: scrollMotion() }))
}

// La pizarra (DESIGN.md, One Board Rule): una sola en la página, sobre la cifra que la página
// contesta. Rueda al llegar y cada vez que el resultado cambia, con una pausa para no girar en
// cada tecla mientras alguien escribe el monto.
const verdictFigure = ref<HTMLElement | null>(null)
let rollTimer: ReturnType<typeof setTimeout> | undefined
watch(
  [verdictFigure, () => r.value.usdEnd],
  ([el]) => {
    if (!el) return
    clearTimeout(rollTimer)
    rollTimer = setTimeout(() => requestAnimationFrame(() => rollPizarra(verdictFigure.value)), 280)
  },
  { flush: 'post' }
)
onBeforeUnmount(() => clearTimeout(rollTimer))

const sellMeta = computed(() => {
  const base = `a ${rate(r.value.sellExit)} · venta ${quote.value.sellFrom}`
  return move.value === 0 ? base : `${base} · ${moveLabel(move.value)}`
})
const toll = computed(() => tollSplit(days.value, r.value.recoveryDays))

const compareRows = computed(() => {
  const prex = carryFor(prexRate.value || 0)
  const mp = carryFor(mpRate.value || 0)
  // Sin cotización no hay resultado: con precio 0 la tabla decía que perdías todos tus dólares.
  return [
    {
      id: 'prex',
      label: 'Prex Inversión Violeta',
      rate: prexRate.value || 0,
      pesos: noQuote.value ? null : prex.pesosEnd,
      usdEnd: noQuote.value ? null : prex.usdEnd,
      gain: noQuote.value ? null : prex.gainUsd,
    },
    {
      id: 'mp',
      label: 'Mercado Pago',
      rate: mpRate.value || 0,
      pesos: noQuote.value ? null : mp.pesosEnd,
      usdEnd: noQuote.value ? null : mp.usdEnd,
      gain: noQuote.value ? null : mp.gainUsd,
    },
    {
      id: 'usd',
      label: 'Dejarlos en dólares',
      rate: null,
      pesos: null,
      usdEnd: usd.value || 0,
      gain: 0,
    },
  ]
})

const tollAria = computed(() =>
  toll.value.shortfall
    ? `El spread de ${pct(r.value.spreadPct)} no se termina de pagar en ${monthLabel(months.value, true)}.`
    : `El rendimiento paga el spread en ${daysLabel(r.value.recoveryDays ?? 0)}; el resto del plazo es ganancia.`
)

// ── Formato ──
const uyu = (n: number, d = 0) => formatUYU(n, d)
const usdFmt = (n: number) => formatUSD(n, 0)
const rate = (n: number | null) => (n ? `$ ${formatNumber(n, 2)}` : '—')
const pct = (n: number) => `${formatNumber(n, n % 1 === 0 ? 0 : 1)} %`
function signed(n: number, f: (v: number) => string): string {
  if (Math.abs(n) < 0.5) return f(0)
  return `${n > 0 ? '+' : '−'} ${f(Math.abs(n))}`
}
function signedPct(n: number): string {
  const v = formatNumber(Math.abs(n), 1)
  return Math.abs(n) < 0.05 ? '0 %' : `${n > 0 ? '+' : '−'}${v} %`
}
function moveLabel(m: number, short = false): string {
  const v = `${formatNumber(Math.abs(m), m % 1 === 0 ? 0 : 1)} %`
  if (short) return m > 0 ? `Sube ${v}` : `Baja ${v}`
  return m > 0 ? `${v} más caro` : `${v} más barato`
}
function monthLabel(m: number, long = false): string {
  if (!long) return m === 1 ? '1 mes' : `${m} meses`
  return m === 12 ? 'un año' : m === 24 ? 'dos años' : m === 1 ? 'un mes' : `${m} meses`
}
function daysLabel(d: number): string {
  if (d < 45) return `${Math.max(1, Math.round(d))} días`
  const m = d / (365 / 12)
  return `${formatNumber(m, m < 10 ? 1 : 0)} meses`
}
function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return d && m && y ? `${Number(d)}/${Number(m)}/${y}` : iso
}

// ── Preguntas ──
const faqs = [
  {
    q: '¿Conviene pasar dólares a pesos para que rindan en Prex o Mercado Pago?',
    a: `Depende del plazo y de lo que haga el dólar. El spread de ida y vuelta es un peaje fijo: en Prex era de 2 % el 28/11/2026 (compra $ 40,24, venta $ 41,06), y un fondo que rinde cerca de la TPM (${TPM_LABEL} anual) tarda unos cuatro meses en pagarlo con el dólar quieto. En una casa con más spread tarda más. Para plazos cortos, con el dólar igual, perdés en dólares aunque ganes en pesos.`,
  },
  {
    q: '¿Qué es el dólar de equilibrio?',
    a: 'El precio de venta del dólar al que el viaje queda en cero: tus pesos finales divididos entre los dólares que tenías. Si cuando volvés el dólar está por debajo, ganaste en dólares; si está por encima, perdiste.',
  },
  {
    q: '¿Mis dólares en Prex rinden?',
    a: 'No. Inversión Violeta funciona sólo en pesos: para que rindan tenés que venderlos primero, y para recuperarlos, comprarlos de vuelta. Prex no exige una carga mínima para activar Rendimientos.',
  },
  {
    q: '¿Qué tasa usa la calculadora?',
    a: `Ninguno de los dos publica una tasa fija. Arrancamos con la Tasa de Política Monetaria del BCU (${TPM_LABEL}), la referencia que comunicó Mercado Pago y la que sigue el papel que compran los dos fondos. Cambiala en «Ajustar» por la que ves en tu app.`,
  },
  {
    q: '¿Dónde conviene cambiar los dólares?',
    a: 'Donde la diferencia entre compra y venta sea más chica, porque esa diferencia es el peaje. Probá «En la mejor casa de hoy»: toma la compra más alta y la venta más baja del día, que pueden ser de casas distintas. Compará todas en la <a href="/cotizacion/dolar">cotización del dólar</a>.',
  },
]

// ── SEO ──
const canonicalUrl = 'https://cambio-uruguay.com/conviene-pasar-dolares-a-pesos-uruguay'
const title = '¿Conviene pasar dólares a pesos? Prex y MP'
const description =
  'Calculá cuánto ganás pasando dólares a pesos en Prex Inversión Violeta o Mercado Pago, con el spread de ida y vuelta y el dólar de equilibrio.'

defineOgImageComponent('Cambio', {
  title: 'Dólares a pesos para que rindan',
  subtitle: 'Prex y Mercado Pago, con el spread de ida y vuelta',
  tag: 'CALCULADORA',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Cuenta remunerada',
                item: 'https://cambio-uruguay.com/cuenta-remunerada-uruguay',
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: 'Dólares a pesos para que rindan',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'WebApplication',
            name: 'Calculadora: dólares a pesos para que rindan',
            applicationCategory: 'FinanceApplication',
            operatingSystem: 'Web',
            url: canonicalUrl,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'UYU' },
          },
          {
            '@type': 'FAQPage',
            mainEntity: faqs.map(f => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/<[^>]+>/g, '') },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.carry-page {
  --engraving-ink: rgb(21, 101, 192);
  --toll: rgb(var(--v-theme-secondary));
  --gain: rgb(var(--v-theme-success));
  --loss: rgb(var(--v-theme-error));
  --hairline: rgba(var(--v-border-color), 0.12);
  font-variant-numeric: tabular-nums;
}

.v-theme--dark .carry-page {
  --engraving-ink: rgb(100, 181, 246);
}

/* ── Cabecera ── */
.carry-head {
  margin-bottom: 24px;
}

.carry-title {
  max-width: 28ch;
  margin: 0 0 8px;
}

.carry-lead {
  margin: 0;
  color: rgba(var(--v-theme-on-surface), 0.76);
}

/* ── Entradas ── */
.carry-inputs {
  display: grid;
  grid-template-columns: minmax(140px, 1fr) auto auto auto;
  gap: 16px 24px;
  align-items: end;
  margin-bottom: 24px;
}

.in-cell {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}

.in-label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  margin-bottom: 4px;
  padding: 0;
}

/* Vuetify 4 hace desplazable al grupo: con eso la columna se encogía y escondía «24 meses». */
.in-toggle {
  height: 48px !important;
  max-width: 100%;
  overflow: visible !important;
}

.in-toggle :deep(.v-btn) {
  flex: none;
  min-width: 0;
  padding: 0 12px;
  text-transform: none;
  letter-spacing: 0;
  font-weight: 600;
}

.in-toggle :deep(.v-btn--active) {
  background: rgb(var(--v-theme-primary));
  color: #fff;
}

/* ── El viaje ── */
.trip {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 24px;
  align-items: stretch;
  margin-bottom: 24px;
}

.trip-stations {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 40px minmax(0, 1fr) 40px minmax(0, 1fr);
  grid-template-rows: auto auto;
  align-content: start;
  align-items: stretch;
}

.station {
  background: rgb(var(--v-theme-surface));
  border: 1px solid var(--hairline);
  border-radius: 16px;
  padding: 16px 16px 24px;
  min-width: 0;
}

.station-art {
  height: 96px;
  margin-bottom: 16px;
  background-color: var(--engraving-ink);
  opacity: 0.8;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-size: contain;
  mask-size: contain;
  -webkit-mask-position: left bottom;
  mask-position: left bottom;
}

.v-theme--dark .station-art {
  opacity: 0.55;
}

.art-vender {
  -webkit-mask-image: url('/img/grabados/ida-vender.webp');
  mask-image: url('/img/grabados/ida-vender.webp');
}

.art-rinde {
  -webkit-mask-image: url('/img/grabados/ida-rinde.webp');
  mask-image: url('/img/grabados/ida-rinde.webp');
}

.art-volver {
  -webkit-mask-image: url('/img/grabados/ida-volver.webp');
  mask-image: url('/img/grabados/ida-volver.webp');
}

.station-label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  margin: 0 0 8px;
}

.station-figure {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.2;
  margin: 0 0 4px;
  overflow-wrap: anywhere;
}

.station-meta {
  font-size: 0.875rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  margin: 0;
}

.trip-arrow {
  align-self: center;
  justify-self: center;
  color: rgb(var(--v-theme-link));
}

/* El peaje */
.toll {
  grid-column: 1 / -1;
  margin-top: 16px;
}

.toll-track {
  position: relative;
  height: 16px;
  border-radius: 8px;
  overflow: hidden;
  background: color-mix(in srgb, var(--gain) 22%, transparent);
}

/* La parte pagada y la marca se mueven con `transform` (lo compone la tarjeta gráfica), no con
   `width` ni `left`, que rehacen el layout en cada cuadro. Las dos leen `--toll-share` (0 a 1),
   que la pista recibe de la plantilla. La pista recorta: la barra no necesita esquinas propias. */
.toll-gain,
.toll-paid,
.toll-mark-rail {
  position: absolute;
  inset: 0;
}

.toll-gain {
  background: color-mix(in srgb, var(--gain) 55%, transparent);
}

.toll-paid {
  background: var(--toll);
  transform: scaleX(var(--toll-share, 0));
  transform-origin: left center;
  transition: transform 0.56s cubic-bezier(0.16, 1, 0.3, 1);
}

.toll-mark-rail {
  transform: translateX(calc(var(--toll-share, 0) * 100%));
  transition: transform 0.56s cubic-bezier(0.16, 1, 0.3, 1);
}

.toll-mark {
  position: absolute;
  top: -4px;
  bottom: -4px;
  left: 0;
  width: 4px;
  margin-left: -2px;
  border-radius: 4px;
  background: rgb(var(--v-theme-on-surface));
}

[dir='rtl'] .toll-paid {
  transform-origin: right center;
}

[dir='rtl'] .toll-mark-rail {
  transform: translateX(calc(var(--toll-share, 0) * -100%));
}

[dir='rtl'] .toll-mark {
  right: 0;
  left: auto;
  margin-right: -2px;
  margin-left: 0;
}

.toll--short .toll-track {
  background: var(--toll);
}

.toll--short .toll-gain {
  display: none;
}

.toll-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 16px;
  margin-top: 8px;
  font-size: 0.875rem;
  font-weight: 600;
}

.toll-key--paid {
  color: color-mix(in srgb, var(--toll) 70%, rgb(var(--v-theme-on-surface)));
}

.toll-key--gain {
  color: color-mix(in srgb, var(--gain) 75%, rgb(var(--v-theme-on-surface)));
}

.toll-key--short {
  color: color-mix(in srgb, var(--loss) 75%, rgb(var(--v-theme-on-surface)));
}

/* El veredicto: losa oscura fija en los dos temas */
.verdict {
  /* Alto de su contenido: estirado a la columna del viaje dejaba una franja navy vacía. En
     escritorio acompaña el scroll mientras se mueven los escenarios de al lado. */
  align-self: start;
  position: sticky;
  top: 88px;
  background: #121a2e;
  color: #fff;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 8px 24px rgba(10, 14, 26, 0.18);
}

.v-theme--dark .verdict {
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: none;
}

.trip-source {
  grid-column: 1 / -1;
  margin: 16px 0 0;
  font-size: 0.8rem;
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.verdict-figure {
  display: block;
  margin-top: 4px;
}

.verdict-line {
  text-wrap: balance;
  font-size: 1.075rem;
  line-height: 1.4;
  margin: 0 0 4px;
}

.verdict-gain {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0 0 16px;
}

.verdict-gain.is-up {
  color: #00e676;
}

.verdict-gain.is-down {
  /* Sentiment Negative: la pérdida es del lado del error, nunca del ámbar del peaje (5,9:1 sobre
     la losa). */
  color: #ff655d;
}

.verdict-gain-pct {
  display: block;
  font-size: 0.875rem;
  font-weight: 400;
  color: #b3bdcc;
}

.verdict-ledger {
  margin: 0;
}

.verdict-ledger > div {
  /* on-dark */
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  font-size: 0.95rem;
}

.verdict-ledger dt {
  color: #b3bdcc;
}

.verdict-ledger dd {
  margin: 0;
  font-weight: 700;
  text-align: right;
}

.verdict-foot {
  font-size: 0.8rem;
  line-height: 1.35;
  color: #b3bdcc;
  margin: 8px 0 0;
}

/* ── Escenario ── */
.scenario {
  grid-column: 1 / -1;
  margin-top: 24px;
}

.scenario-title {
  margin: 0 0 8px;
}

.scenario-chips :deep(.chip-on) {
  background: rgb(var(--v-theme-primary));
  color: #fff;
  border-color: rgb(var(--v-theme-primary));
}

.scenario-slider {
  max-width: 480px;
  margin-top: 8px;
}

/* ── Ajustes ── */
.adjust {
  border: 1px solid var(--hairline);
  border-radius: 12px;
  overflow: hidden;
}

.adjust-title {
  font-weight: 600;
}

.adjust-note {
  font-size: 0.95rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.76);
  max-width: 72ch;
  margin: 0 0 16px;
}

.adjust-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

/* ── Secciones ── */
.section-title {
  margin: 0 0 8px;
}
.faq > .section-title {
  margin-bottom: 16px;
}

.section-lead {
  font-size: 0.95rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.76);
  max-width: 72ch;
  margin: 0 0 16px;
}

.compare-table th,
.compare-table td {
  text-align: right;
  white-space: nowrap;
}

.compare-table th:first-child {
  text-align: left;
}

.compare-table tbody th {
  font-weight: 600;
}

.compare-table tr.is-current {
  background: rgba(var(--v-theme-primary), 0.06);
}

.compare-table .is-up {
  color: color-mix(in srgb, var(--gain) 80%, rgb(var(--v-theme-on-surface)));
  font-weight: 700;
}

.compare-table .is-down {
  color: color-mix(in srgb, var(--loss) 65%, rgb(var(--v-theme-on-surface)));
  font-weight: 700;
}

.explain-cols {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
  margin-top: 16px;
}

.explain-h3 {
  font-size: 1rem;
  font-weight: 700;
  margin: 0 0 8px;
}

.explain-cols p,
.explain-foot {
  font-size: 0.95rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.76);
  margin: 0;
}

.explain-foot {
  margin-top: 24px;
  font-size: 0.8rem;
  max-width: 96ch;
}

.faq-panels {
  border: 1px solid var(--hairline);
  border-radius: 12px;
  overflow: hidden;
}

/* ── Responsive ── */
@media (max-width: 1279px) {
  .trip {
    grid-template-columns: 1fr;
  }

  .verdict {
    position: static;
  }
}

@media (max-width: 959px) {
  .carry-inputs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 759px) {
  .trip-stations {
    grid-template-columns: 1fr;
  }

  .trip-arrow {
    transform: rotate(90deg);
    margin: 4px 0;
  }

  .station {
    display: grid;
    grid-template-columns: 88px minmax(0, 1fr);
    column-gap: 16px;
    padding: 16px;
  }

  .station-art {
    grid-row: 1 / span 3;
    height: 72px;
    margin: 0;
    align-self: center;
  }

  .explain-cols {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 599px) {
  .carry-inputs,
  .adjust-grid {
    grid-template-columns: 1fr;
  }

  .in-toggle {
    width: 100%;
  }

  .in-toggle :deep(.v-btn) {
    flex: 1 1 0;
    padding: 0 4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .toll-paid,
  .toll-mark-rail {
    transition: none;
  }
}
</style>
