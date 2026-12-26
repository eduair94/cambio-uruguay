<!--
  Qué pasó con un aviso que ya no se ofrece, cuándo y cuántos días estuvo publicado. Va en la tarjeta
  de cualquier directorio, debajo de la foto; en un aviso publicado no dibuja nada.
-->
<template>
  <div v-if="closed && mode" class="closed-mark" data-testid="closed-mark">
    <p class="closed-mark__line">
      <span
        class="cu-listing-card__tag"
        :class="
          closed.state === 'sold' ? 'cu-listing-card__tag--drop' : 'cu-listing-card__tag--plain'
        "
        data-testid="closed-state"
        >{{ closedStateLabel({ state: closed.state, rubro: mode.rubro }) }}</span
      >
      <span v-if="day" class="closed-mark__day" translate="no">{{ day }}</span>
    </p>
    <p v-if="took" class="closed-mark__took" data-testid="closed-took">{{ took }}</p>
  </div>
</template>

<script setup lang="ts">
import { closedDay, closedStateLabel } from '~/utils/closedListings'
import { closedTookLabel, type ClosedInfo } from '~/utils/closedScope'

const props = defineProps<{ closed?: ClosedInfo | null }>()
const mode = useClosed()
const { locale } = useI18n()
const day = computed(() => (props.closed ? closedDay(props.closed.since, locale.value) : ''))
const took = computed(() =>
  props.closed && mode ? closedTookLabel(props.closed, mode.rubro) : ''
)
</script>

<style scoped>
.closed-mark {
  display: grid;
  gap: var(--cu-space-1);
  margin-bottom: var(--cu-space-1);
}
.closed-mark p {
  margin: 0;
}
.closed-mark__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.closed-mark__day {
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.closed-mark__took {
  font-size: var(--cu-font-meta);
  font-weight: 600;
}
</style>
