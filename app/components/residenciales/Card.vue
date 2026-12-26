<script setup lang="ts">
/**
 * Un residencial: qué dice de él la lista oficial más avanzada que lo nombra, dónde queda y sus
 * teléfonos. El sitio no lo visitó ni lo recomienda, y la página lo dice; por eso la tarjeta nombra la
 * lista y su fecha en vez de calificar.
 */
import { telHref } from '~/utils/branches'
import {
  RESIDENCIAL_STATUSES,
  type ResidencialEntry,
  type ResidencialesEditions,
  residencialMapsUrl,
  residencialMonth,
  residencialPhone,
  residencialPlace,
} from '~/utils/residenciales'

const props = defineProps<{ entry: ResidencialEntry; editions: ResidencialesEditions }>()
const status = computed(
  () => RESIDENCIAL_STATUSES.find(item => item.id === props.entry.status)!.label
)
const licensed = computed(() => props.entry.status === 'habilitado')
const currentList = computed(() => residencialMonth(props.editions.licensed))
</script>

<template>
  <article class="rs-card cu-surface" data-testid="residencial-card">
    <VChip
      size="small"
      variant="tonal"
      class="rs-card__status"
      :color="licensed ? 'primary' : undefined"
      :prepend-icon="licensed ? 'mdi-check-circle-outline' : 'mdi-file-document-outline'"
    >
      {{ status }}
    </VChip>
    <h3 class="rs-card__name" translate="no">{{ entry.name }}</h3>
    <p class="rs-card__muted" translate="no">{{ residencialPlace(entry) }}</p>
    <p v-if="entry.address" translate="no">{{ entry.address }}</p>
    <p v-else class="rs-card__muted">Las listas no dicen la calle</p>
    <p class="rs-card__muted">
      <template v-if="entry.status === 'habilitado'">
        <template v-if="entry.places">
          <strong class="rs-card__places">{{ entry.places }}</strong> plazas habilitadas.
        </template>
        En la lista de <span>{{ currentList }}</span>
      </template>
      <template v-else-if="entry.status === 'estuvo-habilitado'">
        Figuraba en la lista de habilitados de
        <span>{{ residencialMonth(entry.lastLicensed!) }}</span> y no está en la de
        <span>{{ currentList }}</span
        >.
        <template v-if="entry.socialCertificate">Tiene el certificado social del MIDES.</template>
      </template>
      <template v-else-if="entry.status === 'certificado-social'">
        Pasó la segunda de tres etapas. No está en la lista de habilitados de
        <span>{{ currentList }}</span>
      </template>
      <template v-else>
        Certificado de registro de <span>{{ entry.registeredIn }}</span
        >, la primera de tres etapas. Puede haber cerrado
      </template>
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
      <a
        v-if="entry.address"
        :href="residencialMapsUrl(entry)"
        target="_blank"
        rel="noopener nofollow"
        class="rs-card__link"
      >
        <VIcon size="18" aria-hidden="true">mdi-map-marker-outline</VIcon> Ver en Google Maps
      </a>
    </div>
  </article>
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
  height: 100%;
  min-width: 0;
  padding: 16px;
  font-size: 0.875rem;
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
.rs-card__muted {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rs-card__places {
  color: rgb(var(--v-theme-on-surface));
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
.rs-card__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
