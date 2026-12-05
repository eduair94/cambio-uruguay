<!--
  La tabla de modelos de /monopatines-electricos-uruguay y /bicicletas-electricas-uruguay: los avisos
  del mismo modelo juntados entre vendedores (classes/movilidad/models/), con la casilla del
  comparador y la vista rápida (MovilidadModelQuickView) al tocar la foto. Era la misma tabla copiada
  en los dos hubs hasta el 5/12/2026.

  Por debajo de 960 px cada modelo es una tarjeta (responsive-tables.css): el nombre arriba y la
  casilla de comparar en la esquina de arriba a la derecha (`cu-cell-corner`), no en un renglón
  propio debajo de la ficha. En la pantalla ancha ordena por nombre, vendedores o precio.

  Las filas que esperan a «Ver los N modelos» siguen en el HTML (escondidas) para que sus enlaces se
  rastreen, y ordenar las muestra todas: ordenar sólo las primeras MODELS_SHOWN sería engañoso.
-->
<template>
  <div>
    <VDataTable
      v-model:sort-by="sortBy"
      :headers="headers"
      :items="ordered"
      :items-per-page="-1"
      :row-props="rowProps"
      :custom-key-sort="KEEP_ORDER"
      item-value="slug"
      density="compact"
      hide-default-footer
      class="model-table"
    >
      <template #item.name="{ item }">
        <div class="model-cell">
          <button
            type="button"
            class="model-cell__photo"
            :aria-label="`Vista rápida de ${item.name}`"
            data-testid="model-quick-open"
            @click="openQuick(item.slug)"
          >
            <MovilidadVariantThumb :src="item.image ?? null" :alt="item.name" :icon="view.icon" />
          </button>
          <span class="model-cell__text">
            <NuxtLink :to="`${view.hub}/${item.slug}`" class="model-cell__link">
              <strong>{{ item.name }}</strong>
            </NuxtLink>
            <span class="cu-cell-note">
              {{ view.variantLabels[item.variant] ?? '' }} · {{ item.listings }} avisos
            </span>
          </span>
        </div>
      </template>
      <template #item.specs="{ item }">
        <MovilidadSpecStrip
          v-if="item.specs"
          :specs="{ ...item.specs, fromFicha: true }"
          :categoria="categoria === 'bicicleta-electrica' ? categoria : null"
          compact
        />
        <span v-else class="model-table__none" aria-label="Sin ficha técnica leída">—</span>
      </template>
      <template #item.fromPrice="{ item }">
        <span class="model-table__price">
          <template v-if="item.newMin">{{ movilidadMoney(item.newMin) }}</template>
          <template v-else-if="item.usedMin">
            {{ movilidadMoney(item.usedMin) }} <span class="cu-cell-note">{{ view.usedWord }}</span>
          </template>
        </span>
      </template>
      <template #item.compare="{ item }">
        <VCheckbox
          :model-value="isCompared(item.slug)"
          :disabled="!isCompared(item.slug) && compare.length >= MONOPATIN_COMPARE_MAX"
          :aria-label="`Comparar ${item.name}`"
          label="Comparar"
          density="compact"
          hide-details
          @update:model-value="toggleCompare(item)"
        />
      </template>
    </VDataTable>
    <VBtn
      v-if="models.length > MODELS_SHOWN && !showAll"
      class="mt-3"
      variant="tonal"
      @click="showAll = true"
    >
      Ver los {{ models.length }} modelos
    </VBtn>

    <MovilidadModelQuickView
      v-model:index="quickIndex"
      :models="visible"
      :categoria="categoria"
      :compared="quickIndex === null ? false : isCompared(visible[quickIndex]?.slug ?? '')"
      :compare-full="compare.length >= MONOPATIN_COMPARE_MAX"
      @toggle-compare="toggleCompare"
    />
    <MovilidadCompareTray
      :items="compare"
      :compare-path="view.comparePath"
      :label="view.compareLabel"
      @remove="slug => (compare = compare.filter(entry => entry.slug !== slug))"
      @clear="compare = []"
    />
  </div>
</template>

<script setup lang="ts">
import { VDataTable } from 'vuetify/components'
import { movilidadMoney } from '~/utils/movilidad'
import { MONOPATIN_COMPARE_MAX, type MonopatinModelSummary } from '~/utils/monopatinModelos'
import type { MovilidadModelCategoria } from '~/utils/movilidadModelos'
import {
  MOVILIDAD_MODEL_VIEW,
  movilidadModelOrder,
  movilidadModelRows,
  type MovilidadModelSort,
} from '~/utils/movilidadModelView'

const props = defineProps<{
  models: readonly MonopatinModelSummary[]
  categoria: MovilidadModelCategoria
}>()

const view = computed(() => MOVILIDAD_MODEL_VIEW[props.categoria])

/** Los primeros 15 a la vista; el resto queda en el HTML para que sus enlaces se rastreen. */
const MODELS_SHOWN = 15
const showAll = ref(false)

const headers = [
  { title: 'Modelo', key: 'name', cellProps: { class: 'cu-cell-title' } },
  { title: 'Ficha técnica', key: 'specs', sortable: false },
  { title: 'Vendedores', key: 'sellers', align: 'end' as const },
  { title: 'Desde', key: 'fromPrice', align: 'end' as const },
  { title: 'Comparar', key: 'compare', sortable: false, cellProps: { class: 'cu-cell-corner' } },
]

// El orden lo pone `movilidadModelOrder`, el mismo que recorren las flechas de la vista rápida; la
// tabla sólo dibuja la flecha del encabezado. Comparar todo como igual deja las filas como llegan.
const sortBy = ref<MovilidadModelSort[]>([])
const KEEP_ORDER = { name: () => 0, sellers: () => 0, fromPrice: () => 0 }
watch(sortBy, next => {
  if (next.length) showAll.value = true
})

const rows = computed(() => movilidadModelRows(props.models))
const ordered = computed(() => movilidadModelOrder(rows.value, sortBy.value))
/** Lo que se ve, en el orden en que se ve: lo que recorre la vista rápida. */
const visible = computed(() =>
  showAll.value ? ordered.value : ordered.value.filter(row => row.rank < MODELS_SHOWN)
)
const rowProps = ({ item }: { item: { rank: number } }) =>
  showAll.value || item.rank < MODELS_SHOWN ? {} : { class: 'd-none' }

const quickIndex = ref<number | null>(null)
function openQuick(slug: string) {
  const index = visible.value.findIndex(row => row.slug === slug)
  quickIndex.value = index < 0 ? null : index
}

const compare = ref<Array<{ slug: string; name: string }>>([])
const isCompared = (slug: string) => compare.value.some(entry => entry.slug === slug)
function toggleCompare(model: Pick<MonopatinModelSummary, 'slug' | 'name'>) {
  if (isCompared(model.slug))
    compare.value = compare.value.filter(entry => entry.slug !== model.slug)
  else if (compare.value.length < MONOPATIN_COMPARE_MAX)
    compare.value = [...compare.value, { slug: model.slug, name: model.name }]
}
</script>

<style scoped>
.model-table {
  margin-top: 16px;
}
.model-cell {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.model-cell__photo {
  display: flex;
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: none;
  cursor: zoom-in;
}
.model-cell__photo:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.model-cell__text {
  display: block;
  min-width: 0;
}
.model-cell__link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.cu-cell-note {
  display: block;
  font-size: 0.75rem;
  opacity: 0.7;
}
.model-table__price {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.model-table__none {
  opacity: 0.66;
  font-size: 0.875rem;
}
</style>
