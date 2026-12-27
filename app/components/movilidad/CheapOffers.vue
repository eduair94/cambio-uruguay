<!--
  «Lo más barato» de /monopatines-electricos-uruguay y /bicicletas-electricas-uruguay: nuevos y usados,
  cada aviso con su foto. Tocar uno abre la ficha emergente; el aviso original queda a un paso de ahí.
-->
<template>
  <div class="cheap">
    <div v-for="group in shown" :key="group.title">
      <h3 class="cheap__title">{{ group.title }}</h3>
      <div class="cu-listing-grid">
        <MovilidadOfferCard
          v-for="row in group.rows"
          :key="row.key"
          :offer="row.offer"
          :variant-label="row.variantLabel"
          :categoria="categoria"
          quick-view
          @quick-view="open(row.key)"
        />
      </div>
    </div>
    <LazyMostViewedQuickView v-if="used" v-model:index="index" :rows="adverts" :page="page" />
  </div>
</template>

<script setup lang="ts">
import { mostViewedPage, type MostViewedRow } from '~/utils/mostViewed'
import { movilidadSellerLabel, type MovilidadOffer } from '~/utils/movilidad'

interface CheapOffer {
  key: string
  variantLabel: string
  offer: MovilidadOffer
}
const props = defineProps<{
  /** «Nuevos» y «Usados», con el género de lo que se vende. */
  groups: readonly { title: string; rows: readonly CheapOffer[] }[]
  categoria: 'monopatin-electrico' | 'bicicleta-electrica'
}>()

const shown = computed(() => props.groups.filter(group => group.rows.length))
const all = computed(() => shown.value.flatMap(group => group.rows))
const page = computed(() =>
  mostViewedPage(props.categoria === 'bicicleta-electrica' ? 'bicicletas' : 'monopatines')
)
const adverts = computed<MostViewedRow[]>(() =>
  all.value.map(({ offer, variantLabel }) => ({
    id: offer.listingId ?? '',
    title: offer.title,
    image: offer.image ?? null,
    price: offer.price,
    currency: offer.currency,
    facts: [
      offer.condition === 'used' ? 'Usado' : 'Nuevo',
      variantLabel,
      movilidadSellerLabel(offer.seller, offer.source),
    ],
    path: null,
    url: offer.url,
  }))
)
const index = ref<number | null>(null)
/** La ficha emergente se descarga recién con el primer toque. */
const used = ref(false)
function open(key: string) {
  used.value = true
  index.value = all.value.findIndex(row => row.key === key)
}
</script>

<style scoped>
.cheap {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 16px 32px;
  margin-top: 18px;
}
.cheap .cheap__title {
  margin: 0 0 12px;
  font-size: var(--cu-font-lead);
}
/* Con la foto a lo ancho, catorce avisos empujaban el directorio diez pantallas: ahí siguen todos. */
@media (min-width: 360px) and (max-width: 599px) {
  .cheap .cu-listing-grid > :nth-child(n + 4) {
    display: none;
  }
}
</style>
