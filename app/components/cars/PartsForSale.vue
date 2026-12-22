<template>
  <!--
    Los repuestos de este auto que se venden hoy, con el salto a su lista. Se piden desde el
    navegador, como el bloque «Repuestos»: la ficha se lee igual si no contesta, y si no hay nada
    publicado no se dibuja.
  -->
  <CarsFigureBlock
    v-if="summary"
    title="Repuestos en venta"
    icon="mdi-car-wrench"
    data-testid="car-parts-for-sale"
  >
    <p class="car-parts-sale__lead">{{ lead }}</p>
    <ul v-if="pieces.length" class="car-parts-sale__list cu-list-reset">
      <li v-for="row in pieces" :key="row.piece">
        <NuxtLink :to="link({ pieza: row.piece })" class="cu-link">{{ row.label }}</NuxtLink>
        <span class="car-parts-sale__price">{{ row.price }}</span>
      </li>
    </ul>
    <div class="d-flex flex-wrap ga-2 cu-actions">
      <VBtn
        v-if="summary.total"
        :to="link({})"
        color="primary"
        variant="tonal"
        size="small"
        prepend-icon="mdi-magnify"
        data-testid="car-parts-for-sale-link"
        >Ver los repuestos</VBtn
      >
      <VBtn
        v-if="summary.vehicles"
        :to="link({ tipo: 'vehiculos', anio: '' })"
        variant="outlined"
        size="small"
        prepend-icon="mdi-car-outline"
        >{{ carPartsNumber(summary.vehicles) }} por partes</VBtn
      >
    </div>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import {
  carPartsLocation,
  carPartsMoney,
  carPartsNormalizeQuery,
  carPartsNumber,
  type CarPartsSummary,
} from '~/utils/carPartsDirectory'

const props = defineProps<{ brandSlug: string; modelSlug: string; year?: number | null }>()
/** Si hay algo para mostrar: se sabe recién en el navegador, y la ficha lo nombra en el título de su sección. */
const emit = defineEmits<{ available: [value: boolean] }>()
const localePath = useLocalePath()
const search = computed(() => ({
  marca: props.brandSlug,
  modelo: props.modelSlug,
  anio: props.year ? String(props.year) : '',
}))

const { data } = useLazyFetch<CarPartsSummary>('/api/repuestos/resumen', {
  query: computed(() => ({ ...search.value, anio: search.value.anio || undefined })),
  server: false,
  // Una función: en la ficha, «anterior/siguiente» reusa el componente con otro auto.
  key: () => `car-parts-sale-${props.modelSlug}-${props.year ?? 'todos'}`,
})
const summary = computed(() => data.value ?? null)
watch(summary, value => emit('available', !!value), { immediate: true })

/** Lo que se pide por la pieza usada y por la nueva, cada una con su precio. */
const pieces = computed(() =>
  (summary.value?.pieces ?? [])
    .flatMap(row => {
      const price = [
        row.usedMedian === null ? '' : `${carPartsMoney(row.usedMedian)} usado`,
        row.newMedian === null ? '' : `${carPartsMoney(row.newMedian)} nuevo`,
      ]
        .filter(Boolean)
        .join(' · ')
      return price ? [{ ...row, price }] : []
    })
    .slice(0, 5)
)
const lead = computed(() => {
  const { used, fresh, year } = summary.value!
  const parts = [
    used ? `${carPartsNumber(used)} ${used === 1 ? 'usado' : 'usados'}` : '',
    fresh ? `${carPartsNumber(fresh)} ${fresh === 1 ? 'nuevo' : 'nuevos'}` : '',
  ].filter(Boolean)
  const scope = year ? `que sirven para un ${year} o no dicen el año` : 'publicados hoy'
  return parts.length ? `${parts.join(' y ')}, ${scope}.` : 'Hoy sólo hay autos enteros por partes.'
})
const link = (extra: Record<string, string>) => {
  const { path, query } = carPartsLocation(carPartsNormalizeQuery({ ...search.value, ...extra }))
  return localePath({ path, query })
}
</script>

<style scoped>
.car-parts-sale__lead {
  margin: 0;
}
.car-parts-sale__list {
  display: grid;
  gap: 6px;
}
.car-parts-sale__list li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
}
.car-parts-sale__price {
  font-variant-numeric: tabular-nums;
}
</style>
