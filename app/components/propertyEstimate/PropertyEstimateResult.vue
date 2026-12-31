<!--
  The answer of the estimator: the price first, where the owner's falls, how long the similar ones
  took to leave each portal, and the adverts behind it.
-->
<template>
  <div class="estimate-result cu-gap-above" data-testid="property-estimate-result">
    <h2 class="cu-section-title">{{ heading }}</h2>

    <template v-if="season">
      <p>
        Es lo que piden los dueños por todo el período, en
        <span translate="no">InfoCasas</span>.{{ scopeNote(season.scope) }}
      </p>
      <StatRow :stats="seasonStats" />
      <HolidayHomeSiteOffer audience="owners" class="mt-4" />
    </template>

    <template v-else-if="figure">
      <div class="estimate-result__row">
        <SurfaceCard>
          <p class="text-body-2 text-medium-emphasis mb-1">{{ priceLabel }}</p>
          <p class="cu-page-title mb-1" data-testid="estimate-price">{{ money(figure.usd) }}</p>
          <p class="text-body-2 text-medium-emphasis">{{ otherCurrency }}</p>
          <RangeScale
            :min="scale.min"
            :max="scale.max"
            :band="[figure.lowUsd, figure.highUsd]"
            :median="figure.usd"
            :marks="marks"
            :value="figure.asking?.usd ?? figure.usd"
            :value-label="figure.asking ? 'Tu precio' : 'Lo estimado'"
            :label="scaleInWords"
            class="my-4"
          />
          <p>
            Ocho de cada diez parecidas piden entre
            <strong>{{ money(figure.lowUsd) }}</strong> y
            <strong>{{ money(figure.highUsd) }}</strong
            >.
          </p>
          <p v-if="figure.asking" class="font-weight-bold" data-testid="estimate-verdict">
            {{ askingVerdict(figure.asking) }}.
          </p>
          <p class="text-body-2 text-medium-emphasis mt-4">
            Comparada con {{ formatNumber(figure.n, 0) }} avisos parecidos.{{
              scopeNote(figure.scope)
            }}
            <template v-if="figure.errorPct !== null">
              Cuando probamos con avisos de precio conocido, la mitad de las veces el error fue
              menor a {{ figure.errorPct }} %.
            </template>
            <template v-if="query.area === null">
              Con la superficie, el número es más fino.
            </template>
          </p>
        </SurfaceCard>

        <SurfaceCard v-if="weeks.length">
          <h3 class="cu-block-title">Cuánto tarda en irse el aviso</h3>
          <p class="text-body-2">
            <strong>Semanas</strong> hasta que se fue la mitad de los avisos parecidos, según lo que
            pedían.
          </p>
          <FactTable :headers="weekHeaders" :items="weeks">
            <template #item.label="{ item }">
              <strong>{{ item.label }}</strong>
              <span class="d-block text-body-2 text-medium-emphasis">{{
                money(figure.usd * (1 + item.gapPct / 100))
              }}</span>
            </template>
            <template
              v-for="portal in portals"
              :key="portal.key"
              #[`item.${portal.key}`]="{ item }"
            >
              {{ item.weeks[portal.key] }}
            </template>
          </FactTable>
          <p class="text-body-2 text-medium-emphasis mt-3">
            Que un aviso se vaya no prueba que se alquiló: puede vencer o bajarlo el dueño.
          </p>
        </SurfaceCard>
        <SurfaceCard v-else>
          <h3 class="cu-block-title">Antes de publicar</h3>
          <BulletList class="text-body-2">
            <li>Es lo que se pide, no lo que se paga: dejá lugar para negociar.</li>
            <li>Estado, piso, vista y orientación mueven el precio y acá no se ven.</li>
            <li>Un precio fuera del rango necesita una razón que se vea en las fotos.</li>
          </BulletList>
        </SurfaceCard>
      </div>

      <section v-if="tiles.length" class="cu-gap-above">
        <h3 class="cu-block-title">Las más parecidas entre las publicadas</h3>
        <PhotoTiles :items="tiles" icon="mdi-home-outline" heading="h4" />
      </section>
    </template>

    <EmptyResults v-else art="casa" title="No hay avisos parecidos suficientes para dar un número">
      Probá con otra cantidad de dormitorios, o con un barrio vecino.
    </EmptyResults>
  </div>
</template>

<script setup lang="ts">
import { formatNumber, formatUSD, formatUYU } from '~/utils/format'
import type { PhotoTile } from '~/utils/photoTile'
import {
  askingVerdict,
  ESTIMATE_PERIOD_LABELS,
  propertyEstimateMoney,
  weeksTable,
  type PropertyEstimateQuery,
  type PropertyEstimateReply,
} from '~/utils/propertyEstimate'
import { RENTAL_SOURCE_LABEL } from '~/utils/rentals'

const props = defineProps<{ reply: PropertyEstimateReply; query: PropertyEstimateQuery }>()
const localePath = useLocalePath()

const figure = computed(() => props.reply.estimate)
const season = computed(() => props.reply.season)
const heading = computed(() => {
  const { type, bedrooms, zone } = props.query
  const kind = type === 'casa' ? 'Casa' : 'Apartamento'
  const rooms =
    bedrooms === 0 ? 'monoambiente' : `${bedrooms} ${bedrooms === 1 ? 'dormitorio' : 'dormitorios'}`
  return `${kind} · ${rooms} · ${props.reply.zone?.name ?? zone}`
})
const priceLabel = computed(() =>
  props.query.operation === 'rent' ? 'Alquiler por mes, sin gastos comunes' : 'Precio de venta'
)
const money = (usd: number, currency = props.query.currency): string =>
  propertyEstimateMoney(usd, props.query.operation, currency, props.reply.usdUyu)
const otherCurrency = computed(() =>
  props.query.operation === 'rent'
    ? `≈ ${money(figure.value!.usd, props.query.currency === 'UYU' ? 'USD' : 'UYU')}`
    : `≈ ${formatUYU(Math.round((figure.value!.usd * props.reply.usdUyu) / 10_000) * 10_000, 0)}`
)

/** The scale always holds the owner's price, however far it is. */
const scale = computed(() => {
  const { lowUsd, highUsd, asking } = figure.value!
  const low = Math.min(lowUsd, asking?.usd ?? lowUsd)
  const high = Math.max(highUsd, asking?.usd ?? highUsd)
  const room = (high - low) * 0.12
  return { min: Math.max(0, low - room), max: high + room }
})
const marks = computed(() =>
  figure
    .value!.comparables.map(item => item.usd)
    .filter(usd => usd >= scale.value.min && usd <= scale.value.max)
)
const scaleInWords = computed(() => {
  const { usd, lowUsd, highUsd, asking } = figure.value!
  return `Estimado ${money(usd)}, entre ${money(lowUsd)} y ${money(highUsd)}${
    asking ? `. Tu precio: ${money(asking.usd)}` : ''
  }`
})

const weeks = computed(() => weeksTable(figure.value?.time ?? []))
const portals = computed(() =>
  (figure.value?.time ?? []).map(({ source }) => ({
    key: source,
    title: (RENTAL_SOURCE_LABEL as Record<string, string>)[source] ?? source,
  }))
)
const weekHeaders = computed(() => [{ key: 'label', title: 'Si pedís' }, ...portals.value])

const seasonStats = computed(() =>
  (season.value?.periods ?? []).map(({ key, year, usd, lowUsd, highUsd, n }) => ({
    label: `${ESTIMATE_PERIOD_LABELS[key]} ${year}`,
    value: money(usd),
    note: `La mitad pide entre ${money(lowUsd)} y ${money(highUsd)}. ${n} avisos.`,
  }))
)
const scopeNote = (scope: 'barrio' | 'localidad' | 'departamento'): string =>
  scope === 'departamento' && props.reply.zone?.name !== props.reply.zone?.department
    ? ' En la zona no alcanzan: usamos los de todo el departamento.'
    : ''

const tiles = computed<PhotoTile[]>(() =>
  (figure.value?.comparables ?? []).map(item => ({
    key: item.key,
    title: item.place || item.title,
    alt: item.title,
    href: localePath(item.path),
    photo: item.photo,
    value:
      item.price.currency === 'USD'
        ? formatUSD(item.price.amount, 0)
        : formatUYU(item.price.amount, 0),
    note: [
      item.bedrooms === null ? '' : item.bedrooms === 0 ? 'monoambiente' : `${item.bedrooms} dorm.`,
      item.areaM2 ? `${formatNumber(item.areaM2, 0)} m²` : '',
    ]
      .filter(Boolean)
      .join(' · '),
  }))
)
</script>

<style scoped>
.estimate-result__row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cu-space-4);
}
@media (max-width: 959px) {
  .estimate-result__row {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
}
</style>
