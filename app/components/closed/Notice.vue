<!--
  Arriba de la ficha de un aviso que ya no se ofrece: qué pasó, cuándo, cuántos días estuvo publicado y
  a dónde seguir. No necesita `useClosedMode`: la ficha es la de siempre, con la copia del aviso.

    <ClosedNotice v-if="computer.closed" :closed="computer.closed" rubro="computadoras" page="computadoras" />
-->
<template>
  <VAlert
    type="info"
    variant="tonal"
    icon="mdi-archive-clock-outline"
    class="closed-notice"
    data-testid="closed-notice"
  >
    <p class="closed-notice__state">
      <strong data-testid="closed-notice-state">{{
        closedStateLabel({ state: closed.state, rubro })
      }}</strong>
    </p>
    <p v-if="took" data-testid="closed-notice-took">{{ took }}</p>
    <p v-if="day">
      <span>{{ closedSinceLabel(closed) }}</span> <span translate="no">{{ day }}</span>
    </p>
    <p class="closed-notice__links">
      <NuxtLink :to="localePath(target.live)" class="cu-link">{{ target.liveLabel }}</NuxtLink>
      <NuxtLink :to="localePath(target.path)" class="cu-link">{{ target.title }}</NuxtLink>
    </p>
  </VAlert>
</template>

<script setup lang="ts">
import {
  closedDay,
  closedSinceLabel,
  closedStateLabel,
  type ClosedRubro,
} from '~/utils/closedListings'
import { closedPage, type ClosedPageKey } from '~/utils/closedPages'
import { closedTookLabel, type ClosedInfo } from '~/utils/closedScope'

const props = defineProps<{ closed: ClosedInfo; rubro: ClosedRubro; page: ClosedPageKey }>()
const localePath = useLocalePath()
const { locale } = useI18n()
const target = computed(() => closedPage(props.page))
const day = computed(() => closedDay(props.closed.since, locale.value))
const took = computed(() => closedTookLabel(props.closed, props.rubro))
</script>

<style scoped>
.closed-notice p {
  margin: 0;
}
.closed-notice__state {
  font-size: var(--cu-font-body);
}
.closed-notice__links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding-top: var(--cu-space-2);
}
</style>
