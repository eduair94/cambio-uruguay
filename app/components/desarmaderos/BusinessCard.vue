<script setup lang="ts">
/**
 * Un desarmadero o casa de autopartes: qué es, dónde queda y cómo contactarlo. Todo sale de su ficha
 * en Google Maps; el sitio no visitó el local ni lo recomienda, y la página lo dice.
 */
import {
  type DesarmaderoEntry,
  desarmaderoCatalogPath,
  desarmaderoKindLabel,
  desarmaderoMapsUrl,
  desarmaderoPlace,
  desarmaderosDay,
} from '~/utils/desarmaderos'

const props = defineProps<{
  entry: DesarmaderoEntry
  /** Día de la lectura que la página ya dice; la tarjeta sólo nombra la suya si es otra. */
  readAt: string
}>()
const localePath = useLocalePath()
const catalog = computed(() => desarmaderoCatalogPath(props.entry))
</script>

<template>
  <article class="dz-card cu-surface" data-testid="desarmadero-card">
    <h3 class="dz-card__name">{{ entry.name }}</h3>
    <p class="dz-card__muted">
      {{ desarmaderoKindLabel(entry.kind) }} · {{ desarmaderoPlace(entry) }}
    </p>
    <p :class="{ 'dz-card__muted': !entry.address }">
      {{ entry.address ?? 'Google Maps no dice la calle' }}
    </p>
    <p>
      <template v-if="entry.rating">
        <VIcon size="16" class="dz-card__star" aria-hidden="true">mdi-star</VIcon>
        {{ entry.rating.value.toLocaleString('es-UY', { maximumFractionDigits: 1 }) }} ·
        {{ entry.rating.count.toLocaleString('es-UY') }}
        {{ entry.rating.count === 1 ? 'reseña' : 'reseñas' }} en Google
      </template>
      <span v-else class="dz-card__muted">Sin reseñas en Google</span>
      <span v-if="entry.lastSeen !== readAt" class="dz-card__muted">
        (leído el {{ desarmaderosDay(entry.lastSeen) }})
      </span>
    </p>
    <div class="dz-card__actions">
      <a
        :href="desarmaderoMapsUrl(entry)"
        target="_blank"
        rel="noopener nofollow"
        class="dz-card__link"
      >
        <VIcon size="18" aria-hidden="true">mdi-map-marker-outline</VIcon> Ver en Google Maps
      </a>
      <DirectoryGooglePhone
        :endpoint="`/api/desarmaderos/contacto/${encodeURIComponent(entry.placeId)}`"
      />
      <NuxtLink v-if="catalog" :to="localePath(catalog)" class="dz-card__link">
        <VIcon size="18" aria-hidden="true">mdi-car-wrench</VIcon> Ver sus piezas publicadas
      </NuxtLink>
    </div>
  </article>
</template>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.dz-card) :where(p, h3) {
    margin: 0;
  }
}
.dz-card {
  display: grid;
  gap: 4px;
  grid-template-rows: auto auto auto auto 1fr;
  min-width: 0;
  padding: 16px;
  font-size: 0.875rem;
}
.dz-card__name {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.dz-card__muted {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.dz-card__star {
  margin-top: -2px;
  color: rgb(var(--v-theme-secondary));
}
.dz-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 24px;
  align-content: end;
  align-items: center;
}
.dz-card__link {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.dz-card__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
