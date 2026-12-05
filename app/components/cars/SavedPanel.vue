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
      <VCardText class="car-saved__body">
        <p v-if="!items.length" class="car-saved__empty">{{ t('empty') }}</p>
        <template v-else>
          <p class="car-saved__lead">
            {{
              items.length > CAR_COMPARISON_LIMIT
                ? t('pick', { n: CAR_COMPARISON_LIMIT })
                : t('lead')
            }}
          </p>
          <ul class="car-saved__list">
            <li v-for="item in items" :key="item.key" class="car-saved__row">
              <VCheckboxBtn
                :model-value="selected.includes(item.key)"
                :disabled="!selected.includes(item.key) && selected.length >= CAR_COMPARISON_LIMIT"
                :aria-label="t('compareOne', { title: item.title })"
                density="comfortable"
                @update:model-value="toggle(item.key)"
              />
              <NuxtLink
                :to="localePath(carPath(item.key))"
                class="car-saved__link"
                @click="emit('update:open', false)"
              >
                <img
                  v-if="item.picture"
                  :src="item.picture"
                  alt=""
                  loading="lazy"
                  referrerpolicy="no-referrer"
                  class="car-saved__photo"
                />
                <span v-else class="car-saved__photo" aria-hidden="true">
                  <VIcon icon="mdi-car-outline" size="24" />
                </span>
                <span class="car-saved__text">
                  <span class="car-saved__title">{{ item.title }}</span>
                  <span class="car-saved__meta">{{
                    [item.price, item.meta].filter(Boolean).join(' · ')
                  }}</span>
                </span>
              </NuxtLink>
              <VBtn
                icon="mdi-heart-off-outline"
                variant="text"
                size="44"
                :aria-label="t('remove', { title: item.title })"
                :title="t('removeShort')"
                @click="remove(item.key)"
              />
            </li>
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
.car-saved__empty,
.car-saved__lead {
  margin: 0 0 12px;
  font-size: 0.875rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-saved__list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.car-saved__row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.car-saved__row:last-child {
  border-bottom: 0;
}
.car-saved__link {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  min-height: 44px;
  color: inherit;
  text-decoration: none;
}
.car-saved__photo {
  display: grid;
  place-items: center;
  width: 72px;
  height: 54px;
  border-radius: 4px;
  object-fit: cover;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.car-saved__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.car-saved__title {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.car-saved__meta {
  font-size: 0.8125rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
