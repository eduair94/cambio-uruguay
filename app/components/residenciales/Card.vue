<script setup lang="ts">
/**
 * Un residencial: qué dice de él la lista oficial más avanzada que lo nombra, dónde queda, su puntaje en
 * Google Maps y sus teléfonos. El sitio no lo visitó ni lo recomienda, y la página lo dice; por eso la
 * tarjeta nombra la lista y su fecha en vez de calificar.
 *
 * `bare`: sin marco ni nombre, para el panel del mapa, que ya los pone.
 */
import { distanceLabel } from '~/utils/bankosNearby'
import { telHref } from '~/utils/branches'
import {
  type ResidencialEntry,
  type ResidencialesEditions,
  residencialMapsUrl,
  residencialPath,
  residencialPhone,
  residencialPlace,
  residencialRated,
  residencialStatusLabel,
} from '~/utils/residenciales'

const props = withDefaults(
  defineProps<{
    entry: ResidencialEntry
    editions: ResidencialesEditions
    /** A cuántos kilómetros queda del punto que se está mirando. */
    km?: number | null
    bare?: boolean
  }>(),
  { km: null, bare: false }
)
const NuxtLink = resolveComponent('NuxtLink')
const localePath = useLocalePath()
const licensed = computed(() => props.entry.status === 'habilitado')
const path = computed(() => residencialPath(props.entry))
const rated = computed(() => residencialRated(props.entry))
</script>

<template>
  <component
    :is="bare ? 'div' : 'article'"
    class="rs-card"
    :class="{ 'rs-card--boxed cu-surface': !bare }"
    data-testid="residencial-card"
  >
    <div class="rs-card__head">
      <div class="rs-card__intro">
        <VChip
          size="small"
          variant="tonal"
          class="rs-card__status"
          :color="licensed ? 'primary' : undefined"
          :prepend-icon="licensed ? 'mdi-check-circle-outline' : 'mdi-file-document-outline'"
        >
          {{ residencialStatusLabel(entry) }}
        </VChip>
        <h3 v-if="!bare" class="rs-card__name" translate="no">
          <NuxtLink v-if="path" :to="localePath(path)">{{ entry.name }}</NuxtLink>
          <template v-else>{{ entry.name }}</template>
        </h3>
        <p class="rs-card__muted">
          <span translate="no">{{ residencialPlace(entry) }}</span>
          <strong v-if="km !== null" class="rs-card__km"> · {{ distanceLabel(km * 1000) }}</strong>
        </p>
      </div>
      <!-- El nombre ya es el enlace para el teclado y el lector: la foto sólo suma el toque. -->
      <component
        :is="path ? NuxtLink : 'span'"
        v-if="entry.photos[0]"
        :to="path ? localePath(path) : undefined"
        :tabindex="path ? -1 : undefined"
        class="rs-card__photo"
        data-testid="residencial-card-photo"
      >
        <DirectoryCardImage
          :src="entry.photos[0]"
          :alt="`Foto de ${entry.name}, de su sitio web`"
          icon="mdi-home-heart"
        />
      </component>
    </div>
    <p v-if="rated"><ResidencialesGoogleRating :google="rated" /></p>
    <p v-if="entry.address" translate="no">{{ entry.address }}</p>
    <p v-else class="rs-card__muted">Las listas no dicen la calle</p>
    <ResidencialesStatusText class="rs-card__muted" :entry="entry" :editions="editions" />
    <p v-if="entry.google?.closed" class="rs-card__closed">
      <VIcon size="18" aria-hidden="true">mdi-alert-outline</VIcon>
      Google Maps lo marca como cerrado definitivamente
    </p>
    <div class="rs-card__actions">
      <a
        v-for="phone in entry.phones"
        :key="phone"
        :href="telHref(phone) ?? undefined"
        class="rs-card__link"
        translate="no"
      >
        <VIcon size="18" aria-hidden="true">mdi-phone-outline</VIcon>
        {{ residencialPhone(phone) }}
      </a>
      <NuxtLink v-if="path" :to="localePath(path)" class="rs-card__link">
        <VIcon size="18" aria-hidden="true">mdi-information-outline</VIcon> Ver ficha
        <span class="d-sr-only">{{ `de ${entry.name}` }}</span>
      </NuxtLink>
      <a
        v-else-if="entry.address"
        :href="residencialMapsUrl(entry)"
        target="_blank"
        rel="noopener nofollow"
        class="rs-card__link"
      >
        <VIcon size="18" aria-hidden="true">mdi-map-marker-outline</VIcon> Ver en Google Maps
      </a>
    </div>
  </component>
</template>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.rs-card) :where(p, h3) {
    margin: 0;
  }
}
.rs-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: 0.875rem;
}
.rs-card--boxed {
  height: 100%;
  padding: 16px;
}
.rs-card__head {
  display: flex;
  gap: 12px;
  justify-content: space-between;
}
.rs-card__intro {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
}
.rs-card__photo {
  width: 88px;
  height: 88px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
/* En el teléfono la foto manda: arriba y a todo el ancho, como en los demás directorios. El panel del
   mapa (`bare`) la deja chica, igual que el de alquileres: tapaba el mapa y empujaba los teléfonos. */
@media (max-width: 599.98px) {
  .rs-card--boxed {
    overflow: hidden;
  }
  .rs-card--boxed .rs-card__head {
    flex-direction: column-reverse;
  }
  .rs-card--boxed .rs-card__photo {
    width: auto;
    height: auto;
    aspect-ratio: 4 / 3;
    margin: -16px -16px 0;
    border-radius: 0;
  }
}
.rs-card__status {
  align-self: flex-start;
  margin-bottom: 4px;
}
.rs-card__name {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.rs-card__name a {
  color: inherit;
}
.rs-card__muted {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rs-card__km {
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface));
}
.rs-card__closed {
  color: var(--cu-warning-ink);
  font-weight: 600;
}
.rs-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 24px;
  margin-top: auto;
}
.rs-card__link {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.rs-card :is(a):focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
