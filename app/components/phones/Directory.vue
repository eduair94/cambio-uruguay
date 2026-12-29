<!--
  Los modelos de celulares con sus filtros y su orden. La usan /celulares-uruguay y sus páginas de
  búsqueda (/celulares-uruguay/celulares-samsung): el estado es de la página
  (composables/usePhonesDirectory.ts), acá se dibuja y se avisa cada cambio. Son ~150 modelos que ya
  llegaron enteros, así que filtrar no pide nada: se dibujan de a PAGE y un botón suma los demás.
-->
<template>
  <div class="cu-listing">
    <!-- El cajón se teletransporta al body: vive FUERA de la grilla (la misma trampa que autos). -->
    <PhonesFilters
      v-if="smAndDown"
      v-model:open="filtersOpen"
      :query="query"
      :facets="facets"
      :total="found.length"
      mobile
      @apply="apply"
    />

    <CarsSidebarLayout>
      <template #filters>
        <PhonesFilters
          v-if="!smAndDown"
          :query="query"
          :facets="facets"
          :total="found.length"
          @apply="apply"
        />
      </template>
      <template #default>
        <DirectoryToolbar
          v-if="smAndDown"
          :sort="query.orden"
          :items="PHONE_SORT_ITEMS"
          :active-count="chips.length"
          :open="filtersOpen"
          assistant="celulares"
          :assistant-filters="chipLabels"
          @open="filtersOpen = true"
          @update:sort="pickSort"
        />
        <DirectoryFilterChips
          :chips="chips"
          @remove="chip => apply(phoneQueryWithout(query, chip.keys))"
          @clear="clear"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
          <h2 :id="PHONES_ANCHOR" class="cu-block-title results-title" aria-live="polite">
            {{ found.length }} {{ found.length === 1 ? 'modelo' : 'modelos' }}
          </h2>
          <VSelect
            v-if="!smAndDown"
            :model-value="query.orden"
            :items="[...PHONE_SORT_ITEMS]"
            label="Ordenar"
            density="compact"
            variant="outlined"
            hide-details
            class="sort-select"
            @update:model-value="pickSort"
          />
        </div>

        <template v-if="!found.length">
          <EmptyResults
            title="Ningún modelo con estos filtros"
            :suggestions="suggestions"
            :clearable="chips.length > 1"
            noun="modelo"
            noun-plural="modelos"
            class="mb-4"
            @remove="removeChip"
            @clear="clear"
          >
            Sacá un filtro y mirá cuántos aparecen.
          </EmptyResults>
          <AssistantCta topic="celulares" :filters="chipLabels" class="mb-4" />
        </template>
        <div v-else class="phone-grid cu-gap-below">
          <AssistantCta topic="celulares" :filters="chipLabels" class="cu-feed-aside" />
          <!-- La unidad intermedia, como fila entera después del cuarto modelo (utils/ads.ts →
               FEED_AD_AFTER): las preguntas quedan debajo de toda la lista. -->
          <template v-for="(card, index) in visible" :key="card.slug">
            <AdSlot v-if="index === adIndex" placement="in-article" class="phone-grid__ad" />
            <NuxtLink
              :to="localePath(`/celulares-uruguay/${card.slug}`)"
              class="phone-card"
              :class="{ 'cu-feed-lead': index === 0 }"
            >
              <span class="phone-card__media">
                <img
                  v-if="card.image"
                  :src="card.image"
                  :alt="card.name"
                  loading="lazy"
                  decoding="async"
                />
                <VIcon v-else icon="mdi-cellphone" size="40" />
              </span>
              <span class="phone-card__body">
                <strong class="phone-card__name">{{ card.name }}</strong>
                <PhonesPricePair :prices="card" />
              </span>
            </NuxtLink>
          </template>
        </div>
        <div v-if="found.length > shown" class="cu-actions justify-center mt-6">
          <VBtn color="primary" variant="tonal" @click="shown += PAGE">
            Ver más modelos ({{ found.length - shown }})
          </VBtn>
        </div>
      </template>
    </CarsSidebarLayout>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { FEED_AD_AFTER } from '~/utils/ads'
import {
  PHONES_ANCHOR,
  PHONE_SORT_ITEMS,
  phoneFacets,
  phoneFilterChips,
  phoneNormalizeQuery,
  phoneQueryWithout,
  phoneSearch,
  type PhoneDirectoryCard,
  type PhoneQuery,
  type PhoneSort,
} from '~/utils/phoneDirectory'

const props = defineProps<{ query: PhoneQuery; cards: PhoneDirectoryCard[] }>()
const emit = defineEmits<{ update: [query: PhoneQuery] }>()
const localePath = useLocalePath()

const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function apply(next: PhoneQuery) {
  filtersOpen.value = false
  emit('update', next)
}
const pickSort = (orden: string) => apply({ ...props.query, orden: orden as PhoneSort })
const clear = () => apply(phoneNormalizeQuery({ orden: props.query.orden }))

const found = computed(() => phoneSearch(props.cards, props.query))
// Cada búsqueda nueva arranca desde el principio.
const PAGE = 48
const shown = ref(PAGE)
watch(
  () => props.query,
  () => {
    shown.value = PAGE
  }
)
const visible = computed(() => found.value.slice(0, shown.value))
const facets = computed(() => phoneFacets(props.cards, props.query))
const chips = computed(() => phoneFilterChips(props.query, props.cards))
const chipLabels = computed(() => chips.value.map(chip => chip.label))

/** Cuántos modelos vuelven al sacar cada filtro. */
const suggestions = computed(() =>
  chips.value.map(({ key, keys, label }) => ({
    key,
    label,
    count: phoneSearch(props.cards, phoneQueryWithout(props.query, keys)).length,
  }))
)
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) apply(phoneQueryWithout(props.query, chip.keys))
}

// Después del cuarto modelo, o antes del último si un filtro deja menos.
const adIndex = computed(() =>
  found.value.length > 1 ? Math.min(FEED_AD_AFTER, found.value.length - 1) : -1
)
</script>

<style scoped>
.results-title {
  margin: 0;
  /* La barra del sitio es fixed (65 px): sin este margen el encabezado de la lista queda tapado. */
  scroll-margin-top: 84px;
}
.sort-select {
  max-width: 260px;
}
.phone-grid {
  display: grid;
  /* 150 px y no 200: a 390 px de ancho entraba UNA columna y las 89 tarjetas medían 63 pantallas
     (19/11/2026). A 320 px queda una columna; `min(…, 100%)` evita el desborde en un contenedor
     de menos de 150 px. */
  grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr));
  gap: 16px;
  /* La unidad ocupa una fila entera; `dense` rellena la fila de arriba para que nunca quede un
     hueco antes de ella en una grilla ancha. */
  grid-auto-flow: row dense;
}
.phone-grid__ad {
  grid-column: 1 / -1;
  min-width: 0;
  margin: 0;
}
.phone-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), 0.25);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-decoration: none;
}
.phone-card:hover {
  border-color: rgb(var(--v-theme-link));
}
.phone-card__media {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 4 / 3;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
/* Fuera del flujo: una foto vertical estiraba su caja y corría el nombre y el precio de su fila. */
.phone-card__media img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  padding: 10px;
}
.phone-card__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
}
.phone-card__name {
  font-size: 0.95rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
</style>
