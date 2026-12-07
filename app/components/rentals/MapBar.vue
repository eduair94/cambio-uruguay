<!--
  La barra del mapa a pantalla completa: lo que hasta el 5/12/2026 obligaba a salir del mapa.
  A pantalla completa sólo había mapa, zoom y «Salir»: para cambiar un filtro había que volver a la
  página, tocar Filtros, aplicar y entrar otra vez. Acá quedan a mano los filtros (el mismo panel
  de la página, que se abre encima del mapa), cuántos avisos se están viendo, los filtros puestos
  para sacarlos de a uno, y el paso a la lista.

  Flota sobre las teselas, así que es una superficie del sitio con sombra y no un borde: un borde
  de 1 px se pierde contra las calles del mapa. Una sola caja para los controles y los chips (los
  chips sueltos sobre el mapa, con su fondo translúcido, no se leían).
-->
<template>
  <div
    class="rental-map-bar"
    :class="{ 'rental-map-bar--busy': pending }"
    role="toolbar"
    :aria-label="t('mapBar')"
    data-testid="rental-map-bar"
  >
    <div class="rental-map-bar__row">
      <VBtn
        color="link"
        variant="tonal"
        prepend-icon="mdi-tune-variant"
        aria-haspopup="dialog"
        aria-controls="rental-mobile-filters-dialog"
        :aria-expanded="filtersOpen"
        data-testid="rental-map-filters"
        @click="emit('filters', $event)"
        >{{ filtersLabel }}</VBtn
      >
      <!-- Cuántos avisos hay en el mapa. Con más de los que se dibujan, lo dice: «3.000 de
           39.334»; la frase entera va en el title y para el lector de pantalla. -->
      <p
        class="rental-map-bar__count"
        role="status"
        :title="summary"
        data-testid="rental-map-count"
      >
        <!-- Sin respuesta todavía no hay cifra que decir: la línea de progreso de abajo avisa. -->
        <template v-if="shown === 0">{{ t('mapBarEmpty') }}</template>
        <template v-else-if="shown !== null">
          <!-- Los espacios van DENTRO de la interpolación: el compilador se come el espacio con
               que empieza un elemento y salía «2avisos», «3.000de 39.334». -->
          <strong>{{ number(shown) }}</strong>
          <span v-if="partial">{{ ' ' + t('mapBarOf', { n: number(located) }) }}</span>
          <span class="rental-map-bar__noun" :class="{ 'rental-map-bar__noun--spare': partial }">{{
            ' ' + t('mapBarNoun')
          }}</span>
        </template>
        <span class="d-sr-only">{{ '. ' + summary }}</span>
      </p>
      <VBtn
        variant="text"
        icon="mdi-view-grid-outline"
        :aria-label="t('mapBarList')"
        :title="t('mapBarList')"
        data-testid="rental-map-list"
        @click="emit('list')"
      />
    </div>
    <div
      v-if="chips.length"
      class="rental-map-bar__chips text-no-wrap"
      role="group"
      :aria-label="t('activeFilters')"
    >
      <VChip
        v-for="chip in chips"
        :key="chip.key"
        closable
        variant="tonal"
        color="primary"
        :close-label="t('remove', { name: chip.label })"
        @click:close="emit('remove', chip.keys)"
        >{{ chip.label }}</VChip
      >
    </div>
    <VProgressLinear
      v-if="pending"
      class="rental-map-bar__progress"
      indeterminate
      color="primary"
      height="3"
      :aria-label="t('mapBarLoading')"
    />
  </div>
</template>

<script setup lang="ts">
import { rentalMessages } from '~/utils/rentalMessages'
import { rentalNumber } from '~/utils/rentalPresentation'

const props = defineProps<{
  /** Los filtros puestos, como los chips de la página. */
  chips: ReadonlyArray<{ key: string; keys: string[]; label: string }>
  /** Avisos dibujados en el mapa; `null` mientras llega la primera respuesta. */
  shown: number | null
  /** Avisos con ubicación de la búsqueda (pueden ser más de los que se dibujan). */
  located: number
  /** La frase completa de cobertura («39.334 de 54.412 propiedades tienen ubicación…»). */
  summary: string
  pending: boolean
  filtersOpen: boolean
}>()
const emit = defineEmits<{
  filters: [event: MouseEvent]
  remove: [keys: string[]]
  list: []
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalMessages })
const number = (value: number) => rentalNumber(value, locale.value)
// Un solo texto: el contenido de un VBtn es una caja flexible, y el espacio con que empieza un
// hijo suyo no se dibuja («Filtros(1)»).
const filtersLabel = computed(() =>
  props.chips.length ? `${t('mobileFilters')} (${props.chips.length})` : t('mobileFilters')
)
/** Se dibujan menos avisos de los que hay con ubicación: la barra dice «3.000 de 39.334». */
const partial = computed(() => props.shown !== null && props.located > props.shown)
</script>

<style scoped>
.rental-map-bar {
  position: absolute;
  top: 12px;
  /* Lados físicos: el botón de salir de pantalla completa está siempre arriba a la derecha. */
  right: 68px;
  left: 12px;
  max-width: 560px;
  overflow: hidden;
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  /* Un aro de 1 px y la sombra de «Quiet Lift»: sobre el mapa separan más que un borde. */
  box-shadow:
    0 0 0 1px rgba(0, 0, 0, 0.08),
    0 6px 16px rgba(0, 0, 0, 0.2);
}
.rental-map-bar__row {
  display: flex;
  align-items: center;
  gap: 4px;
  /* 12 de radio afuera = 8 del botón + 4 de aire: los dos radios quedan concéntricos. */
  padding: 4px;
}
.rental-map-bar__row > .v-btn {
  flex: 0 0 auto;
  min-width: 44px;
  min-height: 44px;
  text-transform: none;
  letter-spacing: normal;
}
.rental-map-bar__count {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  /* 4 y no 8: a 390 px «3.000 de 39.334» entra entero al lado de «Filtros (2)». */
  padding-inline: 4px;
  overflow: hidden;
  font-size: 0.8rem;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
}
.rental-map-bar__count strong {
  font-size: 0.95rem;
  font-weight: 700;
}
/* Los chips en un renglón que se desliza: en el teléfono dos renglones de chips tapaban el mapa.
   `text-no-wrap` en el contenedor es la salida que da la regla global de chips (que por defecto los
   deja partir el texto): sin ella «Presupuesto mensual máximo ($): 35.000» salía en dos renglones
   y la barra crecía. Un chip largo no se corta: el renglón se desliza. */
.rental-map-bar__chips {
  display: flex;
  gap: 8px;
  padding: 4px 8px 8px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-map-bar__chips::-webkit-scrollbar {
  display: none;
}
.rental-map-bar__chips > .v-chip {
  flex: 0 0 auto;
  margin-top: 4px;
}
.rental-map-bar__progress {
  position: absolute;
  inset: auto 0 0;
}
/* Menos de 400 px: con «3.000 de 39.334» la palabra «avisos» se va antes de cortar la cifra. */
@media (max-width: 399px) {
  .rental-map-bar__noun--spare {
    display: none;
  }
}
/* Desde la tablet la barra mide lo que su contenido: estirada a 560 px dejaba un hueco entre la
   cifra y el paso a la lista. */
@media (min-width: 600px) {
  .rental-map-bar {
    right: auto;
    width: max-content;
    max-width: min(560px, calc(100% - 80px));
  }
}
/* En escritorio hay lugar para tres o cuatro filtros sin deslizar. Recién desde 1.280 px: más
   angosto, una barra de 720 se mete debajo del panel del aviso (360 px contra el borde derecho). */
@media (min-width: 1280px) {
  .rental-map-bar {
    max-width: 720px;
  }
}
</style>
