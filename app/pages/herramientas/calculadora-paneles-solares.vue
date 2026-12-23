<template>
  <ToolShell
    slug="calculadora-paneles-solares"
    :faq="faq"
    :sources="sources"
    content-layout="below"
    hide-disclaimer
  >
    <VCard variant="elevated" class="pa-4 pa-sm-6">
      <VBtn
        variant="tonal"
        color="primary"
        prepend-icon="mdi-file-upload-outline"
        :aria-expanded="billOpen"
        aria-controls="solar-factura"
        @click="toggleBill"
      >
        Usar mi factura de UTE
      </VBtn>
      <!-- Cerrarlo no pierde lo leído: se esconde, no se desmonta. -->
      <div v-show="billOpen" id="solar-factura" class="mt-4">
        <SolarUteBillUpload v-if="billSeen" @reading="applyReading" />
      </div>

      <SolarCalcForm
        v-model="form"
        class="mt-6"
        :kwh-monthly="inputs.kwhMonthly"
        :reading="reading"
      />

      <VDivider class="my-6" />

      <p v-if="!hasConsumption" class="cu-note mb-0">
        Poné los kWh de un mes promedio o lo que pagás por mes: con eso alcanza para empezar.
      </p>
      <template v-else>
        <SolarCalcResult
          :inputs="inputs"
          :plan="plan"
          :headline="headline"
          :what-ifs="whatIfs"
          :tariff-switch="tariffSwitch"
          :too-big="tooBig"
          @use-recommended="clearManualSystem"
        />
        <SolarCalcCharts class="mt-8" :plan="plan" />
        <SolarCalcDetails
          class="mt-8"
          :inputs="inputs"
          :plan="plan"
          :obstacles="obstacles"
          :tariffs="tariffs"
          :tariff-switch="tariffSwitch"
          :what-ifs="whatIfs"
        />
        <SolarCalcAssumptions v-model="form" class="mt-8" :usd-today="usdToday" />

        <div class="d-flex flex-wrap align-center ga-3 mt-6">
          <VBtn variant="tonal" prepend-icon="mdi-link-variant" @click="copyLink">
            Copiar enlace con estos datos
          </VBtn>
          <span class="text-body-2 text-medium-emphasis" role="status">{{ copyStatus }}</span>
        </div>
        <p class="text-body-2 text-medium-emphasis cu-measure cu-links mt-4 mb-0">
          Es una estimación con precios publicados y promedios de sol, no un presupuesto. Reglas,
          tarifas y precios leídos el {{ verifiedAt }}. Antes de señar, pedí al menos dos
          presupuestos firmados por un técnico registrado en UTE: quién instala está en el
          <NuxtLink :to="localePath('/paneles-solares-uruguay')"
            >directorio de paneles solares</NuxtLink
          >.
        </p>
      </template>
    </VCard>

    <template #content>
      <h2 class="cu-block-title">Por qué no alcanza con mirar cuánto generan</h2>
      <p class="cu-measure">
        En Uruguay UTE no te descuenta un kWh por cada kWh que entregás: te lo compra. Lo que usás
        en el momento te evita comprar energía a precio de tarifa más IVA. Lo que sobra UTE lo paga
        al precio de la tarifa <strong>sin IVA</strong> (<a
          :href="solarSourceUrl('decreto-173')"
          target="_blank"
          rel="noopener"
          >Decreto 173/010</a
        >), con retención de impuestos. Por eso conviene usar la energía de día: cada kWh que
        aprovechás en la casa vale más que uno vendido.
      </p>
      <p class="cu-measure">
        El ahorro que mostramos es la factura de antes, menos la de después, más lo que paga UTE.
        «Te conviene» quiere decir que recuperás la plata dentro de los 10 años que dura el contrato
        con UTE; «da justo», dentro de {{ TIGHT_PAYBACK_YEARS }}. Si después de pasarte a la tarifa
        más barata ya no se recuperan en esos 10 años, te decimos que empieces por la tarifa. Es un
        criterio nuestro.
      </p>

      <h2 class="cu-block-title">Cuánto tardan en pagarse según tu consumo</h2>
      <p class="cu-measure">
        Con la tarifa Simple, {{ solarNumber(exampleInputs.contractedKw) }} kW contratados, techo al
        norte en Montevideo, pago al contado, dólar a {{ formatUYU(exampleInputs.usdUyu) }} y el
        tamaño que más ahorra en cada caso. La columna de la tarifa supone
        {{ exampleInputs.puntaPct }} % del consumo en la punta.
      </p>
      <VTable density="compact" class="cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">Consumo por mes</th>
            <th scope="col" class="text-right">Paneles</th>
            <th scope="col" class="text-right">Ahorro por mes</th>
            <th scope="col" class="text-right">Se pagan en</th>
            <th scope="col" class="text-right">Si antes cambiás de tarifa</th>
            <th scope="col">Qué decimos</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in examples" :key="row.kwhMonthly">
            <td data-label="Consumo por mes">{{ row.kwhMonthly }} kWh</td>
            <td data-label="Paneles" class="cu-num">{{ row.panels }}</td>
            <td data-label="Ahorro por mes" class="cu-num">{{ formatUYU(row.saving, 0) }}</td>
            <td data-label="Se pagan en" class="cu-num">{{ row.years }}</td>
            <td data-label="Si antes cambiás de tarifa" class="cu-num">
              {{ row.yearsAfterSwitch }}
            </td>
            <td data-label="Qué decimos">{{ row.answer }}</td>
          </tr>
        </tbody>
      </VTable>
      <p class="cu-measure mt-4">
        Con poco consumo no cierra por dos motivos: los primeros
        {{ simpleBrackets[0]!.upTo }} kWh de la Simple son los más baratos, y un sistema de tres
        paneles cuesta casi lo mismo que uno de cinco.
      </p>
      <p class="cu-measure">
        Que el plazo salte de 10 a más de 13 años entre dos consumos parecidos no es un error. En el
        año {{ exampleInputs.assumptions.inverterYear }} suponemos un cambio de inversor: si para
        entonces la plata se había recuperado por poco, ese gasto la vuelve a dejar en rojo y
        contamos desde que sale del todo.
      </p>

      <h2 class="cu-block-title">De dónde sale el precio</h2>
      <p class="cu-measure">
        De los sistemas conectados a la red que se ofrecen con precio publicado. Con ellos
        calculamos un costo fijo más un tanto por kWp. Son avisos, no presupuestos: el techo, la
        estructura y la distancia mueven el número. Si ya tenés uno, escribilo en «Afinar».
      </p>
      <VTable density="compact" class="cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">Quién lo ofrece</th>
            <th scope="col" class="text-right">Tamaño</th>
            <th scope="col" class="text-right">Precio</th>
            <th scope="col">IVA</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="point in SOLAR_PRICE_POINTS" :key="`${point.seller}-${point.kwp}`">
            <td data-label="Quién lo ofrece">
              <a :href="point.url" target="_blank" rel="noopener nofollow">{{ point.seller }}</a>
            </td>
            <td data-label="Tamaño" class="cu-num">{{ solarNumber(point.kwp, 2) }} kWp</td>
            <td data-label="Precio" class="cu-num">US$ {{ formatNumber(point.usd, 0) }}</td>
            <td data-label="IVA">{{ point.ivaClear ? 'Incluido' : 'No lo aclara' }}</td>
          </tr>
        </tbody>
      </VTable>

      <p class="cu-measure cu-links">
        Qué otros sistemas se venden, qué pasa si pagás en cuotas y qué pedir antes de firmar está
        en la guía
        <NuxtLink :to="localePath('/guias/conviene-poner-paneles-solares-uruguay')"
          >cuándo convienen los paneles solares</NuxtLink
        >.
      </p>

      <h2 class="cu-block-title">Lo que pide UTE</h2>
      <ul class="cu-measure">
        <li>
          La generación estimada del año no puede superar tu consumo anual (<a
            :href="solarSourceUrl('ute-microgeneracion')"
            target="_blank"
            rel="noopener"
            >UTE</a
          >). Más paneles no es más ahorro: lo que entregues por encima de lo que comprás no se paga
          (<a :href="solarSourceUrl('contrato-ute')" target="_blank" rel="noopener">contrato</a>).
        </li>
        <li>
          La potencia del sistema no puede pasar la que tenés contratada. Subirla cuesta por mes, y
          el cambio es gratis hasta {{ SOLAR_RULES.freePowerChangeUpToKw }} kW en monofásico (<a
            :href="solarSourceUrl('potencia-contratada')"
            target="_blank"
            rel="noopener"
            >UTE</a
          >).
        </li>
        <li>
          Hasta {{ SOLAR_RULES.maxAmps }} A por fase se conecta sin estudio, unos 3,7 kW en
          monofásico. Por encima, UTE lo estudia y las obras que hagan falta las paga el cliente (<a
            :href="solarSourceUrl('reglamento-bt')"
            target="_blank"
            rel="noopener"
            >Reglamento de Baja Tensión</a
          >).
        </li>
        <li>
          Los paneles están exentos de IVA; el inversor, la estructura y la mano de obra, no (<a
            :href="solarSourceUrl('iva-paneles')"
            target="_blank"
            rel="noopener"
            >DGI, Título 10</a
          >).
        </li>
      </ul>

      <h2 class="cu-block-title">Lo que esta cuenta no sabe</h2>
      <p class="cu-measure">
        No ve sombras, el estado del techo ni la instalación eléctrica. No incluye baterías ni
        sistemas aislados de la red. La parte que usás en el momento sale de una simulación con el
        consumo real de cuatro hogares (<a
          :href="solarSourceUrl('ecd-uy')"
          target="_blank"
          rel="noopener"
          >datos ECD-UY</a
        >): es una orientación. Si el préstamo es en unidades indexadas o en dólares, la cuota se
        toma constante en pesos de hoy.
      </p>
    </template>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { formatNumber, formatUYU } from '~/utils/format'
import { replaceQueryInPlace } from '~/utils/historyQuery'
import { uteTariff } from '~/utils/householdBills'
import {
  SOLAR_PRICE_POINTS,
  SOLAR_RULES,
  SOLAR_SOURCES,
  SOLAR_VERIFIED_AT,
  solarSourceUrl,
} from '~/utils/solarAssumptions'
import {
  TIGHT_PAYBACK_YEARS,
  defaultSolarInputs,
  recommendSolarPlan,
  solarObstacles,
  solarTariffSwitch,
} from '~/utils/solarCalculator'
import { hasSolarQuery, solarFormFromQuery, solarFormToQuery } from '~/utils/solarForm'
import { solarHeadline, solarNumber, solarYears } from '~/utils/solarText'

const route = useRoute()
const localePath = useLocalePath()

const {
  form,
  reading,
  usdToday,
  inputs,
  hasConsumption,
  plan,
  obstacles,
  headline,
  whatIfs,
  tariffs,
  tariffSwitch,
  applyReading,
  replaceForm,
  clearManualSystem,
} = useSolarCalculator()

// El lector de facturas entra por `applyReading` (composables/useSolarCalculator.ts) y se carga
// recién cuando alguien lo abre.
const billOpen = ref(false)
const billSeen = ref(false)
function toggleBill() {
  billSeen.value = true
  billOpen.value = !billOpen.value
}

const tooBig = computed(() => obstacles.value.some(o => o.status === 'bloquea'))

// Después de montar: el HTML del servidor se guarda en caché sin mirar los parámetros.
onMounted(() => {
  if (hasSolarQuery(route.query)) replaceForm(solarFormFromQuery(route.query))
})

const copyStatus = ref('')
async function copyLink() {
  replaceQueryInPlace(solarFormToQuery(form, inputs.value.kwhMonthly))
  try {
    await navigator.clipboard.writeText(window.location.href)
    copyStatus.value = 'Listo. No lleva el importe de tu factura ni tus consumos mes a mes.'
  } catch {
    copyStatus.value = 'No se pudo copiar: el enlace quedó en la barra de direcciones.'
  }
}

// ── La explicación ───────────────────────────────────────────────────────────

const simpleBrackets = uteTariff('simple').brackets!
const exampleInputs = defaultSolarInputs()
// Con useState las filas viajan en el HTML y el teléfono no repite las seis búsquedas al hidratar.
const examples = useState('solar-examples', () =>
  [150, 230, 350, 500, 700, 900].map(kwhMonthly => {
    const input = { ...exampleInputs, kwhMonthly }
    const example = recommendSolarPlan(input)
    const change = solarTariffSwitch(input, example)
    return {
      kwhMonthly,
      panels: example.panels,
      saving: example.monthlySaving,
      years: solarYears(example.paybackYears, input.assumptions.horizonYears),
      yearsAfterSwitch: solarYears(change.paybackYears, input.assumptions.horizonYears),
      answer: solarHeadline(input, example, solarObstacles(input, example), change).title,
    }
  })
)

const verifiedAt = new Date(`${SOLAR_VERIFIED_AT}T12:00:00Z`).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const sources = SOLAR_SOURCES.map(({ label, url }) => ({ label, url }))

const faq = [
  {
    q: '¿Conviene poner paneles solares en una casa en Uruguay?',
    a: 'Depende del consumo y de la tarifa. Con la tarifa Simple y consumos bajos no suele recuperarse la plata dentro de los 10 años del contrato con UTE; con consumos altos, sí. La calculadora lo dice con tu número, y si no te conviene también.',
  },
  {
    q: '¿UTE paga la energía que me sobra?',
    a: 'Sí. El Decreto 173/010 la obliga a comprarla por 10 años al precio de la energía de tu tarifa, sin IVA. En el año sólo paga hasta la cantidad de kWh que le compraste: lo que entregues de más no se paga.',
  },
  {
    q: '¿Puedo poner todos los paneles que quiera?',
    a: 'No. La generación estimada del año no puede superar tu consumo anual, y la potencia del sistema no puede pasar la que tenés contratada. Por encima de 16 amperes por fase UTE tiene que estudiarlo.',
  },
  {
    q: '¿Qué pasa con los paneles cuando hay un corte de luz?',
    a: 'Un sistema conectado a la red sin baterías se apaga cuando se corta la luz, por seguridad de quienes trabajan en la línea. Para tener luz en un corte hacen falta baterías y un inversor preparado, que esta calculadora no incluye.',
  },
  {
    q: '¿Los paneles solares pagan IVA?',
    a: 'Los paneles están exentos (Texto Ordenado de la DGI, Título 10, artículo 38). El inversor, la estructura, los cables y la mano de obra pagan la tasa básica de 22 %. Por eso un precio «más IVA» no se multiplica entero por 1,22.',
  },
  {
    q: '¿Van a cambiar las reglas en 2027?',
    a: 'La prensa informó que el gobierno prepara una reforma para quienes se conecten desde 2027: pagaría la energía entregada al precio del mercado mayorista y cobraría un cargo sobre la que generás para vos. No está aprobada ni hay decreto. La calculadora muestra cuánto se estiraría el plazo con ese precio.',
  },
]
</script>
