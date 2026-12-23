<!--
  El índice fijo de una ficha larga: en qué sección estás y a cuál podés ir.

  Celular y tablet (bajo 960 px): una barra con la sección que se está leyendo y «3 de 9», que abre
  la lista entera —cada sección con su respuesta en una línea—, y una flecha a la siguiente.
  Escritorio: todas en una fila, con la actual marcada. Si no entran (con el riel de anuncios la
  columna baja a unos 880 px), la fila sigue a la lectura y «Todas» abre la misma lista.

  Por qué (dueño, 22/12/2026): era una tira que se deslizaba de costado; en el celular mostraba tres de
  siete, no decía dónde estabas y las demás había que adivinarlas. En las fichas de autos el celular
  lee en promedio el 23 % de la página (Clarity, 12/12/2026).

  Los enlaces de la fila van siempre en el HTML; el CSS elige cuál de las dos formas se ve, así no
  hay salto al hidratar. Un salto REEMPLAZA la dirección: «Atrás» sale de la ficha, no la recorre.

  Cada destino sólo necesita su `id`: tokens.css corre todas las anclas de una página con índice
  para que caigan debajo de esta barra.

  Va en una ficha de unas siete pantallas de celular o más, con cinco secciones propias o más
  (DESIGN.md); en una más corta es una barra fija que tapa lo que se vino a leer.

  La respuesta de cada entrada va también en el `title` de su enlace: se lee al pasar el mouse, y es
  lo único que el traductor nocturno puede ver (lee el HTML, y la lista cerrada no está ahí).

  Uso: <ListingSectionNav :items="sections" label="En esta ficha" top-label="Fotos y precio" />
  (`ListingSection` en utils/listingSections.ts).
-->
<template>
  <nav v-if="items.length > 1" class="listing-section-nav d-print-none" :aria-label="label">
    <div class="listing-section-nav__row">
      <div
        ref="track"
        class="listing-section-nav__track cu-edge-fade"
        :style="edgeFade"
        @scroll.passive="measure"
      >
        <a
          v-for="(item, index) in items"
          :key="item.href"
          :href="item.href"
          :title="item.note ?? undefined"
          :aria-current="index === current ? 'location' : undefined"
          @click.exact.prevent="go(item)"
          >{{ item.label }}</a
        >
      </div>
      <VBtn
        v-if="overflows"
        variant="text"
        append-icon="mdi-chevron-down"
        class="listing-section-nav__all text-none"
        aria-haspopup="dialog"
        :aria-expanded="open"
        data-testid="section-nav-all"
        @click="show(true)"
      >
        {{ t('sectionNav.all') }}
      </VBtn>
    </div>

    <div class="listing-section-nav__bar">
      <VBtn
        variant="text"
        :ripple="false"
        :prepend-icon="active?.icon ?? 'mdi-format-list-bulleted'"
        append-icon="mdi-chevron-down"
        class="listing-section-nav__open"
        aria-haspopup="dialog"
        :aria-expanded="open"
        data-testid="section-nav-open"
        @click="show(false)"
      >
        <span class="listing-section-nav__where">
          <span class="listing-section-nav__count">
            <span>{{ label }}</span> ·
            <span>{{
              active
                ? t('sectionNav.count', { n: current + 1, total: items.length })
                : t('sectionNav.total', { total: items.length })
            }}</span>
          </span>
          <strong>{{ active?.label ?? t('sectionNav.choose') }}</strong>
        </span>
      </VBtn>
      <VBtn
        v-if="next"
        icon="mdi-arrow-down"
        variant="text"
        class="listing-section-nav__next"
        :aria-label="t('sectionNav.next', { label: next.label })"
        data-testid="section-nav-next"
        @click="go(next)"
      />
    </div>

    <component
      :is="asDialog ? VDialog : VBottomSheet"
      v-model="open"
      v-bind="popupProps"
      :aria-labelledby="titleId"
      @after-leave="restoreFocus"
    >
      <VCard class="listing-section-nav__sheet">
        <DialogHeader
          :title="label"
          :title-id="titleId"
          :close-label="t('sectionNav.close')"
          class="listing-section-nav__head"
          @close="open = false"
        />
        <VCardText class="listing-section-nav__list">
          <RowList stack>
            <RowItem
              v-if="topLabel"
              href="#"
              icon="mdi-arrow-up"
              :aria-current="current < 0 ? 'location' : undefined"
              @click.exact.prevent="go(null)"
            >
              {{ topLabel }}
              <template #append>
                <span v-if="current < 0" class="listing-section-nav__here">{{
                  t('sectionNav.here')
                }}</span>
              </template>
            </RowItem>
            <RowItem
              v-for="(item, index) in items"
              :key="item.href"
              :href="item.href"
              :icon="item.icon"
              :aria-current="index === current ? 'location' : undefined"
              data-testid="section-nav-row"
              @click.exact.prevent="go(item)"
            >
              {{ item.label }}
              <template v-if="item.note" #subtitle>{{ item.note }}</template>
              <template #append>
                <span v-if="index === current" class="listing-section-nav__here">{{
                  t('sectionNav.here')
                }}</span>
              </template>
            </RowItem>
          </RowList>
        </VCardText>
      </VCard>
    </component>
  </nav>
</template>

<script setup lang="ts">
import { VBottomSheet, VDialog } from 'vuetify/components'
import type { ListingSection } from '~/utils/listingSections'
import { holdLandingAt, holdScrollAt } from '~/utils/anchorHold'
import { whenScrollUnblocked } from '~/utils/overlayScroll'
import { scrollToPageTop } from '~/utils/paginationScroll'

const props = defineProps<{
  items: readonly ListingSection[]
  label: string
  /** El primer renglón de la lista: lo que hay arriba de todo. Sin esto no hay cómo volver ahí. */
  topLabel?: string
}>()

const { t } = useI18n()
const nuxtApp = useNuxtApp()
const route = useRoute()
const router = useRouter()
const titleId = useId()
const open = ref(false)
useOverlayHistory(open)
const returnFocus = useReturnFocus(open)
/** Hoja desde la barra del celular, diálogo desde la fila de escritorio: lo decide qué botón se ve. */
const asDialog = ref(false)
const popupProps = computed(() => ({
  closeOnBack: false,
  maxWidth: asDialog.value ? 480 : undefined,
}))
function show(dialog: boolean) {
  asDialog.value = dialog
  open.value = true
}

const track = ref<HTMLElement | null>(null)
const { overflows, measure, reveal, edgeFade } = useScrollEdges(track)
const { current, aim, release } = useCurrentSection(() => props.items)
const active = computed(() => props.items[current.value] ?? null)
const next = computed(() => props.items[current.value + 1] ?? null)

// Con más secciones que ancho, la fila sigue a la lectura.
watch(current, index => {
  reveal(track.value?.children[Math.max(index, 0)] as HTMLElement | undefined)
})
// Una entrada que llega tarde cambia lo que mide la fila, no la caja que la contiene.
watch(() => props.items, measure, { flush: 'post' })

/** Un salto ya puso el foco en la sección: al terminar de cerrarse la lista no vuelve al botón. */
let jumped = false
function restoreFocus() {
  if (!jumped) returnFocus()
  jumped = false
}

let turn = 0
let cancelJump: (() => void)[] = []
function dropJump() {
  cancelJump.forEach(cancel => cancel())
  cancelJump = []
}
async function go(item: ListingSection | null) {
  const mine = ++turn
  dropJump()
  aim(item ? props.items.indexOf(item) : -1)
  jumped = open.value
  open.value = false
  // El router espera a que la lista saque su entrada del historial (composables/useOverlayHistory.ts).
  await router.replace({ query: route.query, hash: item?.href ?? '' })
  // Otro toque mientras tanto: manda el último.
  if (mine !== turn) return
  // Y se vuelve a ubicar acá: con el mismo `#ancla` de antes el router no mueve nada.
  const stopWaiting = whenScrollUnblocked(() => {
    release()
    if (!item) return scrollToPageTop()
    const target = document.getElementById(item.href.slice(1))
    if (!target) return
    cancelJump.push(holdScrollAt(() => target))
    // El teclado y el lector de pantalla siguen desde la sección, no desde el índice. Sin contorno:
    // no es un control, y el índice ya marca dónde se está.
    target.tabIndex = -1
    target.style.outline = 'none'
    target.focus({ preventScroll: true })
  })
  cancelJump.push(stopWaiting)
}

// Cada salto deja su `#ancla` en la dirección, así que un enlace compartido abre ahí.
onMounted(() => {
  const { hash } = route
  if (!hash || !nuxtApp.isHydrating) return
  cancelJump.push(
    holdLandingAt(() =>
      props.items.some(item => item.href === hash) ? document.getElementById(hash.slice(1)) : null
    )
  )
})
onBeforeUnmount(dropJump)
</script>

<style scoped>
/* A bar, not a line of links: it stays on screen over the content, so it needs its own surface to
   be seen at all (with the page background it read as more text, owner 12/12/2026). The inner
   padding also keeps every hover pill inside the scroller: a negative margin on the first link put
   12 px of it in the scroller's start overflow, which is clipped. */
.listing-section-nav {
  position: sticky;
  /* The site's bar is 64px at every width; at 56px it cut the top of this one on phones. */
  top: 64px;
  z-index: 2;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  border: 1px solid var(--cu-panel-stroke);
  border-radius: var(--cu-radius-md);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}
/* The fade is on the links and not on the bar: on the bar it erased its own surface and border, and
   the page showed through the last 40 px (2026-12-22). */
.listing-section-nav__row {
  display: flex;
  align-items: center;
}
.listing-section-nav__all {
  flex: none;
  margin-inline-end: 4px;
}
.listing-section-nav__track {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  gap: 4px;
  padding: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.listing-section-nav__track::-webkit-scrollbar {
  display: none;
}
.listing-section-nav__track a {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  min-height: 44px;
  padding: 0 12px;
  /* Concentric with the bar: its 12 px corner minus the 4 px padding. */
  border-radius: var(--cu-radius-sm);
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--cu-font-list);
  font-weight: 600;
  text-decoration: none;
  transition: background-color 150ms ease;
}
.listing-section-nav__track a:hover,
.listing-section-nav__track a:focus-visible {
  background: rgba(var(--v-theme-primary), 0.08);
}
.listing-section-nav__track a[aria-current],
.listing-section-nav__list :deep([aria-current]) {
  background: rgba(var(--v-theme-primary), 0.14);
}
.listing-section-nav__track a[aria-current],
.listing-section-nav__list :deep([aria-current] .v-list-item-title),
.listing-section-nav__here {
  color: var(--cu-primary-ink);
}
/* Ten sections fit on a phone without scrolling the list. */
.listing-section-nav__list :deep(.cu-row__item) {
  padding-block: 8px;
}
.listing-section-nav__bar {
  display: none;
}
.listing-section-nav__sheet {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.listing-section-nav__head {
  position: sticky;
  top: 0;
  z-index: 1;
  flex: none;
}
.listing-section-nav__list {
  flex: none;
  padding: 16px 16px max(16px, env(safe-area-inset-bottom));
}
.listing-section-nav__here {
  font-size: var(--cu-font-label);
  font-weight: 600;
  white-space: nowrap;
}
@media (max-width: 959px) {
  .listing-section-nav__row {
    display: none;
  }
  .listing-section-nav__bar {
    display: flex;
    align-items: center;
  }
  /* The whole bar is the button: icon and arrow at the ends, the two lines from the start. */
  .listing-section-nav__open.v-btn {
    flex: 1 1 auto;
    height: 56px;
    min-width: 0;
    padding-block: 0;
    padding-inline: 16px 12px;
    letter-spacing: normal;
    text-align: start;
    text-transform: none;
  }
  .listing-section-nav__open :deep(.v-btn__content) {
    flex: 1 1 auto;
    min-width: 0;
    justify-content: start;
    white-space: nowrap;
  }
  .listing-section-nav__open :deep(.v-btn__prepend) {
    margin-inline: 0 12px;
  }
  .listing-section-nav__where {
    display: grid;
    min-width: 0;
    line-height: 1.3;
  }
  .listing-section-nav__count {
    color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
    font-size: var(--cu-font-label);
    font-variant-numeric: tabular-nums;
  }
  .listing-section-nav__where strong {
    overflow: hidden;
    font-size: var(--cu-font-body);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .listing-section-nav__next {
    flex: none;
    margin-inline-end: 4px;
  }
  /* The next arrow is its own target: a hairline keeps it from reading as part of the button. */
  .listing-section-nav__next::before {
    position: absolute;
    inset-block: 8px;
    inset-inline-start: -2px;
    width: 1px;
    background: var(--cu-panel-stroke);
    content: '';
  }
}
/* The bar opens a list that needs JavaScript; the row is plain links. */
@media (scripting: none) {
  .listing-section-nav__row {
    display: flex;
  }
  .listing-section-nav__bar {
    display: none;
  }
}
</style>
