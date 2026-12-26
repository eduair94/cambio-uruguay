<!--
  La vista rápida de un modelo de las tablas de /monopatines-electricos-uruguay y
  /bicicletas-electricas-uruguay (components/directory/QuickView.vue, la misma de autos y alquileres):
  se abre al tocar la foto y pasa de modelo con las flechas, en el orden de la tabla.

  Lo que vino con la tabla se pinta al instante (foto, precio, ficha); lo que sólo trae el documento
  del modelo (`/api/movilidad/modelos/<slug>`) llega después: las fotos de cada vendedor, la ficha con
  cuánto coinciden sus avisos y las ofertas más baratas, una por vendedor.
-->
<template>
  <DirectoryQuickView
    v-if="model"
    :open="index !== null"
    noun="model"
    :title="model.name"
    :subtitle="subtitle"
    :pictures="pictures"
    :price="price"
    :price-label="priceLabel"
    :price-note="priceNote"
    :facts="facts"
    :detail-to="`${view.hub}/${model.slug}`"
    :position="(index ?? 0) + 1"
    :total="models.length"
    :has-prev="(index ?? 0) > 0"
    :has-next="(index ?? 0) < models.length - 1"
    :loading="loading"
    :no-photo-icon="view.icon"
    :downloadable="false"
    @update:open="open => !open && emit('update:index', null)"
    @prev="move(-1)"
    @next="move(1)"
  >
    <!-- Dónde comprarlo va antes de la ficha, que en una bici tiene hasta 16 renglones. -->
    <template #lead>
      <section
        v-if="offers.length"
        class="model-quick__offers"
        aria-labelledby="model-quick-offers"
      >
        <h3 id="model-quick-offers" class="model-quick__heading">Las ofertas más baratas</h3>
        <RowList stack>
          <RowItem
            v-for="offer in offers"
            :key="offer.listingId"
            :href="offer.url"
            target="_blank"
            rel="noopener nofollow"
          >
            {{ movilidadMoney(offer.priceUyu) }}
            <template #subtitle>
              {{ movilidadSellerLabel(offer.sellerName, offer.source) }} ·
              {{ offer.condition === 'new' ? 'nuevo' : view.usedWord }}
            </template>
          </RowItem>
        </RowList>
      </section>
    </template>
    <DirectoryInterest
      v-if="index !== null"
      :directory="categoria === 'bicicleta-electrica' ? 'bicicletas' : 'monopatines'"
      :item="`modelo:${model.slug}`"
      :links="doc?.offers.map(offer => offer.url)"
      heading-tag="h3"
    />
    <template #actions>
      <VCheckbox
        :model-value="compared"
        :disabled="!compared && compareFull"
        :aria-label="`Comparar ${model.name}`"
        label="Comparar"
        density="compact"
        hide-details
        @update:model-value="emit('toggle-compare', model)"
      />
    </template>
  </DirectoryQuickView>
</template>

<script setup lang="ts">
import type { QuickViewFact } from '~/utils/directoryQuickView'
import { movilidadMoney, movilidadSellerLabel } from '~/utils/movilidad'
import {
  monopatinOfferGroups,
  type MonopatinModelDetailResponse,
  type MonopatinModelDoc,
  type MonopatinModelSummary,
} from '~/utils/monopatinModelos'
import type { MovilidadModelCategoria } from '~/utils/movilidadModelos'
import { MOVILIDAD_MODEL_VIEW, movilidadModelPictures } from '~/utils/movilidadModelView'

const props = defineProps<{
  /** Los modelos que se ven, en el orden de la tabla. */
  models: readonly MonopatinModelSummary[]
  /** El modelo abierto, como índice en `models`; null cerrado. */
  index: number | null
  categoria: MovilidadModelCategoria
  compared: boolean
  /** Ya hay tres elegidos: la casilla de otro modelo no se puede marcar. */
  compareFull: boolean
}>()
const emit = defineEmits<{
  'update:index': [value: number | null]
  'toggle-compare': [model: MonopatinModelSummary]
}>()

const view = computed(() => MOVILIDAD_MODEL_VIEW[props.categoria])

// El último modelo abierto queda dibujado mientras el diálogo se cierra con su animación.
const shown = ref<MonopatinModelSummary | null>(null)
watch(
  () => (props.index === null ? null : props.models[props.index]),
  next => {
    if (next) shown.value = next
  },
  { immediate: true }
)
const model = computed(() => shown.value)

function move(step: number) {
  if (props.index === null) return
  const next = props.index + step
  if (next >= 0 && next < props.models.length) emit('update:index', next)
}

/** Documentos ya pedidos, por modelo: volver a uno no lo vuelve a pedir. Null = no contestó. */
const docs = reactive(new Map<string, MonopatinModelDoc | null>())
const loading = ref(false)
let controller: AbortController | null = null

async function loadDoc(slug: string) {
  // Pasar rápido de modelo cancela el pedido del anterior, que ya no se va a ver.
  controller?.abort()
  if (docs.has(slug)) {
    loading.value = false
    return
  }
  const own = new AbortController()
  controller = own
  loading.value = true
  try {
    const response = await $fetch<MonopatinModelDetailResponse>(`/api/movilidad/modelos/${slug}`, {
      query: { categoria: props.categoria },
      signal: own.signal,
    })
    docs.set(slug, response.model)
  } catch {
    if (!own.signal.aborted) docs.set(slug, null)
  } finally {
    if (controller === own) loading.value = false
  }
}
watch(
  () => (props.index === null ? null : model.value?.slug),
  slug => {
    if (slug) loadDoc(slug)
  },
  { immediate: true }
)

const doc = computed(() => (model.value ? (docs.get(model.value.slug) ?? null) : null))

const pictures = computed(() =>
  model.value ? movilidadModelPictures(model.value.image, doc.value?.offers) : []
)

const sellers = (n: number) => `${n} ${n === 1 ? 'vendedor' : 'vendedores'}`
const subtitle = computed(() => {
  const current = model.value
  if (!current) return ''
  const variant = view.value.variantLabels[current.variant]
  return [variant, sellers(current.sellers), `${current.listings} avisos`]
    .filter(Boolean)
    .join(' · ')
})

const price = computed(() => {
  const current = model.value
  const amount = current?.newMin ?? current?.usedMin ?? null
  return amount === null ? 'Sin precio' : `Desde ${movilidadMoney(amount)}`
})
const priceLabel = computed(() =>
  model.value?.newMin ? 'nuevo' : model.value?.usedMin ? view.value.usedWord : ''
)
const priceNote = computed(() =>
  model.value?.newMedian && model.value.newMedian !== model.value.newMin
    ? `Mediana nuevo: ${movilidadMoney(model.value.newMedian)}`
    : null
)

/** La ficha: con el documento, cuánto coinciden sus avisos; antes, los valores que trajo la tabla. */
const facts = computed<QuickViewFact[]>(() => {
  const current = model.value
  if (!current) return []
  const specs =
    doc.value?.specs ?? (current.specs ? { values: current.specs, agree: {}, spread: {} } : null)
  return specs
    ? view.value
        .specRows(specs, doc.value?.brandSheet)
        .map(row => ({ label: row.label, value: row.value }))
    : []
})

/** Una oferta por vendedor, las más baratas: nuevo antes que usado, como en la página del modelo. */
const offers = computed(() =>
  doc.value
    ? monopatinOfferGroups(doc.value.offers)
        .flatMap(group => group.primary)
        .slice(0, 4)
    : []
)
</script>

<style scoped>
.model-quick__offers {
  margin-block: 8px 16px;
}
.model-quick__heading {
  margin: 0 0 8px;
  font-size: 1rem;
}
</style>
