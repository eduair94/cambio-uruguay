<!--
  «Ver los 6 avisos», debajo de la línea que compara un precio con la mediana de otros: abre la lista
  de esos avisos (components/directory/ComparablesDialog.vue, que se descarga al primer toque).

    <DirectoryComparablesButton v-if="source" :source="source" />
-->
<template>
  <VBtn
    ref="button"
    variant="text"
    color="link"
    size="small"
    append-icon="mdi-chevron-right"
    class="cu-btn-flush"
    aria-haspopup="dialog"
    data-testid="comparables-open"
    @click="show"
  >
    <template v-if="source.count">Ver los {{ source.count }} avisos</template>
    <template v-else>Ver los avisos de cada pieza</template>
  </VBtn>
  <LazyDirectoryComparablesDialog
    v-if="used"
    v-model:open="open"
    :source="source"
    @closed="focusButton"
  />
</template>

<script setup lang="ts">
import type { ComparablesSource } from '~/utils/listingComparables'

const props = defineProps<{ source: ComparablesSource }>()
const track = useTrack()

const button = ref<{ $el?: HTMLElement } | null>(null)
const open = ref(false)
/** Desde el primer toque queda montado, para que el cierre se anime. */
const used = ref(false)

function show() {
  used.value = true
  open.value = true
  track('comparables_open', { count: props.source.count ?? undefined })
}
// El popup no es hijo del botón: sin esto, al cerrar, el teclado vuelve al principio de la página.
const focusButton = () => button.value?.$el?.focus({ preventScroll: true })
// Con las flechas de la vista rápida el botón pasa a ser el de otro aviso.
watch(
  () => props.source.from,
  () => {
    open.value = false
  }
)
</script>
