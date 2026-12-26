<!--
  Lo que el precio no dice: cuánto pierde el modelo por año y los datos que ya mide el sitio para el
  asesor de compra (repuestos, Latin NCAP, negociación). Los números salen de
  utils/carInsight.ts#buildCarInsight. Lo que cuesta tenerlo está en <CarsOwnershipCosts>.
-->
<template>
  <section class="car-owning" data-testid="car-ownership-insight">
    <EngravedHead art="ficha-valor" class="mb-4">
      <h2 class="cu-block-title mb-2">Lo que el precio no dice</h2>
      <p v-if="depreciation" class="text-body-2 ma-0">
        {{
          depreciation.fromMarket
            ? `No hay curva propia del ${car.model}: un auto usado típico pierde`
            : `Un ${car.model} pierde`
        }}
        <strong>{{ percent(depreciation.annualDrop) }} por año</strong>.
      </p>
    </EngravedHead>

    <div v-if="depreciation" class="car-owning__charts">
      <CarsFigureBlock title="Si sigue perdiendo a ese ritmo" icon="mdi-trending-down">
        <template #end>
          <span class="car-owning__loss">
            −{{ formatCarUsd(depreciation.lossPerYearUsd) }} en un año
          </span>
        </template>
        <CarsValueColumns
          :columns="forecast"
          :label="`Lo que pediría este auto cada año: ${forecastText}`"
        />
        <p class="text-caption text-medium-emphasis mb-0">
          En dólares, sobre lo que pide hoy. Es una cuenta con el ritmo actual, no un pronóstico.
          <template v-if="isNew">
            El ritmo está medido en usados: el primer año de un 0 km puede ser distinto.
          </template>
        </p>
      </CarsFigureBlock>
      <CarsFigureBlock
        v-if="bars.length >= 3"
        :title="`Cuánto se pide por un ${car.model} según su año`"
        icon="mdi-calendar-range"
      >
        <CarsValueColumns
          :columns="bars"
          :label="`Precio mediano pedido por año del ${car.model}: ${barsText}`"
        />
        <p class="text-caption text-medium-emphasis mb-0">
          Precio mediano pedido, en dólares, por año de modelo<template v-if="thisYear"
            >; resaltado, el {{ car.year }}</template
          >.
        </p>
      </CarsFigureBlock>
    </div>

    <template v-if="hasFacts">
      <h3 class="text-subtitle-1 font-weight-bold mt-6 mb-2">Datos para decidir</h3>
      <dl class="car-owning__facts">
        <div v-if="insight.negotiation">
          <dt><VIcon icon="mdi-handshake-outline" size="20" aria-hidden="true" />Negociación</dt>
          <dd>
            <strong class="car-owning__figure">
              −{{ percent(insight.negotiation.medianCut) }}
              <small>≈ {{ formatCarUsd(car.priceUsd * insight.negotiation.medianCut) }} acá</small>
            </strong>
            <OfTen
              :count="cutTenths"
              icon="mdi-arrow-down-circle"
              :label="`De cada 10 avisos que cambian de precio, ${cutTenths} bajan`"
            />
            <span class="car-owning__note">
              De cada 10 avisos que cambian de precio, {{ cutTenths }} bajan, con ese recorte típico
              (todo el mercado, últimos {{ insight.negotiation.windowDays }} días).
            </span>
          </dd>
        </div>
        <div v-if="insight.parts?.index">
          <dt><VIcon icon="mdi-car-wrench" size="20" aria-hidden="true" />Repuestos</dt>
          <dd>
            <strong class="car-owning__figure">{{ partsFigure }}</strong>
            <span class="car-owning__note">
              Sus repuestos {{ carPartsIndexPhrase(insight.parts.index) }}.
            </span>
          </dd>
        </div>
        <div v-if="equipment.length">
          <dt>
            <VIcon icon="mdi-shield-car" size="20" aria-hidden="true" />Equipamiento de seguridad
          </dt>
          <dd>
            <span v-for="item in equipment" :key="item.label" class="car-owning__share">
              <span>{{ item.label }}</span>
              <VProgressLinear
                :model-value="item.value"
                color="primary"
                height="8"
                rounded
                aria-hidden="true"
              />
              <strong>{{ item.value }} %</strong>
            </span>
            <span class="car-owning__note">
              De las fichas de {{ car.model }} que lo informan. Confirmalo en este auto.
            </span>
          </dd>
        </div>
        <div v-if="sellerGap !== null">
          <dt>
            <VIcon icon="mdi-storefront-outline" size="20" aria-hidden="true" />Automotora o
            particular
          </dt>
          <dd>
            <strong class="car-owning__figure">
              {{ sellerGap > 0 ? '+' : '−' }}{{ percent(sellerGap) }}
              <small>en automotora</small>
            </strong>
            <span class="car-owning__note">
              Es lo que piden de {{ sellerGap > 0 ? 'más' : 'menos' }} por el mismo año que un
              particular<template v-if="car.sellerType"
                >. Este aviso es de
                {{ car.sellerType === 'dealer' ? 'una automotora' : 'un particular' }}</template
              >.
            </span>
          </dd>
        </div>
        <div v-if="insight.supply.listings">
          <dt><VIcon icon="mdi-car-multiple" size="20" aria-hidden="true" />Oferta</dt>
          <dd>
            <strong class="car-owning__figure">
              {{ insight.supply.listings.toLocaleString('es-UY') }}
              <small>{{ car.model }} {{ isNew ? '0 km publicados' : 'publicados' }}</small>
            </strong>
            <span class="car-owning__note">
              <template v-if="insight.supply.sameYear">
                {{ insight.supply.sameYear }} son del {{ car.year }}.
              </template>
              <NuxtLink :to="modelListTo">
                <template v-if="isNew">Ver todos los {{ car.model }} 0 km</template>
                <template v-else>Precios del {{ car.model }} por año y versión</template>
              </NuxtLink>
            </span>
          </dd>
        </div>
        <!-- Con el bloque «Seguridad» arriba, el ensayo ya se dijo. -->
        <div v-if="showNcap">
          <dt><VIcon icon="mdi-shield-check-outline" size="20" aria-hidden="true" />Latin NCAP</dt>
          <dd>
            <div v-for="entry in insight.safety.ncap" :key="entry.url" class="car-owning__test">
              <CarsSafetyRating
                compact
                :test="{ stars: entry.stars, adult: entry.adultStars, child: entry.childStars }"
              />
              <a
                :href="entry.url"
                target="_blank"
                rel="noopener"
                class="cu-link"
                data-cta="car-ncap-test"
                >Ensayo {{ entry.testYear }}, protocolo {{ entry.protocol }}</a
              >
            </div>
            <span class="car-owning__note">
              Cada ensayo vale para una versión y un equipamiento: confirmá cuál corresponde a este
              auto.
            </span>
          </dd>
        </div>
      </dl>
    </template>
  </section>
</template>

<script setup lang="ts">
import { carPartsIndexPhrase } from '~/utils/carParts'
import { carValueForecast, carYearWindow, type CarInsight } from '~/utils/carInsight'
import { carNewCarsLocation } from '~/utils/carNewPrice'
import { carMarketPath, formatCarUsd } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'

const props = defineProps<{ insight: CarInsight; car: PublicCarListing }>()
const localePath = useLocalePath()
const isNew = computed(() => props.car.condition === 'new')
const modelListTo = computed(() =>
  localePath(isNew.value ? carNewCarsLocation(props.car) : carMarketPath(props.car.marketSlug))
)

const depreciation = computed(() => props.insight.depreciation)
const percent = (value: number): string =>
  `${(Math.round(Math.abs(value) * 1000) / 10).toLocaleString('es-UY')} %`

const forecast = computed(() =>
  depreciation.value
    ? carValueForecast(props.car.priceUsd, depreciation.value.annualDrop).map((usd, year) => ({
        id: String(year),
        title: year === 0 ? 'Hoy' : `${year} año${year > 1 ? 's' : ''}`,
        value: usd,
        on: year === 0,
      }))
    : []
)
const bars = computed(() =>
  carYearWindow(depreciation.value?.points ?? [], props.car.year).map(point => ({
    id: String(point.year),
    title: String(point.year),
    value: point.medianUsd,
    on: point.year === props.car.year,
    hint: `${point.n} avisos`,
  }))
)
const thisYear = computed(() => bars.value.some(bar => bar.on))
const inWords = (columns: ReadonlyArray<{ title: string; value: number }>): string =>
  columns.map(column => `${column.title}, ${formatCarUsd(column.value)}`).join('; ')
const forecastText = computed(() => inWords(forecast.value))
const barsText = computed(() => inWords(bars.value))

const cutTenths = computed(() => Math.round((props.insight.negotiation?.cutShare ?? 0) * 10))
/** El índice contra un auto promedio; menos de 5 % es ruido (utils/carParts.ts). */
const partsFigure = computed(() => {
  const diff = Math.round(((props.insight.parts?.index ?? 1) - 1) * 100)
  return Math.abs(diff) < 5 ? 'En el promedio' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} %`
})
const equipment = computed(() =>
  (
    [
      ['ABS', props.insight.safety.abs],
      ['Airbags', props.insight.safety.airbags],
      ['Control de estabilidad', props.insight.safety.esc],
    ] as const
  ).flatMap(([label, share]) => (share ? [{ label, value: Math.round(share.share * 100) }] : []))
)
const sellerGap = computed(() => {
  const gap = props.insight.sellerGap?.gap ?? 0
  return Math.abs(gap) >= 0.02 ? gap : null
})
const showNcap = computed(() => props.insight.safety.ncap.length > 0 && !props.car.safety)
const hasFacts = computed(
  () =>
    !!props.insight.negotiation ||
    !!props.insight.parts?.index ||
    equipment.value.length > 0 ||
    sellerGap.value !== null ||
    props.insight.supply.listings > 0 ||
    showNcap.value
)
</script>

<style scoped>
.car-owning__charts {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
}
.car-owning__loss {
  font-size: 0.875rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
/* One frame with hairlines between cells, never a box per datum. The negative margin tucks the outer
   lines under the frame. Flex and not grid: the cells of a short last row share its whole width. */
.car-owning__facts {
  display: flex;
  flex-wrap: wrap;
  margin: 0;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
.car-owning__facts > div {
  display: grid;
  flex: 1 1 min(100%, 320px);
  gap: 8px;
  align-content: start;
  min-width: 0;
  margin: 0 -1px -1px 0;
  padding: 16px;
  border-right: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.car-owning__facts dt {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 0.875rem;
  font-weight: 700;
}
.car-owning__facts dt .v-icon {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-owning__facts dd {
  display: grid;
  gap: 8px;
  justify-items: start;
  margin: 0;
  font-size: 0.875rem;
}
.car-owning__figure {
  font-size: 1.25rem;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.car-owning__figure small {
  margin-left: 4px;
  font-size: 0.875rem;
  font-weight: 400;
}
.car-owning__share {
  display: grid;
  grid-template-columns: minmax(0, 9rem) minmax(0, 1fr) 3rem;
  gap: 8px;
  align-items: center;
  width: 100%;
}
.car-owning__share strong {
  text-align: end;
  font-variant-numeric: tabular-nums;
}
.car-owning__test {
  display: grid;
  gap: 4px;
  justify-items: start;
}
.car-owning__note {
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
