<template>
  <!--
    La misma ficha que autos, motos y computadoras: fila con foto en el celular, tarjeta con foto 3:2
    desde 600 px, y el título como enlace que cubre la tarjeta entera. Acá el enlace va al AVISO
    ORIGINAL (no hay ficha propia: la máquina se compra donde se publicó), en otra pestaña y con
    `nofollow`, como el directorio de equipar la casa.
  -->
  <article class="cc-card" :data-listing-id="listing.listingId">
    <!-- Sin vista rápida, el título ya es el enlace para el teclado: la foto no repite la parada.
         Con ella, la foto abre otra cosa y tiene su lugar. -->
    <DirectoryCardPhoto
      :href="listing.url"
      :title="listing.title"
      :quick-view="quickView"
      :tabindex="quickView ? undefined : -1"
      class="cc-card__photo"
      @quick-view="emit('quick-view')"
    >
      <img
        v-if="listing.image && !failed"
        :src="listing.image"
        :alt="listing.title"
        loading="lazy"
        width="360"
        height="240"
        referrerpolicy="no-referrer"
        @error="failed = true"
      />
      <span v-else class="cc-card__nophoto"><VIcon :icon="icon" size="40" /></span>
    </DirectoryCardPhoto>
    <div class="cc-card__body">
      <p class="cc-card__kind">{{ kindLine }}</p>
      <h3 class="cc-card__title">
        <a :href="listing.url" class="cu-stretched-link" target="_blank" rel="nofollow noopener">{{
          listing.title
        }}</a>
      </h3>
      <p class="cc-card__price">
        {{ price.main }}
        <span v-if="price.usd" class="cc-card__usd">({{ price.usd }})</span>
      </p>
      <p v-if="price.before" class="cc-card__before" data-testid="cc-discount">
        Antes <s>{{ price.before }}</s>
        <span v-if="listing.discountPct"> · {{ listing.discountPct }} % menos</span>
      </p>
      <ul v-if="chips.length" class="cc-card__specs" aria-label="Lo que dice el aviso">
        <li v-for="chip in chips" :key="chip">{{ chip }}</li>
      </ul>
      <p v-if="listing.freeShipping" class="cc-card__place">Envío gratis</p>
      <p v-if="place" class="cc-card__place">{{ place }}</p>
      <p class="cc-card__source">
        {{ source }}
        <VIcon icon="mdi-open-in-new" size="14" class="cc-card__out" aria-hidden="true" />
      </p>
    </div>
  </article>
</template>

<script setup lang="ts">
import {
  CORTACESPED_KIND_ICON,
  CORTACESPED_KIND_LABEL,
  cortacespedPriceLine,
  cortacespedSourceLine,
  cortacespedSpecChips,
  type CortacespedPublicListing,
} from '~/utils/cortacesped'

const props = withDefaults(
  defineProps<{
    listing: CortacespedPublicListing
    /** La foto abre la vista rápida de la lista (docs/app/MODO_REPASO.md); sin ella, el aviso. */
    quickView?: boolean
  }>(),
  { quickView: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()
const failed = ref(false)

const icon = computed(() => CORTACESPED_KIND_ICON[props.listing.kind] ?? 'mdi-mower')
const kindLine = computed(() =>
  [
    CORTACESPED_KIND_LABEL[props.listing.kind] ?? props.listing.kind,
    props.listing.brand,
    props.listing.condition === 'used' ? 'Usada' : 'Nueva',
  ]
    .filter(Boolean)
    .join(' · ')
)
const price = computed(() => cortacespedPriceLine(props.listing))
// `?? false`: durante un despliegue la API puede contestar filas sin un campo recién agregado.
const chips = computed(() => cortacespedSpecChips(props.listing))
const place = computed(() => props.listing.department || props.listing.location || '')
const source = computed(() => cortacespedSourceLine(props.listing))
</script>

<style scoped>
.cc-card {
  position: relative;
  display: grid;
  grid-template-columns: 116px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  height: 100%;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  padding: 12px;
}
.cc-card__photo {
  position: relative;
  z-index: 1;
  display: block;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.cc-card__photo img {
  width: 100%;
  height: 100%;
  /* Las tiendas fotografían la máquina sobre fondo blanco: `contain` la muestra entera en vez de
     cortarle la manija o el tractor por la mitad. */
  object-fit: contain;
  display: block;
  background: #fff;
}
.cc-card__nophoto {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}
.cc-card__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.cc-card__kind {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cc-card__title {
  font-size: 0.875rem;
  font-weight: 400;
  line-height: 1.35;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
}
.cc-card__title a {
  color: inherit;
  text-decoration: none;
}
.cc-card__title a:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.cc-card__price {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.25;
  margin: 4px 0 0;
  font-variant-numeric: tabular-nums;
}
.cc-card__usd {
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  white-space: nowrap;
}
.cc-card__before {
  margin: 0;
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.cc-card__specs {
  list-style: none;
  margin: 2px 0 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.cc-card__specs li {
  font-size: 0.75rem;
  line-height: 1.3;
  padding: 2px 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cc-card__place,
.cc-card__source {
  font-size: 0.8rem;
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cc-card__out {
  vertical-align: -2px;
  margin-left: 2px;
}

@media (min-width: 600px) {
  .cc-card {
    display: flex;
    flex-direction: column;
    /* Sin esto la foto diferida mide 0 px hasta cargar y la grilla salta (medido en autos). */
    align-items: stretch;
    padding: 0;
    gap: 0;
  }
  .cc-card__photo {
    aspect-ratio: 3 / 2;
    border-radius: 0;
  }
  .cc-card__body {
    padding: 12px;
    flex: 1 1 auto;
  }
  .cc-card__title {
    font-size: 1rem;
    line-height: 1.3;
  }
  .cc-card__price {
    margin: 0;
  }
  .cc-card__place,
  .cc-card__source {
    font-size: 0.875rem;
    white-space: normal;
  }
  /* La fuente al pie: el aire de la tarjeta más corta queda arriba de una línea que siempre está. */
  .cc-card__source {
    margin-top: auto;
    padding-top: 4px;
  }
}
</style>
