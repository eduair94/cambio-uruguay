<!--
  Un aviso en una lista corta de un panel: foto, precio, una línea de datos y el título, con lugar
  para una casilla adelante (elegir para comparar) y una acción al final (quitar, volver a mostrar).
  La comparten los favoritos de alquileres, los autos guardados y los avisos ocultos
  (docs/app/MODO_REPASO.md): una fila se arregla una sola vez.
-->
<template>
  <li class="listing-row">
    <span v-if="$slots.start" class="listing-row__start"><slot name="start" /></span>
    <component :is="tag" v-bind="link" class="listing-row__main" @click="emit('open')">
      <img
        v-if="picture && !failed"
        ref="image"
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
        <template v-if="named">
          <strong class="listing-row__name">{{ title }}</strong>
          <b v-if="price">{{ price }}</b>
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

const props = withDefaults(
  defineProps<{
    title: string
    /** Ya escrito: «US$ 11.990». */
    price?: string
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
  }>(),
  {
    price: '',
    meta: '',
    picture: null,
    icon: 'mdi-image-outline',
    to: undefined,
    href: null,
    named: false,
  }
)
const emit = defineEmits<{ open: [] }>()
const image = ref<HTMLImageElement | null>(null)
const failed = useImageFallback(image, () => props.picture)

const tag = computed(() => (props.href ? 'a' : props.to ? NuxtLink : 'div'))
const link = computed(() =>
  props.href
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
</style>
