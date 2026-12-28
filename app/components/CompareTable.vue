<!--
  La tabla de los comparadores del sitio: avisos de autos (/autos-usados-uruguay/comparar) y modelos
  de monopatines y bicicletas. Una columna por opción, una fila por dato, el mejor de cada fila marcado
  sólo donde más (o menos) es mejor. Las filas las arma cada directorio con `utils/compareTable.ts`.

  En el teléfono no hay desplazamiento lateral (pedido del 4/11/2026: con tres modelos la tabla medía
  488 px en una pantalla de 317 y el primer modelo quedaba tapado por el rótulo fijo). Se reordena en
  vez de achicarse: el rótulo de cada fila pasa ARRIBA, a todo el ancho, y los valores quedan lado a
  lado debajo, en columnas iguales; el encabezado queda fijo arriba mientras se baja, así siempre se
  sabe qué columna es cuál. Es el patrón de los comparadores de producto en el teléfono (GSMArena,
  Apple). Los roles ARIA explícitos mantienen la semántica de tabla aunque el CSS cambie el `display`
  de filas y celdas (Safari y Chrome la pierden sin ellos).

  Con `photos`, las fotos van grandes y NO quedan fijas: fijo queda sólo el nombre y el precio.
-->
<template>
  <div
    class="cmp"
    :style="{
      '--cmp-cols': String(columns.length),
      '--cmp-phone-cols': String(columns.length > 3 ? 2 : columns.length),
    }"
  >
    <div v-if="photos && columns.some(column => column.image)" class="cmp-photos">
      <img
        v-for="column in columns"
        :key="column.key"
        :src="column.image ?? undefined"
        alt=""
        referrerpolicy="no-referrer"
        :class="{ 'cmp-photo--empty': !column.image }"
      />
    </div>
    <table class="cmp-table" role="table" :aria-label="label">
      <thead class="cmp-head" role="rowgroup">
        <tr role="row">
          <th scope="col" class="cmp-corner" role="columnheader">
            <span class="d-sr-only">{{ cornerLabel }}</span>
          </th>
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            class="cmp-model"
            role="columnheader"
          >
            <MovilidadVariantThumb
              v-if="!photos"
              :src="column.image ?? null"
              :alt="column.name"
              :icon="icon"
            />
            <!-- El nombre corto ("Xiaomi 6 Lite", sin la línea "Electric Scooter"): en una columna de
                 100 px el largo se cortaba y los tres modelos de una marca se leían igual. -->
            <NuxtLink :to="column.to" class="cmp-model__name" :title="column.name">
              {{ column.shortName ?? column.name }}
            </NuxtLink>
            <span v-if="column.detail" class="cmp-model__detail">{{ column.detail }}</span>
            <VBtn
              v-if="removable"
              variant="text"
              size="small"
              prepend-icon="mdi-close"
              class="cmp-model__remove text-none"
              :aria-label="removeLabel(column.name)"
              @click="emit('remove', column.key)"
            >
              <span class="cmp-model__remove-text">{{ removeText }}</span>
            </VBtn>
          </th>
        </tr>
      </thead>
      <tbody v-for="group in groups" :key="group.key" role="rowgroup">
        <tr v-if="group.label" class="cmp-group" role="row">
          <th scope="colgroup" :colspan="columns.length + 1" role="columnheader">
            {{ group.label }}
          </th>
        </tr>
        <tr v-for="row in group.rows" :key="row.key" class="cmp-row" role="row">
          <th scope="row" class="cmp-label" role="rowheader">
            {{ row.label }}
            <slot name="label-action" :row="row" />
            <small v-if="row.note" class="cmp-note">{{ row.note }}</small>
          </th>
          <td
            v-for="(cell, index) in row.cells"
            :key="`${row.key}:${index}`"
            class="cmp-cell"
            :class="{ 'is-best': row.best.includes(index) }"
            role="cell"
          >
            <!-- En el teléfono el encabezado puede quedar lejos: el nombre viaja con el valor para el
                 lector de pantalla, nunca a la vista. -->
            <span class="d-sr-only">{{ columns[index]?.name }}: </span>
            <a
              v-if="cell && typeof cell === 'object' && cell.href"
              :href="cell.href"
              target="_blank"
              rel="noopener noreferrer"
              class="cmp-value"
              >{{ cell.value }}</a
            >
            <span v-else class="cmp-value">{{ compareCellText(cell) ?? unknown }}</span>
            <span v-if="row.best.includes(index)" class="best-tag">{{
              row.bestLabel ?? 'Mejor'
            }}</span>
            <small v-if="cell && typeof cell === 'object' && cell.note" class="cmp-note">{{
              cell.note
            }}</small>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import {
  compareCellText,
  groupCompareRows,
  type CompareColumn,
  type CompareRow,
} from '~/utils/compareTable'

const props = withDefaults(
  defineProps<{
    columns: readonly CompareColumn[]
    rows: readonly CompareRow[]
    /** El ícono de una opción sin foto. */
    icon?: string
    /** Fotos grandes arriba, en lugar de la miniatura del encabezado. */
    photos?: boolean
    label?: string
    cornerLabel?: string
    /** Lo que se escribe cuando el dato no está. */
    unknown?: string
    /** `false` when none can go: a comparison of two that needs two. */
    removable?: boolean
    removeText?: string
    removeLabel?: (name: string) => string
  }>(),
  {
    icon: 'mdi-image-off-outline',
    photos: false,
    label: undefined,
    cornerLabel: 'Dato',
    unknown: '—',
    removable: true,
    removeText: 'Sacar',
    removeLabel: (name: string) => `Sacar ${name} de la comparación`,
  }
)
const emit = defineEmits<{ remove: [key: string] }>()
const groups = computed(() => groupCompareRows(props.rows))
</script>

<style scoped>
.cmp {
  margin-top: 24px;
  border: 1px solid rgba(var(--v-border-color), 0.25);
  border-radius: 12px;
}
.cmp-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-variant-numeric: tabular-nums;
}
.cmp-table th,
.cmp-table td {
  padding: 12px 16px;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.18);
  overflow-wrap: anywhere;
}
.cmp-table tbody tr:last-child th,
.cmp-table tbody tr:last-child td {
  border-bottom: 0;
}
.cmp-photos {
  display: grid;
  grid-template-columns: repeat(var(--cmp-cols, 2), minmax(0, 1fr));
  gap: 16px;
  /* La columna de rótulos de la tabla: las fotos caen justo sobre su columna. */
  margin-inline-start: 26%;
  padding: 16px 16px 4px;
}
.cmp-photos img {
  display: block;
  width: 100%;
  /* En escritorio una columna pasa los 400 px: sin tope la foto empujaba los datos fuera de la vista. */
  max-width: 260px;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.cmp-photo--empty {
  visibility: hidden;
}
.cmp-corner,
.cmp-label {
  width: 26%;
}
/* Qué columna es cuál, siempre a la vista. Dentro de un popup quien lo usa pone `--cmp-top: 0`. */
.cmp-head {
  position: sticky;
  top: var(--cmp-top, var(--cu-header-offset));
  z-index: 2;
  background: rgb(var(--v-theme-surface));
}
.cmp-model__detail {
  display: block;
  margin-top: 4px;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.4;
}
.cmp-note {
  display: block;
  margin-top: 4px;
  font-size: 0.75rem;
  font-weight: 400;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
a.cmp-value {
  color: rgb(var(--v-theme-link));
}
.cmp-group th {
  padding-top: 24px;
  font-size: 1rem;
  font-weight: 700;
}
.cmp-label {
  font-weight: 600;
}
.cmp-model__name {
  display: block;
  margin-top: 8px;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
/* Es un VBtn de texto: el tamaño, el foco y la respuesta al puntero son los de la biblioteca. */
.cmp-model__remove {
  min-height: 32px;
  margin-top: 4px;
  /* El relleno del botón no corre el texto respecto del nombre que tiene arriba. */
  margin-inline-start: -12px;
}
.is-best {
  font-weight: 700;
  background: rgba(var(--v-theme-success), 0.1);
}
.best-tag {
  display: inline-block;
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  color: var(--cu-success-ink);
}

/* ── Teléfono: el rótulo arriba, los valores lado a lado, el encabezado fijo ─────────────── */
@media (max-width: 599.98px) {
  .cmp-table,
  .cmp-table tbody {
    display: block;
    font-size: 0.875rem;
  }
  .cmp-head {
    display: block;
    position: sticky;
    /* Debajo de la barra del sitio. */
    top: var(--cmp-top, var(--cu-header-offset));
    transition: top var(--cu-header-motion);
    z-index: 2;
    background: rgb(var(--v-theme-surface));
    border-bottom: 1px solid rgba(var(--v-border-color), 0.25);
    border-radius: 12px 12px 0 0;
  }
  .cmp-table tr {
    display: grid;
    /* Cuatro en 350 px son columnas de 78: van de a dos, en el mismo orden que el encabezado. */
    grid-template-columns: repeat(var(--cmp-phone-cols, 2), minmax(0, 1fr));
  }
  .cmp-table th,
  .cmp-table td {
    padding: 8px 10px;
    border-bottom: 0;
  }
  /* «Monoambiente» no entra en un tercio de 350 px: se parte con guion, no en cualquier letra. */
  .cmp-value {
    hyphens: auto;
  }
  .cmp-corner {
    display: none;
  }
  .cmp-model {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding-right: 30px !important;
    font-size: var(--cu-font-meta);
  }
  .cmp-model :deep(.mv-thumb) {
    width: 40px;
    height: 40px;
  }
  .cmp-model__name {
    display: -webkit-box;
    margin-top: 6px;
    line-height: 1.25;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  /* "Sacar" queda como un botón de 32 px arriba a la derecha de su columna. */
  .cmp-model__remove {
    position: absolute;
    top: 4px;
    right: 2px;
    width: 32px;
    min-width: 32px;
    height: 32px;
    padding: 0;
    margin: 0;
  }
  /* Sólo queda el ícono: sin el margen que lo separaba del texto. */
  .cmp-model__remove :deep(.v-btn__prepend) {
    margin-inline: 0;
  }
  .cmp-model__remove-text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .cmp-photos {
    grid-template-columns: repeat(var(--cmp-phone-cols, 2), minmax(0, 1fr));
    gap: 12px;
    margin-inline-start: 0;
    padding: 12px 12px 0;
  }
  .cmp-model__detail {
    font-size: var(--cu-font-meta);
  }
  .cmp-table .cmp-group th {
    grid-column: 1 / -1;
    padding-top: 20px;
  }
  .cmp-row {
    border-top: 1px solid rgba(var(--v-border-color), 0.18);
  }
  .cmp-group + .cmp-row,
  .cmp-row:first-child {
    border-top: 0;
  }
  .cmp-label {
    grid-column: 1 / -1;
    width: auto;
    padding-bottom: 0 !important;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    opacity: 0.75;
  }
  .best-tag {
    display: block;
    margin: 2px 0 0;
    padding: 0;
  }
}
</style>
