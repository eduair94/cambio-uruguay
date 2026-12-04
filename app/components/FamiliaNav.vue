<template>
  <div v-if="familia" class="familia-nav-wrap">
    <nav
      class="familia-nav"
      :aria-label="t('familiaNav.aria')"
      data-testid="familia-nav"
      data-link-area="family_nav"
      @click="onSpaClick"
    >
      <!-- Pantalla ancha: todas las hermanas a la vista, en una fila de chips. -->
      <ul class="familia-nav__list">
        <li v-for="item in familia.items" :key="item.to">
          <span
            v-if="item.current"
            class="familia-nav__item familia-nav__item--current"
            aria-current="page"
          >
            <VIcon size="18" aria-hidden="true">{{ item.icon }}</VIcon>
            {{ etiqueta(item) }}
          </span>
          <a
            v-else
            :href="localePath(item.to)"
            class="familia-nav__item"
            @click="trackClick(item.to, 'family_nav')"
          >
            <VIcon size="18" aria-hidden="true">{{ item.icon }}</VIcon>
            {{ etiqueta(item) }}
          </a>
        </li>
      </ul>
      <!-- Los grupos, debajo y en texto: son de la sección, no hermanas del directorio. -->
      <div v-if="familia.grupos.length" class="familia-nav__grupos">
        <div
          v-for="(grupo, index) in familia.grupos"
          :key="grupo.labelKey"
          class="familia-nav__grupo"
        >
          <span :id="`familia-grupo-${index}`" class="familia-nav__grupo-titulo">
            {{ t(grupo.labelKey) }}
          </span>
          <ul class="familia-nav__grupo-list" :aria-labelledby="`familia-grupo-${index}`">
            <li v-for="item in grupo.items" :key="item.to">
              <a
                :href="destinoHref(item)"
                class="familia-nav__link"
                @click="trackClick(item.to, 'family_nav_group')"
              >
                {{ etiqueta(item) }}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <!-- Celular: la página actual y un menú que flota debajo, sin mover la página. -->
      <details ref="menu" class="familia-nav__menu" @keydown.esc="cerrar(true)" @toggle="alAbrir">
        <summary class="familia-nav__summary">
          <VIcon class="familia-nav__summary-icon" size="22" aria-hidden="true">
            {{ actual.icon }}
          </VIcon>
          <span class="familia-nav__summary-text">
            <span class="familia-nav__overline">
              {{ t('familiaNav.resumen', { n: familiaNavTotal(familia) }) }}
            </span>
            <span class="familia-nav__summary-current">{{ etiqueta(actual) }}</span>
          </span>
          <VIcon class="familia-nav__chevron" size="24" aria-hidden="true">
            mdi-chevron-down
          </VIcon>
        </summary>
        <div class="familia-nav__panel" data-testid="familia-nav-panel">
          <ul class="familia-nav__menu-list">
            <li v-for="item in familia.items" :key="item.to">
              <span
                v-if="item.current"
                class="familia-nav__row familia-nav__row--current"
                aria-current="page"
                @click="cerrar(false)"
              >
                <VIcon size="20" aria-hidden="true">{{ item.icon }}</VIcon>
                <span class="familia-nav__row-label">{{ etiqueta(item) }}</span>
                <VIcon size="20" aria-hidden="true">mdi-check</VIcon>
              </span>
              <a
                v-else
                :href="localePath(item.to)"
                class="familia-nav__row"
                @click="trackClick(item.to, 'family_nav_menu')"
              >
                <VIcon size="20" aria-hidden="true">{{ item.icon }}</VIcon>
                <span class="familia-nav__row-label">{{ etiqueta(item) }}</span>
              </a>
            </li>
          </ul>
          <template v-for="(grupo, index) in familia.grupos" :key="grupo.labelKey">
            <p :id="`familia-grupo-menu-${index}`" class="familia-nav__menu-titulo">
              {{ t(grupo.labelKey) }}
            </p>
            <ul class="familia-nav__menu-list" :aria-labelledby="`familia-grupo-menu-${index}`">
              <li v-for="item in grupo.items" :key="item.to">
                <a
                  :href="destinoHref(item)"
                  class="familia-nav__row"
                  @click="trackClick(item.to, 'family_nav_menu_group')"
                >
                  <VIcon size="20" aria-hidden="true">{{ item.icon }}</VIcon>
                  <span class="familia-nav__row-label">{{ etiqueta(item) }}</span>
                </a>
              </li>
            </ul>
          </template>
        </div>
      </details>
    </nav>
  </div>
</template>

<script setup lang="ts">
// La barra de la familia arriba de cada página de un directorio: el directorio, sus páginas y sus
// análisis, con la actual marcada. Existe porque el bloque del pie no alcanzaba: la evolución del
// precio del alquiler estaba enlazada desde el directorio a 11.341 px de 15.868.
// Sale del registro (utils/directorios.ts); la lógica es pura, en utils/familiaNav.ts.
//
// Dos formas del mismo menú, una por ancho (la otra queda con display:none, fuera del árbol de
// accesibilidad). En un celular era una fila de chips con scroll lateral: se veían una hermana y
// media, y nada decía que había cuatro más a la derecha. Ahora es el patrón de navegación local de
// siempre: un botón con la página actual que despliega la lista entera, en vertical y con filas de
// 48 px. Es un <details> nativo: abre antes de que la página hidrate y sin JavaScript, y los enlaces
// están en el HTML aunque esté cerrado.
//
// Server-rendered, sin <ClientOnly>: es navegación, tiene que estar en el HTML.
import { createSpaLinkHandler } from '~/utils/spaLinks'
import { familiaNavParaRuta, familiaNavTotal, type FamiliaNavItem } from '~/utils/familiaNav'

const route = useRoute()
const localePath = useLocalePath()
// Plain anchors and one delegated click handler instead of NuxtLink (two component instances per
// link, hydrated on every page this block appears on): see utils/spaLinks.ts.
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const router = useRouter()
/** `destino()` as an href: a group link can carry a query, which a plain anchor has to spell out. */
const destinoHref = (item: FamiliaNavItem) => router.resolve(destino(item)).href
const { t } = useI18n()
const track = useTrack()
const menu = ref<HTMLDetailsElement | null>(null)

const familia = computed(() => familiaNavParaRuta(route.path))
const actual = computed(
  () => familia.value!.items.find(item => item.current) ?? familia.value!.items[0]!
)

function etiqueta(item: FamiliaNavItem) {
  return item.labelKey ? t(item.labelKey) : item.label
}

function destino(item: FamiliaNavItem) {
  return item.query ? { path: localePath(item.to), query: item.query } : localePath(item.to)
}

// El layout no se desmonta al navegar: sin esto el menú seguiría abierto en la página nueva.
function cerrar(devolverFoco: boolean) {
  if (!menu.value?.open) return
  menu.value.open = false
  if (devolverFoco) menu.value.querySelector('summary')?.focus()
}
watch(
  () => route.path,
  () => cerrar(false)
)

// Abierto, el panel llega hasta 16 px del borde de abajo de la pantalla (con su propio scroll) y se
// cierra al tocar fuera de la barra. Antes de hidratar abre igual, con el alto del CSS.
function alAbrir() {
  const details = menu.value
  if (!details) return
  if (details.open) {
    const bottom = details.querySelector('summary')!.getBoundingClientRect().bottom
    details.style.setProperty('--familia-nav-alto', `${Math.max(240, innerHeight - bottom - 24)}px`)
    document.addEventListener('pointerdown', fuera, true)
  } else {
    document.removeEventListener('pointerdown', fuera, true)
  }
}
function fuera(event: PointerEvent) {
  if (!menu.value?.contains(event.target as Node)) cerrar(false)
}
onBeforeUnmount(() => document.removeEventListener('pointerdown', fuera, true))

function trackClick(destination: string, placement: string) {
  track('related_click', {
    content_path: route.path,
    destination_path: localePath(destination),
    placement,
  })
}
</script>

<style scoped>
/* Una franja de navegación de sección, siempre en el mismo lugar, separada del contenido por un
   borde: medido a 1280 px, el título de estas páginas arranca en x=24, 28, 48, 88, 97, 124, 148,
   172 o 356 según la página (cada una tiene su propio contenedor), así que alinear la barra "con la
   página" no existe; un contenedor centrado la dejaba desalineada en la mayoría. */
.familia-nav-wrap {
  padding: 4px 16px 12px;
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.15);
}
.familia-nav__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.familia-nav__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 14px 6px 12px;
  border: 1px solid rgba(var(--v-border-color), 0.25);
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-link));
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
  text-decoration: none;
  white-space: nowrap;
}
.familia-nav__item:hover {
  border-color: rgba(var(--v-theme-primary), 0.5);
}
.familia-nav__item:focus-visible,
.familia-nav__summary:focus-visible,
.familia-nav__row:focus-visible {
  outline: 2px solid rgb(var(--v-theme-link));
  outline-offset: 2px;
}
.familia-nav__item--current {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-on-surface));
}

/* Los grupos: una línea de texto por grupo, un escalón por debajo de las hermanas. Como chips eran
   trece píldoras iguales y no se distinguía qué era el directorio y qué una guía. */
/* Dos columnas compartidas por todos los grupos: los títulos a la izquierda y los enlaces de cada
   grupo arrancando en la misma x, así se leen como una lista y no como dos frases sueltas. */
.familia-nav__grupos {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-items: center;
  gap: 0 16px;
  margin-top: 8px;
}
.familia-nav__grupo {
  display: contents;
}
.familia-nav__grupo-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.familia-nav__grupo-titulo {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.8125rem;
  font-weight: 600;
}
.familia-nav__link {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  color: rgb(var(--v-theme-link));
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: var(--cu-link-line);
}
.familia-nav__link:hover {
  text-decoration-thickness: 2px;
}
.familia-nav__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-link));
  outline-offset: 2px;
}

/* El menú del celular. Abierto, la lista FLOTA debajo del botón (Overlay Depth de DESIGN.md) en
   lugar de crecer dentro de la tarjeta: hasta el 2026-12-03 abría 916 px hacia abajo y sacaba el
   título de la pantalla (comp aprobado ese día). Sigue siendo un <details>: los enlaces viajan en
   el HTML y abre antes de hidratar. */
.familia-nav__menu {
  display: none;
  position: relative;
  border: 1px solid rgba(var(--v-border-color), 0.25);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}
.familia-nav__menu[open] {
  border-color: rgb(var(--v-theme-primary));
}
.familia-nav__panel {
  position: absolute;
  top: calc(100% + 8px);
  right: -1px;
  left: -1px;
  z-index: 1003;
  max-height: var(--familia-nav-alto, 60dvh);
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid rgba(var(--v-border-color), 0.15);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.32);
}
.familia-nav__menu[open] .familia-nav__panel {
  animation: familia-nav-abre 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  transform-origin: top center;
}
@keyframes familia-nav-abre {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.98);
  }
}
.familia-nav__summary {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 12px 8px 14px;
  cursor: pointer;
  list-style: none;
  user-select: none;
}
.familia-nav__summary::-webkit-details-marker {
  display: none;
}
.familia-nav__summary-icon {
  color: var(--cu-primary-ink);
}
.familia-nav__summary-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.familia-nav__overline {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.75rem;
  line-height: 1.3;
}
.familia-nav__summary-current {
  overflow: hidden;
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.familia-nav__chevron {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  transition: transform 0.2s ease;
}
.familia-nav__menu[open] .familia-nav__chevron {
  transform: rotate(180deg);
}
.familia-nav__menu-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid rgba(var(--v-border-color), 0.15);
}
.familia-nav__panel > .familia-nav__menu-list:first-child {
  border-top: 0;
}
.familia-nav__menu-list > li + li {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
}
.familia-nav__menu-titulo {
  margin: 0;
  padding: 14px 14px 6px;
  border-top: 1px solid rgba(var(--v-border-color), 0.15);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.3;
}
.familia-nav__menu-titulo + .familia-nav__menu-list {
  border-top: 0;
}
.familia-nav__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
  padding: 10px 14px;
  color: rgb(var(--v-theme-link));
  font-size: 0.9375rem;
  font-weight: 500;
  line-height: 1.35;
  text-decoration: none;
}
.familia-nav__row-label {
  flex: 1;
  min-width: 0;
}
.familia-nav__row--current {
  background: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-on-surface));
  font-weight: 600;
}
.familia-nav__row--current .v-icon {
  color: var(--cu-primary-ink);
}
@media (prefers-reduced-motion: reduce) {
  .familia-nav__chevron {
    transition: none;
  }
  .familia-nav__menu[open] .familia-nav__panel {
    animation: none;
  }
}

/* Debajo de 960 px, el menú reemplaza a la fila: seis o siete chips no entran en una línea, y ni
   apilados (empujan el título fuera de la pantalla) ni desplazables de costado (esconden la mitad
   sin avisar) sirven. */
@media (max-width: 959px) {
  .familia-nav-wrap {
    padding-bottom: 0;
    border-bottom: 0;
  }
  .familia-nav__list,
  .familia-nav__grupos {
    display: none;
  }
  .familia-nav__menu {
    display: block;
  }
}
</style>

<style>
/* El aire entre la barra y la página lo pone la barra (su margin-bottom), no la página. Cada página
   arranca con su propio <VContainer> y su padding-top era de 4, 8, 12, 16, 20 o 24 px, más 4 o 16 de
   las migas si abren la página: medido el 2026-09-21 en las 28 páginas con barra, el contenido
   quedaba de 11 a 61 px debajo del menú en el celular y de 31 a 76 debajo del borde en escritorio.
   Con esto, 13–17 y 25–30 (el resto es el interlineado de la primera línea). Sin scope porque el
   contenedor es de la página, y con !important porque py-6/pa-2/pt-1 de Vuetify lo llevan. */
.familia-nav-wrap + .v-container,
.familia-nav-wrap + * > .v-container:first-child {
  padding-top: 0 !important;
}
.familia-nav-wrap + .v-container > .v-breadcrumbs:first-child,
.familia-nav-wrap + * > .v-container:first-child > .v-breadcrumbs:first-child {
  padding-top: 0 !important;
}
</style>
