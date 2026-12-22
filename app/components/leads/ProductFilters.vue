<template>
  <!-- Los filtros de la mesa de contactos de productos (LeadDesk.vue). Los de lista aceptan varias
       opciones; en el estado y en la URL son un texto separado por coma (utils/multiFilter.ts). -->
  <div>
    <VTextField
      :model-value="filters.q"
      hide-details
      clearable
      label="Buscar producto o lugar"
      @update:model-value="value => emit('change', 'q', value ?? '')"
      @keydown.enter="emit('apply')"
    />
    <DirectoryManySelect
      v-for="list in lists"
      :key="list.key"
      :model-value="multiFilterList(filters[list.key])"
      :search="list.search"
      :items="list.items"
      :label="list.label"
      :placeholder="list.any"
      :data-testid="`lead-filter-${list.key}`"
      @update:model-value="value => emit('change', list.key, (value ?? []).join(','))"
    />
    <DecimalField
      :model-value="filters.priceMin"
      thousands
      hide-details
      clearable
      label="Precio desde"
      @update:model-value="value => emit('change', 'priceMin', value ?? '')"
    />
    <DecimalField
      :model-value="filters.priceMax"
      thousands
      hide-details
      clearable
      label="Precio hasta"
      @update:model-value="value => emit('change', 'priceMax', value ?? '')"
    />
    <VSelect
      v-for="single in singles"
      :key="single.key"
      :model-value="filters[single.key] || null"
      hide-details
      clearable
      :items="single.items"
      :label="single.label"
      @update:model-value="value => emit('change', single.key, value ?? '')"
    />
  </div>
</template>

<script setup lang="ts">
import { multiFilterList } from '~/utils/multiFilter'
import { LEAD_DEPARTMENTS, type ProductLeadCategory } from '~/utils/propertyLeads'

export interface ProductLeadFilters {
  q: string
  category: string
  condition: string
  sellerType: string
  department: string
  source: string
  priceMin: number | ''
  priceMax: number | ''
  currency: string
  days: number | ''
  wa: string
}

const props = defineProps<{
  filters: ProductLeadFilters
  /** Los rubros que hoy tienen contactos, con su conteo: los manda la API con cada página. */
  categories: readonly ProductLeadCategory[]
  /** Las opciones que comparten todas las mesas. */
  currencyOptions: readonly { title: string; value: string }[]
  dayOptions: readonly { title: string; value: number }[]
  waOptions: readonly { title: string; value: string }[]
}>()
const emit = defineEmits<{
  change: [key: keyof ProductLeadFilters, value: string | number]
  apply: []
}>()

interface Option {
  title: string
  value: string
  label?: string
}
type ListKey = 'category' | 'condition' | 'sellerType' | 'department' | 'source'

const lists = computed<
  { key: ListKey; label: string; any: string; items: Option[]; search?: boolean }[]
>(() => [
  {
    key: 'category',
    label: 'Rubro',
    any: 'Todos',
    search: true,
    items: props.categories.map(({ value, label, count }) => ({
      title: `${label} (${count})`,
      value,
      label,
    })),
  },
  {
    key: 'condition',
    label: 'Estado',
    any: 'Usados y nuevos',
    items: [
      { title: 'Usado', value: 'used' },
      { title: 'Nuevo', value: 'new' },
    ],
  },
  {
    key: 'sellerType',
    label: 'Vendedor',
    any: 'Todos',
    items: [
      { title: 'Particular', value: 'private' },
      { title: 'Comercio', value: 'business' },
    ],
  },
  {
    key: 'department',
    label: 'Departamento',
    any: 'Todo el país',
    search: true,
    items: LEAD_DEPARTMENTS.map(value => ({ title: value, value })),
  },
  {
    key: 'source',
    label: 'Dónde se publicó',
    any: 'Todos los sitios',
    items: [
      { title: 'Facebook Marketplace', value: 'facebook' },
      { title: 'Mercado Libre', value: 'mercadolibre' },
    ],
  },
])
const singles = computed(
  () =>
    [
      { key: 'currency', label: 'Moneda', items: props.currencyOptions },
      { key: 'days', label: 'Leído', items: props.dayOptions },
      { key: 'wa', label: 'WhatsApp', items: props.waOptions },
    ] as const
)
</script>
