<!--
  Las cuentas de abrir un rubro en una zona: qué dejaría por mes, cuánto hay que poner, en cuánto se recupera y si conviene
  comprar el local. Los números que estima la página se pueden cambiar y todo se vuelve a calcular en el navegador.
  Con `start` son las de un local publicado: arrancan con su precio, su tamaño y lo que vendería en esa cuadra.
  La cuenta: utils/negocioRentabilidad.ts.
-->
<template>
  <div class="case">
    <SurfaceCard accent>
      <h3 class="cu-block-title">
        <template v-if="month.profitUyu > 0">Con estos números, cierra</template>
        <template v-else-if="month.takesUyu > 0">
          Deja algo, pero menos de lo que ganarías empleado
        </template>
        <template v-else>Con estos números, pierde plata</template>
      </h3>
      <BulletList class="mt-2">
        <li v-if="limits.breakEvenUyu === null">
          Con ese costo de mercadería no alcanza, venda lo que venda.
        </li>
        <li v-else>
          Para cubrir los costos y el sueldo del dueño tiene que vender
          <strong>{{ roughPesos(limits.breakEvenUyu) }}</strong> por mes.
          <template v-if="typeof typed.salesUyu === 'number'">Pusiste</template>
          <template v-else>Estimamos</template> {{ roughPesos(setup.salesUyu) }}.
        </li>
        <li v-if="owned">
          Ya descontamos los impuestos, el seguro y los arreglos del local. Alquiler no pagás.
        </li>
        <li v-else-if="limits.maxRentUyu">
          Aguanta un alquiler de hasta <strong>{{ roughPesos(limits.maxRentUyu) }}</strong
          >.
          <template v-if="typeof typed.rentUyu === 'number'">Pusiste</template>
          <template v-else-if="rentIsKnown">Por este piden</template>
          <template v-else>Un local así pide</template> {{ roughPesos(setup.rentUyu) }}.
        </li>
        <li v-else>Ni sin pagar alquiler llegaría a cubrirlos.</li>
      </BulletList>
    </SurfaceCard>

    <StatRow :stats="stats" data-testid="caso-numeros">
      <template #default="{ stat }">
        <StatTile :label="stat.label" :value="stat.value">
          <template #note>
            <template v-if="stat.label === LABELS.takes">
              Entre {{ roughPesos(shown.profitRange.low + month.ownerPayUyu) }} y
              {{ roughPesos(shown.profitRange.high + month.ownerPayUyu) }} en 8 de cada 10 casos
            </template>
            <template v-else-if="stat.label === LABELS.entry">
              <template v-if="owned">Con el local, la escritura y los primeros meses</template>
              <template v-else>Con la firma del alquiler y los primeros meses</template>
            </template>
            <template v-else-if="stat.label === LABELS.payback">
              Rinde {{ percent((owned ?? result).roiPct) }} por año, ya pagado el sueldo del dueño
            </template>
            <template v-else-if="owned">
              Cubrirían los costos y el sueldo del dueño si pagaran alquiler
            </template>
            <template v-else>Cubrirían los costos y el sueldo del dueño</template>
          </template>
        </StatTile>
      </template>
    </StatRow>

    <div class="case__halves">
      <section>
        <h3 class="cu-block-title mb-3">En un mes normal</h3>
        <NegocioNichosAmounts :rows="monthRows" caption="Ventas y costos de un mes" />
      </section>

      <section>
        <h3 class="cu-block-title mb-3">Cambiá los números</h3>
        <div class="case__inputs">
          <DecimalField
            v-for="field in fields"
            :key="field.key"
            :model-value="typed[field.key] === null ? null : setup[field.key]"
            :label="field.label"
            :placeholder="field.example"
            :prefix="field.prefix"
            :suffix="field.suffix"
            :thousands="field.thousands"
            persistent-placeholder
            variant="outlined"
            hide-details
            :data-testid="`caso-${field.key}`"
            @update:model-value="type(field.key, $event)"
          />
        </div>
        <VCheckbox
          v-if="economia.professional"
          :model-value="setup.ownerIsProfessional"
          hide-details
          @update:model-value="typed.ownerIsProfessional = $event ?? undefined"
        >
          <template #label>
            <span>
              El dueño es el profesional que pide la ley:
              <span>{{ economia.professional.title }}</span>
            </span>
          </template>
        </VCheckbox>
        <VCheckbox
          v-if="economia.equipped"
          :model-value="setup.equipped ?? false"
          label="El local ya fue de comida y tiene la cocina hecha"
          hide-details
          data-testid="caso-equipado"
          @update:model-value="typed.equipped = $event ?? false"
        />
        <p v-if="setup.equipped" class="text-body-2">
          Si el que se va cobra la llave, sumala a lo que ponés: por la de un local de comida piden
          unos US$ 37.000 (la mitad de 40 avisos pide menos).
        </p>
        <p class="text-body-2 text-medium-emphasis mt-3">
          <template v-if="start">
            Vienen con lo que pide el aviso y lo que estimamos para esa cuadra. Si tenés un
            presupuesto, poné esos números.
          </template>
          <template v-else>
            Vienen con lo que estimamos para esta zona. Si tenés un presupuesto o un local visto,
            poné esos números.
          </template>
        </p>
        <VBtn v-if="touched" variant="tonal" color="primary" class="mt-3" @click="typed = {}">
          Volver a los nuestros
        </VBtn>
        <h3 class="cu-block-title mt-6 mb-3">Lo que hay que poner para abrir</h3>
        <NegocioNichosAmounts :rows="entryRows" caption="Inversión para abrir" />
      </section>
    </div>

    <div class="case__halves">
      <section>
        <h3 class="cu-block-title mb-3">
          <template v-if="owned">¿Conviene comprarlo o alquilar uno?</template>
          <template v-else>¿Y si comprás el local?</template>
        </h3>
        <template v-if="buy">
          <NegocioNichosAmounts :rows="buyRows" caption="Comprar el local" />
          <p class="mt-3">
            <template v-if="buy.yieldPct > SAFE + 2">
              Lo que te ahorrás de alquiler rinde más que un bono del Estado en UI, que deja cerca
              de {{ percent(SAFE) }} por encima de la inflación. A cambio, la plata queda en un solo
              local.
            </template>
            <template v-else-if="buy.yieldPct < SAFE">
              Lo que te ahorrás de alquiler rinde menos que un bono del Estado en UI, que deja cerca
              de {{ percent(SAFE) }} por encima de la inflación.
            </template>
            <template v-else>
              Lo que te ahorrás de alquiler rinde parecido a un bono del Estado en UI, y la plata
              queda en un solo local.
            </template>
          </p>
        </template>
        <p v-else>Todavía no tenemos precios de venta en esta zona.</p>
      </section>

      <section>
        <h3 class="cu-block-title mb-3">Qué mueve más el resultado</h3>
        <FactTable :headers="DRIVERS" :items="driverRows" caption="Cuánto cambia lo que queda" />
      </section>
    </div>

    <section>
      <h3 class="cu-block-title mb-3">Qué tan firme es esta cuenta</h3>
      <BulletList>
        <li>{{ economia.caveat }}</li>
        <li v-if="typeof typed.rentUyu === 'number'">Alquiler: el que escribiste.</li>
        <li v-else-if="rentIsKnown">Alquiler: el que pide el aviso.</li>
        <li v-else-if="zone.rent.sample">
          Alquiler: con {{ formatCount(zone.rent.sample) }} avisos de la zona. La mitad de los
          locales pide hasta {{ percent(prices.prices.rent.error.typical) }} más o menos que lo que
          decimos.
        </li>
        <li v-else>Alquiler: no hay avisos de la zona, lo estimamos con las de al lado.</li>
        <li>
          Ingreso de los hogares: {{ formatCount(zone.income) }} si el promedio del país es 100. Es
          una estimación nuestra.
        </li>
        <li v-if="economia.closedByYear3">
          De cada 100 locales de comida y hoteles que abren en Uruguay,
          {{ formatCount(economia.closedByYear3) }} cierran antes de los tres años. Esos años
          incluyen la pandemia.
        </li>
        <li v-else>
          De cada 100 comercios que abren en Uruguay, {{ formatCount(COSTOS.closedByYear3) }}
          cierran antes de los tres años.
        </li>
      </BulletList>
    </section>
  </div>
</template>

<script setup lang="ts">
import { formatCount } from '~/utils/apiKeys'
import { NEGOCIO_COSTOS as COSTOS } from '~/utils/negocioCostos'
import {
  type CasePrices,
  monthsText,
  type NicheCell,
  type NicheZone,
  roughDollars,
  roughPesos,
} from '~/utils/negocioNichos'
import {
  buyCase,
  type CaseSetup,
  type CostKey,
  evaluateCase,
  limitsOf,
  type RubroEconomia,
  setupOf,
} from '~/utils/negocioRentabilidad'

const props = defineProps<{
  economia: RubroEconomia
  zone: NicheZone
  cell: NicheCell
  prices: CasePrices
  start?: Partial<CaseSetup>
  /** Lo que piden por el local, si está en venta. */
  askedUsd?: number
}>()

type Field = Exclude<keyof CaseSetup, 'ownerIsProfessional' | 'equipped'>
/** Lo que el lector cambió. null: vació el campo y todavía no escribió otro número. */
const typed = ref<
  { [key in Field]?: number | null } & { ownerIsProfessional?: boolean; equipped?: boolean }
>({})
watch(
  () => [props.economia.rubro, props.zone.id, props.start],
  () => (typed.value = {})
)
const type = (key: Field, value: number | null) => {
  // Repetir el número que ya estaba (dar foco y salir) no es cambiarlo.
  if (typed.value[key] === null || value !== setup.value[key])
    typed.value[key] = value === null || value < 0 ? null : value
}
const touched = computed(() => Object.values(typed.value).some(value => value !== undefined))

const context = computed(() => ({
  economia: props.economia,
  zone: props.zone,
  cell: props.cell,
  ...props.prices,
}))
const setup = computed(() =>
  setupOf(context.value, {
    ...props.start,
    ...Object.fromEntries(
      Object.entries(typed.value).filter(([, value]) => value !== null && value !== undefined)
    ),
  })
)
/** El que escribió el lector o el que pide el aviso. */
const rentIsKnown = computed(
  () => typeof typed.value.rentUyu === 'number' || props.start?.rentUyu !== undefined
)
const result = computed(() => evaluateCase(context.value, setup.value, rentIsKnown.value))
const buy = computed(() => buyCase(context.value, setup.value, result.value, props.askedUsd))
/** De un local en venta, el mes, lo que hay que poner y el recupero son los de quien lo compra. */
const owned = computed(() => (props.askedUsd ? buy.value : null))
const shown = computed(() =>
  owned.value ? evaluateCase(context.value, owned.value.setup, true) : result.value
)
const month = computed(() => shown.value.month)
const limits = computed(() =>
  limitsOf(props.economia, (owned.value ?? { setup: setup.value }).setup)
)

const SAFE = COSTOS.safeReturnPct
const percent = (value: number) =>
  `${value < 0 ? '−' : ''}${Math.abs(Math.abs(value) < 10 ? Math.round(value * 10) / 10 : Math.round(value)).toLocaleString('es-UY')}\u00A0%`

const LABELS = {
  takes: 'Te quedaría por mes',
  entry: 'Para abrir',
  payback: 'Se recupera en',
  chance: 'De 100 locales así',
}
const payback = computed(() => {
  const { paybackMonths } = owned.value ?? result.value
  return paybackMonths === null ? 'No se recupera' : monthsText(paybackMonths)
})
const stats = computed(() => [
  { label: LABELS.takes, value: roughPesos(month.value.takesUyu) },
  {
    label: LABELS.entry,
    value: roughDollars(owned.value ? owned.value.totalUsd : result.value.entry.totalUsd),
  },
  { label: LABELS.payback, value: payback.value },
  { label: LABELS.chance, value: formatCount(result.value.chance) },
])

const FIELDS: readonly {
  key: Field
  label: string
  example: string
  prefix?: string
  suffix?: string
  thousands?: boolean
}[] = [
  {
    key: 'salesUyu',
    label: 'Ventas por mes, con IVA',
    example: 'Por ejemplo, 500.000',
    prefix: '$',
    thousands: true,
  },
  {
    key: 'rentUyu',
    label: 'Alquiler por mes',
    example: 'Por ejemplo, 30.000',
    prefix: '$',
    thousands: true,
  },
  { key: 'm2', label: 'Tamaño del local', example: 'Por ejemplo, 60', suffix: 'm²' },
  { key: 'staff', label: 'Empleados, sin contarte', example: 'Por ejemplo, 1,5' },
  {
    key: 'goodsPct',
    label: 'Costo de la mercadería',
    example: 'Por ejemplo, 60',
    suffix: '% de la venta',
  },
  {
    key: 'investmentUsd',
    label: 'Equipos, obra y mercadería',
    example: 'Por ejemplo, 25.000',
    prefix: 'US$',
    thousands: true,
  },
]

const fields = computed(() => FIELDS.filter(({ key }) => !owned.value || key !== 'rentUyu'))

const COST_LABELS: Record<CostKey, string> = {
  goods: 'Mercadería e insumos',
  staff: 'Empleados, con aportes y aguinaldo',
  rent: 'Alquiler, garantía y tributos',
  delivery: 'Comisión de las aplicaciones de pedidos',
  professional: 'Profesional contratado',
  other: 'Contador, seguros, limpieza y otros',
  energy: 'Luz',
  cards: 'Comisión de las tarjetas',
  ownerBps: 'Aportes del dueño',
  taxes: 'Impuesto a la renta',
}
interface AmountRow {
  what: string
  amount: string
  total?: true
}
const monthRows = computed((): AmountRow[] => {
  const { salesUyu, netUyu, regime, costs, takesUyu, ownerPayUyu, profitUyu } = month.value
  const small = regime === 'literalE'
  return [
    { what: 'Ventas', amount: roughPesos(salesUyu) },
    ...(small
      ? []
      : [{ what: 'IVA que va a la DGI o ya pagaste', amount: minus(salesUyu - netUyu) }]),
    ...(Object.keys(COST_LABELS) as CostKey[])
      .filter(key => costs[key] > 0)
      .map(key => ({
        what:
          key === 'taxes' && small
            ? 'Cuota fija de empresa chica'
            : key === 'rent' && owned.value
              ? 'Impuestos, seguro y arreglos del local'
              : COST_LABELS[key],
        amount: minus(costs[key]),
      })),
    { what: 'Te queda por mes', amount: roughPesos(takesUyu), total: true as const },
    ...(ownerPayUyu
      ? [
          { what: 'Lo que cobrarías empleado en lo mismo', amount: minus(ownerPayUyu) },
          { what: 'Ganancia del negocio', amount: roughPesos(profitUyu), total: true as const },
        ]
      : []),
  ]
})
const minus = (value: number) => roughPesos(-value)

const entryRows = computed((): AmountRow[] => {
  const { setupUsd, signingUsd, rampUsd, totalUsd } = result.value.entry
  if (owned.value)
    return [
      { what: 'Este local', amount: roughDollars(owned.value.priceUsd) },
      { what: 'Escribano, impuestos y comisión', amount: roughDollars(owned.value.closingUsd) },
      { what: 'Equipos, obra, mercadería y trámites', amount: roughDollars(setupUsd) },
      { what: 'Aguantar hasta que se pague solo', amount: roughDollars(owned.value.rampUsd) },
      { what: 'Total', amount: roughDollars(owned.value.totalUsd), total: true as const },
    ]
  return [
    { what: 'Equipos, obra, mercadería y trámites', amount: roughDollars(setupUsd) },
    { what: 'Firmar: garantía y comisión', amount: roughDollars(signingUsd) },
    { what: 'Aguantar hasta que se pague solo', amount: roughDollars(rampUsd) },
    { what: 'Total', amount: roughDollars(totalUsd), total: true as const },
  ]
})
const buyRows = computed((): AmountRow[] => {
  if (!buy.value) return []
  const { priceUsd, closingUsd, yearlyUsd, yieldPct, roiPct } = buy.value
  return [
    ...(owned.value
      ? [{ what: 'Alquilar uno así en la zona, por mes', amount: roughPesos(setup.value.rentUyu) }]
      : [
          { what: 'Un local así en la zona', amount: roughDollars(priceUsd) },
          { what: 'Escribano, impuestos y comisión', amount: roughDollars(closingUsd) },
        ]),
    { what: 'Impuestos, seguro y arreglos por año', amount: roughDollars(yearlyUsd) },
    { what: 'Rinde el ahorro de alquiler, por año', amount: percent(yieldPct) },
    { what: 'Rinden el negocio y el local juntos, por año', amount: percent(roiPct) },
  ]
})

const DRIVERS = [
  { key: 'what', title: 'Si esto sale' },
  { key: 'low', title: 'Mal', align: 'end' as const },
  { key: 'high', title: 'Bien', align: 'end' as const },
]
const DRIVER_LABELS = {
  sales: 'Las ventas',
  rent: 'El alquiler',
  goods: 'El costo de la mercadería',
}
const plus = (value: number) => `${value > 0 ? '+' : ''}${roughPesos(value)}`
const driverRows = computed(() =>
  shown.value.drivers.map(({ key, low, high }) => ({
    what: DRIVER_LABELS[key],
    low: plus(low),
    high: plus(high),
  }))
)
</script>

<style scoped>
.case,
.case__halves,
.case__inputs {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
/* Se acomoda a su lugar y no a la pantalla: también va en la columna de la vista rápida de un local. */
.case {
  container-type: inline-size;
  gap: var(--cu-space-6);
}
@container (min-width: 440px) {
  .case__inputs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@container (min-width: 760px) {
  .case__halves {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
