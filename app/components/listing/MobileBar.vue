<!--
  La barra de acción fija abajo de una ficha de aviso en el celular (bajo 960 px): el precio, una
  línea que lo explica y el paso siguiente, siempre a mano mientras se lee. En escritorio no existe:
  la columna de la ficha ya tiene el precio y el botón a la vista.

  Deja en el flujo un espacio de su misma altura, así el pie de la página no queda debajo.
  z-index 1003: debajo de la barra del sitio (1004), el velo (1005) y el menú (1006), para que el
  menú abierto la tape (tests/unit/fixedBarsBelowDrawer.test.ts).

  `hide-while` recibe los elementos de la ficha que ya muestran el precio y el botón (los de arriba):
  mientras alguno está en pantalla la barra se esconde, porque repetir el mismo precio y el mismo botón dos
  veces en la primera pantalla es ruido. Escondida queda `inert`: el botón no se alcanza con Tab.

  Uso:
    <ListingMobileBar :price="'US$ 39.000'" note="Por encima del mercado" :hide-while="[priceEl, actionsEl]">
      <VBtn color="primary" href="…">Ver aviso</VBtn>
    </ListingMobileBar>
-->
<template>
  <div class="listing-mobile-bar__spacer" aria-hidden="true" />
  <div
    class="listing-mobile-bar"
    :class="{ 'listing-mobile-bar--hidden': covered }"
    :inert="covered || undefined"
    data-testid="listing-mobile-bar"
  >
    <p class="listing-mobile-bar__price">
      <strong>{{ price }}</strong>
      <span v-if="note" :class="noteClass">{{ note }}</span>
    </p>
    <slot />
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  price: string
  note?: string | null
  /** Para teñir la nota (el veredicto lleva su color, como su ficha en la sección de precio). */
  noteClass?: string | string[] | Record<string, boolean>
  /** Mientras alguno de estos elementos se ve, la barra se esconde (ver arriba). */
  hideWhile?: (HTMLElement | null | undefined)[]
}>()

const targets = computed(() => (props.hideWhile ?? []).filter((el): el is HTMLElement => !!el))
// Arranca escondida si hay algo que vigilar: en la primera pantalla el precio de arriba casi siempre
// está a la vista, y así la barra no aparece y desaparece al hidratar.
const covered = ref(Boolean(props.hideWhile?.length))
let observer: IntersectionObserver | null = null

function observe(els: HTMLElement[]) {
  observer?.disconnect()
  observer = null
  if (!els.length || typeof IntersectionObserver === 'undefined') {
    covered.value = false
    return
  }
  const visible = new Set<Element>()
  observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    covered.value = visible.size > 0
  })
  for (const el of els) observer.observe(el)
}

onMounted(() => {
  watch(targets, observe, { immediate: true })
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.listing-mobile-bar,
.listing-mobile-bar__spacer {
  display: none;
}
@media (max-width: 959px) {
  .listing-mobile-bar__spacer {
    display: block;
    height: calc(72px + env(safe-area-inset-bottom));
  }
  .listing-mobile-bar {
    position: fixed;
    z-index: 1003;
    inset: auto 0 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    padding: 12px max(16px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom))
      max(16px, env(safe-area-inset-left));
    background: rgb(var(--v-theme-surface));
    border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    box-shadow: 0 -6px 16px rgba(0, 0, 0, 0.08);
    transition: transform 200ms cubic-bezier(0.2, 0, 0, 1);
  }
  .listing-mobile-bar--hidden {
    transform: translateY(calc(100% + 8px));
  }
  .listing-mobile-bar :deep(.v-btn) {
    min-height: 48px;
  }
  .listing-mobile-bar__price {
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin: 0;
    line-height: 1.25;
  }
  .listing-mobile-bar__price strong {
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .listing-mobile-bar__price span {
    overflow: hidden;
    font-size: 0.8rem;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  }
}
@media (prefers-reduced-motion: reduce) {
  .listing-mobile-bar {
    transition: none;
  }
}
</style>
