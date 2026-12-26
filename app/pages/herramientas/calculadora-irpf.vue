<template>
  <ToolShell
    slug="calculadora-irpf"
    :faq="faq"
    :sources="sources"
    :seo-title="seoTitle"
    :seo-description="seoDescription"
  >
    <VCard variant="elevated" class="pa-4 pa-sm-6">
      <VRow class="g-input">
        <VCol cols="12" sm="7">
          <DecimalField
            v-model="salary"
            thousands
            label="Sueldo nominal mensual"
            prefix="$"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
        <VCol cols="12" sm="5">
          <DecimalField
            v-model="bpc"
            thousands
            label="Valor de la BPC"
            prefix="$"
            variant="outlined"
            density="comfortable"
            hide-details
            hint="Referencia anual"
            persistent-hint
          />
        </VCol>
      </VRow>

      <VDivider class="my-6" />

      <div class="result-grid">
        <div class="result-box">
          <div class="text-overline text-grey">IRPF mensual estimado</div>
          <div class="text-h5 font-weight-bold text-primary">{{ formatUYU(r.total) }}</div>
        </div>
        <div class="result-box">
          <div class="text-overline text-grey">Tasa efectiva</div>
          <div class="text-h5 font-weight-bold">{{ formatNumber(r.effectiveRate) }}&nbsp;%</div>
        </div>
        <div class="result-box">
          <div class="text-overline text-grey">Neto aproximado (solo IRPF)</div>
          <div class="text-h5 font-weight-bold text-success">{{ formatUYU(netAfterIrpf) }}</div>
        </div>
      </div>

      <VTable density="comfortable" class="mt-4 breakdown-table cu-mobile-cards">
        <thead>
          <tr>
            <th>Franja</th>
            <th class="text-right">Tasa</th>
            <th class="text-right">Gravado</th>
            <th class="text-right">Impuesto</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(d, i) in r.detail" :key="i">
            <td data-label="">
              {{ formatUYU(d.from, 0) }} – {{ d.to === null ? '∞' : formatUYU(d.to, 0) }}
            </td>
            <td class="text-right" data-label="Tasa">{{ d.rate }}&nbsp;%</td>
            <td class="text-right" data-label="Gravado">{{ formatUYU(d.taxable, 0) }}</td>
            <td class="text-right font-weight-medium" data-label="Impuesto">
              {{ formatUYU(d.tax) }}
            </td>
          </tr>
        </tbody>
      </VTable>

      <VAlert type="info" variant="tonal" density="comfortable" class="mt-4">
        Esta calculadora es de <strong>IRPF Categoría II</strong> (rentas del trabajo). Si lo que
        querés saber es cuánto pagás por un plazo fijo, un dividendo, un alquiler o tu cuenta en un
        bróker del exterior, eso es <strong>Categoría I</strong>:
        <NuxtLink :to="localePath('/herramientas/calculadora-impuestos-inversiones')"
          >calculadora de impuestos sobre inversiones</NuxtLink
        >.
      </VAlert>
    </VCard>

    <template #content>
      <h2 class="cu-block-title">IRPF sobre el sueldo</h2>
      <p>
        El IRPF de las rentas del trabajo se calcula <strong>por franjas</strong>: cada tramo del
        sueldo paga su propia tasa, de 0% a 36%, de forma progresiva. Las franjas se expresan en
        múltiplos de <strong>BPC</strong>, que se actualiza cada año.
      </p>
      <p>
        Esta calculadora estima el impuesto sobre el <strong>sueldo nominal</strong>. El IRPF real
        considera además <strong>deducciones</strong> (hijos, aportes, etc.) que generan un crédito
        y reducen lo que pagás, por lo que el resultado es una referencia.
      </p>
      <h2 id="franjas" class="cu-block-title">Franjas de IRPF 2025 y 2026</h2>
      <p>
        Es la escala <strong>mensual</strong> de las rentas del trabajo, la que usa el empleador
        para retenerte. Las tasas no cambiaron entre 2025 y 2026; cambió la BPC, y con ella los
        pesos de cada franja.
      </p>
      <VTable density="comfortable" class="cu-mobile-cards">
        <thead>
          <tr>
            <th>Tasa</th>
            <th>Franja en BPC</th>
            <th>2025 (BPC de {{ formatUYU(BPC_2025, 0) }})</th>
            <th>2026 (BPC de {{ formatUYU(BPC_2026, 0) }})</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(bracket, i) in IRPF_MONTHLY_BRACKETS_2026" :key="bracket.fromBpc">
            <td data-label="" class="font-weight-bold">{{ bracket.rate }}&nbsp;%</td>
            <td data-label="Franja en BPC">{{ bpcRange(bracket) }}</td>
            <td data-label="2025">{{ pesosRange(IRPF_MONTHLY_BRACKETS_2025[i]!) }}</td>
            <td data-label="2026">{{ pesosRange(bracket) }}</td>
          </tr>
        </tbody>
      </VTable>
      <p class="mt-3">
        Para la declaración anual se usan los mismos límites por doce. En
        <NuxtLink :to="localePath('/declaracion-de-irpf-uruguay')">
          quién tiene que declarar IRPF
        </NuxtLink>
        están los casos con número y las fechas.
      </p>
      <VAlert type="info" variant="tonal" density="comfortable" class="mt-3">
        ¿Querés saber cuánto cobrás <strong>en mano</strong>? La
        <NuxtLink :to="localePath('/herramientas/calculadora-sueldo-liquido')">
          calculadora de sueldo líquido
        </NuxtLink>
        sí aplica las deducciones y te descuenta también BPS, FONASA y FRL.
      </VAlert>
    </template>

    <template #disclaimer>
      Estimación de referencia sobre el nominal, sin deducciones. El cálculo oficial considera
      deducciones y topes que pueden reducir el impuesto. Valores 2026 con BPC de $&nbsp;6.864
      (mínimo no imponible de 7 BPC = {{ exemptUpTo }}/mes). Consultá la DGI o tu contador para tu
      caso concreto.
    </template>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { irpfBracketsUyu, progressiveTax, URUGUAY } from '~/utils/calculators'
import { formatNumber, formatUYU } from '~/utils/format'
import {
  BPC_2025,
  BPC_2026,
  IRPF_MONTHLY_BRACKETS_2025,
  IRPF_MONTHLY_BRACKETS_2026,
  type IrpfBracket,
} from '~/utils/irpfCasos'

const localePath = useLocalePath()
const salary = ref<number | null>(80000)
const bpc = ref<number | null>(URUGUAY.bpc)

const sources = [
  { label: 'DGI — IRPF (rentas del trabajo)', url: 'https://www.dgi.gub.uy' },
  { label: 'BPS — Escalas y valores IRPF 2026', url: 'https://www.bps.gub.uy' },
]

const range = (from: string, to: string | null) => (to ? `${from} – ${to}` : `> ${from}`)
const bpcRange = ({ fromBpc, toBpc }: IrpfBracket) =>
  range(String(fromBpc), toBpc === null ? null : String(toBpc))
const pesosRange = ({ from, to }: IrpfBracket) =>
  range(formatUYU(from, 0), to === null ? null : formatUYU(to, 0))

// La respuesta que busca casi todo el que llega: hasta dónde no se paga. Sale de la misma tabla
// que la calculadora (la franja al 0 %), así que cambia sola cuando cambia la BPC.
const exemptUpTo = formatUYU(irpfBracketsUyu(URUGUAY.bpc)[0]!.upTo, 0)
const seoTitle = `Calculadora de IRPF: exento hasta ${exemptUpTo} | Cambio Uruguay`
const seoDescription = `Con sueldo nominal de hasta ${exemptUpTo} (7 BPC) no pagás IRPF; por encima, cada franja paga del 10 % al 36 %. Calculá tu IRPF mensual con el desglose.`

const r = computed(() =>
  progressiveTax(salary.value || 0, irpfBracketsUyu(bpc.value || URUGUAY.bpc))
)
const netAfterIrpf = computed(() => Math.max((salary.value || 0) - r.value.total, 0))

const faq = [
  {
    q: '¿Cómo se calcula el IRPF en Uruguay?',
    a: 'Se aplica un esquema progresivo por franjas: cada tramo del ingreso mensual paga su propia tasa (de 0% a 36%). Solo la porción del sueldo que cae dentro de cada franja paga la tasa de ese tramo. Las franjas se definen en múltiplos de BPC.',
  },
  {
    q: '¿Cuáles son las franjas de IRPF de 2025 y 2026?',
    a: `Son ocho, del 0 % al 36 %, y las tasas son las mismas los dos años. En 2026 no se paga hasta ${formatUYU(IRPF_MONTHLY_BRACKETS_2026[0]!.to!, 0)} nominales por mes (7 BPC); en 2025 el límite era ${formatUYU(IRPF_MONTHLY_BRACKETS_2025[0]!.to!, 0)}. La tasa del 36 % empieza en 115 BPC: ${formatUYU(IRPF_MONTHLY_BRACKETS_2026.at(-1)!.from, 0)} en 2026.`,
  },
  {
    q: '¿Qué es la BPC?',
    a: 'La Base de Prestaciones y Contribuciones es una unidad de referencia que se actualiza cada año y se usa para expresar montos de impuestos y prestaciones, incluidas las franjas del IRPF.',
  },
  {
    q: '¿Por qué el resultado es solo una referencia?',
    a: 'Porque el IRPF real considera deducciones (hijos a cargo, aportes jubilatorios, FONASA, etc.) que generan un crédito y reducen el impuesto. Esta calculadora estima sobre el nominal sin esas deducciones.',
  },
]
</script>

<!-- Layout primitives shared from ToolShell (.tool-page namespace). -->
