<!--
  La lectura del catálogo en cifras, arriba del selector de tarjetas.

  Hasta el 21/12/2026 esto era un párrafo de dos oraciones («Hay 3.802 marcas con descuento, de 10
  emisores, según la lectura del…») encima de otro párrafo y de la guía: en un teléfono el selector,
  que es el control de la pantalla, quedaba una pantalla y media más abajo, y en Clarity la
  profundidad media de scroll de la página era 18 %. Las mismas cifras van ahora en una tira que se
  lee de un vistazo; el desglose (con local / sin local, cuánto tiene cada líder) está en la sección
  «Descuentos por banco», a la que lleva el último enlace.

  Se dibuja en el servidor (el resumen viaja en el HTML): es la respuesta a «¿qué tarjeta tiene más
  descuentos?» que lee el buscador.
-->
<template>
  <div v-if="summary.totals.brands" class="hub-facts">
    <ul class="hub-facts__list cu-list-reset" aria-label="El catálogo en cifras">
      <li>
        <strong>{{ fmt(summary.totals.brands) }}</strong> marcas con descuento
      </li>
      <li>
        <strong>{{ fmt(summary.totals.locations) }}</strong> locales
      </li>
      <li>
        <strong>{{ fmt(summary.totals.issuers) }}</strong>
        {{ summary.totals.issuers === 1 ? 'emisor' : 'emisores' }}
      </li>
      <li v-if="byBrands">
        Más marcas: <strong>{{ byBrands.name }}</strong>
      </li>
      <li v-if="byLocations && byLocations.bankId !== byBrands?.bankId">
        Más locales: <strong>{{ byLocations.name }}</strong>
      </li>
    </ul>
    <p class="hub-facts__meta text-caption text-medium-emphasis mb-0">
      <template v-if="readLabel">Lectura del {{ readLabel }}. </template>Datos de
      <a
        class="cu-link"
        href="https://bankos.uy"
        target="_blank"
        rel="noopener nofollow"
        translate="no"
        >Bankos</a
      >
      y
      <a
        class="cu-link"
        href="https://tengui.app"
        target="_blank"
        rel="noopener nofollow"
        translate="no"
        >Tengui</a
      >. <a class="cu-link" href="#comparacion-por-emisor">Comparar emisores</a>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { HubSummary } from '~/utils/bankosHub'

const props = defineProps<{
  summary: HubSummary
  /** La fecha de la lectura, ya en palabras («21 de diciembre de 2026»). */
  readLabel: string
}>()

const byBrands = computed(() => props.summary.leaders.byBrands)
const byLocations = computed(() => props.summary.leaders.byLocations)

const numberFormat = new Intl.NumberFormat('es-UY')
function fmt(n: number): string {
  return numberFormat.format(n)
}
</script>

<style scoped>
.hub-facts {
  display: grid;
  gap: 4px;
  max-width: 75ch;
}
/* Una línea de datos separados por un punto medio; en un teléfono corta donde entra. */
.hub-facts__list {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 0;
  font-size: 0.875rem;
  line-height: 1.5;
}
.hub-facts__list li:not(:last-child)::after {
  content: '·';
  margin-inline: 8px;
  opacity: 0.5;
}
.hub-facts__list strong {
  font-variant-numeric: tabular-nums;
}
</style>
