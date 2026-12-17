<!--
  Un local del SIPC en un popup, desde cualquier tabla de locales: cadena y sucursal, dirección,
  cómo llegar, su nivel de precios contra la mediana del país y el camino a su página.

  Lo que la fila ya trae (nombre, dirección, nivel, cobertura) se muestra al instante; el resto
  (localidad, coordenada, teléfono, cuántos precios declara, su puesto) se pide al abrir a
  `/api/precios/store`, una vez por local.

    <PreciosStoreDialog v-model:open="storeOpen" :store="storeRow" />
-->
<template>
  <VDialog
    :model-value="open"
    max-width="560"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="precios-store-dialog"
    @update:model-value="value => value !== open && (open = value)"
    @after-enter="header?.focus({ preventScroll: true })"
    @after-leave="restoreFocus"
  >
    <VCard v-if="store">
      <DialogHeader
        ref="header"
        :title="label"
        :title-id="titleId"
        :icon="kind === 'farmacia' ? 'mdi-pill' : 'mdi-cart-outline'"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText class="precios-store">
        <p class="precios-store__where">
          <VIcon icon="mdi-map-marker-outline" size="18" aria-hidden="true" />
          <span>
            {{ [address, place].filter(Boolean).join(' · ') || 'Dirección sin publicar' }}
          </span>
        </p>

        <div v-if="ratio !== null" class="precios-store__level">
          <VChip
            :color="preciosLevelTone(ratio)"
            variant="tonal"
            size="large"
            class="font-weight-bold"
          >
            {{ preciosLevelLabel(ratio) }}
          </VChip>
          <span class="precios-store__level-note">
            que la mediana del país, en los artículos de la canasta que declara
          </span>
        </div>
        <p v-else-if="!loading" class="cu-note">
          Declara menos del 70 % de la canasta, así que no tiene un nivel de precios comparable. Su
          página muestra cada precio contra la mediana del país.
        </p>

        <FactsGrid :facts="facts" />
        <p v-if="failed" class="cu-note">
          No se pudo leer el detalle del local ahora. La página del local lo vuelve a intentar.
        </p>
      </VCardText>
      <VCardActions class="cu-actions">
        <VBtn
          variant="outlined"
          prepend-icon="mdi-directions"
          :href="mapsUrl"
          target="_blank"
          rel="noopener"
        >
          Cómo llegar
        </VBtn>
        <VBtn
          v-if="path"
          color="primary"
          variant="flat"
          append-icon="mdi-arrow-right"
          class="cu-cta-btn"
          :to="localePath(path)"
          @click="open = false"
        >
          Ver página del local
        </VBtn>
      </VCardActions>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import type { PreciosStorePayload } from '~/server/utils/preciosStoreProjection'
import {
  preciosLevelLabel,
  preciosLevelTone,
  preciosMapsUrl,
  preciosStoreKind,
  preciosStorePath,
} from '~/utils/preciosStores'
import { preciosDayLabel, preciosStoreLabel } from '~/utils/preciosSummary'

export interface PreciosStoreDialogRow {
  storeId: number
  storeName: string
  chain?: string
  address?: string
  department?: string
  ratio?: number | null
  coverage?: number | null
}

const props = defineProps<{ store: PreciosStoreDialogRow | null }>()
const open = defineModel<boolean>('open', { default: false })
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)

const localePath = useLocalePath()
const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)

// Una lectura por local mientras la página está abierta: volver a abrir el mismo no pide de nuevo.
const cache = new Map<number, PreciosStorePayload>()
const detail = ref<PreciosStorePayload | null>(null)
const loading = ref(false)
const failed = ref(false)

watch(
  [open, () => props.store?.storeId],
  async ([isOpen, id]) => {
    if (!isOpen || !id) return
    const cached = cache.get(id)
    if (cached) {
      detail.value = cached
      failed.value = false
      return
    }
    detail.value = null
    failed.value = false
    loading.value = true
    try {
      const payload = await $fetch<PreciosStorePayload>('/api/precios/store', { query: { id } })
      if (payload?.store) cache.set(id, payload)
      if (props.store?.storeId === id) detail.value = payload
    } catch {
      if (props.store?.storeId === id) failed.value = true
    } finally {
      loading.value = false
    }
  },
  { immediate: true }
)

const full = computed(() =>
  detail.value?.store?.id === props.store?.storeId ? detail.value : null
)
const label = computed(() => preciosStoreLabel(props.store?.storeName ?? ''))
const address = computed(() => full.value?.store?.address || props.store?.address || '')
const place = computed(() => {
  const department = full.value?.store?.department || props.store?.department || ''
  const locality = (full.value?.store?.locality || '').split(',')[0]?.trim() ?? ''
  return locality && locality !== department ? `${locality}, ${department}` : department
})
const ratio = computed(() => full.value?.level?.ratio ?? props.store?.ratio ?? null)
const coverage = computed(() => full.value?.level?.coverage ?? props.store?.coverage ?? null)
const kind = computed(() =>
  preciosStoreKind({ name: props.store?.storeName, chain: props.store?.chain })
)
const path = computed(() =>
  props.store
    ? preciosStorePath({
        id: props.store.storeId,
        name: props.store.storeName,
        department: full.value?.store?.department || props.store.department,
      })
    : ''
)
const mapsUrl = computed(() =>
  preciosMapsUrl({
    lat: full.value?.store?.lat,
    lon: full.value?.store?.lon,
    name: label.value,
    address: address.value,
    department: full.value?.store?.department || props.store?.department,
  })
)

const pending = computed(() => (loading.value ? '…' : '—'))
const facts = computed(() => {
  const level = full.value?.level
  const counts = full.value?.counts
  const rank =
    level?.rankDepartment && level.rankedDepartment
      ? `${level.rankDepartment}.º de ${level.rankedDepartment} en ${full.value?.store?.department}`
      : pending.value
  return [
    { label: 'Cadena', value: props.store?.chain || full.value?.store?.chain || '—' },
    {
      label: 'Canasta declarada',
      value: coverage.value !== null ? `${Math.round(coverage.value * 100)} %` : pending.value,
    },
    { label: 'Puesto por nivel de precios', value: level ? rank : pending.value },
    {
      label: 'Precios vigentes',
      value: counts ? `${counts.current} artículos` : pending.value,
    },
    {
      label: 'Último dato',
      value: counts?.latestDay ? preciosDayLabel(counts.latestDay) : pending.value,
    },
    // Sin teléfono declarado la fila sobra: un «—» no le dice nada a quien quiere llamar.
    ...(loading.value || full.value?.store?.phone
      ? [{ label: 'Teléfono', value: full.value?.store?.phone || pending.value }]
      : []),
  ]
})
</script>

<style scoped>
.precios-store {
  display: grid;
  gap: 16px;
}
.precios-store p {
  margin: 0;
}
.precios-store__where {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  line-height: 1.45;
}
.precios-store__where .v-icon {
  margin-block-start: 2px;
  flex: none;
}
.precios-store__level {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.precios-store__level-note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
}
</style>
