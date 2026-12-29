<!--
  «Ver modelos por pieza»: el botón del directorio de componentes y su popup, con las ocho piezas en
  las tarjetas con foto del sitio (PhotoTiles) y cuántos avisos tiene cada una. En popup porque, en la
  página, las ocho tarjetas ocupaban la pantalla entera del teléfono antes del primer aviso.

  Sin JavaScript el botón lleva a `href`: la sección del pie con los mismos enlaces.
-->
<template>
  <VDialog
    v-model="open"
    max-width="760"
    scrollable
    :fullscreen="xs"
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="pc-piece-dialog"
    @after-enter="header?.focus({ preventScroll: true })"
  >
    <template #activator="{ props: activator }">
      <VBtn
        v-bind="activator"
        :href="href"
        color="primary"
        variant="tonal"
        prepend-icon="mdi-view-grid-outline"
        data-testid="pc-piece-open"
        @click.prevent
      >
        Ver modelos por pieza
      </VBtn>
    </template>
    <VCard>
      <DialogHeader
        ref="header"
        title="¿Qué pieza buscás?"
        :title-id="titleId"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText class="piece-dialog">
        <PhotoTiles :items="tiles" icon="mdi-expansion-card-variant" :eager="4" whole />
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { PC_ROLE_TITLE } from '~/utils/pcBuilder'
import { pcAdverts, type PcPieceTile } from '~/utils/pcModels'

const props = defineProps<{ pieces: readonly PcPieceTile[]; href: string }>()
const open = ref(false)
// En el teléfono, a pantalla completa: con margen a los costados «Motherboards» se partía en dos.
const { xs } = useDisplay()
useOverlayHistory(open)

const localePath = useLocalePath()
const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)
const tiles = computed(() =>
  props.pieces.map(piece => ({
    key: piece.role,
    title: PC_ROLE_TITLE[piece.role],
    href: localePath(piece.path),
    photo: piece.photo,
    value: pcAdverts(piece.count),
  }))
)
</script>

<style scoped>
/* El espaciado de letra de VCardText es de un texto corrido, no del nombre de una tarjeta. */
.piece-dialog {
  letter-spacing: normal;
}
/* «Motherboards» mide 7,14 em: así entra entera a 360 px, también con la letra del teléfono al 130 %
   (130 px de 136). Con el tamaño y el relleno de siempre eran 141 de 128 y se partía. */
@media (max-width: 599.98px) {
  .piece-dialog :deep(.photo-tiles__body) {
    padding-inline: var(--cu-space-2);
  }
  .piece-dialog :deep(.photo-tiles__name) {
    font-size: var(--cu-font-list);
  }
}
</style>
