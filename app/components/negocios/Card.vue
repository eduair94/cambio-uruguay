<script setup lang="ts">
/**
 * Un negocio: dónde queda, su puntaje en Google Maps, cuándo abre y lo que dice ofrecer. El sitio no lo
 * visitó ni lo recomienda, y la página lo dice.
 *
 * `bare`: sin marco ni nombre, para el panel del mapa, que ya los pone.
 */
import { distanceLabel } from '~/utils/bankosNearby'
import {
  NEGOCIO_OPENINGS,
  NEGOCIO_PRICE_KINDS,
  type NegocioCard,
  negocioAmount,
  negocioMapsUrl,
  negocioPath,
} from '~/utils/negocios'
import { OPINION_TOPICS } from '~/utils/negocioQuality'
import { type NegocioRubro, negocioServiceLabel } from '~/utils/negociosRubros'

const props = withDefaults(
  defineProps<{
    rubro: NegocioRubro
    entry: NegocioCard
    /** A cuántos kilómetros queda del punto que se está mirando. */
    km?: number | null
    bare?: boolean
  }>(),
  { km: null, bare: false }
)
const localePath = useLocalePath()
const path = computed(() => localePath(negocioPath(props.rubro, props.entry.id)))
/** El que no cierra nunca también abre los sábados: con decir lo primero alcanza. */
const opens = computed(() => {
  const keys = props.entry.opens ?? []
  return keys.includes('24-horas') ? ['24-horas'] : keys
})
</script>

<template>
  <component
    :is="bare ? 'div' : 'article'"
    class="ng-card"
    :class="{ 'ng-card--boxed cu-surface': !bare }"
    data-testid="negocio-card"
  >
    <h3 v-if="!bare" class="ng-card__name" translate="no">
      <NuxtLink :to="path">{{ entry.name }}</NuxtLink>
    </h3>
    <p class="text-medium-emphasis">
      <span translate="no">{{ entry.place }}</span>
      <strong v-if="km !== null" class="ng-card__km"> · {{ distanceLabel(km * 1000) }}</strong>
    </p>
    <DirectoryGoogleRating
      v-if="entry.rating"
      mark
      :google="{ rating: entry.rating, count: entry.reviews ?? 0 }"
    />
    <p v-if="entry.closed" class="ng-card__closed">
      <VIcon size="18" aria-hidden="true">mdi-alert-outline</VIcon>
      Google Maps lo marca como cerrado por ahora
    </p>
    <ul v-if="entry.prices" class="ng-card__prices cu-list-reset">
      <li v-for="(price, index) in entry.prices" :key="index">
        <span>{{ negocioServiceLabel(rubro, price.service) }}</span>
        <strong>
          <span v-if="price.kind === 'desde'">desde </span>
          <span>{{ negocioAmount(price) }}</span>
        </strong>
        <span v-if="NEGOCIO_PRICE_KINDS[price.kind]">{{ NEGOCIO_PRICE_KINDS[price.kind] }}</span>
      </li>
    </ul>
    <p v-if="entry.level" class="ng-card__said">
      <span class="text-medium-emphasis">
        <template v-if="entry.level.level === 'bajo'">Cobra menos que la mayoría:</template>
        <template v-else>Cobra más que la mayoría:</template>
      </span>
      <span v-for="label in entry.level.of" :key="label">{{ label }}</span>
    </p>
    <p v-if="entry.praise" class="ng-card__said">
      <span class="text-medium-emphasis">Destacan:</span>
      <span v-for="key in entry.praise" :key="key">{{ OPINION_TOPICS[key]?.good }}</span>
    </p>
    <p v-if="entry.complaints" class="ng-card__said">
      <span class="text-medium-emphasis">Se quejan:</span>
      <span v-for="key in entry.complaints" :key="key">{{ OPINION_TOPICS[key]?.bad }}</span>
    </p>
    <p v-if="entry.address" translate="no">{{ entry.address }}</p>
    <ul v-if="opens.length" class="ng-card__opens cu-list-reset" aria-label="Cuándo abre">
      <li v-for="key in opens" :key="key">
        <VIcon size="18" aria-hidden="true">mdi-clock-outline</VIcon>
        <span>{{ NEGOCIO_OPENINGS[key] }}</span>
      </li>
    </ul>
    <ul v-if="entry.services" class="ng-card__services cu-list-reset" aria-label="Servicios">
      <li v-for="key in entry.services" :key="key">
        <VChip size="small" variant="tonal">{{ negocioServiceLabel(rubro, key) }}</VChip>
      </li>
      <li v-if="entry.more" class="text-medium-emphasis">
        <span v-if="entry.more === 1">y uno más</span>
        <span v-else>y {{ entry.more }} más</span>
      </li>
    </ul>
    <div class="ng-card__actions">
      <!-- En el mapa la tarjeta se reusa al elegir otro punto: sin la clave quedaría el teléfono del anterior. -->
      <DirectoryGooglePhone
        :key="entry.placeId"
        label="Teléfono y horario"
        :endpoint="`/api/negocios/${rubro.key}/contacto/${encodeURIComponent(entry.placeId)}`"
      />
      <NuxtLink :to="path" class="ng-card__link">
        <VIcon size="18" aria-hidden="true">mdi-information-outline</VIcon> Ver ficha
        <span class="d-sr-only">{{ `de ${entry.name}` }}</span>
      </NuxtLink>
      <a
        :href="negocioMapsUrl(entry)"
        target="_blank"
        rel="noopener nofollow"
        class="ng-card__link"
      >
        <VIcon size="18" aria-hidden="true">mdi-map-marker-outline</VIcon> Cómo llegar
      </a>
    </div>
  </component>
</template>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.ng-card) :where(p, h3) {
    margin: 0;
  }
}
.ng-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: 0.875rem;
}
.ng-card--boxed {
  height: 100%;
  padding: 16px;
}
.ng-card__name {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.ng-card__name a {
  color: inherit;
}
.ng-card__km {
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface));
}
.ng-card__closed {
  color: var(--cu-warning-ink);
  font-weight: 600;
}
.ng-card__said {
  display: flex;
  flex-wrap: wrap;
  gap: 0 6px;
}
.ng-card__said > span:not(:first-child, :last-child)::after {
  content: ' ·';
}
.ng-card__prices {
  display: grid;
  gap: 4px;
}
.ng-card__prices > li {
  display: flex;
  flex-wrap: wrap;
  gap: 0 6px;
}
.ng-card__opens,
.ng-card__services {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;
}
.ng-card__opens > li {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}
.ng-card__services {
  gap: 6px;
  margin-top: 4px;
}
.ng-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 24px;
  align-items: center;
  margin-top: auto;
}
.ng-card__link {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.ng-card a:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
