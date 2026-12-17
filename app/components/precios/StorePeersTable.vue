<template>
  <VTable density="comfortable" class="cu-mobile-cards store-peers">
    <caption class="d-sr-only">
      {{
        caption
      }}
    </caption>
    <thead>
      <tr>
        <th scope="col" class="text-right">Puesto</th>
        <th scope="col">Local</th>
        <th v-if="showDepartment" scope="col">Departamento</th>
        <th scope="col" class="text-right">Nivel de precios</th>
        <th scope="col" class="text-right">Canasta declarada</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="(row, index) in rows"
        :key="row.storeId"
        :class="{ 'store-peers__self': row.storeId === selfId }"
        :aria-current="row.storeId === selfId ? 'page' : undefined"
      >
        <td data-label="Puesto" class="text-right">{{ rankOf(row, index) }}.º</td>
        <td data-label="">
          <strong v-if="row.storeId === selfId">{{ preciosStoreLabel(row.storeName) }}</strong>
          <NuxtLink v-else :to="localePath(pathOf(row))" class="cu-link">
            {{ preciosStoreLabel(row.storeName) }}
          </NuxtLink>
          <span v-if="row.address" class="d-block text-caption text-medium-emphasis">
            {{ row.address }}
          </span>
        </td>
        <td v-if="showDepartment" data-label="Departamento">{{ row.department || '—' }}</td>
        <td data-label="Nivel de precios" class="text-right">
          <VChip size="small" variant="tonal" :color="preciosLevelTone(row.ratio)">
            {{ preciosLevelLabel(row.ratio) }}
          </VChip>
        </td>
        <td data-label="Canasta declarada" class="text-right">
          {{ Math.round(row.coverage * 100) }} %
        </td>
      </tr>
    </tbody>
  </VTable>
</template>

<script setup lang="ts">
import type { PreciosStorePeer } from '~/server/utils/preciosStoreProjection'
import { preciosLevelLabel, preciosLevelTone, preciosStorePath } from '~/utils/preciosStores'
import { preciosStoreLabel } from '~/utils/preciosSummary'

// Los vecinos de un local en su cadena o en su departamento, en el orden de la canasta
// emparejada. La lista trae los primeros y, si el local quedó más abajo, a él en el último
// lugar: su puesto real es `selfRank`, no el índice de la fila.
const props = withDefaults(
  defineProps<{
    rows: PreciosStorePeer[]
    selfId: number
    selfRank?: number | null
    caption: string
    showDepartment?: boolean
  }>(),
  { selfRank: null, showDepartment: false }
)

const localePath = useLocalePath()

const rankOf = (row: PreciosStorePeer, index: number): number =>
  row.storeId === props.selfId && props.selfRank ? props.selfRank : index + 1

const pathOf = (row: PreciosStorePeer): string =>
  preciosStorePath({ id: row.storeId, name: row.storeName, department: row.department })
</script>

<style scoped>
.store-peers__self td {
  background: rgba(var(--v-theme-primary), 0.06);
}
</style>
