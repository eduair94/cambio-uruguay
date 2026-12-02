<template>
  <!--
    Las búsquedas que esta persona hizo en este directorio, para volver a una con un toque. Se
    muestran sólo cuando no hay filtros puestos (quien está filtrando ya sabe qué busca) y la
    primera es la última que hizo: tocarla devuelve la misma lista. Ver utils/recentSearches.ts.
  -->
  <section
    v-if="items.length"
    class="recent-searches"
    :aria-labelledby="headingId"
    data-testid="recent-searches"
  >
    <div class="recent-searches__head">
      <h2 :id="headingId" class="recent-searches__title">{{ t('title') }}</h2>
      <VBtn variant="text" size="small" data-testid="recent-searches-clear" @click="emit('clear')">
        {{ t('clear') }}
      </VBtn>
    </div>
    <ul class="recent-searches__strip">
      <li v-for="(item, index) in items" :key="item.label + item.at">
        <VCard
          variant="outlined"
          class="recent-searches__item"
          :class="{ 'recent-searches__item--last': index === 0 }"
          :aria-label="t('open', { label: item.label })"
          link
          data-testid="recent-search"
          @click="emit('select', { ...item.params })"
        >
          <VIcon icon="mdi-history" size="20" class="recent-searches__icon" aria-hidden="true" />
          <span class="recent-searches__label">{{ item.label }}</span>
          <span class="recent-searches__meta">
            {{ recentSearchWhen(item.at, now)
            }}<template v-if="item.total !== null">
              · {{ item.total.toLocaleString('es-UY') }}
              {{ item.total === 1 ? (noun ?? t('one')) : (nounPlural ?? t('many')) }}</template
            >
          </span>
        </VCard>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { recentSearchWhen, type RecentSearch } from '~/utils/recentSearches'

defineProps<{
  items: readonly RecentSearch[]
  /** El instante del «hace 20 min» (useRecentSearches().now). */
  now: number
  /** Qué cuenta el total («aviso»); sin esto, «resultado» en el idioma de la página. */
  noun?: string
  nounPlural?: string
}>()
const emit = defineEmits<{ select: [params: Record<string, string>]; clear: [] }>()
const headingId = useId()
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Tus búsquedas recientes',
      clear: 'Borrar',
      open: 'Volver a la búsqueda {label}',
      one: 'resultado',
      many: 'resultados',
    },
    en: {
      title: 'Your recent searches',
      clear: 'Clear',
      open: 'Go back to the search {label}',
      one: 'result',
      many: 'results',
    },
    pt: {
      title: 'Suas buscas recentes',
      clear: 'Apagar',
      open: 'Voltar à busca {label}',
      one: 'resultado',
      many: 'resultados',
    },
  },
})
</script>

<style scoped>
.recent-searches {
  display: grid;
  gap: 8px;
  margin-bottom: 16px;
}
.recent-searches__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.recent-searches__title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.4;
}
/*
 * Una tira que se desliza de costado: en el celular entran una tarjeta y media y se ve que hay
 * más. Sale hasta el borde de la pantalla (margen negativo = el padding del contenedor) para que
 * el deslizamiento no corte las tarjetas a 16 px del borde.
 */
.recent-searches__strip {
  display: flex;
  gap: 8px;
  margin: 0 -16px;
  padding: 0 16px 4px;
  list-style: none;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
}
.recent-searches__strip > li {
  flex: 0 0 auto;
  scroll-snap-align: start;
}
.recent-searches__item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 8px;
  row-gap: 4px;
  align-items: start;
  width: 228px;
  height: 100%;
  padding: 8px 12px;
}
.recent-searches__item--last {
  border-color: rgba(var(--v-theme-primary), 0.5);
  background: rgba(var(--v-theme-primary), 0.04);
}
.recent-searches__icon {
  grid-row: span 2;
  margin-top: 2px;
  color: rgb(var(--v-theme-link));
}
.recent-searches__label {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.recent-searches__meta {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
}
@media (min-width: 960px) {
  /* En la columna de resultados no hay borde de pantalla con el que alinear. */
  .recent-searches__strip {
    margin: 0;
    padding: 0 0 4px;
  }
}
</style>
