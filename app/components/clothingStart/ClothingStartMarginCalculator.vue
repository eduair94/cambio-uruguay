<!--
  What an order leaves once some garments stay unsold. The arithmetic is `lotEconomics`, the one of the
  used-clothes page; here it starts from a price per garment, which is how a wholesaler sells.
-->
<template>
  <SurfaceCard accent>
    <VRow>
      <VCol v-for="field in FIELDS" :key="field.key" cols="6" md="3">
        <DecimalField
          v-model="input[field.key]"
          thousands
          :label="field.label"
          :prefix="field.money ? '$' : undefined"
          variant="outlined"
          density="comfortable"
          hide-details
        />
      </VCol>
      <VCol cols="12" md="6">
        <label :for="soldId" class="text-body-2 font-weight-bold">
          De cada 10 prendas, vendés <b>{{ soldOfTen }}</b>
        </label>
        <VSlider
          :id="soldId"
          v-model="soldOfTen"
          name="De cada 10 prendas, cuántas vendés"
          :min="1"
          :max="10"
          :step="1"
          color="primary"
          hide-details
        />
      </VCol>
      <VCol cols="12" md="6">
        <p :id="channelId" class="text-body-2 font-weight-bold mb-2">¿Dónde cobrás?</p>
        <VBtnToggle
          v-model="channel"
          mandatory
          color="primary"
          class="cu-btn-grid"
          :aria-labelledby="channelId"
        >
          <VBtn value="feria">En mano o transferencia</VBtn>
          <VBtn value="mercadolibre">Mercado Libre</VBtn>
        </VBtnToggle>
      </VCol>
    </VRow>

    <div class="mt-5" aria-live="polite" data-testid="clothing-result">
      <template v-if="result">
        <StatRow :stats="stats" />
        <p v-if="!result.sold" class="text-body-2 mt-4 mb-0">
          Con tan pocas prendas no llegás a vender una. Subí la cantidad o cuántas vendés.
        </p>
        <p v-else-if="result.profitUyu < 0" class="text-body-2 mt-4 mb-0">
          Con estos números perdés plata. Subí el precio o conseguí la ropa más barata.
        </p>
        <p v-else class="text-body-2 text-medium-emphasis mt-4 mb-0">
          Falta restar la cuota de la empresa. Las prendas sin vender siguen siendo tuyas.
        </p>
      </template>
      <p v-else class="text-body-2 text-medium-emphasis mb-0">
        Completá el costo, la cantidad y el precio para ver cuánto te queda.
      </p>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { VSlider } from 'vuetify/components'
import { WHOLESALE_PRICE } from '~/utils/clothingStart'
import { formatUYU } from '~/utils/format'
import { lotEconomics } from '~/utils/ropaPorKilo'

const FIELDS = [
  { key: 'cost', label: 'Comprás a', money: true },
  { key: 'garments', label: 'Prendas', money: false },
  { key: 'price', label: 'Vendés a', money: true },
  { key: 'other', label: 'Envíos y bolsas', money: true },
] as const

const soldId = useId()
const channelId = useId()
const input = reactive<Record<(typeof FIELDS)[number]['key'], number | null>>({
  cost: WHOLESALE_PRICE,
  garments: 12,
  price: 590,
  other: 300,
})
const soldOfTen = ref(8)
const channel = ref<'feria' | 'mercadolibre'>('feria')

const garments = computed(() => Math.floor(input.garments ?? 0))

const result = computed(() => {
  const { cost, price, other } = input
  // Clothes sold on commission, or out of one's own wardrobe, cost nothing: zero is an answer. On
  // commission the price is the seller's share, and the note under the calculator says so.
  if (cost === null || garments.value < 1 || !price) return null
  return lotEconomics({
    lotCostUyu: cost * garments.value,
    garments: garments.value,
    sellablePct: soldOfTen.value * 10,
    avgPriceUyu: price,
    channel: channel.value,
    otherCostsUyu: other ?? 0,
  })
})

const stats = computed(() => {
  if (!result.value) return []
  const { sold, profitUyu, breakEvenUnits, breakEvenPriceUyu } = result.value
  const reachable = breakEvenUnits !== null && breakEvenUnits <= garments.value
  return [
    {
      label: 'Te queda',
      value: formatUYU(profitUyu, 0),
      note: `si vendés ${sold} ${sold === 1 ? 'prenda' : 'prendas'}`,
    },
    {
      label: 'Por prenda vendida',
      value: sold ? formatUYU(profitUyu / sold, 0) : '—',
      note: 'después de pagar todo',
    },
    breakEvenUnits === 0
      ? { label: 'Recuperás la plata', value: 'No gastaste', note: 'nada que recuperar' }
      : {
          label: 'Recuperás la plata',
          value: reachable ? `Con ${breakEvenUnits}` : 'No llegás',
          note: reachable ? 'prendas vendidas' : 'ni vendiendo todas',
        },
    {
      label: 'Precio mínimo',
      value: breakEvenPriceUyu === null ? '—' : formatUYU(Math.ceil(breakEvenPriceUyu), 0),
      note: 'para no perder',
    },
  ]
})
</script>
