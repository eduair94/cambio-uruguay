<!--
  Backwards from the sale: the most to pay abroad for a car that will be sold here in three years.

  The site does not know foreign prices, so it answers with a ceiling the reader compares with what
  they are offered. Today's price and what the model keeps come from the adverts; the cost of bringing
  it is the reader's and is asked for, never assumed.
-->
<template>
  <SurfaceCard accent>
    <VRow>
      <VCol cols="12" sm="6">
        <VAutocomplete
          v-model="picked"
          :items="options"
          label="Auto (si está en la lista)"
          variant="outlined"
          density="comfortable"
          clearable
          persistent-hint
          :hint="hint"
          no-data-text="No está: escribí el precio al lado"
        >
          <template v-if="model" #message>
            El precio es la mediana de sus avisos, de alrededor de <b>{{ model.medianYear }}</b
            >.
          </template>
        </VAutocomplete>
      </VCol>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="price"
          thousands
          label="Cuánto se pide hoy acá"
          prefix="US$"
          variant="outlined"
          density="comfortable"
          persistent-hint
          hint="Del mismo modelo y año que vas a traer"
        />
      </VCol>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="bringing"
          thousands
          label="Flete, seguro y depósito"
          prefix="US$"
          variant="outlined"
          density="comfortable"
          persistent-hint
          hint="Lo que te cotizaron por traerlo"
        />
      </VCol>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="profit"
          thousands
          label="Cuánto querés ganar"
          prefix="US$"
          variant="outlined"
          density="comfortable"
          persistent-hint
          hint="Opcional"
        />
      </VCol>
    </VRow>

    <div class="mt-5" aria-live="polite">
      <template v-if="budget">
        <StatTile
          v-if="budget.maxPurchaseUsd > 0"
          label="Lo máximo para pagar afuera"
          :value="formatCarUsd(budget.maxPurchaseUsd)"
        />
        <p v-else class="font-weight-bold">Con estos números no cierra a ningún precio.</p>
        <BulletList class="mt-3 text-body-2">
          <li>
            En tres años se vendería a unos <b>{{ formatCarUsd(budget.saleUsd) }}</b
            >: conserva el <b>{{ carReportPercent(keep3) }}</b
            >.
          </li>
          <li v-if="!model">
            De este auto no hay medición: usamos lo que conserva el modelo del medio.
          </li>
          <li v-if="data.negotiationCut">
            Ya descuenta lo que bajaron los avisos que rebajaron el precio en la última semana:
            <b>{{ carReportPercent(data.negotiationCut, 1) }}</b
            >.
          </li>
          <li>
            Dos años de patente: <b>{{ formatCarUsd(budget.patenteUsd) }}</b
            >.
          </li>
          <li>
            IRPF por la regla general, <b>{{ carReportPercent(CAR_RESALE_IRPF, 1) }}</b> de la
            venta: <b>{{ formatCarUsd(budget.irpfUsd) }}</b
            >.
          </li>
          <li>Falta restar el seguro y el mantenimiento.</li>
        </BulletList>
      </template>
      <p v-else class="text-body-2 text-medium-emphasis">
        Completá el precio de acá y lo que sale traerlo, y te decimos hasta cuánto pagar.
      </p>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { VAutocomplete } from '~/pickers/VAutocomplete'
import { CAR_RESALE_IRPF, resaleBudget, resaleModelName } from '~/utils/carResale'
import { carReportPercent } from '~/utils/carsReport'
import { formatCarUsd } from '~/utils/cars'
import type { PublicCarResaleSnapshotData } from '~/utils/carsPublic'

const props = defineProps<{ data: PublicCarResaleSnapshotData }>()

const picked = ref<string | null>(null)
const price = ref<number | null>(null)
const bringing = ref<number | null>(null)
const profit = ref<number | null>(null)

const options = computed(() => [
  ...props.data.models
    .map(item => ({ value: item.marketSlug, title: resaleModelName(item) }))
    .sort((a, b) => a.title.localeCompare(b.title)),
  ...props.data.families
    .filter(item => item.price)
    .map(item => ({ value: item.id, title: item.label })),
])

const model = computed(() => props.data.models.find(item => item.marketSlug === picked.value))
const family = computed(() => props.data.families.find(item => item.id === picked.value))
const keep3 = computed(() => model.value?.keep3 ?? props.data.typicalKeep3)

const hint = computed(() =>
  model.value || family.value ? 'El precio es la mediana de sus avisos' : ''
)

watch(picked, () => {
  const median = model.value?.medianUsd ?? family.value?.price?.median
  if (median) price.value = median
})

const budget = computed(() =>
  price.value && bringing.value !== null && keep3.value !== null
    ? resaleBudget({
        priceUsd: price.value,
        keep3: keep3.value,
        negotiationCut: props.data.negotiationCut ?? 0,
        bringingUsd: bringing.value,
        profitUsd: profit.value ?? 0,
      })
    : null
)
</script>
