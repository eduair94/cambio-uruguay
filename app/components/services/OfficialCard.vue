<!--
  Un taller en la página de una marca: la foto que subió a Google Maps, quién es, dónde queda y qué hace ahí la marca;
  al pie, llamar o ir. Los teléfonos son los que publica la marca. Si ya tiene ficha en el directorio de talleres, el
  nombre la abre.
-->
<template>
  <article
    :id="`taller-${card.id}`"
    class="os-card cu-listing-card"
    :class="{ 'os-card--plain': !photo }"
    data-testid="official-service"
  >
    <DirectoryCardPhoto
      v-if="photo"
      :to="path"
      :title="card.name"
      class="cu-listing-card__photo os-card__photo"
    >
      <DirectoryCardImage
        :src="photo"
        :alt="`Foto de ${card.name} en Google Maps`"
        icon="mdi-car-wrench"
        :eager="eager"
      />
    </DirectoryCardPhoto>
    <div class="os-card__body cu-listing-card__body">
      <h3 class="cu-listing-card__title os-card__name" translate="no">
        <NuxtLink v-if="path" :to="path" class="cu-stretched-link">{{ card.name }}</NuxtLink>
        <template v-else>{{ card.name }}</template>
      </h3>
      <DirectoryGoogleRating
        v-if="card.listing?.rating"
        mark
        :google="{ rating: card.listing.rating, count: card.listing.reviews }"
      />
      <p class="os-card__line text-medium-emphasis">
        <VIcon size="18" aria-hidden="true">mdi-map-marker-outline</VIcon>
        <span>
          <span v-if="card.address" class="os-card__street" translate="no">{{ card.address }}</span>
          <span v-else class="os-card__street">La marca no dice la calle</span>
          <span translate="no">{{ officialPlace(card) }}</span>
        </span>
      </p>
      <p v-if="card.work" class="os-card__line">
        <VIcon size="18" aria-hidden="true">{{
          card.work === 'chapa' ? 'mdi-spray' : 'mdi-wrench-outline'
        }}</VIcon>
        <span>{{ OFFICIAL_WORKS[card.work] }}</span>
      </p>
      <p v-if="card.listing?.closed" class="os-card__line os-card__bad">
        <VIcon size="18" aria-hidden="true">mdi-alert-outline</VIcon>
        <span>Google Maps lo marca como cerrado por ahora</span>
      </p>
      <p v-if="card.also.length" class="text-medium-emphasis">
        También de
        <span translate="no">{{ card.also.map(brand => brand.name).join(', ') }}</span>
      </p>
      <p class="os-card__seen text-medium-emphasis">
        <a
          :href="card.url"
          target="_blank"
          rel="noopener nofollow"
          :aria-label="`La marca lo nombra: ${card.name}`"
          >La marca lo nombra</a
        >
        · <time :datetime="card.seenAt">{{ seen }}</time>
      </p>

      <div class="os-card__foot">
        <VBtn
          v-for="(phone, index) in card.phones.slice(0, 2)"
          :key="phone"
          :variant="index ? 'outlined' : 'flat'"
          :color="index ? undefined : 'primary'"
          prepend-icon="mdi-phone"
          :href="officialPhoneHref(phone)"
          :aria-label="`Llamar a ${card.name}: ${phone}`"
          translate="no"
          @click="track('official_service_contact', { kind: 'phone' })"
          >{{ phone }}</VBtn
        >
        <VBtn
          v-if="maps"
          variant="outlined"
          prepend-icon="mdi-directions"
          :href="maps"
          target="_blank"
          rel="noopener nofollow"
          :aria-label="`Cómo ir a ${card.name}`"
          @click="track('official_service_contact', { kind: 'maps' })"
          >Cómo ir</VBtn
        >
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { negocioPath, negocioPhotoPath } from '~/utils/negocios'
import {
  OFFICIAL_WORKS,
  type OfficialCard,
  WORKSHOPS_RUBRO,
  officialMapsUrl,
  officialPhoneHref,
  officialPlace,
} from '~/utils/officialServices'

const props = defineProps<{
  card: OfficialCard
  /** Está en la primera pantalla: su foto no espera a que se baje. */
  eager?: boolean
}>()
const WORKSHOPS = { key: WORKSHOPS_RUBRO }
const localePath = useLocalePath()
const track = useTrack()
const path = computed(() =>
  props.card.listing ? localePath(negocioPath(WORKSHOPS, props.card.listing.slug)) : null
)
const photo = computed(() =>
  props.card.listing?.photo ? negocioPhotoPath(WORKSHOPS, props.card.listing.slug) : null
)
const maps = computed(() => officialMapsUrl(props.card))
/** `31/12/2026`: entra en el renglón. La fecha entera está en las fuentes de la página. */
const seen = computed(() => props.card.seenAt.slice(0, 10).split('-').reverse().join('/'))
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.os-card) :where(p, h3) {
    margin: 0;
  }
}
.os-card {
  min-width: 0;
  font-size: 0.875rem;
  line-height: 1.45;
  /* Al llegar desde el mapa, la barra del sitio no la tapa. */
  scroll-margin-top: 84px;
}
.os-card:target {
  border-color: rgb(var(--v-theme-primary));
}
.os-card__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.os-card__name {
  font-weight: 700;
}
.os-card__line {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  min-width: 0;
  overflow-wrap: anywhere;
}
.os-card__line > .v-icon {
  margin-top: 1px;
}
.os-card__street {
  display: block;
  color: rgb(var(--v-theme-on-surface));
}
.os-card__bad {
  color: var(--cu-warning-ink);
}
/* Sobre el enlace que cubre la tarjeta. */
.os-card__seen > a,
.os-card__foot {
  position: relative;
  z-index: 1;
}
.os-card__seen > a {
  color: rgb(var(--v-theme-link));
}
.os-card__foot {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cu-space-2);
  margin-top: auto;
  padding-top: var(--cu-space-2);
}
.os-card__foot > .v-btn {
  min-height: 44px;
  padding-inline: 8px;
}
.os-card__foot > :last-child:nth-child(odd) {
  grid-column: 1 / -1;
}
.os-card--plain {
  grid-template-columns: minmax(0, 1fr);
}
</style>
