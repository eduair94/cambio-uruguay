<!--
  Un aviso en una lista corta de un panel: foto, precio, una línea de datos y el título, con lugar
  para una casilla adelante (elegir para comparar) y una acción al final (quitar, volver a mostrar).
  La comparten los favoritos de alquileres, los autos guardados y los avisos ocultos
  (docs/app/MODO_REPASO.md): una fila se arregla una sola vez.

  Con `photo`, en el teléfono es una tarjeta con la foto arriba y a lo ancho, como en los directorios
  (dueño, 26/12/2026); un aviso sin foto sigue siendo la fila con su ícono.
-->
<template>
  <li
    class="listing-row"
    :class="photo && ['listing-row--card', { 'listing-row--photo': picture && !failed }]"
  >
    <span v-if="$slots.start" class="listing-row__start"><slot name="start" /></span>
    <component :is="tag" v-bind="link" class="listing-row__main" @click="emit('open')">
      <img
        v-if="picture && !failed"
        ref="image"
        :class="photo && `listing-row__image--${photo}`"
        :src="picture"
        alt=""
        width="96"
        height="80"
        loading="lazy"
        referrerpolicy="no-referrer"
        @error="failed = true"
      />
      <span v-else class="listing-row__photo">
        <VIcon :icon="icon" aria-hidden="true" />
      </span>
      <span class="listing-row__text">
        <slot name="mark" />
        <template v-if="named">
          <strong class="listing-row__name">{{ title }}</strong>
          <b v-if="price && priceLabel"
            ><span>{{ priceLabel }}</span> {{ price }}</b
          >
          <b v-else-if="price">{{ price }}</b>
          <span v-if="meta" class="cu-ink-soft">{{ meta }}</span>
        </template>
        <template v-else>
          <strong v-if="price">{{ price }}</strong>
          <span v-if="meta">{{ meta }}</span>
          <span class="listing-row__title">{{ title }}</span>
        </template>
        <slot name="extra" />
      </span>
    </component>
    <span v-if="$slots.end" class="listing-row__end"><slot name="end" /></span>
  </li>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

const NuxtLink = resolveComponent('NuxtLink')
const QuickLink = resolveComponent('DirectoryQuickLink')

const props = withDefaults(
  defineProps<{
    title: string
    /** Ya escrito: «US$ 11.990». */
    price?: string
    /** Lo que se dice delante del precio («Pedía»), en su propio elemento para que se traduzca. */
    priceLabel?: string
    /** Una línea de datos: «2019 · 87.700 km». */
    meta?: string
    picture?: string | null
    /** Sin foto, un ícono del tipo de aviso. */
    icon?: string
    /** Con destino, la foto y el texto llevan al aviso. */
    to?: RouteLocationRaw
    /** El aviso original, en otro sitio (un catálogo sin ficha propia): abre en otra pestaña. */
    href?: string | null
    /** Un ranking: primero qué es, después cuánto sale. */
    named?: boolean
    /**
     * En el teléfono, la foto arriba: `cover` la llena, `wide` también pero apaisada (la captura de
     * un sitio, la portada de un juego), `whole` muestra entero un producto sobre blanco y
     * `mark` deja en su tamaño la imagen chica de una cuenta.
     */
    photo?: 'cover' | 'wide' | 'whole' | 'mark'
    /**
     * Sin ficha propia: un toque avisa con `quick-view` en vez de salir al aviso original, y también
     * cuando ese aviso ya no existe.
     */
    quickView?: boolean
  }>(),
  {
    price: '',
    priceLabel: '',
    meta: '',
    picture: null,
    icon: 'mdi-image-outline',
    to: undefined,
    href: null,
    named: false,
    photo: undefined,
    quickView: false,
  }
)
const emit = defineEmits<{ open: []; 'quick-view': [] }>()
const image = ref<HTMLImageElement | null>(null)
const failed = useImageFallback(image, () => props.picture)

const quick = computed(() => props.quickView && !props.to)
const tag = computed(() => {
  if (quick.value) return props.href ? QuickLink : 'button'
  if (props.href) return 'a'
  return props.to ? NuxtLink : 'div'
})
const link = computed(() =>
  quick.value
    ? props.href
      ? { href: props.href, quickView: true, onQuickView: () => emit('quick-view') }
      : { type: 'button', 'aria-haspopup': 'dialog', onClick: () => emit('quick-view') }
    : props.href
      ? { href: props.href, target: '_blank', rel: 'nofollow noopener' }
      : props.to
        ? { to: props.to }
        : {}
)
</script>

<style scoped>
.listing-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  border-top: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.listing-row:last-child {
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.listing-row__start {
  display: flex;
  flex: none;
  margin-inline-start: -8px;
}
.listing-row__main {
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 16px;
  align-items: center;
  min-width: 0;
  padding: 12px 0;
  color: inherit;
  text-decoration: none;
}
button.listing-row__main {
  border: 0;
  background: none;
  cursor: pointer;
  font: inherit;
  text-align: start;
}
.listing-row__main img,
.listing-row__photo {
  display: grid;
  place-items: center;
  width: 96px;
  height: 80px;
  object-fit: cover;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.listing-row__text {
  display: grid;
  min-width: 0;
  font-size: 0.875rem;
  line-height: 1.5;
}
.listing-row__text strong {
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
}
.listing-row__text .listing-row__name {
  display: -webkit-box;
  overflow: hidden;
  font-size: var(--cu-font-body);
  line-height: 1.35;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.listing-row__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.listing-row__end {
  display: flex;
  flex: none;
  margin-inline-end: -12px;
}

/* La misma franja que las listas de los directorios (assets/css/listing-cards.css). */
@media (min-width: 360px) and (max-width: 599px) {
  .listing-row--card {
    position: relative;
    overflow: hidden;
    padding-inline: 12px;
    border: 1px solid var(--cu-panel-stroke);
    border-radius: 12px;
    background: rgb(var(--v-theme-surface));
  }
  /* La tarjeta recorta: el foco del teclado va por dentro. */
  .listing-row--card .listing-row__main:focus-visible {
    outline-offset: -2px;
  }
  .listing-row--card:last-child {
    border-bottom: 1px solid var(--cu-panel-stroke);
  }
  /* Sin foto, el ícono cede su ancho al texto. */
  .listing-row--card .listing-row__main {
    grid-template-columns: 56px minmax(0, 1fr);
    gap: 12px;
  }
  .listing-row--card .listing-row__photo {
    width: 56px;
    height: 56px;
  }
  .listing-row--photo {
    display: block;
    padding-inline: 0;
  }
  .listing-row--photo .listing-row__start {
    position: absolute;
    z-index: 1;
    top: 12px;
    margin: 0;
    pointer-events: none;
    inset-inline-start: 12px;
  }
  .listing-row--photo .listing-row__main {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding: 0;
  }
  .listing-row--photo .listing-row__main img {
    width: 100%;
    height: auto;
    aspect-ratio: 4 / 3;
    border-radius: 0;
  }
  .listing-row--photo .listing-row__main .listing-row__image--wide {
    aspect-ratio: 16 / 9;
  }
  .listing-row--photo .listing-row__main .listing-row__image--whole {
    object-fit: contain;
    background: #fff;
  }
  .listing-row--photo .listing-row__main .listing-row__image--mark {
    aspect-ratio: 2 / 1;
    object-fit: scale-down;
  }
  .listing-row--photo .listing-row__text {
    gap: 2px;
    padding: 12px 16px 16px;
  }
  .listing-row--photo .listing-row__text .listing-row__name + b {
    font-size: 1.25rem;
  }
}
</style>
