<!--
  La tarjeta de un inmueble en una lista: la base de alquileres (`rentals/ListingCard.vue`), ventas
  (`property-sales/ListingCard.vue`) y oportunidades (`property-opportunities/OpportunityCard.vue`).
  Diseño aprobado por el dueño el 2026-12-03 sobre una propuesta dibujada.

  - El enlace del título cubre la tarjeta: tocarla abre la ficha, y en el HTML del servidor es un
    `<a>` de verdad. Con `quickView` (alquileres y ventas, desde el 9/12/2026) un toque común abre la
    vista rápida y la ficha se abre desde ahí; Ctrl, Cmd o el botón del medio siguen yendo a la ficha
    (`directory/QuickLink.vue`). La foto conserva lo suyo (el visor, o la vista rápida en alquileres) y el
    pie, sus botones (`#actions` suma los de cada directorio delante de la flecha).
  - `#photo-action` va sobre la foto, arriba a la derecha (guardar, desde el 4/12/2026).
  - La flecha del pie abre el aviso original, con el `rel` y el `data-cta` de cada directorio.
  - Hasta 959 px es una FILA (foto a la izquierda) de ~250 px, salvo con `photo-first`: la foto
    a lo ancho arriba y el texto debajo, sin caja (alquileres desde el 4/12/2026, ver abajo); desde
    960, `layout` manda: `tile`
    (foto arriba, para grillas), `row` (foto a la izquierda) o `rail` (`row` que lleva el pie en una
    tercera columna cuando la lista mide 860 px o más).
  - Una sola raíz: la lista virtual (`useInfiniteFeed`) cuenta un elemento por aviso y mide su alto
    en el DOM, así que ningún alto está escrito en otro lado.

  El CSS no es `scoped` para que el contenido de los slots use las mismas clases `property-card__*`.
-->
<template>
  <article
    class="property-card"
    :class="[`property-card--${layout}`, { 'property-card--photo-first': photoFirst }]"
  >
    <div v-if="$slots.lead" class="property-card__lead"><slot name="lead" /></div>
    <div class="property-card__photo" :class="{ 'is-viewer': opensViewer }">
      <slot name="photo">
        <button
          v-if="image && !failed && viewer"
          type="button"
          class="property-card__open"
          :aria-label="`${viewerLabel}: ${title}`"
          @click="$emit('photo')"
        >
          <img class="cu-cover" v-bind="imageAttrs" @error="failed = true" />
        </button>
        <img
          v-else-if="image && !failed"
          class="cu-cover"
          v-bind="imageAttrs"
          @error="failed = true"
        />
        <span v-else class="property-card__nophoto">
          <VIcon :icon="noPhotoIcon" size="32" aria-hidden="true" />
          {{ noPhotoLabel }}
        </span>
      </slot>
      <!-- La foto hace algo distinto que el resto de la tarjeta: sin cartel, el visor sorprende. -->
      <span v-if="opensViewer" class="property-card__zoom" aria-hidden="true">
        <VIcon icon="mdi-image-multiple-outline" size="16" />
        <span class="property-card__zoom-label">{{ viewerLabel }}</span>
      </span>
      <span v-if="photoCredit && image && !failed" class="property-card__credit">{{
        photoCredit
      }}</span>
      <!-- Guardar, sobre la foto y arriba a la derecha: donde lo busca quien usó un buscador de
           alojamiento. Sin foto queda en el mismo lugar, sobre el recuadro de «sin foto». -->
      <div v-if="$slots['photo-action']" class="property-card__photo-action">
        <slot name="photo-action" />
      </div>
    </div>
    <div class="property-card__main">
      <!-- translate="no": un lugar es un nombre propio. Sin esto, la traducción por máquina de
           /en/alquileres-uruguay mostraba «Durazno» como «Peach» (avisado por Montevideo Insider). -->
      <p class="property-card__place" translate="no">{{ place }}</p>
      <slot name="price" />
      <h3 :id="headingId" class="property-card__title">
        <DirectoryQuickLink
          v-if="to"
          :to="to"
          :quick-view="quickView"
          v-on="opensDetail"
          @quick-view="$emit('quick-view')"
          >{{ title }}</DirectoryQuickLink
        >
        <a v-else :href="original" target="_blank" :rel="originalRel">{{ title }}</a>
      </h3>
      <p class="property-card__facts">{{ facts }}</p>
      <p v-if="address" class="property-card__soft property-card__address">{{ address }}</p>
    </div>
    <div class="property-card__notes">
      <ul v-if="marks.length" class="property-card__marks" :aria-label="marksLabel || undefined">
        <li
          v-for="mark in marks"
          :key="mark.id"
          class="property-card__mark"
          :class="mark.tone && `is-${mark.tone}`"
          :title="mark.note"
          :data-testid="mark.testid"
        >
          <VIcon v-if="mark.icon" :icon="mark.icon" size="14" aria-hidden="true" />{{ mark.text
          }}<span v-if="mark.note" class="d-sr-only">: {{ mark.note }}</span>
        </li>
      </ul>
      <!-- Los datos que escribe el portal van en texto suave, uno detrás del otro; los que llevan
           aclaración la muestran al pasar el mouse y la leen los lectores de pantalla. -->
      <p v-if="featureLine.length" class="property-card__soft property-card__features">
        <template v-for="(item, index) in featureLine" :key="item.id">
          <template v-if="index">{{ FEATURE_SEPARATOR }}</template>
          <span v-bind="{ title: item.note, 'data-testid': item.testid }"
            >{{ item.text }}<span v-if="item.note" class="d-sr-only">: {{ item.note }}</span></span
          >
        </template>
      </p>
      <slot name="notes" />
    </div>
    <div class="property-card__rail">
      <DirectoryQuickLink
        v-if="to && detailLabel"
        :to="to"
        :quick-view="quickView"
        class="property-card__detail"
        :data-testid="detailTestid"
        :aria-label="`${detailLabel}: ${title}`"
        v-on="opensDetail"
        @quick-view="$emit('quick-view')"
      >
        {{ detailLabel }}
        <VIcon icon="mdi-arrow-right" size="20" aria-hidden="true" />
      </DirectoryQuickLink>
      <div class="property-card__foot">
        <div class="property-card__source">
          <!-- Nombres de portales y anunciantes: la traducción automática los desarmaba. -->
          <p>
            <span translate="no">{{ source }}</span
            ><template v-if="seen"> · </template
            ><time v-if="seen" :datetime="seenAt" :title="seenNote">{{ seen }}</time>
          </p>
          <p v-if="seller" class="property-card__seller" :title="seller" translate="no">
            {{ seller }}
          </p>
        </div>
        <div class="property-card__actions">
          <slot name="actions" />
          <VBtn
            v-if="original"
            :href="original"
            target="_blank"
            :rel="originalRel"
            icon="mdi-open-in-new"
            size="44"
            variant="text"
            color="link"
            :aria-label="`${originalLabel}: ${title}`"
            :title="originalLabel"
            :data-cta="originalCta"
          />
          <slot name="menu" />
        </div>
      </div>
    </div>
    <div v-if="$slots.default" class="property-card__after"><slot /></div>
  </article>
</template>

<script setup lang="ts">
import type { PropertyCardMark } from '~/utils/propertyCard'

const props = withDefaults(
  defineProps<{
    title: string
    /** La ficha. Sin ficha propia, el título lleva al aviso original. */
    to?: string | null
    layout?: 'tile' | 'row' | 'rail'
    /** Hasta 959 px, la foto a lo ancho arriba en vez de la fila compacta. */
    photoFirst?: boolean
    place: string
    facts: string
    /** Sólo desde 960 px: en el teléfono está en la ficha. */
    address?: string
    /** Datos sueltos en un renglón: «Admite mascotas · Garaje · ANDA». */
    features?: string
    /** Más datos para ese renglón, con su aclaración: «3 portales, desde $ 18.000». */
    featureNotes?: PropertyCardMark[]
    marks?: PropertyCardMark[]
    marksLabel?: string
    source: string
    seller?: string
    /** «visto 3/12», su fecha completa y el texto largo. */
    seen?: string
    seenAt?: string
    seenNote?: string
    original: string
    originalLabel: string
    originalRel?: string
    originalCta?: string
    /** Desde 960 px, un renglón que nombra la ficha. */
    detailLabel?: string
    detailTestid?: string
    headingId?: string
    image?: string | null
    /** La foto abre el visor (`photo`) en vez de la ficha. */
    viewer?: boolean
    /**
     * El título y el renglón de la ficha abren la vista rápida (`quick-view`) con un toque común;
     * la ficha queda en el href para Ctrl, Cmd, el botón del medio y los buscadores.
     */
    quickView?: boolean
    viewerLabel?: string
    noPhotoLabel?: string
    noPhotoIcon?: string
    photoCredit?: string
  }>(),
  {
    to: null,
    layout: 'tile',
    photoFirst: false,
    address: '',
    features: '',
    featureNotes: () => [],
    marks: () => [],
    marksLabel: '',
    seller: '',
    seen: '',
    seenAt: undefined,
    seenNote: undefined,
    originalRel: 'noopener noreferrer',
    originalCta: undefined,
    detailLabel: '',
    detailTestid: undefined,
    headingId: undefined,
    image: null,
    viewer: false,
    quickView: false,
    viewerLabel: '',
    noPhotoLabel: '',
    noPhotoIcon: 'mdi-home-outline',
    photoCredit: '',
  }
)
const emit = defineEmits<{ open: []; photo: []; 'quick-view': [] }>()
/**
 * `open` avisa que se va a la ficha (la lista recuerda la búsqueda y el aviso para volver). Con la
 * vista rápida el toque no navega, así que no se anuncia: la vista rápida avisa al abrir la ficha.
 */
const opensDetail = computed(() =>
  props.quickView ? {} : { pointerdown: () => emit('open'), click: () => emit('open') }
)
const slots = useSlots()
const failed = ref(false)
watch(
  () => props.image,
  () => {
    failed.value = false
  }
)
/** Pegado al dato anterior: el renglón se corta después del «·», nunca antes. */
const FEATURE_SEPARATOR = '\u00A0· '
const featureLine = computed<PropertyCardMark[]>(() => [
  ...(props.features ? [{ id: 'features', text: props.features }] : []),
  ...props.featureNotes,
])
const opensViewer = computed(
  () => props.viewer && Boolean(slots.photo || (props.image && !failed.value))
)
const imageAttrs = computed(() => ({
  src: props.image || undefined,
  alt: props.title,
  loading: 'lazy' as const,
  decoding: 'async' as const,
  width: 480,
  height: 320,
  referrerpolicy: 'no-referrer' as const,
}))
</script>

<style>
@layer vuetify-overrides.cu-reset {
  :where(.property-card) :where(p, h3, ul) {
    margin: 0;
    padding: 0;
  }
}
.property-card {
  --property-card-soft: rgba(var(--v-theme-on-surface), 0.76);
  --property-card-line: rgba(var(--v-border-color), var(--v-border-opacity));
  position: relative;
  display: grid;
  /* Del ancho de la tarjeta y no de la pantalla: en una tableta hay dos por fila. */
  grid-template-columns: clamp(88px, 36%, 160px) minmax(0, 1fr);
  align-content: start;
  column-gap: 16px;
  min-width: 0;
  padding: 12px 12px 0;
  border: 1px solid var(--property-card-line);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  font-size: var(--cu-font-meta);
  line-height: 1.45;
  /* Declarado y no heredado: los anuncios automáticos envuelven la lista en un `text-align: center`. */
  text-align: start;
}
.property-card__lead {
  grid-column: 1 / -1;
  margin-bottom: 12px;
}
.property-card__photo {
  position: relative;
  height: 152px;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
/* Absoluta para que una foto vertical no estire la celda. Gana al `relative` propio del carrusel. */
.property-card
  .property-card__photo
  > :is(.property-card__open, img, .photo-carousel, .property-card__nophoto) {
  position: absolute;
  inset: 0;
}
/* Encima del enlace que cubre la tarjeta. Sin visor queda debajo, y tocarla abre la ficha. */
.property-card__photo.is-viewer {
  z-index: 1;
}
.property-card__open {
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}
.property-card__open:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -4px;
}
.property-card__nophoto {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  height: 100%;
  padding: 8px;
  color: var(--property-card-soft);
  font-size: 0.75rem;
  text-align: center;
}
.property-card__zoom {
  position: absolute;
  top: 4px;
  left: 4px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.75rem;
  font-weight: 700;
  opacity: 0;
  transition: opacity 160ms ease;
  /* El toque tiene que llegar a la foto que está debajo. */
  pointer-events: none;
}
.property-card__photo:hover .property-card__zoom,
.property-card__photo:focus-within .property-card__zoom {
  opacity: 1;
}
@media (hover: none) {
  .property-card__zoom {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .property-card__zoom {
    transition: none;
  }
}
/* Sobre la miniatura entra el ícono solo. */
.property-card__zoom-label {
  display: none;
}
.property-card__credit {
  position: absolute;
  inset-inline: 0;
  bottom: 0;
  padding: 4px 8px;
  background: #121a2e;
  color: #fff;
  font-size: 0.75rem;
  line-height: 1.3;
  pointer-events: none;
}
/* Encima del carrusel y del enlace que cubre la tarjeta: tocarlo guarda, no abre la ficha ni el
   visor. Un círculo de superficie, macizo y con su filete, se lee igual sobre una foto clara, una
   oscura o el recuadro sin foto, en los dos temas; el corazón lleva el color del botón. */
.property-card__photo-action {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 2;
}
.property-card__photo-action .v-btn {
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 0 0 1px var(--property-card-line);
}
.property-card__photo-action .v-icon {
  font-size: 22px; /* glyph */
}
.property-card__main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}
.property-card__place,
.property-card__facts,
.property-card__soft,
.property-card__source {
  color: var(--property-card-soft);
}
.property-card__place,
.property-card__facts,
.property-card__address {
  max-width: 100%;
  overflow-wrap: anywhere;
}
.property-card__price {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.property-card__title {
  max-width: 100%;
  margin-top: 4px;
  font-size: var(--cu-font-secondary);
  font-weight: 600;
  line-height: 1.4;
}
/* El recorte va en el enlace: en el h3 se comería el anillo de foco. */
.property-card__title a {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow-wrap: anywhere;
  color: inherit;
  text-decoration: none;
}
.property-card__title a:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.property-card__title a::after {
  content: '';
  position: absolute;
  inset: 0;
}
.property-card__notes {
  grid-column: 1 / -1;
  display: grid;
  justify-items: start;
  gap: 8px;
  min-width: 0;
  margin-top: 12px;
}
/* Sin marcas ni avisos no deja ni el margen (los `v-if` apagados son comentarios). */
.property-card__notes:empty {
  display: none;
}
.property-card__marks {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 100%;
  list-style: none;
}
/* Radio fijo y no píldora: una marca larga ocupa dos o tres renglones (ver cars/ListingCard.vue). */
.property-card__mark {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 8px;
  border: 1px solid currentColor;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.property-card__mark .v-icon {
  flex: none;
}
.property-card__mark.is-good {
  color: var(--cu-success-ink);
}
/* La tinta ámbar oscurece el tono en el tema claro, donde el del tema no llega a 4,5:1 a 12 px. */
.property-card__mark.is-warn {
  color: var(--cu-warning-ink);
}
/* Con mouse, la aclaración al pasar por encima vale más que sumar ese renglón al enlace. */
@media (hover: hover) {
  .property-card__mark[title],
  .property-card__features [title],
  .property-card__source [title] {
    position: relative;
    z-index: 1;
  }
}
.property-card__rail {
  grid-column: 1 / -1;
  min-width: 0;
  margin-top: 12px;
}
.property-card__detail {
  display: none;
}
.property-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-inline: -12px;
  /* 8 arriba y abajo: con el vendedor en tres renglones el texto quedaba a 3 px del borde de la
     tarjeta, que arriba lleva 12. Los botones de 44 ya fijan el alto mínimo. */
  padding: 8px 4px 8px 12px;
  border-top: 1px solid var(--property-card-line);
}
.property-card__source {
  min-width: 0;
  line-height: 1.35;
}
.property-card__source time {
  white-space: nowrap;
}
.property-card__source .property-card__seller {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
}
.property-card__actions {
  position: relative;
  z-index: 1;
  display: flex;
  flex: none;
}
/* `flex`: critical.css pone en bloque los íconos de un enlace, y la flecha quedaba 3 px más abajo. */
.property-card__actions .v-icon {
  display: flex;
  font-size: 22px; /* glyph */
}
.property-card__after {
  position: relative;
  z-index: 1;
  grid-column: 1 / -1;
  min-width: 0;
}
@media (max-width: 959px) {
  .property-card__address {
    display: none;
  }
}
/* Desde 360 px: a 320×640 la foto a lo ancho dejaba el primer precio fuera de la primera
   pantalla, así que ahí sigue la fila compacta. */
@media (min-width: 360px) and (max-width: 959px) {
  /* La foto primero, como cualquier buscador de alojamiento (pedido del dueño, 4/12/2026: «¿está
     bien que sea tan denso todo?»). En la fila compacta la foto medía 100 px al lado de siete
     renglones, con caja, divisor y pie de dos renglones: mucho marco por aviso. Acá la foto lleva
     el ancho, el texto va debajo sin caja y el aire entre avisos lo pone la grilla. */
  .property-card--photo-first {
    display: flex;
    flex-direction: column;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
  }
  .property-card--photo-first .property-card__photo {
    flex: none;
    width: 100%;
    height: auto;
    aspect-ratio: 4 / 3;
    border-radius: 16px;
  }
  .property-card--photo-first .property-card__main {
    margin-top: 12px;
  }
  .property-card--photo-first .property-card__photo-action {
    top: 8px;
    right: 8px;
  }
  /* Dónde y qué antes que cuánto: el lugar y el título abren, el precio los sigue. */
  .property-card--photo-first .property-card__place {
    order: -2;
  }
  .property-card--photo-first .property-card__title {
    order: -1;
    margin-top: 0;
    font-size: 1rem;
  }
  .property-card--photo-first .property-card__notes {
    margin-top: 8px;
  }
  .property-card--photo-first .property-card__rail {
    margin-top: 4px;
  }
  /* El pie sin divisor ni sangría negativa: la tarjeta ya no tiene caja que cruzar. */
  .property-card--photo-first .property-card__foot {
    margin-inline: 0;
    padding: 0;
    border-top: 0;
  }
  /* En las páginas de lo que ya no se ofrece (components/closed/Page.vue) la caja se queda: a muchos
     avisos ya no les queda foto, y un texto suelto no se lee como tarjeta. */
  .closed-page .property-card--photo-first {
    overflow: hidden;
    padding: 0 12px 12px;
    border: 1px solid var(--property-card-line);
    border-radius: 12px;
    background: rgb(var(--v-theme-surface));
  }
  .closed-page .property-card--photo-first .property-card__photo {
    width: auto;
    margin-inline: -12px;
    border-radius: 0;
  }
  .closed-page .property-card--photo-first .property-card__photo:has(.property-card__nophoto) {
    height: 96px;
    aspect-ratio: auto;
  }
}
@media (min-width: 960px) {
  .property-card {
    transition: border-color 150ms ease-out;
  }
  .property-card:hover {
    border-color: rgba(var(--v-theme-primary), 0.45);
  }
  .property-card__zoom {
    top: 8px;
    left: 8px;
    gap: 8px;
    padding: 4px 8px;
  }
  .property-card__zoom-label {
    display: inline;
  }
  .property-card__photo-action {
    top: 8px;
    right: 8px;
  }
  .property-card__price {
    font-size: 1.5rem;
  }
  .property-card__main {
    gap: 4px;
  }
  .property-card__title {
    font-size: 1rem;
  }
  .property-card__detail {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 44px;
    /* En dos renglones el texto llegaba al filo del pie; en uno manda el alto de 44. */
    padding-block: 8px;
    color: rgb(var(--v-theme-link));
    font-size: 0.875rem;
    font-weight: 700;
    text-decoration: none;
  }
  /* Foto arriba. El pie baja al fondo: en una fila de tarjetas de distinto alto queda parejo. */
  .property-card--tile {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 0;
  }
  .property-card--tile .property-card__photo {
    aspect-ratio: 3 / 2;
    height: auto;
    max-height: 240px;
    flex: none;
    border-radius: 0;
  }
  .property-card--tile .property-card__main,
  .property-card--tile .property-card__notes {
    padding-inline: 16px;
  }
  .property-card--tile .property-card__main {
    margin-top: 16px;
  }
  .property-card--tile .property-card__rail {
    margin-top: auto;
    padding: 8px 16px 0;
  }
  .property-card--tile .property-card__foot {
    flex-wrap: wrap;
    margin-inline: -16px;
    padding: 8px 8px 4px 16px;
  }
  /* Los botones bajan a su propio renglón antes de partir la fuente en cuatro: a 294 px (dos
     columnas con el riel de anuncios) le quedaban 129 y «Facebook Marketplace · visto 3/12» se
     partía en tres más el anunciante. Desde unos 340 px de tarjeta van al lado. El relleno de abajo
     cuida el caso en que el texto queda más alto que los botones: si no, tocaba el borde. */
  .property-card--tile .property-card__source {
    flex: 1 1 160px;
    padding-block-end: 4px;
  }
  .property-card--tile .property-card__actions {
    margin-inline-start: auto;
  }
  .property-card--tile .property-card__after {
    padding: 0 16px;
  }
  .property-card--row,
  .property-card--rail {
    grid-template-columns: clamp(160px, 26%, 280px) minmax(0, 1fr);
    grid-template-rows: auto auto auto 1fr;
    column-gap: 20px;
    padding: 16px;
  }
  /* La foto llena su columna en lugar de fijar el alto de la fila. */
  .property-card--row .property-card__photo,
  .property-card--rail .property-card__photo {
    grid-column: 1;
    grid-row: 2 / span 3;
    height: auto;
    min-height: 176px;
  }
  .property-card--row .property-card__after,
  .property-card--rail .property-card__after {
    margin-top: 16px;
  }
  .property-card--row .property-card__lead,
  .property-card--rail .property-card__lead {
    grid-row: 1;
    margin-bottom: 16px;
  }
  .property-card--row .property-card__main,
  .property-card--rail .property-card__main {
    grid-column: 2;
    grid-row: 2;
  }
  .property-card--row .property-card__notes,
  .property-card--rail .property-card__notes {
    grid-column: 2;
    grid-row: 3;
  }
  .property-card--row .property-card__rail,
  .property-card--rail .property-card__rail {
    grid-column: 2;
    grid-row: 4;
    align-self: end;
  }
  .property-card--row .property-card__foot,
  .property-card--rail .property-card__foot {
    margin-inline: 0;
    padding-inline: 0;
  }
}
/* El ancho de la lista y no el de la pantalla: con el riel de anuncios, a 1280 px la lista mide 470 y
   las tres zonas no entran. La lista que usa `rail` se declara contenedor (`cu-listing-rail`). */
@container cu-listing-rail (min-width: 860px) {
  .property-card--rail {
    grid-template-columns: clamp(208px, 19%, 288px) minmax(0, 1fr) clamp(240px, 17%, 268px);
  }
  .property-card--rail .property-card__rail {
    grid-column: 3;
    grid-row: 2 / span 3;
    align-self: stretch;
    display: flex;
    flex-direction: column;
    justify-content: center;
    margin-top: 0;
    padding-inline-start: 20px;
    border-inline-start: 1px solid var(--property-card-line);
  }
  .property-card--rail .property-card__foot {
    flex-wrap: wrap;
    padding-top: 12px;
  }
  /* El primer ícono arranca donde arranca el texto. */
  .property-card--rail .property-card__actions {
    margin-inline-start: -11px;
  }
}
</style>
