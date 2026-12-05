<!--
  Los autos que esta persona guardó en el directorio (docs/app/MODO_REPASO.md): para volver a uno
  o compararlos lado a lado. Se guardan sólo en este navegador (utils/listingMarks.ts) y guardar no
  le avisa a nadie. La comparación es la de siempre (/autos-usados-uruguay/comparar), que toma
  hasta tres: con más guardados se eligen cuáles.
-->
<template>
  <VDialog
    :model-value="open"
    max-width="560"
    scrollable
    :fullscreen="smAndDown"
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="car-saved-panel"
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
          <p class="text-body-2 text-medium-emphasis mb-3">
            {{
              items.length > CAR_COMPARISON_LIMIT
                ? t('pick', { n: CAR_COMPARISON_LIMIT })
                : t('lead')
            }}
          </p>
          <ul class="car-saved__list">
            <DirectoryListingRow
              v-for="item in items"
              :key="item.key"
              :to="localePath(carPath(item.key))"
              :picture="item.picture"
              icon="mdi-car-outline"
              :price="item.price"
              :meta="item.meta"
              :title="item.title"
              @open="emit('update:open', false)"
            >
              <template #start>
                <VCheckboxBtn
                  :model-value="selected.includes(item.key)"
                  :disabled="
                    !selected.includes(item.key) && selected.length >= CAR_COMPARISON_LIMIT
                  "
                  :aria-label="t('compareOne', { title: item.title })"
                  density="comfortable"
                  @update:model-value="toggle(item.key)"
                />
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
      <VCardActions v-if="items.length" class="cu-actions">
        <VBtn
          color="primary"
          variant="flat"
          prepend-icon="mdi-compare-horizontal"
          :disabled="selected.length < 2"
          data-testid="car-saved-compare"
          @click="compare"
          >{{ t('compare', { n: selected.length }) }}</VBtn
        >
      </VCardActions>
    </VCard>
    <UndoSnackbar :undo="undo" />
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { CAR_COMPARISON_LIMIT, carComparisonLocation } from '~/utils/carComparison'
import { carPath } from '~/utils/cars'
import type { ListingMark } from '~/utils/listingMarks'

const props = defineProps<{ open: boolean; items: readonly ListingMark[] }>()
const emit = defineEmits<{
  'update:open': [value: boolean]
  remove: [key: string]
  /** Deshacer: la lista vuelve a ser la de antes de quitar. */
  restore: [list: ListingMark[]]
}>()
const { smAndDown } = useDisplay()
const localePath = useLocalePath()
const titleId = useId()
const undo = useUndo()
useOverlayHistory(() => props.open, { close: () => emit('update:open', false) })

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Autos guardados ({n})',
      close: 'Cerrar',
      empty:
        'Todavía no guardaste ningún auto. En la vista rápida, tocá «Guardar» o arrastrá la carta a la derecha.',
      lead: 'Marcá dos o tres para verlos lado a lado.',
      pick: 'Marcá hasta {n} para verlos lado a lado.',
      compareOne: 'Comparar: {title}',
      remove: 'Quitar de guardados: {title}',
      removeShort: 'Quitar de guardados',
      removed: 'Auto quitado de guardados',
      compare: 'Comparar ({n})',
    },
    en: {
      title: 'Saved cars ({n})',
      close: 'Close',
      empty:
        'You have not saved any car yet. In the quick view, tap «Save» or drag the card to the right.',
      lead: 'Tick two or three to see them side by side.',
      pick: 'Tick up to {n} to see them side by side.',
      compareOne: 'Compare: {title}',
      remove: 'Remove from saved: {title}',
      removeShort: 'Remove from saved',
      removed: 'Car removed from saved',
      compare: 'Compare ({n})',
    },
    pt: {
      title: 'Carros salvos ({n})',
      close: 'Fechar',
      empty:
        'Você ainda não salvou nenhum carro. Na visualização rápida, toque em «Salvar» ou arraste o cartão para a direita.',
      lead: 'Marque dois ou três para vê-los lado a lado.',
      pick: 'Marque até {n} para vê-los lado a lado.',
      compareOne: 'Comparar: {title}',
      remove: 'Tirar dos salvos: {title}',
      removeShort: 'Tirar dos salvos',
      removed: 'Carro tirado dos salvos',
      compare: 'Comparar ({n})',
    },
  },
})

/** Los que se comparan: de entrada, los más recientes que entran en la comparación. */
const selected = ref<string[]>([])
watch(
  () => [props.open, props.items.map(item => item.key).join(',')] as const,
  ([open]) => {
    const keys = props.items.map(item => item.key)
    const kept = selected.value.filter(key => keys.includes(key))
    selected.value =
      open && !kept.length
        ? keys.slice(0, CAR_COMPARISON_LIMIT)
        : kept.slice(0, CAR_COMPARISON_LIMIT)
  },
  { immediate: true }
)
function toggle(key: string) {
  selected.value = selected.value.includes(key)
    ? selected.value.filter(item => item !== key)
    : [...selected.value, key].slice(0, CAR_COMPARISON_LIMIT)
}

function remove(key: string) {
  const before = [...props.items]
  emit('remove', key)
  undo.offer({ text: t('removed'), undo: () => emit('restore', before) })
}

function compare() {
  emit('update:open', false)
  return navigateTo(localePath(carComparisonLocation(selected.value)))
}
</script>

<style scoped>
.car-saved__list {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
