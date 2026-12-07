<template>
  <!--
    Las búsquedas que esta persona hizo en este directorio, para volver a una con un toque. Se
    muestran sólo cuando no hay filtros puestos (quien está filtrando ya sabe qué busca) y la
    primera es la última que hizo. Ver utils/recentSearches.ts.

    Un botón sobre los resultados («Búsquedas recientes 3») que abre un menú anclado debajo: una
    fila por búsqueda con su texto ENTERO (cortado, dos búsquedas distintas se leían iguales), un
    tacho para borrar ésa y «Borrar todo» al pie. Todo borrado se puede deshacer.
    Hasta el 2026-12-03 fue primero una tira de tarjetas que se deslizaba de costado y después un
    plegable que, al abrirse, bajaba los resultados 310 px animando el alto (comp aprobado ese día:
    el menú flota encima y la página no se mueve).
  -->
  <section
    v-if="items.length || undo.open.value"
    class="recent-searches"
    :class="{ 'recent-searches--empty': !items.length }"
    :aria-label="t('title')"
    data-testid="recent-searches"
  >
    <VMenu
      v-if="items.length"
      v-model="open"
      location="bottom start"
      :offset="8"
      :close-on-content-click="false"
    >
      <template #activator="{ props: activator }">
        <VBtn
          v-bind="activator"
          variant="outlined"
          rounded="pill"
          class="recent-searches__toggle"
          :class="{ 'recent-searches__toggle--open': open }"
          :aria-label="t('toggle', { n: items.length })"
          data-testid="recent-searches-toggle"
        >
          <VIcon icon="mdi-history" size="20" class="recent-searches__toggle-icon" />
          {{ t('title') }}
          <span class="recent-searches__count" aria-hidden="true">{{ items.length }}</span>
          <VIcon icon="mdi-chevron-down" size="20" class="recent-searches__chevron" />
        </VBtn>
      </template>

      <div
        class="recent-searches__menu"
        role="dialog"
        :aria-labelledby="titleId"
        data-testid="recent-searches-menu"
      >
        <DialogHeader
          compact
          :title="t('title')"
          :title-id="titleId"
          :close-label="t('close')"
          @close="open = false"
        />
        <ul ref="list" class="recent-searches__list">
          <li v-for="(item, index) in items" :key="recentSearchKey(item.params)">
            <VBtn
              variant="text"
              class="recent-searches__open"
              :aria-label="t('open', { label: item.label })"
              data-testid="recent-search"
              @click="select(item.params)"
            >
              <span class="recent-searches__text">
                <span class="recent-searches__label">{{ item.label }}</span>
                <span class="recent-searches__meta">
                  {{ recentSearchWhen(item.at, searches.now.value)
                  }}<template v-if="item.total !== null">
                    · {{ item.total.toLocaleString('es-UY') }}
                    {{
                      item.total === 1 ? (noun ?? t('one')) : (nounPlural ?? t('many'))
                    }}</template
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
        <footer class="recent-searches__foot">
          <span>{{ t('local') }}</span>
          <VBtn
            variant="text"
            color="danger-ink"
            class="recent-searches__clear"
            data-testid="recent-searches-clear"
            @click="clear"
          >
            {{ t('clear') }}
          </VBtn>
        </footer>
      </div>
    </VMenu>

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
      toggle: 'Búsquedas recientes ({n})',
      close: 'Cerrar',
      local: 'Sólo en este navegador',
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
      toggle: 'Recent searches ({n})',
      close: 'Close',
      local: 'Only in this browser',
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
      toggle: 'Buscas recentes ({n})',
      close: 'Fechar',
      local: 'Só neste navegador',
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
const titleId = useId()

function select(params: Record<string, string>) {
  open.value = false
  emit('select', { ...params })
}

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
  open.value = false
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
.recent-searches__toggle {
  min-height: 40px;
  padding-inline: 8px 12px;
  gap: 8px;
  border-color: rgba(var(--v-border-color), 0.25);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: normal;
  text-transform: none;
}
.recent-searches__toggle :deep(.v-btn__content) {
  gap: 8px;
}
.recent-searches__toggle--open {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary));
}
.recent-searches__toggle-icon {
  color: var(--cu-primary-ink);
}
.recent-searches__count {
  display: inline-grid;
  place-items: center;
  min-width: 24px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(var(--v-theme-primary), 0.14);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
}
.recent-searches__chevron {
  opacity: 0.7;
  transition: transform 0.2s ease;
}
.recent-searches__toggle--open .recent-searches__chevron {
  transform: rotate(180deg);
}

/* El menú: Overlay Depth de DESIGN.md, el radio md y el ancho de un menú, no de la columna. */
.recent-searches__menu {
  display: flex;
  flex-direction: column;
  width: min(440px, calc(100vw - 32px));
  max-height: min(560px, calc(100dvh - 96px));
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), 0.15);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.32);
}
.recent-searches__list {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  padding: 0 16px;
  overflow-y: auto;
  list-style: none;
}
.recent-searches__list > li {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.recent-searches__list > li:last-child {
  border-bottom: 0;
}
/* El texto arranca en la misma vertical que el título del menú, sin el relleno del botón. */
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
/* 44 px de toque; el tacho queda bajo la cruz del encabezado. */
.recent-searches__remove {
  margin-inline-end: -10px;
}
.recent-searches__foot {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px 4px 16px;
  border-top: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.75rem;
}
.recent-searches__clear {
  min-height: 44px;
}
</style>
