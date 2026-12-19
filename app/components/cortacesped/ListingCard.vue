<template>
  <!--
    La misma ficha que autos, motos y computadoras: fila con foto en el celular, tarjeta con foto 3:2
    desde 600 px, y el título como enlace que cubre la tarjeta entera. Acá el enlace va al AVISO
    ORIGINAL (no hay ficha propia: la máquina se compra donde se publicó), en otra pestaña y con
    `nofollow`, como el directorio de equipar la casa.
  -->
  <article class="cu-listing-card" :data-listing-id="listing.listingId">
    <!-- Sin vista rápida, el título ya es el enlace para el teclado: la foto no repite la parada.
         Con ella, la foto abre otra cosa y tiene su lugar. -->
    <DirectoryCardPhoto
      :href="listing.url"
      :title="listing.title"
      :quick-view="quickView"
      :tabindex="quickView ? undefined : -1"
      class="cc-card__photo cu-listing-card__photo"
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
      <span v-else class="cu-listing-card__nophoto"><VIcon :icon="icon" size="40" /></span>
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <p class="cc-card__kind">{{ kindLine }}</p>
      <!-- Con `quickView`, tocar la tarjeta (el título la cubre) abre la vista rápida; la ficha se
           abre desde ahí (9/12/2026). Ctrl, Cmd o el botón del medio siguen yendo al enlace. -->
      <h3 class="cc-card__title cu-listing-card__title">
        <DirectoryQuickLink
          :href="listing.url"
          :quick-view="quickView"
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ listing.title }}</DirectoryQuickLink
        >
      </h3>
      <p class="cc-card__price cu-listing-card__price">
        {{ price.main }}
        <span v-if="price.usd" class="cc-card__usd">({{ price.usd }})</span>
      </p>
      <!-- Marketplace dice pesos por defecto: cuando el monto sólo cierra en dólares el backend lo
           lee en dólares (classes/retail/fbCurrency.ts) y la tarjeta no lo esconde. -->
      <p v-if="listing.currencyInferred" class="cu-listing-card__meta">
        {{ EQUIPAR_CURRENCY_INFERRED_NOTE }}
      </p>
      <p v-if="price.before" class="cc-card__before" data-testid="cc-discount">
        Antes <s>{{ price.before }}</s>
        <span v-if="listing.discountPct"> · {{ listing.discountPct }} % menos</span>
      </p>
      <ul v-if="chips.length" class="cc-card__specs" aria-label="Lo que dice el aviso">
        <li v-for="chip in chips" :key="chip">{{ chip }}</li>
      </ul>
      <p v-if="listing.freeShipping" class="cu-listing-card__meta">Envío gratis</p>
      <p v-if="place" class="cu-listing-card__meta">{{ place }}</p>
      <p class="cu-listing-card__meta cu-listing-card__source">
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
import { EQUIPAR_CURRENCY_INFERRED_NOTE } from '~/utils/equiparProductos'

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
.cc-card__photo img {
  width: 100%;
  height: 100%;
  /* Las tiendas fotografían la máquina sobre fondo blanco: `contain` la muestra entera en vez de
     cortarle la manija o el tractor por la mitad. */
  object-fit: contain;
  display: block;
  background: #fff;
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
.cc-card__price {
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
.cc-card__out {
  vertical-align: -2px;
  margin-left: 2px;
}
</style>
