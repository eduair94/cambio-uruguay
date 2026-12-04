<template>
  <VContainer class="ip-page pb-8">
    <div class="mb-3">
      <VBtn
        :to="localePath('/comisiones-de-transferencia-uruguay')"
        variant="text"
        size="small"
        class="cu-btn-flush"
      >
        <VIcon start size="small">mdi-arrow-left</VIcon>
        Comisiones de transferencia
      </VBtn>
    </div>

    <h1 class="ip-title">
      <template v-if="state.kind === 'gain'">
        ¿Cobrás en dólares y tenés Itaú? Cambiá en Prex:
        <span class="ip-gain">{{ formatUYU(state.gapPerThousand, 0) }} más</span>
        cada US$ 1.000
      </template>
      <template v-else-if="state.kind === 'worse'">
        Hoy Prex te compra el dólar a {{ formatUYU(state.prexBuy) }} y Itaú a
        {{ formatUYU(state.itauBuy) }}: hoy no conviene
      </template>
      <template v-else>Cambiá dólares de Itaú en Prex sin pagar transferencias</template>
    </h1>
    <p class="ip-lead">
      Mismo banco, mismas apps, cero comisiones: Itaú y Prex no se cobran las transferencias entre
      ellos. La diferencia es la pizarra.
    </p>

    <div class="ip-hero">
      <VCard class="ip-card" variant="outlined">
        <h2 class="ip-card-title">Si cambiás todos los meses</h2>
        <div class="ip-amount">
          <VTextField
            v-model="monthlyInput"
            class="ip-amount-field"
            label="Por mes"
            prefix="US$"
            inputmode="decimal"
            density="comfortable"
            variant="outlined"
            hide-details
          />
          <VBtnToggle
            v-model="chip"
            class="ip-chips"
            density="comfortable"
            variant="outlined"
            divided
            color="primary"
            aria-label="Montos por mes"
          >
            <VBtn v-for="c in CHIPS" :key="c" :value="c">{{ c.toLocaleString('es-UY') }}</VBtn>
          </VBtnToggle>
        </div>

        <template v-if="figures.year">
          <div class="ip-months" aria-hidden="true">
            <i
              v-for="m in figures.year.months"
              :key="m.month"
              :style="{ height: `${barHeight(m.cumulativeNetUyu)}%` }"
            />
          </div>
          <p class="ip-big ip-gain">+ {{ formatUYU(figures.year.yearNetUyu, 0) }}</p>
          <p class="ip-meta mt-2">
            en un año, cambiando {{ formatUSD(monthly, 0) }} por mes en Prex en vez de Itaú
          </p>
        </template>
        <p v-else-if="state.kind === 'gain'" class="ip-meta mt-4">
          Escribí cuántos dólares cambiás por mes y te mostramos lo que dejás en un año.
        </p>
        <p v-else-if="state.kind === 'worse'" class="ip-meta mt-4">
          {{ quotesLine }}. Con la pizarra de hoy la cuenta del año no da ganancia, así que no la
          dibujamos.
        </p>
        <p v-else class="ip-meta mt-4">
          Sin la pizarra de Itaú y la de Prex no podemos hacer la cuenta. Volvé a mirar en un rato.
        </p>

        <VAlert
          v-if="figures.capNotice"
          type="info"
          variant="tonal"
          density="compact"
          class="mt-4"
          :text="figures.capNotice"
        />
        <VAlert
          v-for="w in figures.warnings"
          :key="w"
          type="warning"
          variant="tonal"
          density="compact"
          class="mt-3"
          :text="w"
        />
      </VCard>

      <VCard class="ip-card" variant="outlined">
        <h2 class="ip-card-title">La cuenta de hoy, por US$ 1.000</h2>
        <dl class="ip-rows">
          <div>
            <dt>Itaú te paga</dt>
            <dd>{{ itauBuy === null ? 'sin dato' : formatUYU(itauBuy * 1000, 0) }}</dd>
          </div>
          <div>
            <dt>Prex te paga</dt>
            <dd>{{ prexBuy === null ? 'sin dato' : formatUYU(prexBuy * 1000, 0) }}</dd>
          </div>
          <div>
            <dt>Transferencias</dt>
            <dd>
              {{ figures.today.fees === null ? 'sin dato' : formatUYU(figures.today.fees, 0) }}
            </dd>
          </div>
          <div>
            <dt>Te quedás de más</dt>
            <dd :class="{ 'ip-gain': (figures.today.net ?? 0) > 0 }">
              {{ figures.today.net === null ? 'sin dato' : signedUyu(figures.today.net) }}
            </dd>
          </div>
        </dl>
        <p class="ip-meta mt-3 mb-0">{{ quotesLine }} · pizarras publicadas hoy</p>
        <VAlert
          v-if="frozenNotice"
          type="warning"
          variant="tonal"
          density="compact"
          class="mt-3"
          :text="frozenNotice"
        />
      </VCard>
    </div>

    <section class="ip-section">
      <h2 class="ip-h2">Cómo se hace, en 4 pasos</h2>
      <StepList>
        <StepListItem :n="1" title="Mandá los dólares de Itaú a Prex" title-tag="h3">
          <div class="ip-step">
            <div>
              <VChip size="small" color="success" variant="tonal" class="mb-2">Gratis</VChip>
              <p>Desde la app o Itaú Link, a tu cuenta Prex en dólares, a tu nombre.</p>
              <p>
                <strong>Hasta US$ 500 (o $ 22.000) llega al instante.</strong> Por encima va por
                transferencia común: si la hacés después de las 16 h o en un día inhábil, se
                acredita el siguiente día hábil. Podés partirla en giros de hasta US$ 500 o esperar;
                mientras tanto la pizarra se puede mover.
              </p>
              <p class="mb-0">
                Tu tope diario de transferencias es el que acordaste con Itaú: lo ves en la app o en
                Itaú Link. Por encima de US$ 10.000 hace falta token físico.
              </p>
            </div>
            <div class="ip-art" style="--ip-art: url('/img/grabados/paso-monto.webp')" />
          </div>
        </StepListItem>
        <StepListItem :n="2" title="Vendelos en Prex" title-tag="h3">
          <div class="ip-step">
            <div>
              <p class="mb-0">
                En la app de Prex: Cambiar, de dólares a pesos.
                <template v-if="prexBuy !== null"
                  >Hoy Prex compra a {{ formatUYU(prexBuy) }}.</template
                >
                Manda el número que ves al confirmar.
              </p>
            </div>
            <div class="ip-art" style="--ip-art: url('/img/grabados/ida-vender.webp')" />
          </div>
        </StepListItem>
        <StepListItem :n="3" title="Volvé los pesos a Itaú" title-tag="h3">
          <div class="ip-step">
            <div>
              <VChip size="small" color="success" variant="tonal" class="mb-2">Gratis</VChip>
              <p class="mb-0">
                Transferencia de Prex a tu cuenta de Itaú, en pesos. El mismo corte de la
                instantánea: hasta $ 22.000 llega al momento.
              </p>
            </div>
            <div class="ip-art" style="--ip-art: url('/img/grabados/ida-volver.webp')" />
          </div>
        </StepListItem>
        <StepListItem :n="4" title="O gastalos desde Prex" title-tag="h3">
          <div class="ip-step">
            <div>
              <p class="mb-0">
                Pagá la tarjeta o tus facturas desde Prex y te salteás la vuelta. Si volvés y
                recargás de a poco, ojo: una carga menor a US$ 50 o $ 1.500 se cobra.
              </p>
            </div>
            <div class="ip-art" style="--ip-art: url('/img/grabados/paso-casa.webp')" />
          </div>
        </StepListItem>
      </StepList>
    </section>

    <section class="ip-section">
      <h2 class="ip-h2">Los topes, antes de mover la plata</h2>
      <VTable class="cu-mobile-cards cu-stack-md ip-limits">
        <thead>
          <tr>
            <th scope="col">Institución</th>
            <th scope="col">Tope</th>
            <th scope="col">Qué dice</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in limitRows" :key="row.who + row.label">
            <td data-label="">{{ row.who }}</td>
            <td data-label="Tope">{{ row.label }}</td>
            <td data-label="Qué dice" class="cu-cell-prose">{{ row.detail }}</td>
          </tr>
        </tbody>
      </VTable>
      <p class="ip-fine mt-3">
        Ni Itaú ni Prex publican un tope mensual. El acumulado de Prex (US$ {{ cumulativeCap }})
        tampoco dice en qué período se cuenta: si lo pasás, te piden información adicional para
        seguir cargando.
      </p>
    </section>

    <section class="ip-section">
      <h2 class="ip-h2">Por qué no te cobran las transferencias</h2>
      <div class="ip-quotes">
        <blockquote v-for="q in freeQuotes" :key="q.cite" class="ip-quote">
          <cite>
            <a :href="q.url" target="_blank" rel="noopener">{{ q.cite }}</a>
          </cite>
          «{{ q.text }}»
        </blockquote>
      </div>
      <p class="ip-fine mt-4">
        ¿Tenés otro banco? La cuenta cambia, porque la ida y la vuelta se cobran:
        <NuxtLink :to="localePath('/comisiones-de-transferencia-uruguay') + '#calculadora'">
          calculadora para cualquier banco</NuxtLink
        >.
      </p>
    </section>

    <section class="ip-section">
      <VCard variant="tonal" class="pa-5 pa-md-6">
        <h2 class="ip-h2">Antes de hacerlo</h2>
        <ul class="ip-legal">
          <li>Es información general, no asesoramiento financiero, legal ni tributario.</li>
          <li>
            La operación se hace entre cuentas propias. Aun así, bancos y emisoras de dinero
            electrónico están obligados por la normativa de prevención de lavado de activos (Ley
            19.574) a controlar movimientos inusuales: pueden pedirte que justifiques el origen de
            los fondos y demorar o suspender una operación hasta recibirlo. Movimientos grandes o
            muy repetidos son los que más lo disparan.
          </li>
          <li>
            Las exoneraciones son decisiones comerciales de Itaú y de Prex y pueden cambiar (30 días
            de preaviso). Las cotizaciones son las publicadas: manda el número que ves al confirmar.
          </li>
          <li>Cada persona es responsable de cumplir sus obligaciones tributarias.</li>
        </ul>
      </VCard>
    </section>

    <FaqSection :items="faq" heading="Preguntas frecuentes" :expanded="true" class="ip-section" />

    <RelatedInline class="mt-8" />
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FaqItem } from '~/utils/faqAnswers'
import { formatUSD, formatUYU } from '~/utils/format'
import { itauPrexFigures, itauPrexTitle, parseMonthlyUsd } from '~/utils/itauPrexCopy'
import { PREX_CUMULATIVE_CAP_USD, SCHEDULE_BY_ORIGIN } from '~/utils/transferFees'

const localePath = useLocalePath()
const { quoteFor, frozenNoticeFor } = useTransferQuotes()

const CHIPS = [500, 1_000, 2_000, 5_000] as const

const itauBuy = computed<number | null>(() => quoteFor('itau')?.buy ?? null)
const prexBuy = computed<number | null>(() => quoteFor('prex')?.buy ?? null)

/** El campo guarda lo que se escribe; la cuenta usa sólo un número válido. */
const monthlyInput = ref<string | number>(2_000)
const monthly = computed(() => parseMonthlyUsd(monthlyInput.value))
/** Los atajos marcan el monto escrito cuando coincide; tocar uno lo escribe en el campo. */
const chip = computed<number | null>({
  get: () => ((CHIPS as readonly number[]).includes(monthly.value) ? monthly.value : null),
  set: v => {
    if (typeof v === 'number') monthlyInput.value = v
  },
})

/** Toda la cuenta sale de un helper probado: sin una de las dos pizarras, `null`, nunca un número. */
const figures = computed(() => itauPrexFigures(itauBuy.value, prexBuy.value, monthly.value))
const state = computed(() => figures.value.state)

/** Doce barras que acumulan; la primera nunca desaparece del todo. */
const barHeight = (value: number): number => {
  const top = figures.value.year?.yearNetUyu ?? 0
  if (top <= 0) return 0
  return Math.max(6, Math.round((value / top) * 100))
}

const signedUyu = (n: number): string =>
  n > 0 ? `+ ${formatUYU(n, 0)}` : n < 0 ? `− ${formatUYU(-n, 0)}` : formatUYU(0, 0)

const quotesLine = computed(() => {
  const i = itauBuy.value === null ? 'sin dato' : formatUYU(itauBuy.value)
  const p = prexBuy.value === null ? 'sin dato' : formatUYU(prexBuy.value)
  return `Itaú compra a ${i} · Prex a ${p}`
})

const frozenNotice = computed(() => frozenNoticeFor('prex', 'Prex'))

const cumulativeCap = PREX_CUMULATIVE_CAP_USD.toLocaleString('es-UY')

const itau = SCHEDULE_BY_ORIGIN.itau!
const prex = SCHEDULE_BY_ORIGIN.prex!

/** Los topes salen del mismo catálogo que los avisos de la calculadora: un solo lugar. */
const limitRows = [
  ...(itau.limits ?? []).map(l => ({ who: 'Itaú', ...l })),
  ...(prex.limits ?? []).slice(0, 2).map(l => ({ who: 'Prex', ...l })),
]

const freeQuotes = [
  { cite: 'Manual de tarifas Itaú, §8.5', text: itau.freeTo!.quote, url: itau.source.url },
  { cite: prex.source.label, text: prex.freeTo!.quote, url: prex.source.url },
]

const faq: FaqItem[] = [
  {
    id: 'cuanto-tarda',
    question: '¿Cuánto tarda?',
    answer:
      'Hasta US$ 500 (o $ 22.000) por transferencia, segundos: va por transferencia instantánea. Por encima va por transferencia común, que si la hacés después de las 16 h o en un día inhábil se acredita el siguiente día hábil. Mientras tanto la pizarra se puede mover.',
  },
  {
    id: 'hay-tope',
    question: '¿Hay un tope?',
    answer:
      'Sí, varios. Prex no admite una carga desde banco mayor a US$ 10.000 por día, y con US$ 15.000 acumulados te pide información adicional para seguir cargando. Itaú no publica un tope único: el límite diario de transferencias es el que acordaste con el banco, y por encima de US$ 10.000 hace falta token físico. Ninguno de los dos publica un tope mensual.',
  },
  {
    id: 'otro-banco',
    question: '¿Y si tengo otro banco?',
    answer:
      'Entonces la ruta deja de ser gratis: la ida cuesta lo que cobre tu banco y la vuelta desde Prex cuesta $ 45 o US$ 1,90. La calculadora de comisiones de transferencia hace la cuenta para cualquier par de instituciones.',
  },
  {
    id: 'volver-pesos',
    question: '¿Hace falta volver los pesos a Itaú?',
    answer:
      'No. Podés pagar la tarjeta o tus facturas desde Prex y te salteás la vuelta. Si volvés y después recargás, una carga menor a US$ 50 o $ 1.500 se cobra.',
  },
  {
    id: 'es-legal',
    question: '¿Es legal?',
    answer:
      'Son transferencias entre cuentas propias con la cotización que cada institución publica, y las dos tarifas la exoneran por nombre. Igual, bancos y emisoras de dinero electrónico controlan movimientos inusuales por la Ley 19.574 y pueden pedirte que justifiques el origen de los fondos. Leé el bloque «Antes de hacerlo» de esta página.',
  },
]

const title = computed(() => itauPrexTitle(state.value))
// Fija: sin cifra, así no depende de la pizarra y entra entera en el SERP (≤ 155).
const description =
  'Itaú y Prex no se cobran las transferencias: cambiá tus dólares en Prex y quedate con la diferencia de pizarra. Cuenta de hoy, topes y paso a paso.'
const canonicalUrl = 'https://cambio-uruguay.com/cambiar-dolares-itau-prex-uruguay'

useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description,
  ogTitle: () => title.value,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: () => title.value,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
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
            name: 'Comisiones de transferencia',
            item: 'https://cambio-uruguay.com/comisiones-de-transferencia-uruguay',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: 'Cambiar dólares de Itaú en Prex',
            item: canonicalUrl,
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.ip-page {
  --ip-gain-color: rgb(var(--v-theme-secondary));
  --ip-muted: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  --ip-hair: rgba(var(--v-border-color), var(--v-border-opacity));
  max-width: 1040px;
  font-variant-numeric: tabular-nums;
}
/* Ámbar oscuro en claro: el ámbar del tema no llega a 4,5:1 sobre blanco. */
.v-theme--light .ip-page {
  --ip-gain-color: #b45309;
}

.ip-title {
  font-size: clamp(1.75rem, 3.4vw, 2.5rem);
  line-height: 1.15;
  font-weight: 700;
  margin: 0 0 16px;
  max-width: 24ch;
  text-wrap: balance;
}
.ip-lead {
  font-size: 1.125rem;
  line-height: 1.6;
  color: var(--ip-muted);
  max-width: 60ch;
  margin: 0 0 24px;
}
.ip-gain {
  color: var(--ip-gain-color);
}

.ip-hero {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 24px;
  align-items: start;
}
.ip-card {
  padding: 24px;
}
.ip-card-title {
  font-size: 1rem;
  font-weight: 700;
  margin: 0;
}
.ip-amount {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin: 12px 0 8px;
}
.ip-amount-field {
  flex: 0 1 200px;
  min-width: 140px;
}
/* En el celular el campo y los atajos van uno arriba del otro y los cuatro atajos comparten
   el ancho: si no, el cuarto cae solo a otra línea y el grupo se ve partido. */
@media (max-width: 599.98px) {
  .ip-amount-field,
  .ip-chips {
    flex: 1 1 100%;
  }
  .ip-chips :deep(.v-btn) {
    flex: 1 1 0;
    min-width: 0;
  }
}
.ip-months {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 72px;
  margin: 16px 0 12px;
}
.ip-months i {
  flex: 1;
  border-radius: 4px 4px 0 0;
  background: var(--ip-gain-color);
  opacity: 0.85;
}
.ip-big {
  font-size: clamp(2.5rem, 6vw, 4rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
  margin: 0;
}
.ip-meta {
  font-size: 0.875rem;
  color: var(--ip-muted);
}
.ip-rows {
  margin: 12px 0 0;
}
.ip-rows > div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 0;
  border-top: 1px solid var(--ip-hair);
  font-size: 0.95rem;
}
.ip-rows dd {
  margin: 0;
  font-weight: 700;
}

.ip-section {
  margin-top: 56px;
}
.ip-h2 {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0 0 16px;
}

.ip-step {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px;
  gap: 16px;
  align-items: start;
}
.ip-step p {
  margin: 0 0 8px;
  line-height: 1.55;
}
.ip-art {
  aspect-ratio: 4 / 3;
  background-color: var(--engraving-ink, rgb(var(--v-theme-link)));
  -webkit-mask: var(--ip-art) center / contain no-repeat;
  mask: var(--ip-art) center / contain no-repeat;
  opacity: 0.75;
}

.ip-quotes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.ip-quote {
  margin: 0;
  border: 1px solid var(--ip-hair);
  border-radius: 12px;
  padding: 16px 20px;
  font-size: 0.95rem;
  line-height: 1.55;
}
.ip-quote cite {
  display: block;
  font-style: normal;
  font-size: 0.875rem;
  font-weight: 600;
  margin-bottom: 8px;
}
.ip-fine {
  font-size: 0.875rem;
  color: var(--ip-muted);
  line-height: 1.6;
  max-width: 72ch;
}
.ip-legal {
  margin: 0;
  padding-inline-start: 20px;
  line-height: 1.6;
  max-width: 72ch;
}
.ip-legal li + li {
  margin-top: 8px;
}

@media (max-width: 900px) {
  .ip-hero,
  .ip-quotes {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 600px) {
  .ip-step {
    grid-template-columns: 1fr;
  }
  .ip-art {
    display: none;
  }
}
</style>
