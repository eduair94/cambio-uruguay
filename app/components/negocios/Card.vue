<!--
  Un negocio, en el orden en que se decide: cómo es (la foto que subió a Google Maps), quién es, cómo lo puntúan,
  dónde queda, qué cobra y qué dicen de él; al pie, contactarlo o ir. El sitio no lo visitó ni lo recomienda, y la
  página lo dice.

  Con `quick-view`, tocar la tarjeta abre la vista rápida, como en los avisos. `bare`: sin marco, foto ni nombre,
  para el panel del mapa, que ya pone el nombre. Con `cu-listing-card` toma la forma de assets/css/listing-cards.css.
-->
<template>
  <component
    :is="bare ? 'div' : 'article'"
    :class="bare ? 'ng-card' : ['ng-card cu-listing-card', { 'ng-card--plain': !entry.photo }]"
    :data-negocio="entry.id"
    data-testid="negocio-card"
  >
    <DirectoryCardPhoto
      v-if="!bare"
      :to="path"
      :title="entry.name"
      :quick-view="quickView"
      class="cu-listing-card__photo ng-card__photo"
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage
        :src="entry.photo ? negocioPhotoPath(rubro, entry.id) : null"
        :alt="`Foto de ${entry.name} en Google Maps`"
        :icon="rubro.icon"
        :eager="eager"
      />
    </DirectoryCardPhoto>
    <div class="ng-card__body" :class="{ 'cu-listing-card__body': !bare }">
      <h3 v-if="!bare" class="cu-listing-card__title ng-card__name" translate="no">
        <DirectoryQuickLink
          :to="path"
          :quick-view="quickView"
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ entry.name }}</DirectoryQuickLink
        >
      </h3>
      <DirectoryGoogleRating
        v-if="entry.rating"
        mark
        :google="{ rating: entry.rating, count: entry.reviews ?? 0 }"
      />
      <p v-else class="text-medium-emphasis">Sin opiniones en Google Maps</p>
      <p class="ng-card__line text-medium-emphasis">
        <VIcon size="18" aria-hidden="true">mdi-map-marker-outline</VIcon>
        <span>
          <span v-if="entry.address" class="ng-card__street" translate="no">{{
            entry.address
          }}</span>
          <span translate="no">{{ entry.place }}</span>
          <strong v-if="km !== null" class="ng-card__km"> · {{ distanceLabel(km * 1000) }}</strong>
        </span>
      </p>
      <p v-if="entry.official" class="ng-card__line ng-card__official">
        <VIcon size="18" aria-hidden="true">mdi-certificate-outline</VIcon>
        <span>
          Service oficial de
          <span translate="no">{{ officialNames }}</span
          ><template v-if="officialMore"> y {{ officialMore }} más</template>
        </span>
      </p>
      <p v-if="entry.closed" class="ng-card__line ng-card__bad">
        <VIcon size="18" aria-hidden="true">mdi-alert-outline</VIcon>
        <span>Google Maps lo marca como cerrado por ahora</span>
      </p>

      <ul
        v-if="entry.whatsapp || opens.length"
        class="ng-card__said cu-list-reset"
        aria-label="Contacto y horario"
      >
        <li v-if="entry.whatsapp" class="ng-card__line ng-card__whatsapp">
          <VIcon size="18" aria-hidden="true">mdi-whatsapp</VIcon>
          <span>Tiene WhatsApp</span>
        </li>
        <li v-for="key in opens" :key="key" class="ng-card__line">
          <VIcon size="18" aria-hidden="true">mdi-clock-outline</VIcon>
          <span>{{ NEGOCIO_OPENINGS[key] }}</span>
        </li>
      </ul>

      <ul
        v-if="entry.prices"
        class="ng-card__prices cu-list-reset"
        aria-label="Precios que publica"
      >
        <li v-for="(price, index) in entry.prices" :key="index">
          <span>{{ negocioServiceLabel(rubro, price.service) }}</span>
          <span class="ng-card__amount">
            <span v-if="price.kind === 'desde'">desde </span>
            <strong>{{ negocioAmount(price) }}</strong>
            <span v-if="NEGOCIO_PRICE_KINDS[price.kind]" class="ng-card__kind">{{
              NEGOCIO_PRICE_KINDS[price.kind]
            }}</span>
          </span>
        </li>
      </ul>
      <p v-if="entry.level" class="ng-card__line">
        <VIcon size="18" aria-hidden="true">mdi-tag-outline</VIcon>
        <span>
          <strong v-if="entry.level.level === 'bajo'">Cobra menos que la mayoría</strong>
          <strong v-else>Cobra más que la mayoría</strong>
          <span v-for="label in entry.level.of" :key="label" class="ng-card__of">{{ label }}</span>
        </span>
      </p>

      <ul v-if="entry.praise" class="ng-card__said cu-list-reset" aria-label="Destacan">
        <li v-for="key in entry.praise" :key="key" class="ng-card__line">
          <VIcon size="18" color="success" aria-hidden="true">mdi-check</VIcon>
          <span>{{ OPINION_TOPICS[key]?.good }}</span>
        </li>
      </ul>
      <ul v-if="entry.complaints" class="ng-card__said cu-list-reset" aria-label="Se quejan">
        <li v-for="key in entry.complaints" :key="key" class="ng-card__line ng-card__bad">
          <VIcon size="18" aria-hidden="true">mdi-alert-outline</VIcon>
          <span>{{ OPINION_TOPICS[key]?.bad }}</span>
        </li>
      </ul>

      <ul
        v-if="services.length"
        :id="tagsId"
        class="ng-card__tags cu-list-reset"
        aria-label="Servicios"
      >
        <li
          v-for="key in services"
          :key="key"
          class="cu-listing-card__pill cu-listing-card__pill--plain"
        >
          {{ negocioServiceLabel(rubro, key) }}
        </li>
        <li v-if="hidden" class="ng-card__more">
          <VBtn
            size="small"
            variant="tonal"
            :aria-expanded="expanded"
            :aria-controls="tagsId"
            :aria-label="expanded ? 'Ver menos servicios' : `Ver ${hidden} servicios más`"
            :append-icon="expanded ? 'mdi-chevron-up' : 'mdi-chevron-down'"
            data-testid="negocio-servicios"
            @click="expanded = !expanded"
          >
            <span v-if="expanded">Ver menos</span>
            <span v-else>{{ hidden }} más</span>
          </VBtn>
        </li>
      </ul>

      <div class="ng-card__foot">
        <!-- En el mapa la tarjeta se reusa al elegir otro punto: sin la clave quedaría el popup del anterior. -->
        <NegociosContactButton :key="entry.placeId" :rubro="rubro" :entry="entry" variant="flat" />
        <!-- «Cómo llegar» se partía en dos renglones al lado de «Contactar» a 360 px. -->
        <VBtn
          variant="outlined"
          prepend-icon="mdi-directions"
          :href="negocioMapsUrl(entry)"
          target="_blank"
          rel="noopener nofollow"
          :aria-label="`Cómo ir a ${entry.name}`"
          >Cómo ir</VBtn
        >
        <VBtn
          v-if="bare"
          variant="outlined"
          :to="path"
          :aria-label="`Ver la ficha de ${entry.name}`"
          >Ver ficha</VBtn
        >
      </div>
    </div>
  </component>
</template>

<script setup lang="ts">
import { distanceLabel } from '~/utils/bankosNearby'
import {
  NEGOCIO_OPENINGS,
  NEGOCIO_PRICE_KINDS,
  type NegocioCard,
  negocioAmount,
  negocioMapsUrl,
  negocioPath,
  negocioPhotoPath,
} from '~/utils/negocios'
import { negocioOpens } from '~/utils/negociosQuickView'
import { OPINION_TOPICS } from '~/utils/negocioQuality'
import { type NegocioRubro, negocioServiceLabel } from '~/utils/negociosRubros'

const props = withDefaults(
  defineProps<{
    rubro: NegocioRubro
    entry: NegocioCard
    /** A cuántos kilómetros queda del punto que se está mirando. */
    km?: number | null
    bare?: boolean
    /** Está en la primera pantalla: su foto no espera a que se baje. */
    eager?: boolean
    quickView?: boolean
  }>(),
  { km: null, bare: false, eager: false, quickView: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()
const localePath = useLocalePath()
const path = computed(() => localePath(negocioPath(props.rubro, props.entry.id)))
const opens = computed(() => negocioOpens(props.entry))

/** Un taller puede serlo de doce marcas: las demás están en su página. */
const BRANDS_SHOWN = 4
const officialNames = computed(() =>
  (props.entry.official ?? [])
    .slice(0, BRANDS_SHOWN)
    .map(({ name }) => name)
    .join(', ')
)
const officialMore = computed(() => Math.max(0, (props.entry.official?.length ?? 0) - BRANDS_SHOWN))

/** Los que se ven sin tocar nada. Uno solo de más no se esconde: el botón ocuparía lo mismo. */
const SHOWN = 4
const tagsId = useId()
const expanded = ref(false)
const all = computed(() => props.entry.services ?? [])
const hidden = computed(() => (all.value.length > SHOWN + 1 ? all.value.length - SHOWN : 0))
const services = computed(() =>
  hidden.value && !expanded.value ? all.value.slice(0, SHOWN) : all.value
)
// La del mapa se reusa: otro negocio empieza cerrado.
watch(
  () => props.entry.id,
  () => {
    expanded.value = false
  }
)
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.ng-card) :where(p, h3) {
    margin: 0;
  }
}
.ng-card {
  min-width: 0;
  font-size: 0.875rem;
  line-height: 1.45;
}
.ng-card__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.ng-card__name {
  font-weight: 700;
}
.ng-card__line {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  min-width: 0;
  overflow-wrap: anywhere;
}
.ng-card__line > .v-icon {
  margin-top: 1px;
}
.ng-card__street {
  display: block;
  color: rgb(var(--v-theme-on-surface));
}
.ng-card__km {
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface));
}
.ng-card__whatsapp {
  font-weight: 600;
  color: var(--cu-success-ink);
}
.ng-card__official {
  font-weight: 600;
  color: var(--cu-primary-ink);
}
.ng-card__bad {
  color: var(--cu-warning-ink);
}
.ng-card__prices {
  display: grid;
  gap: 4px;
  padding-block: var(--cu-space-2);
  border-block: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.ng-card__prices > li {
  display: flex;
  gap: 2px 12px;
  align-items: baseline;
  justify-content: space-between;
}
.ng-card__amount {
  text-align: end;
}
.ng-card__amount strong {
  font-size: 1rem;
  white-space: nowrap;
}
.ng-card__kind {
  display: block;
  font-size: 0.75rem;
}
.ng-card__of {
  display: block;
}
.ng-card__said {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
}
.ng-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.ng-card__more {
  /* Sobre el enlace que cubre la tarjeta. */
  position: relative;
  z-index: 1;
}
.ng-card__foot {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.25rem), 1fr));
  gap: var(--cu-space-2);
  margin-top: auto;
  padding-top: var(--cu-space-2);
}
/* `:deep`: «Contactar» viene de otro componente, con más de una raíz. */
.ng-card__foot > :deep(.v-btn) {
  min-height: 44px;
  padding-inline: 12px;
}
/* Sin foto, en una columna, el marco vacío sólo empuja lo que se lee; en una fila de varias, empareja las
   tarjetas, salvo que ninguna tenga. */
@media (max-width: 599px) {
  .ng-card--plain {
    grid-template-columns: minmax(0, 1fr);
  }
  .ng-card--plain :deep(.ng-card__photo) {
    display: none;
  }
}
:is(.cu-listing-grid, .map-rail__grid):not(:has(.ng-card:not(.ng-card--plain)))
  .ng-card--plain
  :deep(.ng-card__photo) {
  display: none;
}
</style>
