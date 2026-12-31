<!--
  Los avisos que esta persona guardó desde la vista rápida de un catálogo (docs/app/MODO_REPASO.md):
  para volver a uno o, si el catálogo tiene comparador, verlos lado a lado. Se guardan en este
  navegador y, con cuenta, también en ella (docs/app/LISTAS_EN_LA_CUENTA.md); guardar no le avisa a
  nadie. Con más guardados que los que
  entran en la comparación, se eligen cuáles.

  Un guardado de Facebook que ya no está a la venta lleva su etiqueta y va al final de la lista
  (docs/app/FB_FOTOS.md); se queda hasta que la persona lo quita, porque un aviso pausado puede volver.

  Alquileres y ventas tienen favoritos propios, con su panel; éste es el de los demás catálogos.
-->
<template>
  <VDialog
    :model-value="open"
    max-width="560"
    scrollable
    :fullscreen="smAndDown"
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="saved-panel"
    @update:model-value="value => value !== open && emit('update:open', value)"
  >
    <VCard>
      <DialogHeader
        :title="t('title', { n: items.length })"
        :title-id="titleId"
        :close-label="t('close')"
        @close="emit('update:open', false)"
      />
      <VCardText>
        <p v-if="!items.length" class="text-body-2 text-medium-emphasis mb-3">{{ t('empty') }}</p>
        <template v-else>
          <p v-if="compare" class="text-body-2 text-medium-emphasis mb-3">
            {{ items.length > compare.limit ? t('pick', { n: compare.limit }) : t('lead') }}
          </p>
          <ul class="cu-list-reset">
            <DirectoryListingRow
              v-for="item in items"
              :key="item.key"
              v-bind="linkOf(item)"
              :picture="item.picture"
              :icon="icon"
              :price="item.price"
              :meta="item.meta"
              :title="item.title"
              @open="emit('update:open', false)"
            >
              <template v-if="compare" #start>
                <VCheckboxBtn
                  :model-value="selected.includes(item.key)"
                  :disabled="
                    !comparable(item) ||
                    (!selected.includes(item.key) && selected.length >= compare.limit)
                  "
                  :aria-label="t('compareOne', { title: item.title })"
                  density="comfortable"
                  @update:model-value="toggle(item.key)"
                />
              </template>
              <template #extra>
                <DirectoryFacebookStateChip :state="stateOf(item)?.state" class="saved-state" />
              </template>
              <template #end>
                <VBtn
                  icon="mdi-heart-off-outline"
                  variant="text"
                  :aria-label="t('remove', { title: item.title })"
                  :title="t('removeShort')"
                  @click="remove(item.key)"
                />
              </template>
            </DirectoryListingRow>
          </ul>
        </template>
      </VCardText>
      <VCardActions v-if="compare && items.length" class="cu-actions">
        <VBtn
          color="primary"
          variant="flat"
          prepend-icon="mdi-compare-horizontal"
          :disabled="selected.length < 2"
          data-testid="saved-panel-compare"
          @click="goCompare"
          >{{ t('compare', { n: selected.length }) }}</VBtn
        >
      </VCardActions>
    </VCard>
    <UndoSnackbar :undo="undo" />
  </VDialog>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { useDisplay } from 'vuetify'
import { SITE_URL } from '~/utils/authorEntity'
import {
  compareSelection,
  facebookStateOfMark,
  unavailableLast,
  type FacebookStates,
} from '~/utils/facebookAvailability'
import type { ListingMark } from '~/utils/listingMarks'

const props = withDefaults(
  defineProps<{
    open: boolean
    /** La lista de guardados del catálogo (`useDirectoryReview().marks`). */
    marks: ReturnType<typeof useListingMarks>
    /** La ficha de un guardado, sin el prefijo del idioma; sin ficha, el aviso original (`href`). */
    itemTo?: ((key: string) => string) | null
    /** El ícono de un guardado sin foto. */
    icon?: string
    /** El comparador del catálogo, si tiene: cuántos entran y a dónde lleva. */
    compare?: { limit: number; location: (keys: string[]) => RouteLocationRaw } | null
    /** Lo que Facebook dice de los guardados (`useDirectoryReview().availability`), por id de aviso. */
    states?: FacebookStates
  }>(),
  { itemTo: null, icon: 'mdi-image-outline', compare: null, states: () => ({}) }
)
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const { smAndDown } = useDisplay()
const localePath = useLocalePath()
const titleId = useId()
const undo = useUndo()
useOverlayHistory(() => props.open, { close: () => emit('update:open', false) })

const items = computed<readonly ListingMark[]>(() =>
  unavailableLast(props.marks.items.value, props.states)
)
const stateOf = (item: ListingMark) => facebookStateOfMark(item, props.states)
/** Una dirección del propio sitio se abre acá y en el idioma del lector, no como un enlace a otro sitio. */
const linkOf = ({ key, href }: ListingMark) =>
  href?.startsWith(`${SITE_URL}/`)
    ? { to: localePath(href.slice(SITE_URL.length)) }
    : { to: props.itemTo ? localePath(props.itemTo(key)) : undefined, href }
/** En un catálogo con ficha, un guardado que lleva al aviso original (un auto 0 km) no se compara. */
const comparable = (item: ListingMark) => !(props.itemTo && item.href)

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Guardados ({n})',
      close: 'Cerrar',
      empty:
        'Todavía no guardaste ningún aviso. En la vista rápida, tocá «Guardar» o arrastrá la carta a la derecha.',
      lead: 'Marcá dos o tres para verlos lado a lado.',
      pick: 'Marcá hasta {n} para verlos lado a lado.',
      compareOne: 'Comparar: {title}',
      remove: 'Quitar de guardados: {title}',
      removeShort: 'Quitar de guardados',
      removed: 'Aviso quitado de guardados',
      compare: 'Comparar ({n})',
    },
    en: {
      title: 'Saved ({n})',
      close: 'Close',
      empty:
        'You have not saved any listing yet. In the quick view, tap «Save» or drag the card to the right.',
      lead: 'Tick two or three to see them side by side.',
      pick: 'Tick up to {n} to see them side by side.',
      compareOne: 'Compare: {title}',
      remove: 'Remove from saved: {title}',
      removeShort: 'Remove from saved',
      removed: 'Listing removed from saved',
      compare: 'Compare ({n})',
    },
    pt: {
      title: 'Salvos ({n})',
      close: 'Fechar',
      empty:
        'Você ainda não salvou nenhum anúncio. Na visualização rápida, toque em «Salvar» ou arraste o cartão para a direita.',
      lead: 'Marque dois ou três para vê-los lado a lado.',
      pick: 'Marque até {n} para vê-los lado a lado.',
      compareOne: 'Comparar: {title}',
      remove: 'Tirar dos salvos: {title}',
      removeShort: 'Tirar dos salvos',
      removed: 'Anúncio tirado dos salvos',
      compare: 'Comparar ({n})',
    },
  },
})

/**
 * Los que se comparan: de entrada, los más recientes que entran en la comparación y siguen a la
 * venta (un aviso vendido no se propone). Los estados pueden llegar con el panel ya abierto, por eso
 * la clave del `watch` los incluye.
 */
const selected = ref<string[]>([])
/** Lo que la persona marcó a mano desde que abrió el panel: un no disponible elegido así se queda. */
const handPicked = new Set<string>()
watch(
  () =>
    [
      props.open,
      items.value.map(item => `${item.key}~${stateOf(item)?.state ?? ''}`).join(','),
    ] as const,
  ([open], previous) => {
    if (open && !previous?.[0]) handPicked.clear()
    selected.value = compareSelection(
      items.value.filter(comparable),
      props.states,
      selected.value,
      {
        open,
        limit: props.compare?.limit ?? 0,
        handPicked,
      }
    )
  },
  { immediate: true }
)
function toggle(key: string) {
  const limit = props.compare?.limit ?? 0
  if (selected.value.includes(key)) {
    handPicked.delete(key)
    selected.value = selected.value.filter(item => item !== key)
  } else {
    handPicked.add(key)
    selected.value = [...selected.value, key].slice(0, limit)
  }
}

function remove(key: string) {
  const before = [...items.value]
  props.marks.remove(key)
  undo.offer({ text: t('removed'), undo: () => props.marks.restore(before) })
}

function goCompare() {
  if (!props.compare) return
  emit('update:open', false)
  return navigateTo(localePath(props.compare.location(selected.value)))
}
</script>

<style scoped>
/* Una celda de la fila es una grilla: la etiqueta no se estira a todo el ancho. */
.saved-state {
  justify-self: start;
  margin-block-start: 4px;
}
</style>
