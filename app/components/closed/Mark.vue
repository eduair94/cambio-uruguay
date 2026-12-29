<!--
  Qué pasó con un aviso que ya no se ofrece, cuándo y cuántos días estuvo publicado. Va en la tarjeta
  de cualquier directorio, debajo de la foto; en un aviso publicado no dibuja nada. Fuera de las páginas
  de lo vendido (lo más visto) el rubro se lo dice quien la usa. Son `span`: va también adentro de un enlace.
-->
<template>
  <span v-if="closed && kind" class="closed-mark" data-testid="closed-mark">
    <span class="closed-mark__line">
      <span
        class="cu-listing-card__tag"
        :class="
          closed.state === 'sold' ? 'cu-listing-card__tag--drop' : 'cu-listing-card__tag--plain'
        "
        data-testid="closed-state"
        >{{ closedStateLabel({ state: closed.state, rubro: kind }) }}</span
      >
      <span v-if="day" class="closed-mark__day" translate="no">{{ day }}</span>
    </span>
    <span v-if="took" class="closed-mark__took" data-testid="closed-took">{{ took }}</span>
  </span>
</template>

<script setup lang="ts">
import { closedDay, closedStateLabel, type ClosedRubro } from '~/utils/closedListings'
import { closedTookLabel, type ClosedInfo } from '~/utils/closedScope'

const props = defineProps<{ closed?: ClosedInfo | null; rubro?: ClosedRubro }>()
const mode = useClosed()
const kind = computed(() => props.rubro ?? mode?.rubro)
const { locale } = useI18n()
const day = computed(() => (props.closed ? closedDay(props.closed.since, locale.value) : ''))
const took = computed(() =>
  props.closed && kind.value ? closedTookLabel(props.closed, kind.value) : ''
)
</script>

<style scoped>
.closed-mark {
  display: grid;
  gap: var(--cu-space-1);
  margin-bottom: var(--cu-space-1);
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
