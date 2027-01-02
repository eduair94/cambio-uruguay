<template>
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="clear"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Buscar en el título"
      placeholder="Ej.: Onix LTZ"
      persistent-placeholder
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
    />
    <VSelect
      v-model="draft.brand"
      :items="brandItems"
      label="Marca"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="draft.model = ''"
    />
    <VSelect
      v-if="draft.brand && facets.models?.length"
      v-model="draft.model"
      :items="modelItems"
      label="Modelo"
      density="comfortable"
      variant="outlined"
      hide-details
    />
    <VSelect
      v-model="draft.body"
      :items="bodyItems"
      label="Carrocería"
      hide-details
      density="comfortable"
      variant="outlined"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Carrocería"
          text="Del aviso o de los demás avisos del mismo modelo"
        />
      </template>
    </VSelect>
    <VSelect
      v-model="draft.size"
      :items="sizeItems"
      label="Tamaño"
      placeholder="Cualquier tamaño"
      hide-details
      multiple
      clearable
      density="comfortable"
      variant="outlined"
      data-testid="car-filter-size"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Tamaño"
          text="Por el largo, entre los de su tipo. Sin medidas, el aviso no aparece"
        />
      </template>
    </VSelect>
    <!-- Varios a la vez, como «Tipo» en alquileres: quien quiere un eléctrico casi siempre
         mira también los híbridos. -->
    <VSelect
      v-model="draft.fuel"
      :items="fuelItems"
      label="Combustible"
      placeholder="Cualquier combustible"
      persistent-placeholder
      multiple
      chips
      closable-chips
      clearable
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="car-filter-fuel"
    />
    <!-- Sólo la cumple un eléctrico con el dato: con otro combustible elegido no dejaría ninguno. -->
    <VSelect
      v-if="rangeApplies"
      v-model="draft.autonomiaMin"
      :items="rangeItems"
      label="Autonomía, desde"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="car-filter-range"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Autonomía"
          text="Km con una carga, sólo en eléctricos: lo que dice el aviso o lo oficial de su versión. En uso real es menos"
        />
      </template>
    </VSelect>
    <!-- Un 0 km no tiene años ni kilómetros que elegir, ni velocidad de venta medida: `onlyNew` saca
         esos campos (utils/cars.ts#normalizeCarsQuery los ignora). -->
    <DirectoryRangeFields
      v-if="!onlyNew"
      v-model:min="draft.yearMin"
      v-model:max="draft.yearMax"
      label="Año"
      from-example="Ej.: 2015"
      to-example="Ej.: 2022"
    />
    <DirectoryRangeFields
      v-model:min="draft.priceMin"
      v-model:max="draft.priceMax"
      label="Precio en US$"
      from-example="Ej.: 5000"
      to-example="Ej.: 9000"
    />
    <!-- Cómo se paga va al lado del precio: para quien compra en cuotas, la entrega ES el precio. -->
    <DirectoryAdvertFactsFields
      v-model:dice="draft.dice"
      v-model:entrega="draft.entregaMax"
      :claims="CAR_ADVERT_CLAIMS"
      :counts="facets.claims"
    />
    <VTextField
      v-if="!onlyNew"
      v-model="draft.kmMax"
      label="Km máximo"
      placeholder="Ej.: 80000"
      persistent-placeholder
      inputmode="numeric"
      density="comfortable"
      variant="outlined"
      hide-details
    />
    <VSelect
      v-if="!onlyNew"
      v-model="draft.sale"
      :items="saleItems"
      label="Velocidad de venta"
      placeholder="Cualquier velocidad"
      hide-details
      multiple
      clearable
      density="comfortable"
      variant="outlined"
      data-testid="car-filter-sale"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Velocidad de venta"
          text="Cuántos autos como éste se van en menos de 4 semanas, por modelo, precio y vendedor"
        />
      </template>
    </VSelect>
    <VSelect
      v-model="draft.puntaje"
      :items="ratingItems"
      label="Puntaje de sus dueños"
      placeholder="Cualquier puntaje"
      hide-details
      multiple
      clearable
      density="comfortable"
      variant="outlined"
      data-testid="car-filter-puntaje"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Puntaje de sus dueños"
          text="De 1 a 5, por modelo, según quienes lo tienen o lo tuvieron; un modelo con pocas opiniones no tiene puntaje y no aparece al filtrar"
        />
      </template>
    </VSelect>
    <!-- Repuestos del modelo y año: dos ejes, juntos bajo una leyenda con el peso de «Año» (RangeFields). -->
    <fieldset class="car-filters__group-fields car-filters__parts" data-testid="car-filters-parts">
      <legend class="car-filters__legend">Repuestos</legend>
      <VSelect
        v-model="draft.rep"
        :items="partsEaseItems"
        label="Facilidad"
        placeholder="Cualquiera"
        multiple
        clearable
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="car-filter-rep"
      />
      <VSelect
        v-model="draft.repcosto"
        :items="partsCostItems"
        label="Precio"
        placeholder="Cualquier precio"
        multiple
        clearable
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="car-filter-repcosto"
      >
        <template #append-inner>
          <DirectoryFieldHelp
            label="Repuestos"
            text="Medido en avisos de repuestos nuevos de Mercado Libre para el modelo y año; un auto sin medición no aparece al filtrar"
          />
        </template>
      </VSelect>
    </fieldset>
    <!-- El costo de tenerlo: con qué kilómetros y seguro se mira, y los dos topes. Abierto en la
         columna de escritorio; en el cajón de mobile, cerrado salvo que ya haya uno puesto. -->
    <CollapsibleSection
      v-model:open="costOpen"
      class="car-filters__group"
      :eager="translatedBody || !mobile"
    >
      <template #title>
        <span data-testid="car-filters-cost">
          Costo de tenerlo
          <span v-if="costCount" class="car-filters__count">({{ costCount }})</span>
        </span>
      </template>
      <div class="car-filters__group-fields">
        <VSelect
          v-model="draft.costMax"
          :items="costMonthItems"
          label="Costo por mes, hasta"
          density="comfortable"
          variant="outlined"
          hide-details
          data-testid="car-filter-cost"
        />
        <VSelect
          v-model="draft.patenteMax"
          :items="patenteItems"
          label="Patente por año, hasta"
          density="comfortable"
          variant="outlined"
          hide-details
          data-testid="car-filter-patente"
        />
        <VSelect
          v-model="draft.costKm"
          :items="costKmItems"
          label="Kilómetros que hacés por año"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-model="draft.cover"
          :items="coverItems"
          label="Sumar seguro"
          hide-details
          density="comfortable"
          variant="outlined"
          data-testid="car-filter-cover"
        >
          <template #append-inner>
            <DirectoryFieldHelp
              label="Sumar seguro"
              text="Rango de lo que declaran los avisos según el precio del auto, no una cotización"
            />
          </template>
        </VSelect>
        <p class="text-caption text-medium-emphasis mb-0">
          Incluye combustible, patente, SOA y mantenimiento.
          {{
            onlyNew
              ? 'La patente es una estimación con la regla de un 0 km, sobre el precio que se pide.'
              : 'La patente sale de lo que declaran los avisos del mismo modelo y año; con «≈», es una estimación.'
          }}
        </p>
      </div>
    </CollapsibleSection>
    <!--
      Marca, carrocería, año, precio y kilómetros son con los que se empieza. El resto vive acá
      adentro para que el cajón de mobile se pueda recorrer de una: son once campos más y
      empujaban lo importante fuera de la primera pantalla. Se abre solo si ya hay alguno puesto,
      así un filtro vigente nunca queda escondido.
    -->
    <!--
      No se monta hasta la primera vez que se abre (`:eager`, que sólo vale con el cuerpo
      traducido): eran doce controles de Vuetify, cerca de la mitad de los ~470 nodos que sumaba
      abrir el cajón, y nadie los veía. Abierto una vez queda montado, así el panel se cierra con
      su animación. Los valores no viven en los controles sino en `draft`, así que lo elegido acá
      o lo que trae la URL se sigue aplicando con el grupo cerrado. En una página con el cuerpo
      traducido por máquina se monta siempre (ver `translatedBody`).
    -->
    <CollapsibleSection
      v-model:open="moreOpen"
      class="car-filters__group car-filters__more"
      :eager="translatedBody"
    >
      <template #title>
        <span data-testid="car-filters-more">
          Más filtros
          <span v-if="moreCount" class="car-filters__count">({{ moreCount }})</span>
        </span>
      </template>
      <div class="car-filters__group-fields">
        <VSelect
          v-model="draft.l100Max"
          :items="consumptionItems"
          label="Consumo"
          hide-details
          density="comfortable"
          variant="outlined"
        >
          <template #append-inner>
            <DirectoryFieldHelp label="Consumo" text="Del aviso o estimado por modelo" />
          </template>
        </VSelect>
        <VSelect
          v-model="draft.transmission"
          :items="transmissionItems"
          label="Caja"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-model="draft.doors"
          :items="doorItems"
          label="Puertas"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-model="draft.color"
          :items="colorItems"
          label="Color"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-model="draft.department"
          :items="departmentItems"
          label="Departamento"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-model="draft.seller"
          :items="sellerItems"
          label="Vende"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-model="draft.sinceDays"
          :items="sinceItems"
          label="Publicado"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-if="!onlyNew && (facets.sources?.length ?? 0) > 1"
          v-model="draft.source"
          :items="sourceItems"
          label="Fuente"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VCheckbox
          v-model="draft.priceDrop"
          label="Bajó de precio"
          density="compact"
          hide-details
        />
        <VCheckbox
          v-if="!onlyNew"
          v-model="draft.opportunity"
          label="Sólo oportunidades"
          density="compact"
          hide-details
        />
        <VCheckbox
          v-if="!onlyNew"
          v-model="draft.noRisk"
          label="Sin deuda ni choque declarados"
          density="compact"
          hide-details
        />
        <VCheckbox
          v-if="!onlyNew"
          v-model="draft.dealerBelow"
          :label="CAR_DEALER_BELOW_LABEL"
          density="compact"
          hide-details
        />
        <p class="text-caption text-medium-emphasis mb-0">
          Puertas y color salen de la ficha del aviso; un aviso que no los declara no aparece cuando
          filtrás por ellos.
          <template v-if="!onlyNew">
            «Sin deuda ni choque declarados» quiere decir que el vendedor no lo menciona, no que el
            auto esté libre. Lo que pagaría una automotora es una estimación (la cuenta está en cada
            ficha), no una oferta.
          </template>
        </p>
      </div>
    </CollapsibleSection>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { CAR_ADVERT_CLAIMS } from '~/utils/advertFacts'
import { CAR_SALE_SPEEDS, CAR_SALE_SPEED_LABELS } from '~/utils/carSaleSpeed'
import {
  CAR_PARTS_COSTS,
  CAR_PARTS_COST_LABELS,
  CAR_PARTS_EASES,
  CAR_PARTS_EASE_LABELS,
} from '~/utils/carParts'
import { CAR_REVIEW_BANDS, CAR_REVIEW_BAND_LABELS } from '~/utils/carReviews'
import { CAR_RANGE_STEPS } from '~/utils/carElectric'
import { CAR_SIZES, CAR_SIZE_LABELS } from '~/utils/carSize'
import {
  CAR_BODY_LABELS,
  CAR_COLORS,
  CAR_COLOR_LABELS,
  CAR_DEPARTMENTS,
  CAR_DEALER_BELOW_LABEL,
  CAR_DOOR_OPTIONS,
  CAR_FUELS,
  CAR_FUEL_LABELS,
  CAR_CONSUMPTION_STEPS,
  CAR_SELLERS,
  CAR_SELLER_LABELS,
  CAR_SINCE_STEPS,
  CAR_SWITCHES,
  CAR_TRANSMISSIONS,
  CAR_TRANSMISSION_LABELS,
  carsQueryCleared,
  normalizeCarsQuery,
  type CarFacet,
  type CarsQuery,
} from '~/utils/cars'
import { economyCapLabel } from '~/utils/carEconomyUnits'
import { isAutoTranslateLocale } from '~/utils/autoTranslate'
import {
  CAR_COST_COVERS,
  CAR_COST_COVER_LABELS,
  CAR_COST_DEFAULT,
  CAR_COST_KM,
  CAR_COST_MONTH_STEPS,
  CAR_PATENTE_STEPS,
  formatCarUyu,
} from '~/utils/carOwnership'

const props = withDefaults(
  defineProps<{
    query: CarsQuery
    facets: {
      brands: CarFacet[]
      models: CarFacet[]
      departments: CarFacet[]
      sources: CarFacet[]
      bodies: CarFacet[]
      sizes?: CarFacet[]
      saleSpeeds?: CarFacet[]
      partsEases?: CarFacet[]
      partsCosts?: CarFacet[]
      ratings?: CarFacet[]
      claims?: CarFacet[]
    }
    /** En mobile los filtros son un cajón a pantalla completa; en desktop, la columna de siempre. */
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: CarsQuery]; 'update:open': [value: boolean] }>()
/** El buscador de los 0 km: sin los filtros que sólo dicen algo de un usado. */
const onlyNew = computed(() => props.query.estado === '0km')

const toDraft = (query: CarsQuery) => ({
  q: query.q as string | null,
  brand: query.brand,
  model: query.model,
  yearMin: query.yearMin?.toString() ?? '',
  yearMax: query.yearMax?.toString() ?? '',
  priceMin: query.priceMin?.toString() ?? '',
  priceMax: query.priceMax?.toString() ?? '',
  dice: [...query.dice] as string[],
  entregaMax: query.entregaMax?.toString() ?? '',
  kmMax: query.kmMax?.toString() ?? '',
  l100Max: query.l100Max?.toString() ?? '',
  autonomiaMin: query.autonomiaMin?.toString() ?? '',
  fuel: [...query.fuel] as string[],
  transmission: query.transmission as string,
  body: query.body as string,
  size: [...query.size] as string[],
  sale: [...query.sale] as string[],
  rep: [...query.rep] as string[],
  repcosto: [...query.repcosto] as string[],
  puntaje: [...query.puntaje] as string[],
  doors: query.doors?.toString() ?? '',
  color: query.color,
  department: query.department,
  seller: query.seller as string,
  source: query.source as string,
  priceDrop: query.priceDrop,
  opportunity: query.opportunity,
  noRisk: query.noRisk,
  dealerBelow: query.dealerBelow,
  sinceDays: query.sinceDays?.toString() ?? '',
  costKm: String(query.costKm),
  cover: query.cover as string,
  costMax: query.costMax?.toString() ?? '',
  patenteMax: query.patenteMax?.toString() ?? '',
})
const draft = reactive(toDraft(props.query))
// La columna de escritorio aplica sola; el cajón del celular espera «Ver N avisos».
const live = useLiveFilters(
  () => draft,
  apply,
  () => !props.mobile
)
watch(
  () => props.query,
  next => {
    Object.assign(draft, toDraft(next))
    live.synced()
  }
)

/** Cuántos de los campos de "Más filtros" están puestos: el grupo se abre solo si hay alguno. */
const moreCount = computed(
  () =>
    [
      draft.l100Max,
      draft.transmission,
      draft.doors,
      draft.color,
      draft.department,
      draft.seller,
      draft.sinceDays,
      draft.source,
    ].filter(Boolean).length + CAR_SWITCHES.filter(key => draft[key]).length
)
const moreOpen = ref(moreCount.value > 0)
const costCount = computed(
  () =>
    [
      draft.costMax,
      draft.patenteMax,
      draft.cover !== CAR_COST_DEFAULT.cover,
      draft.costKm !== String(CAR_COST_DEFAULT.km),
    ].filter(Boolean).length
)
const costOpen = ref(!props.mobile || costCount.value > 0)
watch(moreCount, count => {
  if (count > 0) moreOpen.value = true
})

/*
 * En /en/, /pt/ y los demás idiomas por máquina el grupo se monta aunque esté cerrado. La
 * traducción del cuerpo (plugins/auto-translate.ts) manda al navegador sólo las frases que usó el
 * HTML del servidor, y lo que se monta después sin estar en ese mapa queda en español: «Más
 * filtros» abriría un bloque en castellano adentro de una página en inglés. Se lee una sola vez,
 * del estado que el servidor deja en el payload, así que servidor y navegador dibujan lo mismo; el
 * idioma sale de la URL, no del visitante.
 */
const autoTranslate = useState<{ locale: string; embargoed: boolean } | null>('auto-translate')
const translatedBody =
  !!autoTranslate.value &&
  isAutoTranslateLocale(autoTranslate.value.locale) &&
  !autoTranslate.value.embargoed

/*
 * Toda faceta se lee con `?? []`. No es paranoia de tipos: durante una ventana de despliegue
 * el navegador ya tiene el JS nuevo y la API todavía contesta el JSON viejo, sin la faceta
 * recién agregada. Medido con `bodies`: `facets.bodies.length` tiraba
 * "Cannot read properties of undefined (reading 'length')", el render del panel moría y el
 * cajón de filtros no abría nunca — el botón no hacía nada y no había error al tocarlo.
 */
const facet = (rows: CarFacet[] | undefined) =>
  (rows ?? []).map(row => ({ title: `${row.name} (${row.count})`, value: row.slug }))

const brandItems = computed(() => [
  { title: 'Todas las marcas', value: '' },
  ...facet(props.facets.brands),
])
const modelItems = computed(() => [
  { title: 'Todos los modelos', value: '' },
  ...facet(props.facets.models),
])
// La lista sale de la faceta —cuenta los avisos que hay con los demás filtros puestos— y cae a las
// etiquetas completas cuando todavía no llegó la respuesta.
const bodyItems = computed(() => [
  { title: 'Cualquier carrocería', value: '' },
  ...(props.facets.bodies?.length
    ? facet(props.facets.bodies)
    : Object.entries(CAR_BODY_LABELS).map(([value, title]) => ({ title, value }))),
])
const sizeItems = computed(() =>
  props.facets.sizes?.length
    ? facet(props.facets.sizes)
    : CAR_SIZES.map(value => ({ title: CAR_SIZE_LABELS[value], value }))
)
const saleItems = computed(() =>
  props.facets.saleSpeeds?.length
    ? facet(props.facets.saleSpeeds)
    : CAR_SALE_SPEEDS.map(value => ({ title: CAR_SALE_SPEED_LABELS[value], value }))
)
const partsEaseItems = computed(() =>
  props.facets.partsEases?.length
    ? facet(props.facets.partsEases)
    : CAR_PARTS_EASES.map(value => ({ title: CAR_PARTS_EASE_LABELS[value], value }))
)
const partsCostItems = computed(() =>
  props.facets.partsCosts?.length
    ? facet(props.facets.partsCosts)
    : CAR_PARTS_COSTS.map(value => ({ title: CAR_PARTS_COST_LABELS[value], value }))
)
const ratingItems = computed(() =>
  props.facets.ratings?.length
    ? facet(props.facets.ratings)
    : CAR_REVIEW_BANDS.map(value => ({ title: CAR_REVIEW_BAND_LABELS[value], value }))
)
const fuelItems = CAR_FUELS.map(value => ({ title: CAR_FUEL_LABELS[value], value }))
// En la unidad que eligió la persona; el valor del filtro sigue siendo litros cada 100 km.
const { unit: economyUnit } = useCarEconomyUnit()
const consumptionItems = computed(() => [
  { title: 'Cualquier consumo', value: '' },
  ...CAR_CONSUMPTION_STEPS.map(value => ({
    title: economyCapLabel(value, economyUnit.value),
    value: String(value),
  })),
])
/** Los escalones, más el valor de la URL si alguien lo escribió a mano: un filtro vigente se ve. */
const steps = (
  values: readonly number[],
  current: string,
  label: (value: number) => string,
  none = 'Sin tope'
) => [
  { title: none, value: '' },
  ...[...new Set([...values, ...(current ? [Number(current)] : [])])]
    .sort((a, b) => a - b)
    .map(value => ({ title: label(value), value: String(value) })),
]
const costMonthItems = computed(() => steps(CAR_COST_MONTH_STEPS, draft.costMax, formatCarUyu))
const rangeItems = computed(() =>
  steps(CAR_RANGE_STEPS, draft.autonomiaMin, value => `${value} km`, 'Cualquier autonomía')
)
const rangeApplies = computed(() => !draft.fuel?.length || draft.fuel.includes('electrico'))
watch(rangeApplies, applies => {
  if (!applies) draft.autonomiaMin = ''
})
const patenteItems = computed(() =>
  steps(CAR_PATENTE_STEPS, draft.patenteMax, value =>
    value === 0 ? 'No paga (hasta 1975)' : formatCarUyu(value)
  )
)
const costKmItems = CAR_COST_KM.map(value => ({
  title: `${value.toLocaleString('es-UY')} km`,
  value: String(value),
}))
const coverItems = CAR_COST_COVERS.map(value => ({ title: CAR_COST_COVER_LABELS[value], value }))
const transmissionItems = [
  { title: 'Cualquier caja', value: '' },
  ...CAR_TRANSMISSIONS.map(value => ({ title: CAR_TRANSMISSION_LABELS[value], value })),
]
const departmentItems = [
  { title: 'Todo el país', value: '' },
  ...CAR_DEPARTMENTS.map(value => ({ title: value, value })),
]
const sellerItems = [
  { title: 'Dueño o automotora', value: '' },
  ...CAR_SELLERS.map(value => ({ title: CAR_SELLER_LABELS[value], value })),
]
const doorItems = [
  { title: 'Cualquier cantidad', value: '' },
  ...CAR_DOOR_OPTIONS.map(value => ({ title: `${value} puertas`, value: String(value) })),
]
const colorItems = [
  { title: 'Cualquier color', value: '' },
  ...CAR_COLORS.map(value => ({ title: CAR_COLOR_LABELS[value] ?? value, value })),
]
const sinceItems = [
  { title: 'Cuando sea', value: '' },
  ...CAR_SINCE_STEPS.map(value => ({
    title: value === 1 ? 'Hoy' : `En los últimos ${value} días`,
    value: String(value),
  })),
]

const sourceItems = computed(() => [
  { title: 'Todas las fuentes', value: '' },
  ...facet(props.facets.sources),
])

function apply() {
  // VTextField `clearable` sets the model to null; the query normalizer only accepts strings.
  // Los interruptores viajan como "1" porque es lo único que el normalizador acepta como encendido.
  emit(
    'apply',
    normalizeCarsQuery({
      ...draft,
      q: draft.q ?? '',
      // `clearable` deja null en una lista.
      fuel: draft.fuel ?? [],
      size: draft.size ?? [],
      sale: draft.sale ?? [],
      rep: draft.rep ?? [],
      repcosto: draft.repcosto ?? [],
      puntaje: draft.puntaje ?? [],
      ...Object.fromEntries(CAR_SWITCHES.map(key => [key, draft[key] ? '1' : ''])),
      estado: props.query.estado,
      sort: props.query.sort,
      // Sin campo propio acá: viene en el enlace de una alerta y vale mientras se miren oportunidades.
      tier: draft.opportunity ? props.query.tier : '',
    })
  )
}
function clear() {
  emit('apply', carsQueryCleared(props.query))
}
</script>

<style scoped>
.car-filters__group {
  margin-top: 4px;
}
.car-filters__count {
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-filters__group-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 8px;
}
.car-filters__parts {
  border: 0;
  margin: 0;
  padding: 0 0 8px;
  min-width: 0;
}
/* El rol Label de DESIGN.md, igual que la leyenda de «Año» y «Precio en US$» (directory/RangeFields.vue). */
.car-filters__legend {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.4;
  margin-bottom: 6px;
  padding: 0;
}
</style>
