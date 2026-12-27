<template>
  <article class="cu-listing-card cu-listing-card--product" :data-listing-id="producto.listingId">
    <!-- Con vista rápida, un toque en la foto abre el aviso sin salir de la lista
         (docs/app/MODO_REPASO.md); con una tecla o el botón del medio sigue siendo el aviso. -->
    <DirectoryCardPhoto
      :href="producto.url"
      :title="quickView ? producto.title : `${producto.title} (abre el aviso en ${sourceLabel})`"
      :quick-view="quickView"
      class="cu-listing-card__photo cu-listing-card__photo--product"
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage
        :src="producto.image"
        :alt="producto.title"
        :icon="roomIcon"
        :eager="eager"
      />
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <ClosedMark :closed="producto.closed" />
      <div class="cu-listing-card__badges">
        <span
          class="cu-listing-card__pill"
          :class="
            producto.condition === 'used'
              ? 'cu-listing-card__pill--used'
              : 'cu-listing-card__pill--new'
          "
        >
          {{ producto.condition === 'used' ? 'Usado' : 'Nuevo' }}
        </span>
        <span v-if="!hideCategory" class="cu-listing-card__pill cu-listing-card__pill--plain">{{
          producto.categoryLabel
        }}</span>
        <span
          v-if="priceFlag"
          class="cu-listing-card__tag cu-listing-card__tag--flag"
          data-testid="equipar-price-flag"
        >
          {{ priceFlag.label }}
        </span>
      </div>
      <!-- Con `quickView`, tocar la tarjeta (el título la cubre) abre la vista rápida; la ficha se
           abre desde ahí (9/12/2026). Ctrl, Cmd o el botón del medio siguen yendo al enlace. -->
      <h3 class="cu-listing-card__title cu-listing-card__title--product">
        <DirectoryQuickLink
          :href="producto.url"
          :quick-view="quickView"
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ producto.title }}</DirectoryQuickLink
        >
      </h3>
      <p class="cu-listing-card__price">
        {{ equiparProductoPrecio(producto) }}
        <span v-if="producto.currency === 'USD'" class="eq-card__approx">
          (≈ {{ equiparMoneyNbsp(producto.priceUyu) }})
        </span>
      </p>
      <p v-if="priceFlag" class="cu-listing-card__meta cu-listing-card__meta--product">
        {{ priceFlag.note }}
      </p>
      <!-- Marketplace dice pesos por defecto: cuando el monto sólo cierra en dólares el backend lo
           lee en dólares (classes/retail/fbCurrency.ts) y la tarjeta no lo esconde. -->
      <p
        v-if="producto.currencyInferred"
        class="cu-listing-card__meta cu-listing-card__meta--product"
      >
        {{ EQUIPAR_CURRENCY_INFERRED_NOTE }}
      </p>
      <!-- La variación del PROPIO aviso: este vendedor contra su propio precio de hace unos días, no
           contra la banda de la categoría (que se mueve cuando entra o sale un vendedor). -->
      <p
        v-if="priceMove"
        class="cu-listing-card__move"
        :class="priceMove.down ? 'cu-listing-card__move--down' : 'cu-listing-card__move--up'"
      >
        {{ priceMove.text }}
      </p>
      <!-- Sólo monopatines y bicicletas: la ficha técnica declarada (currency-movilidad-specs). Una
           fila de equipar no trae `specs`, así que esta tarjeta sale igual que siempre allá. -->
      <MovilidadSpecStrip
        v-if="producto.specs"
        :specs="producto.specs"
        :uyu-per-km="producto.uyuPerKm ?? null"
        :categoria="producto.category"
      />
      <!-- Heladeras, lavarropas, televisores y aires: la ficha técnica declarada
           (currency-equipar-specs). -->
      <EquiparFichaStrip
        v-if="producto.ficha"
        :ficha="producto.ficha"
        :categoria="producto.category"
      />
      <!-- Sólo con modelo identificado: todas las ofertas del mismo modelo juntas. -->
      <NuxtLink v-if="producto.modelSlug && modelPath" :to="modelPath" class="eq-card__model">
        Ver el modelo en todos los vendedores
      </NuxtLink>
      <p class="cu-listing-card__meta cu-listing-card__meta--product">{{ facts }}</p>
      <div class="cu-listing-card__foot">
        <div class="cu-listing-card__where">
          <p class="cu-listing-card__meta cu-listing-card__meta--product cu-listing-card__source">
            {{ sourceLine }}
            <span class="text-no-wrap"> · visto el {{ seen }}</span>
          </p>
        </div>
        <VBtn
          v-if="!hideList"
          :color="inList ? undefined : 'primary'"
          :variant="inList ? 'outlined' : 'tonal'"
          size="small"
          class="eq-card__add"
          :prepend-icon="inList ? 'mdi-check' : 'mdi-playlist-plus'"
          :aria-pressed="inList"
          data-testid="equipar-toggle-lista"
          @click="emit('toggle', producto)"
        >
          {{ inList ? 'En mi lista' : 'Agregar a mi lista' }}
        </VBtn>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { priceChangeLabel } from '~/utils/priceHistory'
import { movilidadModelPath } from '~/utils/movilidadModelos'
import { equiparCategoryIcon, equiparSeenDate, equiparSourceLine } from '~/utils/equiparQuickView'
import {
  EQUIPAR_CURRENCY_INFERRED_NOTE,
  EQUIPAR_PRICE_FLAGS,
  EQUIPAR_SOURCE_LABELS,
  equiparMoneyNbsp,
  equiparProductoPrecio,
  type EquiparProductoPublic,
} from '~/utils/equiparProductos'

const props = defineProps<{
  producto: EquiparProductoPublic
  inList: boolean
  /** On a per-category page every card is that category: the badge would only repeat the H1. */
  hideCategory?: boolean
  /**
   * "Mi lista" es la lista para equipar una casa vacía: un monopatín no va ahí, así que el
   * directorio de movilidad dibuja la misma tarjeta sin el botón en vez de tener su propia copia.
   */
  hideList?: boolean
  /** La foto abre la vista rápida de la lista (docs/app/MODO_REPASO.md); sin ella, el aviso. */
  quickView?: boolean
  /** Está en la primera pantalla: su foto no espera a que se baje. */
  eager?: boolean
}>()
const emit = defineEmits<{ toggle: [producto: EquiparProductoPublic]; 'quick-view': [] }>()

const priceFlag = computed(() =>
  props.producto.priceFlag ? EQUIPAR_PRICE_FLAGS[props.producto.priceFlag] : null
)
const sourceLabel = computed(() => EQUIPAR_SOURCE_LABELS[props.producto.source])
const sourceLine = computed(() => equiparSourceLine(props.producto))
const facts = computed(() =>
  [props.producto.variantLabel, props.producto.brand, props.producto.location]
    .filter(Boolean)
    .join(' · ')
)
/**
 * "bajó 12 % desde el 17/9": la variación del aviso contra su PRIMERA lectura nuestra, con la fecha
 * a la vista. Sin dos lecturas no se dice nada — una sola no es una variación.
 */
const priceMove = computed(() => {
  const series = props.producto.priceHistory
  const label = priceChangeLabel(series?.changePct ?? null)
  if (!series || !label || series.points.length < 2) return null
  const [year, month, day] = (series.points[0]?.d ?? '').split('-')
  const since = year && month && day ? `${Number(day)}/${Number(month)}` : series.firstSeen
  return { text: `${label} desde el ${since}`, down: (series.changePct ?? 0) < 0 }
})

const seen = computed(() => equiparSeenDate(props.producto.lastSeen))
const roomIcon = computed(() => equiparCategoryIcon(props.producto.category))

/** La página del modelo, en el hub de su categoría (monopatines o bicicletas). */
const modelPath = computed(() =>
  props.producto.modelSlug
    ? movilidadModelPath(props.producto.category, props.producto.modelSlug)
    : null
)
</script>

<style scoped>
/*
 * The shared listing card (assets/css/listing-cards.css) in its product shape; what is only this
 * card's lives here. docs/app/ESTILOS.md, «Tarjeta de aviso».
 */
/* The title's link covers the card (Clarity measured taps on the «Usado» label that led nowhere,
   21/11/2026); the model link and the list button keep their own destination above it. */
.eq-card__model,
.eq-card__add {
  position: relative;
  z-index: 1;
}
.eq-card__model {
  font-size: 0.8rem;
  font-weight: 600;
  color: rgb(var(--v-theme-link));
}
.eq-card__approx {
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.eq-card__add {
  flex: none;
  align-self: flex-start;
  margin-top: 4px;
  text-transform: none;
  letter-spacing: 0;
}
</style>
