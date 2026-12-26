<!--
  A pantalla completa en escritorio, la lista de lo que se ve en el mapa, al costado (slot `aside` de
  LocationsMap, desde `MAP_RAIL_MIN_WIDTH` de ventana). Pasar el cursor por una tarjeta avisa cuál es
  (`point`), para resaltar su punto; `pointed` marca la tarjeta del punto bajo el cursor.

    <MapResultsRail :title="…" :hint="…" :label="…" :items="railItems" :pointed="pinPointed"
      @point="cardPointed = $event">
      <template #item="{ item }"><LaTarjeta … /></template>
      <template #empty>…</template>
      <template #after>…</template>
    </MapResultsRail>
-->
<template>
  <div class="map-rail" :data-testid="testid">
    <header class="map-rail__head">
      <h3 aria-live="polite">{{ title }}</h3>
      <p>{{ hint }}</p>
    </header>
    <div ref="body" class="map-rail__body" tabindex="0" :aria-label="label">
      <p v-if="$slots.empty" class="map-rail__empty"><slot name="empty" /></p>
      <ul v-else class="map-rail__grid cu-list-reset">
        <li
          v-for="item in items"
          :key="item.id"
          :class="{ 'map-rail__item--pointed': pointed === item.id }"
          @mouseenter="emit('point', item.id)"
          @mouseleave="emit('point', null)"
          @focusin="emit('point', item.id)"
          @focusout="emit('point', null)"
        >
          <slot name="item" :item="item" />
        </li>
      </ul>
      <slot name="after" />
    </div>
  </div>
</template>

<script setup lang="ts" generic="Item extends { id: string }">
defineProps<{
  title: string
  hint: string
  /** Nombre de la lista para el lector de pantalla. */
  label: string
  items: readonly Item[]
  pointed: string | null
  testid: string
}>()
const emit = defineEmits<{ point: [id: string | null] }>()
const body = ref<HTMLElement | null>(null)
defineExpose({ toTop: () => body.value?.scrollTo({ top: 0 }) })
</script>

<style scoped>
.map-rail {
  display: flex;
  min-height: 0;
  height: 100%;
  flex-direction: column;
}
.map-rail__head {
  flex-shrink: 0;
  padding: 16px 16px 12px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.map-rail__head h3 {
  margin: 0;
  font-size: 1rem;
  line-height: 1.35;
}
.map-rail__head p {
  margin: 4px 0 0;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.map-rail__body {
  display: grid;
  flex: 1;
  align-content: start;
  gap: 16px;
  min-height: 0;
  padding: 16px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}
.map-rail__body:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
.map-rail__empty {
  margin: 24px 0;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.map-rail__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
  gap: 12px;
}
.map-rail__grid > li {
  /* Una grilla de una celda: la tarjeta llena la fila, y dos vecinas terminan a la misma altura. */
  display: grid;
  min-width: 0;
  border-radius: 12px;
}
/* El punto bajo el cursor en el mapa: su tarjeta se marca, para encontrarla en la lista. */
.map-rail__item--pointed {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary));
}
</style>
