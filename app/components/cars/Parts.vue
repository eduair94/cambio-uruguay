<template>
  <CarsFigureBlock v-if="car.parts" title="Repuestos" icon="mdi-car-wrench" data-testid="car-parts">
    <template #end>
      <VChip size="small" color="primary" variant="tonal">{{ car.year }}</VChip>
    </template>

    <!-- Mientras llega el detalle (o si no llega), el resumen que ya trae el aviso. -->
    <p v-if="!detail" class="car-parts__summary" data-testid="car-parts-summary">
      {{ carPartsCardText(car.parts) }}
    </p>

    <template v-else>
      <dl class="car-parts__groups">
        <div
          v-for="row in rows"
          :key="row.group"
          class="car-parts__row"
          :data-testid="`car-parts-${row.group}`"
        >
          <dt>{{ CAR_PARTS_GROUP_LABELS[row.group] }}</dt>
          <dd>
            <span
              v-if="row.ease"
              class="car-parts__ease"
              :class="{ 'car-parts__ease--hard': row.ease === 'dificil' }"
              ><LevelMeter :level="EASE_LEVELS[row.ease]" />{{
                CAR_PARTS_EASE_LABELS[row.ease]
              }}</span
            >
            <span v-if="row.cost" class="car-parts__cost">{{ row.cost }}</span>
            <span v-if="row.notApplicable" class="car-parts__muted">No aplica: es eléctrico</span>
            <span v-else-if="!row.ease && !row.cost" class="car-parts__muted">sin medir</span>
          </dd>
        </div>
      </dl>

      <p v-if="detail.year.grade.hitUyu" class="car-parts__hit" data-testid="car-parts-hit">
        Un golpe delantero típico: ~{{ uyu(detail.year.grade.hitUyu) }} en piezas
      </p>

      <CollapsibleSection>
        <template #title>Ver las {{ detail.year.parts.length }} piezas</template>
        <DataTableTools
          :headers="headers"
          :items="items"
          :tools="false"
          density="compact"
          data-testid="car-parts-table"
        >
          <template #item.state="{ item }">
            <span :class="{ 'car-parts__ease--hard': item.state === 'sin_oferta' }">{{
              carPartsStateText(item.state)
            }}</span>
          </template>
          <template #item.median="{ item }">{{
            item.median === null ? '—' : uyu(item.median)
          }}</template>
          <template #item.usedFrom="{ item }">
            <!-- `nofollow`: una lista filtrada, `noindex` (nuxt.config.ts, robots). -->
            <NuxtLink v-if="item.used" :to="item.used.to" rel="nofollow" class="cu-link">{{
              item.used.label
            }}</NuxtLink>
            <template v-else>—</template>
          </template>
        </DataTableTools>
      </CollapsibleSection>
    </template>

    <p class="car-parts__note">
      Avisos de repuestos nuevos en Mercado Libre que nombran el modelo y sirven para el
      {{ car.year }}<template v-if="readAt">, leídos el {{ formatCarDate(readAt) }}</template
      >. Sin mano de obra ni pintura.
      <template v-if="detail?.used.length"
        >La usada es la más barata publicada hoy; confirmá con el vendedor que sirve.</template
      >
    </p>
  </CarsFigureBlock>
  <!-- Sin medir no es «no hay»: se dice, con dónde buscarlos. -->
  <CarsFigureBlock
    v-else-if="!car.closed"
    title="Repuestos"
    icon="mdi-car-wrench"
    data-testid="car-parts-unmeasured"
  >
    <p class="car-parts__hit">
      No medimos los de este modelo y año: no quiere decir que no haya. Preguntá antes de señar.
    </p>
    <ul class="cu-list-reset car-parts__where">
      <li>
        <a
          :href="searchUrl"
          target="_blank"
          rel="noopener nofollow"
          class="cu-link car-parts__find"
        >
          Buscarlos en Mercado Libre
        </a>
      </li>
      <li>
        <NuxtLink
          :to="localePath('/desarmaderos-de-autos-uruguay')"
          class="cu-link car-parts__find"
        >
          Desarmaderos por zona
        </NuxtLink>
      </li>
    </ul>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import { CAR_PART_LABELS } from '~/utils/carAdvisorFigures'
import {
  CAR_PARTS_EASE_LABELS,
  CAR_PARTS_GROUPS,
  CAR_PARTS_GROUP_LABELS,
  CAR_PARTS_USED_SEARCH,
  carPartsCardText,
  carPartsIndexPhrase,
  carPartsStateText,
  type CarPartsYearResponse,
} from '~/utils/carParts'
import { carPartsLocation, carPartsNormalizeQuery } from '~/utils/carPartsDirectory'
import { formatCarDate, type CarListing } from '~/utils/cars'
import type { PublicCarPartKey, PublicCarPartsEase } from '~/utils/carsPublic'

/**
 * El bloque «Repuestos» de la vista rápida y de la ficha de un auto: qué tan fácil se consiguen y
 * cuánto cuestan las piezas de un choque, de una rotura grande y del service, para su modelo y año
 * (classes/autos/repuestosGrade.ts). Sin calificación lo dice y manda a buscarlos: hasta el 31/12/2026 no
 * aparecía nada, y quien miraba un eléctrico recién llegado no sabía si había repuestos. El detalle por pieza se pide al abrir, en el navegador.
 */
const props = defineProps<{ car: CarListing }>()
const localePath = useLocalePath()
const searchUrl = computed(
  () => `https://listado.mercadolibre.com.uy/repuestos-${props.car.marketSlug}`
)

const { data } = useLazyFetch<CarPartsYearResponse>(
  () => `/api/cars/repuestos/${props.car.marketSlug}`,
  {
    query: computed(() => ({ year: props.car.year })),
    server: false,
    immediate: !!props.car.parts,
    // Una función: en la ficha, «anterior/siguiente» reusa el componente con otro auto.
    key: () => `car-parts-${props.car.marketSlug}-${props.car.year}`,
  }
)
const detail = computed(() => (props.car.parts ? (data.value ?? null) : null))
const readAt = computed(() => detail.value?.readAt || props.car.parts?.readAt || '')

const uyu = (value: number): string => `$ ${Math.round(value).toLocaleString('es-UY')}`
const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

const EASE_LEVELS: Record<PublicCarPartsEase, 1 | 2 | 3> = { dificil: 1, regular: 2, facil: 3 }

const rows = computed(() =>
  CAR_PARTS_GROUPS.map(group => {
    const grade = detail.value!.year.groups[group]
    return {
      group,
      ease: grade.ease,
      cost: grade.costIndex ? capitalize(carPartsIndexPhrase(grade.costIndex)) : null,
      // Un eléctrico no tiene tapa de cilindro, radiador ni motor de arranque (repuestosGrade.ts).
      notApplicable: group === 'mecanica' && props.car.fuel === 'electrico',
    }
  })
)

const headers = computed(() => [
  { title: 'Pieza', key: 'label' },
  { title: 'Se consigue', key: 'state' },
  { title: 'Nueva', key: 'median', align: 'end' as const },
  ...(detail.value?.used.length
    ? [{ title: 'Usada, desde', key: 'usedFrom', align: 'end' as const }]
    : []),
])
/** «$ 2.400 (3 avisos)», con el salto a esos avisos en el directorio de repuestos. */
function usedOf(key: PublicCarPartKey) {
  const offer = detail.value!.used.find(row => row.key === key)
  if (!offer) return null
  const { path, query } = carPartsLocation(
    carPartsNormalizeQuery({
      marca: props.car.brandSlug,
      modelo: props.car.marketSlug,
      anio: String(props.car.year),
      estado: 'usado',
      ...CAR_PARTS_USED_SEARCH[key],
    })
  )
  return {
    label: `${uyu(offer.fromUyu)} (${offer.count} ${offer.count === 1 ? 'aviso' : 'avisos'})`,
    to: localePath({ path, query }),
  }
}
const items = computed(() =>
  (detail.value?.year.parts ?? []).map(part => ({
    key: part.key,
    label: CAR_PART_LABELS[part.key],
    state: part.state,
    median: part.median,
    used: usedOf(part.key),
    // Lo que ordena la columna: la celda dibuja un enlace.
    usedFrom: detail.value!.used.find(offer => offer.key === part.key)?.fromUyu ?? null,
  }))
)
</script>

<style scoped>
.car-parts__summary {
  margin: 0;
  font-weight: 600;
}
.car-parts__groups {
  display: grid;
  margin: 0;
}
.car-parts__row {
  display: grid;
  gap: 2px;
  padding-block: 8px;
}
.car-parts__row + .car-parts__row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.car-parts__row dt {
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-parts__row dd {
  margin: 0;
  display: grid;
  gap: 2px;
  font-size: 0.875rem;
}
.car-parts__ease {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  font-weight: 600;
}
.car-parts__cost {
  font-size: 0.8rem;
}
/* Ámbar, nunca rojo: el rojo es sólo para borrar algo (DESIGN.md). */
.car-parts__ease--hard {
  color: var(--cu-warning-ink);
}
.car-parts__hit {
  margin: 0;
  font-size: 0.875rem;
}
.car-parts__where {
  display: flex;
  flex-wrap: wrap;
  column-gap: 16px;
}
/* Alto para el dedo sin abrir el renglón. */
.car-parts__find {
  display: inline-block;
  padding-block: 6px;
}
.car-parts__muted,
.car-parts__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-parts__note {
  margin: 0;
  font-size: 0.75rem;
}
</style>
