<template>
  <CarsFigureBlock
    v-if="dimensions && stage"
    title="Medidas"
    icon="mdi-ruler"
    data-testid="car-dimensions"
  >
    <template #end>
      <VChip size="small" color="primary" variant="tonal">{{ basisLabel }}</VChip>
    </template>
    <p v-if="sizeLabel" class="car-dims__size" data-testid="car-size">
      <strong>{{ sizeLabel }}</strong>
      <span>{{ sizeNote }}</span>
    </p>
    <!-- A escala: un metro mide lo mismo para la persona y para el auto. Los dibujos son grabados
         impresos como máscara con la tinta del tema (utils/carDimensions.ts). -->
    <figure class="car-dims__stage" role="img" :aria-label="ariaLabel" :style="stageStyle">
      <div class="car-dims__plot">
        <span class="car-dims__person" />
        <span class="car-dims__car" />
        <span class="car-dims__ground" />
        <span class="car-dims__length">
          <b>{{ lengthLabel }} de largo</b>
        </span>
        <span class="car-dims__height">
          <b>{{ heightLabel }}</b>
        </span>
      </div>
      <span class="car-dims__person-label">1,70 m</span>
    </figure>
    <dl class="car-dims__list">
      <div v-for="item in measures" :key="item.label">
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </div>
    </dl>
    <p class="car-dims__note">
      Dibujado a escala. {{ garage }}
      <template v-if="basisNote"> {{ basisNote }}</template>
      <template v-if="sourceUrl">
        <a :href="sourceUrl" target="_blank" rel="noopener noreferrer">Ver el artículo</a>.
      </template>
    </p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import {
  PERSON_ENGRAVING,
  dimensionsBasisLabel,
  dimensionsBasisNote,
  dimensionsStage,
  engravingFor,
  formatMetres,
  garageNote,
} from '~/utils/carDimensions'
import { carReferenceUrl, carSizeNote, formatCarSize } from '~/utils/carSize'
import type { PublicCarBodyType, PublicCarDimensions, PublicCarSize } from '~/utils/carsPublic'

/**
 * El bloque «Medidas» de la vista rápida y de la ficha de un auto: el auto de perfil con su largo
 * y su alto reales al lado de una persona de 1,70 m, las cuatro medidas, y cuánto le sobra en un
 * garaje común, y qué tamaño es entre los de su tipo (utils/carSize.ts). Sin medidas (ni del aviso
 * ni del modelo) el bloque no aparece.
 */
const props = defineProps<{
  dimensions: PublicCarDimensions | null | undefined
  body: PublicCarBodyType | null | undefined
  size?: PublicCarSize | null
}>()

const stage = computed(() => (props.dimensions ? dimensionsStage(props.dimensions) : null))
const lengthLabel = computed(() => formatMetres(props.dimensions?.lengthMm) ?? '')
const heightLabel = computed(() => formatMetres(props.dimensions?.heightMm) ?? '')
const basisLabel = computed(() => (props.dimensions ? dimensionsBasisLabel(props.dimensions) : ''))
const basisNote = computed(() => (props.dimensions ? dimensionsBasisNote(props.dimensions) : null))
const sourceUrl = computed(() => carReferenceUrl(props.dimensions))
const sizeLabel = computed(() => formatCarSize(props.size))
const sizeNote = computed(() => carSizeNote(props.size, props.body))
const garage = computed(() => (props.dimensions ? garageNote(props.dimensions) : ''))
const ariaLabel = computed(
  () =>
    `El auto mide ${lengthLabel.value} de largo y ${heightLabel.value} de alto; al lado, una persona de 1,70 m`
)

const measures = computed(() => {
  const value = props.dimensions
  if (!value) return []
  return [
    { label: 'Largo', value: formatMetres(value.lengthMm) },
    { label: 'Ancho', value: formatMetres(value.widthMm) },
    { label: 'Alto', value: formatMetres(value.heightMm) },
    { label: 'Entre ejes', value: formatMetres(value.wheelbaseMm) },
  ].filter((item): item is { label: string; value: string } => !!item.value)
})

const stageStyle = computed(() => {
  const value = stage.value
  if (!value) return {}
  return {
    '--sw': String(value.width),
    '--sh': String(value.height),
    '--car-left': String(value.carLeft),
    '--person-w': String(value.personWidth),
    '--car-l': String(value.length),
    '--car-h': String(value.carHeight),
    '--car-img': `url('${engravingFor(props.body)}')`,
    '--person-img': `url('${PERSON_ENGRAVING}')`,
  }
})
</script>

<style scoped>
.car-dims__size {
  display: grid;
  gap: 4px;
  margin: 0;
}
.car-dims__size strong {
  font-size: var(--cu-font-body);
  line-height: 1.4;
}
.car-dims__size span {
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* Aire arriba para el rótulo del largo, que va sobre el techo del auto y no puede pisar el texto
   de arriba (la captura del dueño del 12/12/2026: «5,26 m de largo» sobre «pick-up mediana»). */
.car-dims__stage {
  margin: 0;
  padding-top: 28px;
  container-type: inline-size;
}
.car-dims__plot {
  /* Un metro = 100cqw / ancho del escenario en metros, igual para todo lo que se dibuja. */
  --m: calc(100cqw / var(--sw));
  position: relative;
  aspect-ratio: var(--sw) / var(--sh);
}
.car-dims__person,
.car-dims__car {
  position: absolute;
  bottom: 0;
  background-color: var(--engraving-ink, rgb(var(--v-theme-on-surface)));
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-size: 100% 100%;
  mask-size: 100% 100%;
}
.car-dims__person {
  left: 0;
  width: calc(var(--person-w) * var(--m));
  height: calc(1.7 * var(--m));
  -webkit-mask-image: var(--person-img);
  mask-image: var(--person-img);
  opacity: 0.7;
}
.car-dims__car {
  left: calc(var(--car-left) * var(--m));
  width: calc(var(--car-l) * var(--m));
  height: calc(var(--car-h) * var(--m));
  -webkit-mask-image: var(--car-img);
  mask-image: var(--car-img);
}
.car-dims__ground {
  position: absolute;
  inset: auto 0 0;
  height: 1px;
  background: rgba(var(--v-border-color), var(--v-border-opacity));
}
.car-dims__length,
.car-dims__height {
  position: absolute;
  font-size: 0.75rem;
  line-height: 1.2;
  color: rgb(var(--v-theme-link, var(--v-theme-primary)));
  white-space: nowrap;
}
.car-dims__length {
  left: calc(var(--car-left) * var(--m));
  width: calc(var(--car-l) * var(--m));
  bottom: calc(var(--car-h) * var(--m) + 10px);
  padding-top: 3px;
  border-top: 1px solid currentColor;
  text-align: center;
}
.car-dims__length::before,
.car-dims__length::after {
  content: '';
  position: absolute;
  top: -5px;
  width: 1px;
  height: 9px;
  background: currentColor;
}
.car-dims__length::before {
  left: 0;
}
.car-dims__length::after {
  right: 0;
}
.car-dims__height {
  left: calc((var(--car-left) + var(--car-l)) * var(--m) + 6px);
  bottom: 0;
  height: calc(var(--car-h) * var(--m));
  display: flex;
  align-items: center;
  padding-left: 4px;
  border-left: 1px solid currentColor;
}
.car-dims__length b,
.car-dims__height b {
  font-weight: 600;
}
.car-dims__person-label {
  /* Centrado bajo la persona aunque el rótulo sea más ancho que el dibujo. */
  display: block;
  width: max-content;
  transform: translateX(calc(var(--person-w) * 50cqw / var(--sw) - 50%));
  padding-top: 2px;
  font-size: 0.75rem;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-dims__list {
  display: grid;
  /* Una sola fila de partes iguales: con `auto-fit` el teléfono dejaba tres arriba y «Entre ejes»
     sola abajo. Las cuatro entran desde 300 px. */
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 8px;
  margin: 4px 0 0;
  text-align: center;
}
.car-dims__list div {
  padding: 8px 4px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.car-dims__list dt {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-dims__list dd {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.car-dims__note {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
