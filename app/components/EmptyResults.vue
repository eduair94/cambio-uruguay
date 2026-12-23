<template>
  <!--
    The site's ONE "nothing matched" state (2026-12-03). Before it, every directory wrote its own
    plain sentence ("No hay avisos con esos filtros. Probá ampliar…") under a "0 avisos" heading,
    and the reader had to scroll back up to the chips to act on it. Rules it enforces:
    - the ornament is an engraving from the site's set (DESIGN.md, "The Engraving Is The Ornament
      Rule"), printed as a mask over the engraving ink so one file serves both themes;
    - it says what to do, as buttons: one per filter in place ("Sacar «Desde 2010»"), with how many
      results that leaves when the page can count them, best first; and "Limpiar filtros";
    - a suggestion whose count is known to be 0 is not offered: it would lead to the same screen.
    tests/unit/emptyResultsOnly.test.ts fails a plain "No hay avisos con esos filtros" anywhere else.
  -->
  <section
    class="empty-results"
    :class="{ 'empty-results--stacked': stacked }"
    :aria-labelledby="titleId"
    data-testid="empty-results"
  >
    <span
      class="empty-results__art"
      :style="{ '--empty-art': `url('/img/grabados/vacio-${art}.webp')` }"
      aria-hidden="true"
    />
    <div class="empty-results__body">
      <h3 :id="titleId" class="empty-results__title">{{ title }}</h3>
      <p v-if="$slots.default" class="empty-results__text"><slot /></p>
      <div v-if="offered.length || clearable" class="empty-results__actions">
        <VBtn
          v-for="item in offered"
          :key="item.key"
          variant="tonal"
          color="primary"
          size="small"
          class="empty-results__try"
          :data-testid="`empty-results-try-${item.key}`"
          @click="emit('remove', item.key)"
        >
          Sacar «{{ item.label }}»
          <span v-if="typeof item.count === 'number'" class="empty-results__count">
            {{ countText(item.count) }}
          </span>
        </VBtn>
        <VBtn
          v-if="clearable"
          variant="text"
          size="small"
          class="empty-results__clear"
          data-testid="empty-results-clear"
          @click="emit('clear')"
        >
          Limpiar filtros
        </VBtn>
      </div>
      <slot name="actions" />
    </div>
  </section>
</template>

<script setup lang="ts">
export interface EmptyResultsSuggestion {
  /** Stable id, echoed back by `remove`. */
  key: string
  /** The filter as its chip says it ("Desde 2010"). */
  label: string
  /** Results without this filter: a number when counted, undefined/null while unknown. */
  count?: number | null
}

const props = withDefaults(
  defineProps<{
    /** What did not match, in one line ("Ningún aviso con estos filtros"). */
    title: string
    /** Which engraving: `public/img/grabados/vacio-<art>.webp`. */
    art?: 'autos' | 'motos' | 'computadoras' | 'casa' | 'busqueda'
    /** Filters in place that can be taken out one at a time. */
    suggestions?: EmptyResultsSuggestion[]
    /** Offer "Limpiar filtros" (emits `clear`). */
    clearable?: boolean
    /** Singular and plural noun for the counts ("aviso" / "avisos"). */
    noun?: string
    nounPlural?: string
    /**
     * Grabado arriba y todo centrado a cualquier ancho, como en el teléfono: para una columna
     * angosta (la lista lateral de /descuentos-con-tarjeta-uruguay), donde 176 px de grabado al
     * lado dejaban al texto sin lugar.
     */
    stacked?: boolean
  }>(),
  {
    art: 'busqueda',
    suggestions: () => [],
    clearable: false,
    noun: 'resultado',
    nounPlural: 'resultados',
    stacked: false,
  }
)
const emit = defineEmits<{ remove: [key: string]; clear: [] }>()

const titleId = useId()

/** Known zeros out, then the one that brings back the most first; unknown counts keep their order. */
const offered = computed(() => {
  const list = props.suggestions.filter(item => item.count !== 0)
  if (!list.some(item => typeof item.count === 'number')) return list
  return [...list].sort((a, b) => (b.count ?? -1) - (a.count ?? -1))
})

function countText(count: number): string {
  return `${count.toLocaleString('es-UY')} ${count === 1 ? props.noun : props.nounPlural}`
}
</script>

<style scoped>
.empty-results {
  display: grid;
  grid-template-columns: 176px minmax(0, 1fr);
  align-items: center;
  gap: 24px;
  padding: 24px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
}

.empty-results__art {
  aspect-ratio: 320 / 270;
  width: 100%;
  background-color: var(--engraving-ink, rgb(var(--v-theme-link)));
  -webkit-mask: var(--empty-art) center / contain no-repeat;
  mask: var(--empty-art) center / contain no-repeat;
  opacity: 0.8;
}
.v-theme--dark .empty-results__art {
  opacity: 0.55;
}

.empty-results__body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.empty-results__title {
  margin: 0;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.3;
  text-wrap: balance;
}

.empty-results__text {
  margin: 0;
  max-width: 60ch;
  font-size: var(--cu-font-secondary);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  text-wrap: pretty;
}

.empty-results__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.empty-results__actions :deep(.v-btn) {
  /* Sentence case, like the directory's toolbar. */
  text-transform: none;
  letter-spacing: 0;
}

.empty-results__count {
  margin-left: 8px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  opacity: 0.8;
}

.empty-results--stacked {
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: 16px;
  padding: 24px 16px;
  text-align: center;
}
.empty-results--stacked .empty-results__art {
  width: 144px;
}
.empty-results--stacked .empty-results__body {
  align-items: center;
}
.empty-results--stacked .empty-results__actions {
  justify-content: center;
}

@media (max-width: 599.98px) {
  .empty-results {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: 16px;
    padding: 24px 16px;
    text-align: center;
  }
  .empty-results__art {
    width: 144px;
  }
  .empty-results__body {
    align-items: center;
  }
  .empty-results__actions {
    justify-content: center;
  }
}
</style>
