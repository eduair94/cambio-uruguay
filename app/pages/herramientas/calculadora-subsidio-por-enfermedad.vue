<template>
  <ToolShell
    slug="calculadora-subsidio-por-enfermedad"
    :faq="faq"
    :sources="sources"
    content-layout="below"
    heading="Calculadora del subsidio por enfermedad del BPS"
  >
    <VCard variant="elevated" class="pa-4 pa-sm-6">
      <VRow class="g-input" align="start">
        <VCol cols="12" sm="7">
          <DecimalField
            v-model="monthlyBase"
            thousands
            label="Sueldo nominal mensual"
            hint="El promedio de los últimos 180 días"
            persistent-hint
            prefix="$"
            variant="outlined"
            density="comfortable"
          />
        </VCol>
        <VCol cols="12" sm="5">
          <VTextField
            v-model.number="certifiedDays"
            type="number"
            min="1"
            :max="maxPaidDays"
            label="Días certificados"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
      </VRow>

      <VCheckbox
        v-model="hospitalized"
        label="Hubo internación (en la mutualista o en el domicilio)"
        density="compact"
        hide-details
        color="primary"
        class="mt-3"
      />

      <VDivider class="my-6" />

      <div class="result-grid">
        <div class="result-box" data-testid="subsidio-total">
          <div class="text-overline text-grey">Te paga el BPS (nominal)</div>
          <div class="text-h4 font-weight-bold text-primary">{{ formatUYU(result.total) }}</div>
        </div>
        <div class="result-box">
          <div class="text-overline text-grey">Días que cubre</div>
          <div class="text-h4 font-weight-bold">
            {{ result.paidDays }} <span class="text-h6 font-weight-regular">de {{ days }}</span>
          </div>
        </div>
      </div>

      <VTable class="desc-table mt-4" density="compact">
        <caption class="d-sr-only">
          Detalle del subsidio por enfermedad
        </caption>
        <tbody>
          <tr>
            <th scope="row">{{ ratePct }} de tu base</th>
            <td>por mes</td>
            <td>{{ formatUYU(result.grossMonthly) }}</td>
          </tr>
          <tr>
            <th scope="row">Tope del BPS ({{ capSince }})</th>
            <td>por mes</td>
            <td>{{ formatUYU(cap) }}</td>
          </tr>
          <tr>
            <th scope="row">Lo que liquida el BPS</th>
            <td>por día</td>
            <td>{{ formatUYU(result.daily) }}</td>
          </tr>
          <tr>
            <th scope="row">Subsidio por {{ result.paidDays }} días</th>
            <td />
            <td>{{ formatUYU(result.subsidy) }}</td>
          </tr>
          <tr>
            <th scope="row">Cuota parte de aguinaldo (1/12)</th>
            <td />
            <td>+ {{ formatUYU(result.aguinaldoShare) }}</td>
          </tr>
          <tr v-if="result.unpaidDays > 0">
            <th scope="row">
              {{ result.unpaidDays }} primeros días, sin cubrir (ya fuera del total)
            </th>
            <td />
            <td>{{ formatUYU(result.lostToWaitingDays) }}</td>
          </tr>
        </tbody>
      </VTable>

      <VAlert
        v-if="result.cappedByTope"
        type="info"
        variant="tonal"
        density="comfortable"
        class="mt-4"
        icon="mdi-arrow-collapse-down"
      >
        Tu base pasa el tope: el BPS no te paga el {{ ratePct }} sino el tope de
        {{ formatUYU(cap) }} por mes. El {{ ratePct }} empieza a recortarse arriba de
        {{ formatUYU(capBitesAt) }} nominales.
      </VAlert>

      <VAlert
        v-if="result.paidDays >= maxPaidDays"
        type="info"
        variant="tonal"
        density="comfortable"
        class="mt-4"
        icon="mdi-calendar-end"
      >
        El BPS paga hasta un año, y uno más si el Directorio aprueba la prórroga: la cuenta se corta
        en {{ maxPaidDays }} días.
      </VAlert>

      <p class="text-caption text-medium-emphasis mt-3 mb-0">
        El monto es <strong>nominal</strong>: el BPS descuenta los aportes personales al pagar
        (Decreto 7/976, arts. 6 y 8). Y el monto por día es nuestra estimación, no una regla
        publicada: ni el Decreto-Ley 14.407 ni su reglamento fijan cuántos días tiene el mes para
        liquidar, así que acá el monto mensual se divide entre {{ daysPerMonth }}. Si cobrás por
        jornal, el BPS te liquida por jornal y esta cuenta no te sirve tal cual.
      </p>
    </VCard>

    <template #content>
      <h2 class="cu-block-title mt-0">Cuánto paga el BPS cuando te certifican</h2>
      <ProseText
        ><p>
          El subsidio por enfermedad es el <strong>{{ ratePct }}</strong> de lo que cobrás, y no
          sale de tu último sueldo.
        </p>
        <p>El BPS lo calcula así:</p>
        <BulletList
          ><li>
            <strong>Base:</strong> «el equivalente al {{ ratePct }} de todos sus ingresos que
            constituyan materia gravada», sin el aguinaldo.
          </li>
          <li>
            <strong>Período:</strong> «el promedio del total de lo percibido en los
            {{ averageWindow }} días anteriores al último día del mes anterior al de la enfermedad».
            Por eso un mes flojo o un mes cargado de horas extra te corre el número.
          </li>
          <li>
            <strong>Tope vigente que publica el BPS:</strong>
            <strong>{{ formatUYU(cap) }}</strong> con vigencia {{ capSince }}.
          </li>
          <li>
            <strong>Tope para los patrones rurales:</strong> el {{ ratePct }} del ficto patronal ({{
              formatUYU(ruralCap)
            }}).
          </li></BulletList
        ></ProseText
      >
      <ProseText
        ><p>
          Ese tope no se calcula, se copia. El que se paga es el que publica el BPS, con su vigencia
          al lado.
        </p>
        <p>Lo fijaron y lo cambiaron estas normas:</p>
        <BulletList
          ><li>
            Decreto-Ley 14.407: el artículo 27 prohíbe pagar «un subsidio mensual superior al triple
            del monto del salario mínimo nacional».
          </li>
          <li>Ley 18.725: lo reescribió en BPC ({{ scaleMaxBpc }} BPC desde 2015).</li>
          <li>
            Ley 19.003: lo indexa por la unidad reajustable desde el 1/1/2012 y por la BPC desde el
            1/1/2021, cuando convirtió a BPC «los topes vigentes al 31 de diciembre de 2020».
          </li></BulletList
        >
        <p>
          Con esa indexación el tope dejó de ser {{ scaleMaxBpc }} BPC: los
          {{ formatUYU(cap, 0) }} de hoy son {{ capBpc }} BPC, así que multiplicar da otro número.
        </p>
        <p>
          La historia completa de esa cadena está en
          <NuxtLink :to="localePath('/guias/me-certifique-subsidio-por-enfermedad-uruguay')"
            >la guía del subsidio por enfermedad</NuxtLink
          >.
        </p></ProseText
      >
      <h2 class="cu-block-title">Desde qué día se paga</h2>
      <ProseText
        ><p>
          Desde el cuarto. Los <strong>{{ waitingDays }} primeros días</strong> quedan afuera de la
          prestación.
        </p>
        <p>
          El artículo 14 dice que el beneficiario percibe el subsidio «a partir del cuarto día de
          ausencia provocada por enfermedad o accidente», y el BPS lo repite: «El subsidio se
          abonará a partir del cuarto día de certificación».
        </p>
        <p>
          Conviene ser exacto con lo que la norma no dice: ni el decreto-ley ni su reglamento ponen
          esos días a cargo del empleador. Si en tu empresa te los pagan, sale del convenio de tu
          rama, no de esta ley.
        </p></ProseText
      >
      <p>
        La excepción es una sola y es la <strong>internación</strong>: «En los casos que el
        beneficiario haya sido hospitalizado no habrá período de pérdida del subsidio, a partir de
        la internación» (art. 14), y el BPS la aplica también a la internación domiciliaria: «En
        caso de internación, en la mutualista o en el domicilio, se abonará a partir del primer
        día».
      </p>
      <h2 class="cu-block-title">El aguinaldo del subsidio no se pierde</h2>
      <p>
        Se cobra aparte: el decreto-ley se lo reconoce al beneficiario (art. 28) y su reglamento
        manda pagar «la doceava parte» junto con el subsidio (Decreto 7/976, art. 12). Es la línea
        que esta cuenta suma al final. En un accidente de trabajo la cosa cambia de organismo: el
        Banco de Seguros del Estado cubre dos tercios del jornal (66,67&nbsp;%) y el BPS agrega el
        3,33&nbsp;% restante hasta llegar al {{ ratePct }}.
      </p>
      <h2 class="cu-block-title">Cuánto puede durar</h2>
      <ProseText
        ><p>
          Hasta un año, «que podrá ser extendido hasta en un año más por votación unánime y fundada
          de los integrantes del Directorio» (art. 14). El máximo a cobrar son
          <strong>{{ maxYears + extensionYears }} años</strong>.
        </p>
        <p>
          Los {{ accumulationWindow }} de los que habla el BPS son la ventana dentro de la cual se
          acumulan los tramos de la misma dolencia (art. 15), no el techo.
        </p>
        <p>
          Y el trámite no lo hacés vos: tu prestador de salud carga la certificación y eso genera la
          solicitud. Tu parte es avisarle a la empresa.
        </p></ProseText
      >
      <p>
        Si lo que te pasó fue un despido y no una enfermedad, la cuenta es otra:
        <NuxtLink :to="localePath('/seguro-de-paro-uruguay')">el seguro de paro</NuxtLink> baja mes
        a mes y tiene un tope distinto para cada uno.
      </p>
    </template>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { URUGUAY } from '~/utils/calculators'
import { formatUYU } from '~/utils/format'
import {
  DAYS_PER_MONTH,
  SICK_LEAVE_ACCUMULATION_WINDOW_YEARS,
  SICK_LEAVE_AVERAGE_WINDOW_DAYS,
  SICK_LEAVE_CAP_SINCE,
  SICK_LEAVE_EXTENSION_YEARS,
  SICK_LEAVE_LEY_18725_MAX_BPC,
  SICK_LEAVE_MAX_PAID_DAYS,
  SICK_LEAVE_MAX_YEARS,
  SICK_LEAVE_MONTHLY_CAP,
  SICK_LEAVE_RATE,
  SICK_LEAVE_RURAL_PATRON_CAP,
  SICK_LEAVE_WAITING_DAYS,
  baseWhereCapBites,
  capInBpc,
  computeSickLeave,
} from '~/utils/sickLeaveBenefit'

const localePath = useLocalePath()

const monthlyBase = ref<number | null>(60000)
const certifiedDays = ref(10)
const hospitalized = ref(false)

const days = computed(() => Math.max(0, Math.floor(certifiedDays.value || 0)))

const result = computed(() =>
  computeSickLeave({
    monthlyBase: monthlyBase.value || 0,
    certifiedDays: certifiedDays.value || 0,
    hospitalized: hospitalized.value,
  })
)

const cap = SICK_LEAVE_MONTHLY_CAP
const capSince = SICK_LEAVE_CAP_SINCE
const ruralCap = SICK_LEAVE_RURAL_PATRON_CAP
const capBitesAt = baseWhereCapBites()
const scaleMaxBpc = SICK_LEAVE_LEY_18725_MAX_BPC
const capBpc = capInBpc(URUGUAY.bpc).toLocaleString('es-UY', { maximumFractionDigits: 2 })
const waitingDays = SICK_LEAVE_WAITING_DAYS
const daysPerMonth = DAYS_PER_MONTH
const averageWindow = SICK_LEAVE_AVERAGE_WINDOW_DAYS
const maxPaidDays = SICK_LEAVE_MAX_PAID_DAYS
const maxYears = SICK_LEAVE_MAX_YEARS
const extensionYears = SICK_LEAVE_EXTENSION_YEARS
const accumulationWindow = SICK_LEAVE_ACCUMULATION_WINDOW_YEARS
const ratePct = `${(SICK_LEAVE_RATE * 100).toLocaleString('es-UY', { maximumFractionDigits: 2 })}\u00A0%`

const sources = [
  {
    label: 'BPS — Subsidio por enfermedad (monto, tope 01/2026, cuarto día, duración)',
    url: 'https://www.bps.gub.uy/4774/subsidio-por-enfermedad.html',
  },
  {
    label: 'IMPO — Decreto-Ley 14.407, arts. 13, 14, 15, 27 y 28 (texto vigente)',
    url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975',
  },
  {
    label: 'IMPO — Decreto 7/976, reglamento: arts. 6, 7, 8 y 12 (la doceava parte de aguinaldo)',
    url: 'https://www.impo.com.uy/bases/decretos/7-1976',
  },
  {
    label: 'BPS — Ley 18.725 (PDF): el tope en BPC y la materia gravada como base desde 2011',
    url: 'https://www.bps.gub.uy/3620/',
  },
  {
    label: 'IMPO — Ley 19.003, art. 1: el tope se ajusta por la BPC desde 2021 (texto vigente)',
    url: 'https://www.impo.com.uy/bases/leyes/19003-2012',
  },
  {
    label: 'BPS — Ley 19.003 (PDF, texto original): el ajuste por la unidad reajustable desde 2012',
    url: 'https://www.bps.gub.uy/10502/',
  },
]

const faq = [
  {
    q: '¿Cuánto paga el BPS por enfermedad?',
    a: `El ${ratePct} del promedio de materia gravada de los ${averageWindow} días anteriores al último día del mes anterior a la enfermedad, sin contar el aguinaldo, con un tope de ${formatUYU(cap, 0)} por mes (vigencia ${capSince}). Arriba de ${formatUYU(capBitesAt, 0)} nominales por mes, lo que cobrás es el tope y no el ${ratePct}.`,
  },
  {
    q: '¿Desde qué día me paga el BPS el certificado?',
    a: `Desde el cuarto día de certificación: los ${waitingDays} primeros quedan fuera de la prestación (Decreto-Ley 14.407, art. 14). La única excepción es la internación —en la mutualista o en el domicilio—, y ahí se paga desde el primer día.`,
  },
  {
    q: '¿Quién me paga los tres primeros días?',
    a: 'Ni el Decreto-Ley 14.407 ni su reglamento, el Decreto 7/976, los ponen a cargo del empleador: simplemente quedan fuera del subsidio. Si tu empresa te los paga, sale del convenio colectivo de tu rama o de una política interna, así que preguntá de dónde salen antes de darlo por hecho.',
  },
  {
    q: '¿Cobro aguinaldo por los días que estuve certificado?',
    a: 'Sí, y lo paga el BPS junto con el subsidio: el Decreto 7/976, art. 12, manda pagar «la doceava parte del mismo en concepto de aguinaldo», y el art. 28 del decreto-ley se lo reconoce al beneficiario. Es la última línea de la cuenta de esta página.',
  },
  {
    q: '¿Cuánto tiempo puedo estar cobrando el subsidio por enfermedad?',
    a: `Hasta un año, con un año más de prórroga que el Directorio tiene que votar por unanimidad y fundar (art. 14): ${SICK_LEAVE_MAX_YEARS + SICK_LEAVE_EXTENSION_YEARS} años como máximo. Los ${accumulationWindow} años que el BPS menciona son la ventana dentro de la cual se acumulan los tramos de la misma dolencia (art. 15), no el techo a cobrar.`,
  },
  {
    q: '¿El monto de la calculadora es lo que me llega al banco?',
    a: `No exactamente. Es nominal: el BPS calcula los aportes «sobre la base del monto del subsidio» y descuenta el aporte obrero al pagar (Decreto 7/976, arts. 6 y 8). Y el monto diario es una estimación nuestra, porque ninguna de las dos normas fija cuántos días tiene el mes para liquidar: acá se divide el mensual entre ${daysPerMonth}.`,
  },
]
</script>

<!-- Layout primitives shared from ToolShell (.tool-page namespace). -->

<style scoped>
.desc-table {
  max-width: 32rem;
  font-variant-numeric: tabular-nums;
}

.desc-table td {
  text-align: right;
  white-space: nowrap;
}

/* La columna de la herramienta es angosta: con los 16 px de relleno lateral de la tabla, tres
   columnas con cifras que no cortan se pasaban 4 a 17 px a 360 px (auditoría de tablas,
   1/12/2026). */
.desc-table th,
.desc-table td {
  padding-inline: 8px;
}
</style>
