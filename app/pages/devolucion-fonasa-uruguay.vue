<template>
  <VContainer class="fonasa-page py-8 py-md-12">
    <header class="mb-6 mb-md-8">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">SALUD Y APORTES</VChip>
      <h1 class="cu-page-title mb-4">Devolución de FONASA: quién cobra, cuánto y cuándo</h1>
      <p class="cu-lead mt-0 mb-6">
        Una vez por año el BPS compara lo que aportaste al FONASA con un tope, y si lo pasaste te
        devuelve la diferencia. Por el ejercicio {{ latest.year }}
        <template v-if="paidFromPassed">
          le tocó a <strong>{{ people }} personas</strong> y se pagaron
          <strong>{{ totalMillones }} millones de pesos</strong> a partir del {{ paidFrom }}.
        </template>
        <template v-else>
          le toca a <strong>{{ people }} personas</strong> y se pagan
          <strong>{{ totalMillones }} millones de pesos</strong> a partir del {{ paidFrom }}.
        </template>
        Acá están la cuenta exacta, por qué el «sueldo desde el que te devuelven» no es una regla
        fija, y el cambio de metodología que recién se va a notar en
        {{ METHODOLOGY_FIRST_IMPACT_YEAR }}.
      </p>

      <VCard class="consulta-card cu-surface pa-5 pa-md-6 mb-6" variant="flat">
        <div class="text-overline mb-3">¿Estás comprendido? Consultalo</div>
        <div class="d-flex flex-wrap ga-3 mb-3 cu-actions">
          <VBtn
            :href="FONASA_CONSULTA.web"
            target="_blank"
            rel="noopener noreferrer"
            color="primary"
            variant="flat"
            prepend-icon="mdi-web"
          >
            Consultar en bps.gub.uy
          </VBtn>
          <VBtn href="tel:08002016" variant="tonal" prepend-icon="mdi-phone">
            {{ FONASA_CONSULTA.phone }}
          </VBtn>
          <VBtn
            :href="FONASA_CONSULTA.whatsappUrl"
            target="_blank"
            rel="noopener noreferrer"
            variant="tonal"
            prepend-icon="mdi-whatsapp"
          >
            WhatsApp {{ FONASA_CONSULTA.whatsapp }}
          </VBtn>
        </div>
        <p class="mb-0 text-medium-emphasis text-body-2">
          Habilitado desde el 1.º de setiembre para usuarios registrados y desde el 7 para todo el
          mundo.
        </p>
      </VCard>

      <KeyNote icon="mdi-information-outline" label="Lo que casi todo el mundo entiende mal">
        El tope no es un umbral de sueldo: es la suma del costo de tu cobertura de salud más un 25
        %. Los {{ money(latest.workerThreshold) }} que publica el BPS son el sueldo desde el que te
        devuelven <em>si estás solo y tuviste cobertura los doce meses</em>. Con hijos o cónyuge a
        cargo tu tope es más alto, así que podés ganar bastante más y no tener devolución.
      </KeyNote>
    </header>

    <!-- La cuenta -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">La cuenta, en una línea</h2>
      <p class="text-medium-emphasis mb-5">
        El artículo 3 de la Ley 18.731 manda comparar, al 31 de diciembre de cada año, tus aportes
        personales al FONASA del año civil contra el costo promedio equivalente (CPE) de tu
        cobertura incrementado en un 25 %. Lo que aportaste de más es el excedente, y ese excedente
        se devuelve.
      </p>

      <VCard variant="flat" class="formula-card cu-surface pa-5 pa-md-6">
        <div class="formula d-flex flex-wrap align-center ga-2">
          <span class="term">CPE mensual</span>
          <span class="op">×</span>
          <span class="term">meses con cobertura</span>
          <span class="op">×</span>
          <span class="term">cuántas personas cubrís</span>
          <span class="op">×</span>
          <span class="term is-law">1,25</span>
          <span class="op">=</span>
          <span class="term is-result">tu tope anual</span>
        </div>
        <p class="text-body-2 text-medium-emphasis mb-3 mt-4">
          El CPE mensual vale {{ money(CPE_CURRENT.monthly) }} desde el {{ cpeCurrentFrom }} ({{
            CPE_CURRENT.norm
          }}) y cuenta para los aportes de 2027, que se devuelven en 2028. En 2026 valió
          {{ money(CPE_JAN_2026.monthly) }} entre enero y junio ({{ CPE_JAN_2026.norm }}) y
          {{ money(CPE_JUL_2026.monthly) }} entre julio y diciembre ({{ CPE_JUL_2026.norm }}). El
          1,25 lo pone la ley, no el BPS.
        </p>
        <!-- El valor NO queda fijo hasta enero: se mueve con cada ajuste de cuotas salud. -->
        <VAlert type="info" variant="tonal" density="compact" class="mb-0">
          <ProseText class="text-body-2 mb-0" :text="CPE_ADJUSTMENT_RULE" />
        </VAlert>
      </VCard>
    </section>

    <!-- Dónde y cómo se cobra en 2026 -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Dónde y cómo se cobra en 2026</h2>
      <p v-if="!chooseByPassed" class="text-medium-emphasis mb-5">
        Esto es lo único que depende de vos y lo único que puede demorarte el cobro: elegir dónde
        recibir el dinero antes del {{ chooseByDate }}.
      </p>
      <p v-else class="text-medium-emphasis mb-5">
        Era lo único que dependía de vos, y el plazo ya venció: si elegiste depósito antes del
        {{ chooseByDate }} cobrás por ahí; si no, el cobro es presencial con cédula.
      </p>
      <VRow>
        <VCol cols="12" md="6">
          <VCard variant="flat" class="cobro-card cu-surface pa-5 h-100">
            <div class="text-overline mb-2">Depósito</div>
            <p v-if="!chooseByPassed" class="mb-2">
              Elegí una de estas opciones antes del <strong>{{ chooseByDate }}</strong
              >:
            </p>
            <p v-else class="mb-2">
              Si antes del <strong>{{ chooseByDate }}</strong> elegiste una de estas opciones,
              cobrás por depósito:
            </p>
            <BulletList class="mb-3">
              <li v-for="opt in FONASA_COBRO.depositOptions" :key="opt">{{ opt }}</li>
            </BulletList>
            <p class="mb-0 text-medium-emphasis text-body-2">
              El BPS acredita el dinero dentro de las {{ FONASA_COBRO.depositWithin }} siguientes al
              primer día de pago.
            </p>
          </VCard>
        </VCol>
        <VCol cols="12" md="6">
          <VCard variant="flat" class="cobro-card cu-surface pa-5 h-100">
            <div class="text-overline mb-2">Presencial</div>
            <p class="mb-2">Si no elegiste depósito, cobrás con cédula de identidad en:</p>
            <BulletList class="mb-0">
              <li v-for="place in FONASA_COBRO.inPerson" :key="place">{{ place }}</li>
            </BulletList>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Calculadora -->
    <section id="calcular" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Calculá tu tope y tu excedente</h2>
      <p class="text-medium-emphasis mb-5">
        Con el CPE del ejercicio {{ CPE_EXERCISE }} ({{ money(CPE_JAN_2026.monthly) }} de enero a
        junio y {{ money(CPE_JUL_2026.monthly) }} de julio a diciembre), o sea la devolución que se
        cobra en {{ CPE_EXERCISE + 1 }}. El aporte personal al FONASA figura en tu recibo de sueldo
        como descuento por FONASA: sumá los doce meses del año.
      </p>

      <VRow>
        <VCol cols="12" md="5">
          <VCard variant="flat" class="form-card cu-surface pa-5">
            <DecimalField
              v-model="contributions"
              thousands
              label="Lo que aportaste al FONASA en el año"
              prefix="$"
              density="comfortable"
              variant="outlined"
              class="mb-4"
            />
            <VSelect
              v-model="months"
              :items="MONTH_OPTIONS"
              label="Meses con cobertura en el año"
              density="comfortable"
              variant="outlined"
              class="mb-4"
            />
            <div class="text-overline mb-2">A quién le das cobertura</div>
            <VSwitch
              v-model="spouse"
              color="primary"
              density="comfortable"
              hide-details
              label="Cónyuge o concubino/a"
              class="mb-1"
            />
            <VTextField
              v-model.number="children"
              type="number"
              label="Hijos a cargo (cobertura compartida)"
              min="0"
              max="10"
              density="comfortable"
              variant="outlined"
              hide-details
              class="mt-3"
            />
            <p class="text-caption text-medium-emphasis mb-0 mt-3">
              Cada hijo suma medio CPE cuando los dos padres le dan cobertura: el BPS lo reparte en
              partes iguales entre quienes generan el beneficio. Si lo cubrís sólo vos, contá dos
              por cada hijo.
            </p>
          </VCard>
        </VCol>

        <VCol cols="12" md="7">
          <VCard
            variant="flat"
            class="verdict-card cu-surface pa-5 h-100"
            :class="{ 'is-ok': refund.net > 0 }"
          >
            <div class="text-overline mb-2">Tu tope anual</div>
            <p class="text-h6 font-weight-bold mb-3">
              <template v-if="refund.net > 0"> Cobrarías {{ money(refund.net) }} netos. </template>
              <template v-else-if="refund.shortfall > 0">
                No llegás al tope por {{ money(refund.shortfall) }}.
              </template>
              <template v-else> Justo en el tope: no hay excedente. </template>
            </p>
            <VTable class="cu-mobile-cards mb-3" density="comfortable">
              <tbody>
                <tr>
                  <td data-label="">
                    Tope anual ({{ cpeUnits.toLocaleString('es-UY') }} CPE × {{ months }} meses ×
                    1,25)
                  </td>
                  <td data-label="Monto" class="text-right font-weight-medium">
                    {{ money(cap) }}
                  </td>
                </tr>
                <tr>
                  <td data-label="">Lo que aportaste</td>
                  <td data-label="Monto" class="text-right">{{ money(contributionsSafe) }}</td>
                </tr>
                <tr>
                  <td data-label="">Excedente bruto</td>
                  <td data-label="Monto" class="text-right">{{ money(refund.excess) }}</td>
                </tr>
                <tr>
                  <td data-label="">Retención de IRPF ({{ IRPF_RETENTION_PCT }} %)</td>
                  <td data-label="Monto" class="text-right">
                    {{ refund.retention > 0 ? '−' : '' }}{{ money(refund.retention) }}
                  </td>
                </tr>
              </tbody>
            </VTable>
            <p class="mb-0 text-medium-emphasis text-body-2">
              Es una estimación con el CPE promedio de {{ CPE_EXERCISE }}. Con menos de doce meses
              es aproximada, porque el CPE cambió en julio. El monto que vale es el que el BPS
              publica en «Consultar detalle de devolución Fonasa», que además ajusta por los meses
              exactos de cobertura de cada persona a cargo.
            </p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Cómo se cobra -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Cómo se cobra, paso a paso</h2>
      <StepList>
        <StepListItem v-for="s in FONASA_STEPS" :key="s.n" :n="s.n" :title="s.title">
          <p class="mb-0 text-medium-emphasis">{{ s.detail }}</p>
        </StepListItem>
      </StepList>
    </section>

    <!-- Cifras oficiales -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">El último ejercicio con cifras oficiales</h2>
      <p class="text-medium-emphasis mb-5">
        Los umbrales del ejercicio {{ latest.year + 1 }} todavía no están publicados. Cuando el BPS
        los anuncie —normalmente a comienzos de setiembre, junto con la habilitación de las
        consultas— entran acá. Mientras tanto, esto es lo último confirmado.
      </p>
      <VCard variant="flat" class="results-card cu-surface pa-0">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th>Ejercicio</th>
              <th>Primer día de pago</th>
              <th>Personas</th>
              <th>Total devuelto</th>
              <th>Promedio mensual desde el que hubo devolución</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="e in FONASA_EXERCISES" :key="e.year">
              <td data-label="Ejercicio" class="font-weight-medium">{{ e.year }}</td>
              <td data-label="Primer día de pago">{{ longDate(e.paidFrom) }}</td>
              <td data-label="Personas">+{{ e.people.toLocaleString('es-UY') }}</td>
              <td data-label="Total devuelto">
                {{ Math.round(e.totalPesos / 1_000_000).toLocaleString('es-UY') }} millones
              </td>
              <td data-label="Promedio mensual" class="cu-cell-prose text-medium-emphasis">
                Trabajadores: {{ money(e.workerThreshold) }} · Jubilados y pensionistas:
                {{ money(e.retireeThreshold) }} (valores nominales)
              </td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
    </section>

    <!-- El cambio de metodología -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">
        El cambio del CPE que se nota recién en {{ METHODOLOGY_FIRST_IMPACT_YEAR }}
      </h2>
      <VCard variant="flat" class="path-card cu-surface pa-5 pa-md-6">
        <ProseText class="mb-3">
          <p>
            El Decreto 317/025 hizo dos cosas en el mismo texto: fijó el CPE en
            {{ money(CPE_JAN_2026.monthly) }} desde el 1.º de enero de 2026 (artículo 18) y
            sustituyó la metodología con la que se calcula (artículo 17).
          </p>
          <p>La nueva metodología tiene dos cambios:</p>
          <BulletList>
            <li>
              <strong>Expectativa de vida:</strong> pasó a usar curvas de supervivencia en lugar de
              una única edad.
            </li>
            <li>
              <strong>Mayores de 18 años:</strong> promedia la cápita de los 18 años previos en vez
              de suponer cobertura desde el nacimiento. El Seguro Nacional de Salud arrancó en enero
              de 2008, así que nadie mayor de esa edad estuvo cubierto desde que nació.
            </li>
          </BulletList>
        </ProseText>
        <p class="mb-0">
          El MEF aclaró el punto que más confusión generó: el cambio de metodología
          <strong>no toca la devolución que se paga en 2026</strong>, porque esa se calcula sobre el
          ejercicio anterior. Recién impacta en la de {{ METHODOLOGY_FIRST_IMPACT_YEAR }}.
        </p>
      </VCard>
    </section>

    <!-- Los ajustes de precios de salud desde 2026: el CPE sale del mismo decreto que sube cuotas y tickets -->
    <section class="cu-gap-below" aria-labelledby="ajustes-2026">
      <h2 id="ajustes-2026" class="cu-section-title mb-2">
        Cuotas, tickets y CPE: los ajustes de 2026 y de enero de 2027
      </h2>
      <p class="text-medium-emphasis mb-5">
        El CPE que arma tu tope sale del mismo decreto que autoriza el aumento de la cuota mutual y
        de los tickets. En 2026 hubo dos: enero (Decreto 317/025) y julio (Decreto 163/026,
        publicado en el Diario Oficial el 23 de julio). El de enero de 2027 es del 22 de diciembre y
        está explicado con ejemplos en
        <NuxtLink :to="localePath('/actualidad/mutualistas-2027-cuota-y-tickets')"
          >mutualistas 2027: cuánto pueden subir la cuota y los tickets</NuxtLink
        >. Lo que el Poder Ejecutivo fija es el aumento máximo, no el precio: cada mutualista
        publica su propia cuota dentro de ese tope.
      </p>
      <VCard variant="flat" class="results-card cu-surface pa-0 mb-4">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th>Qué fija el decreto</th>
              <th v-for="a in HEALTH_PRICE_ADJUSTMENTS" :key="a.norm">
                {{ a.label }} · {{ a.norm }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Cuota básica de afiliación individual a una mutualista (aumento máximo)</td>
              <td
                v-for="a in HEALTH_PRICE_ADJUSTMENTS"
                :key="a.norm"
                :data-label="a.label"
                class="font-weight-medium"
              >
                hasta {{ pct(a.individualQuotaMaxPct) }} %
              </td>
            </tr>
            <tr>
              <td>Tickets y órdenes en general (aumento máximo)</td>
              <td v-for="a in HEALTH_PRICE_ADJUSTMENTS" :key="a.norm" :data-label="a.label">
                hasta {{ pct(a.ticketsMaxPct) }} %
              </td>
            </tr>
            <tr>
              <td>Tope de cada ticket u orden (tasa moderadora)</td>
              <td v-for="a in HEALTH_PRICE_ADJUSTMENTS" :key="a.norm" :data-label="a.label">
                {{ money(a.moderatorFeeCapPesos) }}
              </td>
            </tr>
            <tr>
              <td>Tasas que ya están entre $ 660 y $ 880 (aumento máximo)</td>
              <td v-for="a in HEALTH_PRICE_ADJUSTMENTS" :key="a.norm" :data-label="a.label">
                hasta {{ pct(a.bandMaxPct) }} %
              </td>
            </tr>
            <tr>
              <td>Cuotas de afiliación a ASSE (aumento máximo)</td>
              <td v-for="a in HEALTH_PRICE_ADJUSTMENTS" :key="a.norm" :data-label="a.label">
                hasta {{ pct(a.asseMaxPct) }} %
              </td>
            </tr>
            <tr>
              <td>Costo promedio equivalente (CPE) mensual</td>
              <td
                v-for="a in HEALTH_PRICE_ADJUSTMENTS"
                :key="a.norm"
                :data-label="a.label"
                class="font-weight-medium"
              >
                {{ money(a.cpeMonthly) }}
              </td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <VCard variant="flat" class="path-card cu-surface pa-5 pa-md-6">
        <p class="mb-3">
          Cómo verificar en el recibo que tu mutualista aplicó bien el aumento. El decreto la obliga
          a imprimir un texto exacto:
        </p>
        <BulletList class="mb-3">
          <li>
            <strong>Recibo del mes en que aplica el aumento de enero de 2027:</strong> «{{
              RECEIPT_RULE_JANUARY_2027.adjustmentText
            }}» ({{ RECEIPT_RULE_JANUARY_2027.norm }}).
          </li>
          <li>
            <strong>Recibos de los meses siguientes:</strong> «{{
              RECEIPT_RULE_JANUARY_2027.followingMonthsText
            }}».
          </li>
          <li>
            <strong>Recibo de julio de 2026:</strong> «{{ RECEIPT_RULE_JULY_2026.julyText }}» ({{
              RECEIPT_RULE_JULY_2026.norm
            }}).
          </li>
        </BulletList>
        <p class="mb-3">
          La cuota básica tiene que figurar separada del aporte al Fondo Nacional de Recursos, de
          los complementos y de los impuestos.
        </p>
        <p class="mb-0 text-medium-emphasis text-body-2">
          Fuentes: los dos decretos en IMPO y el cuadro «Ajustes de precios de salud – julio 2026»
          del MSP (21 de julio de 2026), leídos el {{ verifiedAt }}. El decreto de enero de 2027 se
          leyó en el sitio de Presidencia el {{ cpeVerifiedAt }}.
        </p>
      </VCard>
    </section>

    <!-- FAQ -->
    <FaqSection :items="faqItems" heading="Preguntas frecuentes" class="cu-gap-below" />

    <!-- Anticipo FONASA de servicios personales -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Anticipo FONASA para servicios personales</h2>
      <p class="text-medium-emphasis mb-5">
        No confundir con la devolución: es un trámite mensual, no anual. Lo pagan los titulares de
        servicios personales que no están incluidos en el FONASA por otra actividad (dependiente o
        jubilación).
      </p>
      <VCard variant="flat" class="anticipo-card cu-surface pa-5 pa-md-6">
        <p class="mb-3">
          El mínimo es el {{ FONASA_ANTICIPO.minPctOfCpe }} % del costo promedio equivalente:
          <strong>{{ money(FONASA_ANTICIPO.minMonthly) }}</strong> desde el {{ anticipoSince }},
          calculado por el BPS sobre el CPE de {{ money(FONASA_ANTICIPO.cpeBasisMonthly) }} que
          regía entonces. El CPE subió en julio de 2026 y otra vez en enero de 2027 ({{
            money(CPE_CURRENT.monthly)
          }}): el monto que vale es el de la factura que emite el BPS.
        </p>
        <p class="mb-3">Por ejemplo, {{ FONASA_ANTICIPO.dueExample }}.</p>
        <p class="mb-0">
          La factura se saca en el sitio del
          <a :href="FONASA_ANTICIPO.url" target="_blank" rel="noopener noreferrer">BPS</a>.
        </p>
      </VCard>
    </section>

    <!-- Related -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-3">Seguir por acá</h2>
      <RowList>
        <RowItem :to="localePath('/cambiar-de-mutualista-uruguay')">
          Cambiar de mutualista
        </RowItem>
        <RowItem :to="localePath('/declaracion-de-irpf-uruguay')"> La declaración de IRPF </RowItem>
        <RowItem :to="localePath('/herramientas/calculadora-sueldo-liquido')">
          Calculadora de sueldo líquido
        </RowItem>
        <RowItem :to="localePath('/desvincularme-de-la-afap-uruguay')">
          Desvincularme de una AFAP
        </RowItem>
        <RowItem :to="localePath('/seguro-de-paro-uruguay')">
          Seguro de paro: cuánto y por cuánto tiempo
        </RowItem>
        <RowItem :to="localePath('/guias/me-quede-sin-trabajo-mutualista-fonasa-uruguay')">
          Sin trabajo: hasta cuándo te cubre FONASA
        </RowItem>
      </RowList>
    </section>

    <!-- Sources -->
    <PageSources :sources="FONASA_SOURCES">
      Contrastado el {{ verifiedAt }}. Esta página es informativa: el monto que vale es el que
      resuelve y publica el BPS.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import type { FaqItem } from '~/utils/faqAnswers'
import {
  CPE_CURRENT,
  CPE_EXERCISE,
  CPE_ADJUSTMENT_RULE,
  CPE_EXERCISE_AVERAGE,
  CPE_JAN_2026,
  CPE_JUL_2026,
  CPE_VERIFIED_AT,
  FONASA_ANTICIPO,
  FONASA_COBRO,
  FONASA_CONSULTA,
  FONASA_EXERCISES,
  FONASA_FAQ,
  FONASA_SOURCES,
  FONASA_STEPS,
  FONASA_VERIFIED_AT,
  HEALTH_PRICE_ADJUSTMENTS,
  IRPF_RETENTION_PCT,
  LATEST_EXERCISE,
  METHODOLOGY_FIRST_IMPACT_YEAR,
  RECEIPT_RULE_JANUARY_2027,
  RECEIPT_RULE_JULY_2026,
  annualCap,
  estimateRefund,
} from '~/utils/fonasaRefund'

const localePath = useLocalePath()

const latest = LATEST_EXERCISE

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1)

const contributions = ref<number | null>(60000)
const months = ref(12)
const spouse = ref(false)
const children = ref(0)

const contributionsSafe = computed(() => Math.max(0, contributions.value ?? 0))

/** 1 CPE por vos, +1 por el cónyuge, +0,5 por cada hijo con cobertura compartida. */
const cpeUnits = computed(() => {
  const kids = Number.isFinite(children.value) ? Math.min(10, Math.max(0, children.value)) : 0
  return 1 + (spouse.value ? 1 : 0) + kids * 0.5
})

const cap = computed(() =>
  annualCap({
    cpeMonthly: CPE_EXERCISE_AVERAGE,
    months: months.value,
    cpeUnits: cpeUnits.value,
  })
)

const refund = computed(() =>
  estimateRefund({ contributions: contributionsSafe.value, cap: cap.value })
)

const moneyFmt = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
const money = (n: number) => `$\u00A0${moneyFmt.format(Math.round(n))}`
/** Porcentajes de los decretos, con dos decimales como los escribe la norma («2,13 %», «1,00 %»). */
const pctFmt = new Intl.NumberFormat('es-UY', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const pct = (n: number) => pctFmt.format(n)

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

/**
 * Hoy en Montevideo, como YYYY-MM-DD, resuelto UNA vez al armar la página.
 *
 * Es lo que decide el tiempo verbal: el primer día de pago del ejercicio 2025 es el 21 de setiembre
 * de 2026, así que la página se escribió con «se pagaron» sobre un pago que todavía no había
 * empezado. En SSR esto se evalúa al renderizar, que es lo correcto acá porque la página no está
 * cacheada por un año; comparar cadenas ISO evita depender del huso del proceso.
 */
const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' })
const paidFromPassed = todayIso >= latest.paidFrom
const chooseByPassed = todayIso > FONASA_COBRO.chooseBy

const verifiedAt = longDate(FONASA_VERIFIED_AT)
const cpeVerifiedAt = longDate(CPE_VERIFIED_AT)
const paidFrom = longDate(latest.paidFrom)
/** «21 de setiembre»: el año ya va adelante en la descripción, repetirlo la sacaba de los 155. */
const paidFromShort = new Date(`${latest.paidFrom}T00:00:00Z`).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
/** El año en que se COBRA (el ejercicio es el anterior): es el año que la gente escribe al buscar. */
const payYear = latest.paidFrom.slice(0, 4)
const cpeCurrentFrom = longDate(CPE_CURRENT.from)
const chooseByDate = longDate(FONASA_COBRO.chooseBy)
const anticipoSince = longDate(FONASA_ANTICIPO.since)
const people = computed(() => latest.people.toLocaleString('es-UY'))
const totalMillones = Math.round(latest.totalPesos / 1_000_000).toLocaleString('es-UY')

/** `FONASA_FAQ` trae `question/short/answer`; `FaqSection` espera `FaqItem` (`id/question/answer`). */
const faqItems = computed<FaqItem[]>(() =>
  FONASA_FAQ.map((f, i) => ({ id: `fonasa-faq-${i}`, question: f.question, answer: f.answer }))
)

const canonicalUrl = 'https://cambio-uruguay.com/devolucion-fonasa-uruguay'
const title = 'Devolución FONASA 2026: cuándo se cobra'
// ≤ 155 caracteres (la anterior tenía 243 y Google la cortaba a la mitad), con el AÑO adelante
// —«devolución fonasa 2026» es como se busca— y en el tiempo verbal que corresponde: el primer día
// de pago es el 21 de setiembre de 2026 y antes de esa fecha «el BPS pagó» era falso. Medidas el
// 2026-09-22: 152 (pasado) y 151 (futuro) caracteres.
const description = paidFromPassed
  ? `Devolución FONASA ${payYear}: el BPS pagó ${totalMillones} millones a ${latest.people.toLocaleString('es-UY')} personas desde el ${paidFromShort}. Consultá si te toca en bps.gub.uy, ${FONASA_CONSULTA.phone} o WhatsApp.`
  : `Devolución FONASA ${payYear}: el BPS paga ${totalMillones} millones a ${latest.people.toLocaleString('es-UY')} personas desde el ${paidFromShort}. Consultá si te toca en bps.gub.uy, ${FONASA_CONSULTA.phone} o WhatsApp.`

defineOgImageComponent('Cambio', {
  title: 'Devolución de FONASA',
  subtitle: 'Se paga desde el 21 de setiembre de 2026',
  tag: 'BPS',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'devolucion fonasa, devolucion fonasa bps, cuando cobro la devolucion fonasa, estoy comprendido fonasa, excedente de aportes fonasa, tope anual fonasa, costo promedio equivalente cpe, cpe 2026, retencion irpf devolucion fonasa, devolucion fonasa jubilados, ley 18731 articulo 3, decreto 317/025, devolucion fonasa 2026, como saber si tengo devolucion fonasa, consulta devolucion fonasa, a quien le corresponde devolucion fonasa, anticipo fonasa, anticipo fonasa servicios personales, decreto 163/026, cpe julio 2026, aumento cuota mutual julio 2026, tope ticket mutualista 880',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Devolución de FONASA',
                item: canonicalUrl,
              },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.consulta-card {
  background: rgba(var(--v-theme-primary), 0.06);
}
.verdict-card.is-ok {
  background: rgba(22, 199, 132, 0.08);
}
/* La fórmula del tope lleva términos con borde, no los rellenos de cu-term: es la única que
   marca la cifra de la ley con el color primario. */
.formula .term {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 6px 12px;
  font-weight: 600;
}
.formula .term.is-law {
  border-color: rgba(var(--v-theme-primary), 0.5);
  color: var(--cu-primary-ink);
}
.formula .term.is-result {
  background: rgba(var(--v-theme-primary), 0.12);
  border-color: transparent;
}
.formula .op {
  font-weight: 700;
  opacity: 0.7;
}
.path-card p,
.consulta-card p,
.cobro-card p,
.anticipo-card p {
  margin-top: 0;
}
.path-card p + p {
  margin-top: 12px;
}
</style>
