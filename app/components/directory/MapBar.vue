<!--
  La barra de un mapa de avisos a pantalla completa: lo que sin ella obliga a salir del mapa.
  Quedan a mano los filtros (el mismo panel de la página, que se abre encima del mapa), cuántos
  avisos se están viendo, los filtros puestos para sacarlos de a uno, y el paso a la lista.

  Nació en alquileres (5/12/2026) y desde el 7/12/2026 la comparte el mapa de ventas: cada
  directorio le pasa sus textos y el prefijo de sus `data-testid`, y la clase que quiera en la raíz.

  Flota sobre las teselas, así que es una superficie del sitio con sombra y no un borde: un borde
  de 1 px se pierde contra las calles del mapa. Una sola caja para los controles y los chips (los
  chips sueltos sobre el mapa, con su fondo translúcido, no se leían).

    <DirectoryMapBar testid="sale-map" :chips="chips" :shown="…" :located="…" :summary="…"
      :pending="…" :filters-open="…" :labels="…" :of-label="n => t('mapBarOf', { n })"
      :remove-label="name => t('remove', { name })" :format="number"
      @filters="openFilters" @remove="chip => removeFilter(chip.key)" @list="…" />
-->
<template>
  <div
    class="map-bar"
    :class="{ 'map-bar--busy': pending }"
    role="toolbar"
    :aria-label="labels.bar"
    :data-testid="`${testid}-bar`"
  >
    <div class="map-bar__row">
      <VBtn
        color="link"
        variant="tonal"
        prepend-icon="mdi-tune-variant"
        aria-haspopup="dialog"
        :aria-controls="filtersControls || undefined"
        :aria-expanded="filtersOpen"
        :data-testid="`${testid}-filters`"
        @click="emit('filters', $event)"
        >{{ filtersLabel }}</VBtn
      >
      <!-- Cuántos avisos hay en el mapa. Con más de los que se dibujan, lo dice: «3.000 de
           39.334»; la frase entera va en el title y para el lector de pantalla. -->
      <p class="map-bar__count" role="status" :title="summary" :data-testid="`${testid}-count`">
        <!-- Sin respuesta todavía no hay cifra que decir: la línea de progreso de abajo avisa. -->
        <template v-if="shown === 0">{{ labels.empty }}</template>
        <template v-else-if="shown !== null">
          <!-- Los espacios van DENTRO de la interpolación: el compilador se come el espacio con
               que empieza un elemento y salía «2avisos», «3.000de 39.334». -->
          <strong>{{ format(shown) }}</strong>
          <span v-if="partial">{{ ' ' + ofLabel(format(located)) }}</span>
          <span class="map-bar__noun" :class="{ 'map-bar__noun--spare': partial }">{{
            ' ' + labels.noun
          }}</span>
        </template>
        <span class="d-sr-only">{{ '. ' + summary }}</span>
      </p>
      <!-- En el teléfono la barra comparte el ancho con el botón de pantalla completa: ícono
           solo. Desde 960 px hay lugar para decir a dónde lleva. -->
      <VBtn
        v-if="mdAndUp"
        variant="text"
        color="link"
        prepend-icon="mdi-view-grid-outline"
        :data-testid="`${testid}-list`"
        @click="emit('list')"
        >{{ labels.list }}</VBtn
      >
      <VBtn
        v-else
        variant="text"
        icon="mdi-view-grid-outline"
        :aria-label="labels.list"
        :title="labels.list"
        :data-testid="`${testid}-list`"
        @click="emit('list')"
      />
    </div>
    <div
      v-if="chips.length"
      class="map-bar__chips text-no-wrap"
      role="group"
      :aria-label="labels.activeFilters"
    >
      <VChip
        v-for="chip in chips"
        :key="chip.key"
        closable
        variant="tonal"
        color="primary"
        :close-label="removeLabel(chip.label)"
        @click:close="emit('remove', chip)"
        >{{ chip.label }}</VChip
      >
    </div>
    <VProgressLinear
      v-if="pending"
      class="map-bar__progress"
      indeterminate
      color="primary"
      height="3"
      :aria-label="labels.loading"
    />
  </div>
</template>

<script setup lang="ts" generic="Chip extends { key: string; label: string }">
import { useDisplay } from 'vuetify'

interface MapBarLabels {
  /** Nombre de la barra para el lector de pantalla («Búsqueda en el mapa»). */
  bar: string
  filters: string
  /** Con cero avisos dibujados («Ningún aviso con ubicación»). */
  empty: string
  /** «avisos», después de la cifra. */
  noun: string
  /** El paso a la lista. */
  list: string
  loading: string
  /** Nombre del grupo de chips. */
  activeFilters: string
}

const props = defineProps<{
  /** Prefijo de los `data-testid`: `<testid>-bar`, `-filters`, `-count`, `-list`. */
  testid: string
  /** Los filtros puestos, como los chips de la página. */
  chips: ReadonlyArray<Chip>
  /** Avisos dibujados en el mapa; `null` mientras llega la primera respuesta. */
  shown: number | null
  /** Avisos con ubicación de la búsqueda (pueden ser más de los que se dibujan). */
  located: number
  /** La frase completa de cobertura («39.334 de 54.412 propiedades tienen ubicación…»). */
  summary: string
  pending: boolean
  filtersOpen: boolean
  /** Id del panel de filtros que abre el botón, para `aria-controls`. */
  filtersControls?: string
  labels: MapBarLabels
  /** «de 39.334», con la cifra ya escrita. */
  ofLabel: (n: string) => string
  /** «Quitar filtro: Pocitos», para la cruz de cada chip. */
  removeLabel: (name: string) => string
  /** Cómo escribe una cifra este directorio (separador de miles del idioma). */
  format: (value: number) => string
}>()
const emit = defineEmits<{
  filters: [event: MouseEvent]
  remove: [chip: Chip]
  list: []
}>()
const { mdAndUp } = useDisplay()
// Un solo texto: el contenido de un VBtn es una caja flexible, y el espacio con que empieza un
// hijo suyo no se dibuja («Filtros(1)»).
const filtersLabel = computed(() =>
  props.chips.length ? `${props.labels.filters} (${props.chips.length})` : props.labels.filters
)
/** Se dibujan menos avisos de los que hay con ubicación: la barra dice «3.000 de 39.334». */
const partial = computed(() => props.shown !== null && props.located > props.shown)
</script>

<style scoped>
.map-bar {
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
.map-bar__row {
  display: flex;
  align-items: center;
  gap: 4px;
  /* 12 de radio afuera = 8 del botón + 4 de aire: los dos radios quedan concéntricos. */
  padding: 4px;
}
.map-bar__row > .v-btn {
  flex: 0 0 auto;
  min-width: 44px;
  min-height: 44px;
  text-transform: none;
  letter-spacing: normal;
}
.map-bar__count {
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
.map-bar__count strong {
  font-size: 0.95rem;
  font-weight: 700;
}
/* Los chips en un renglón que se desliza: en el teléfono dos renglones de chips tapaban el mapa.
   `text-no-wrap` en el contenedor es la salida que da la regla global de chips (que por defecto los
   deja partir el texto): sin ella «Presupuesto mensual máximo ($): 35.000» salía en dos renglones
   y la barra crecía. Un chip largo no se corta: el renglón se desliza. */
.map-bar__chips {
  display: flex;
  gap: 8px;
  padding: 4px 8px 8px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.map-bar__chips::-webkit-scrollbar {
  display: none;
}
.map-bar__chips > .v-chip {
  flex: 0 0 auto;
  margin-top: 4px;
}
.map-bar__progress {
  position: absolute;
  inset: auto 0 0;
}
/* Menos de 400 px: con «3.000 de 39.334» la palabra «avisos» se va antes de cortar la cifra. */
@media (max-width: 399px) {
  .map-bar__noun--spare {
    display: none;
  }
}
/* Desde la tablet la barra mide lo que su contenido: estirada a 560 px dejaba un hueco entre la
   cifra y el paso a la lista. */
@media (min-width: 600px) {
  .map-bar {
    right: auto;
    width: max-content;
    max-width: min(560px, calc(100% - 80px));
  }
}
/* En escritorio hay lugar para tres o cuatro filtros sin deslizar. Recién desde 1.280 px: más
   angosto, una barra de 720 se mete debajo del panel del aviso (360 px contra el borde derecho). */
@media (min-width: 1280px) {
  .map-bar {
    max-width: 720px;
  }
}
</style>
