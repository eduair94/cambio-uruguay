<template>
  <!--
    Las búsquedas que esta persona hizo en este directorio, para volver a una con un toque. Se
    muestran sólo cuando no hay filtros puestos (quien está filtrando ya sabe qué busca) y la
    primera es la última que hizo. Ver utils/recentSearches.ts.

    Plegada: una línea sobre los resultados. Abierta: una fila por búsqueda con su texto ENTERO
    (cortado, dos búsquedas distintas se leían iguales), un tacho para borrar ésa y «Borrar todo» al
    final. Todo borrado se puede deshacer. Hasta el 2026-12-03 era una tira de tarjetas que se
    deslizaba de costado y sólo se podía borrar entera.
  -->
  <section
    v-if="items.length || undo.open.value"
    class="recent-searches"
    :class="{ 'recent-searches--empty': !items.length }"
    :aria-label="t('title')"
    data-testid="recent-searches"
  >
    <CollapsibleSection v-if="items.length" v-model:open="open" icon="mdi-history">
      <template #title>{{ t('title') }} ({{ items.length }})</template>
      <ul ref="list" class="recent-searches__list">
        <li v-for="(item, index) in items" :key="recentSearchKey(item.params)">
          <VBtn
            variant="text"
            class="recent-searches__open"
            :aria-label="t('open', { label: item.label })"
            data-testid="recent-search"
            @click="emit('select', { ...item.params })"
          >
            <span class="recent-searches__text">
              <span class="recent-searches__label">{{ item.label }}</span>
              <span class="recent-searches__meta">
                {{ recentSearchWhen(item.at, searches.now.value)
                }}<template v-if="item.total !== null">
                  · {{ item.total.toLocaleString('es-UY') }}
                  {{ item.total === 1 ? (noun ?? t('one')) : (nounPlural ?? t('many')) }}</template
                >
              </span>
            </span>
          </VBtn>
          <RemoveBtn
            class="recent-searches__remove"
            :label="t('remove', { label: item.label })"
            data-testid="recent-search-remove"
            @click="remove(index)"
          />
        </li>
      </ul>
      <VBtn
        variant="text"
        color="danger-ink"
        class="recent-searches__clear"
        data-testid="recent-searches-clear"
        @click="clear"
      >
        {{ t('clear') }}
      </VBtn>
    </CollapsibleSection>

    <UndoSnackbar :undo="undo" testid="recent-searches-undo" />
  </section>
</template>

<script setup lang="ts">
import { recentSearchKey, recentSearchWhen } from '~/utils/recentSearches'

const props = defineProps<{
  /** Lo que devuelve `useRecentSearches(id)` del directorio. */
  searches: ReturnType<typeof useRecentSearches>
  /** Qué cuenta el total («aviso»); sin esto, «resultado» en el idioma de la página. */
  noun?: string
  nounPlural?: string
}>()
const emit = defineEmits<{ select: [params: Record<string, string>] }>()
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Búsquedas recientes',
      clear: 'Borrar todo',
      remove: 'Borrar la búsqueda {label}',
      removed: 'Búsqueda borrada',
      cleared: 'Búsquedas borradas',
      open: 'Volver a la búsqueda {label}',
      one: 'resultado',
      many: 'resultados',
    },
    en: {
      title: 'Recent searches',
      clear: 'Clear all',
      remove: 'Remove the search {label}',
      removed: 'Search removed',
      cleared: 'Searches removed',
      open: 'Go back to the search {label}',
      one: 'result',
      many: 'results',
    },
    pt: {
      title: 'Buscas recentes',
      clear: 'Apagar tudo',
      remove: 'Apagar a busca {label}',
      removed: 'Busca apagada',
      cleared: 'Buscas apagadas',
      open: 'Voltar à busca {label}',
      one: 'resultado',
      many: 'resultados',
    },
  },
})

const items = computed(() => props.searches.items.value)
const open = ref(false)
const list = ref<HTMLElement | null>(null)

/* Borrar no pregunta: se hace y se puede deshacer durante seis segundos. */
const undo = useUndo()
function offerUndo(text: string) {
  const before = [...items.value]
  undo.offer({ text, undo: () => props.searches.restore(before) })
}
function remove(index: number) {
  offerUndo(t('removed'))
  props.searches.forget(items.value[index]!.params)
  // El foco sigue en el tacho que quedó en ese lugar: sin esto, el teclado vuelve al principio.
  nextTick(() => {
    const buttons = list.value?.querySelectorAll<HTMLElement>('.recent-searches__remove')
    buttons?.[Math.min(index, buttons.length - 1)]?.focus({ preventScroll: true })
  })
}
function clear() {
  offerUndo(t('cleared'))
  props.searches.clear()
}
</script>

<style scoped>
.recent-searches {
  margin-bottom: 16px;
}
/* Vacía sólo sostiene el aviso de «Deshacer», que se dibuja aparte: no ocupa lugar. */
.recent-searches--empty {
  display: contents;
}
.recent-searches__list {
  display: grid;
  /* Una columna en el celular; en escritorio, las que entren. Nunca se desliza de costado. */
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  column-gap: 24px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.recent-searches__list > li {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* El texto arranca en la misma vertical que el título del plegable, sin el relleno del botón. */
.recent-searches__open {
  flex: 1 1 auto;
  justify-content: flex-start;
  min-width: 0;
  height: auto;
  min-height: 56px;
  padding: 8px 0;
  text-align: start;
  text-transform: none;
  letter-spacing: normal;
}
.recent-searches__open :deep(.v-btn__content) {
  flex: 1 1 auto;
  justify-content: flex-start;
  min-width: 0;
  white-space: normal;
}
.recent-searches__text {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.recent-searches__label {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.recent-searches__meta {
  font-size: 0.75rem;
  font-weight: 400;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
}
/* 44 px de toque; el tacho queda centrado bajo la flecha del plegable (24 px contra el borde). */
.recent-searches__remove {
  margin-inline-end: -10px;
}
.recent-searches__clear {
  min-height: 44px;
  margin-top: 8px;
  margin-inline-start: -16px;
}
</style>
