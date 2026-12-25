<!--
  Los avisos con los que se comparó un precio, como popup: la muestra exacta de la que salió la
  mediana (/api/computadoras/comparables, /api/cars/comparables), del más barato al más caro. Una
  sola lista, o un plegable por pieza cuando el precio se midió contra la suma de sus piezas usadas.

  Lo abre components/directory/ComparablesButton.vue.
-->
<template>
  <VDialog
    :model-value="open"
    max-width="640"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="comparables-dialog"
    @update:model-value="value => value !== open && (open = value)"
    @after-enter="header?.focus({ preventScroll: true })"
    @after-leave="emit('closed')"
  >
    <VCard>
      <DialogHeader
        ref="header"
        title="Avisos con los que se compara"
        :title-id="titleId"
        icon="mdi-scale-balance"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText class="comparables">
        <LoadingState
          v-if="pending"
          label="Cargando los avisos"
          variant="skeleton"
          type="list-item-avatar-three-line@4"
        />
        <LoadError v-else-if="failed" @retry="load" />
        <template v-else-if="data?.groups.length">
          <template v-if="single">
            <h3 class="comparables__label">{{ single.label }}</h3>
            <FactsGrid :facts="figures" />
            <DirectoryComparablesList :items="single.items" :all="single.all" />
          </template>
          <template v-else>
            <p>
              El precio se comparó con la suma de sus piezas usadas. En cada una están los avisos de
              los que sale su precio. Si falta una pieza, no hay avisos usados suficientes para
              mostrar. La memoria de un tamaño poco común se calcula por GB.
            </p>
            <CollapsibleSection v-for="group in data.groups" :key="group.id" :eager="false">
              <template #title>
                <span class="comparables__piece">
                  <span>{{ group.label }}</span>
                  <span class="cu-num">{{ formatUSD(group.medianUsd, 0) }}</span>
                </span>
              </template>
              <DirectoryComparablesList :items="group.items" :all="group.all" />
            </CollapsibleSection>
          </template>
          <p class="cu-note">
            Son precios pedidos, no de venta. La mediana es el del medio: la mitad de los avisos
            pide más y la otra mitad, menos.
          </p>
        </template>
        <p v-else>
          La lista de estos avisos se está actualizando. Volvé a abrirla dentro de una hora.
        </p>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import type { QuickViewFact } from '~/utils/directoryQuickView'
import { formatUSD } from '~/utils/format'
import type { ComparablesResponse, ComparablesSource } from '~/utils/listingComparables'

const props = defineProps<{ source: ComparablesSource }>()
const emit = defineEmits<{
  /** Ya cerrado: quien lo abrió recupera el foco. */
  closed: []
}>()
const open = defineModel<boolean>('open', { default: false })
useOverlayHistory(open)

const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)

const data = shallowRef<ComparablesResponse | null>(null)
const pending = ref(false)
const failed = ref(false)
/** El aviso cuya lista está cargada (o en camino): volver a abrirla no la pide de nuevo. */
let loadedFrom = ''

async function load() {
  const { from } = props.source
  loadedFrom = from
  pending.value = true
  failed.value = false
  data.value = null
  const answer = await $fetch<ComparablesResponse>(from, { retry: 0 }).catch(() => null)
  // Otro aviso se abrió mientras tanto: esta respuesta ya no es la que se mira.
  if (from !== props.source.from) return
  data.value = answer
  failed.value = !answer
  pending.value = false
}
watch(
  open,
  value => {
    if (value && (props.source.from !== loadedFrom || failed.value)) void load()
  },
  { immediate: true }
)

/** Una sola muestra; contra la suma de sus piezas (`count` null) nunca lo es, ni con un grupo. */
const single = computed(() =>
  props.source.count === null ? null : (data.value?.groups[0] ?? null)
)
const figures = computed<QuickViewFact[]>(() =>
  single.value && data.value
    ? [
        { label: 'Este aviso', value: formatUSD(data.value.priceUsd, 0) },
        { label: 'Mediana', value: formatUSD(single.value.medianUsd, 0) },
      ]
    : []
)
</script>

<style scoped>
.comparables {
  display: grid;
  /* El popup limita el alto: con filas `auto`, la grilla de datos (overflow hidden) se aplastaba a 0. */
  grid-auto-rows: max-content;
  gap: 16px;
}
.comparables p {
  margin: 0;
}
.comparables__label {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.35;
}
.comparables__piece {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 0 12px;
  justify-content: space-between;
  min-width: 0;
}
</style>
