<template>
  <ToolShell
    slug="calculadora-inflacion"
    :faq="faq"
    :seo-title="snippet.title"
    :seo-description="snippet.description"
    :heading="snippet.heading"
    hide-disclaimer
  >
    <VCard variant="elevated" class="pa-4 pa-sm-6">
      <VRow class="g-input">
        <VCol cols="12" sm="5">
          <DecimalField
            v-model="amount"
            thousands
            label="Monto actual"
            prefix="$"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
        <VCol cols="6" sm="4">
          <DecimalField
            v-model="inflationPct"
            label="Inflación anual"
            suffix="%"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
        <VCol cols="6" sm="3">
          <VTextField
            v-model.number="years"
            type="number"
            min="0"
            label="Años"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
      </VRow>

      <VDivider class="my-6" />

      <p v-if="!r" class="text-body-1 mb-0" data-testid="falta-dato">
        Poné el monto, la inflación anual y los años (hasta 100) para ver el resultado.
      </p>
      <div v-else class="result-grid">
        <div class="result-box">
          <div class="text-overline text-grey">
            Valor nominal en {{ years }} {{ years === 1 ? 'año' : 'años' }}
          </div>
          <div class="text-h5 font-weight-bold text-primary">{{ formatUYU(r.nominal) }}</div>
          <div class="text-caption text-grey-lighten-1">Lo que costaría lo mismo, más caro</div>
        </div>
        <div class="result-box">
          <div class="text-overline text-grey">Poder de compra real</div>
          <div class="text-h5 font-weight-bold text-warning">
            {{ formatUYU(r.purchasingPower) }}
          </div>
          <div class="text-caption text-grey-lighten-1">
            Lo que valdrían hoy esos pesos del futuro
          </div>
        </div>
      </div>
    </VCard>

    <template #content>
      <h2 class="cu-block-title">El dinero y la inflación</h2>
      <p v-if="uiChange" data-testid="inflacion-ui-12m">
        <strong>Dato de hoy:</strong> la
        <NuxtLink :to="localePath('/indicadores/unidad-indexada')">Unidad Indexada</NuxtLink>, que
        se ajusta por el IPC, {{ uiChange.pct >= 0 ? 'subió' : 'bajó' }}
        <strong>{{ formatNumber(Math.abs(uiChange.pct), 2) }} %</strong> en los últimos 12 meses
        según el BCU{{ uiChangeDay ? ` (dato del ${uiChangeDay})` : '' }}. Podés usarlo como
        referencia en «Inflación anual».
      </p>
      <p>
        La <strong>inflación</strong> hace que la misma cantidad de pesos compre menos cosas con el
        paso del tiempo. Esta herramienta muestra dos caras: cuánto costaría en el futuro algo que
        hoy vale ese monto, y cuánto poder de compra real conservaría ese dinero.
      </p>
      <p>
        Es la razón por la que muchos uruguayos ahorran en
        <NuxtLink :to="localePath('/guias/ahorrar-en-dolares-o-pesos')"
          >dólares o en instrumentos indexados</NuxtLink
        >: buscan que su dinero no pierda valor.
      </p>
      <p>
        La
        <NuxtLink :to="localePath('/indicadores/unidad-indexada')">Unidad Indexada (UI)</NuxtLink>
        se ajusta justamente por la inflación, por eso se usa para que alquileres, créditos y
        ahorros mantengan su valor real. Si tenés dudas, mirá la diferencia entre
        <NuxtLink :to="localePath('/guias/ui-ur-bpc-diferencias')">UI, UR y BPC</NuxtLink>.
      </p>
    </template>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { adjustByInflation } from '~/utils/calculators'
import { formatNumber, formatUYU } from '~/utils/format'
import { dayLabelEs, type EvolutionPoint } from '~/utils/indicators'
import { toolSnippetInflacion, uiYearChange } from '~/utils/toolSnippets'

const localePath = useLocalePath()
const { getEvolutionData } = useApiService()

// La variación a 12 meses de la UI del BCU, la misma lectura que /indicadores/unidad-indexada,
// reducida EN EL SERVIDOR a un número y una fecha (la serie diaria son ~400 puntos). Sólo una lectura
// viva llega a la descripción: si falla, `null` y la página vuelve a la del catálogo, sin cifra.
const { data: uiChange } = await useAsyncData('calculadora-inflacion-ui-12m', async () => {
  const res = await getEvolutionData('bcu', 'UI', undefined, 13)
  const points = (res?.data as { evolution?: EvolutionPoint[] } | null)?.evolution ?? []
  return uiYearChange(points)
})

const uiChangeDay = computed(() => (uiChange.value ? dayLabelEs(uiChange.value.date) : null))
const snippet = computed(() => toolSnippetInflacion(uiChange.value ?? null))

const amount = ref<number | null>(100000)
const inflationPct = ref<number | null>(7)
const years = ref(5)

/** `null` con un campo vacío o imposible: un monto borrado daba «$ 0», y −150 %, un valor negativo. */
const r = computed(() => {
  const plazo = Number(years.value)
  if (!amount.value || amount.value <= 0) return null
  if (inflationPct.value === null || inflationPct.value <= -100) return null
  if (String(years.value).trim() === '' || !(plazo >= 0 && plazo <= 100)) return null
  return adjustByInflation(amount.value, inflationPct.value, plazo)
})

const faq = [
  {
    q: '¿Cómo afecta la inflación a mis ahorros?',
    a: 'Si tu dinero no genera un rendimiento que iguale o supere la inflación, pierde poder de compra: con el tiempo, la misma cantidad de pesos compra menos. Por eso conviene buscar opciones que protejan o aumenten el valor real.',
  },
  {
    q: '¿Qué inflación anual debería usar?',
    a: 'Podés usar la inflación reciente como referencia o la inflación esperada. En Uruguay suele ubicarse en un dígito anual; ajustá el porcentaje según el período que quieras analizar.',
  },
]
</script>

<style scoped>
/* Amber `text-warning` (#FF8F00) can't clear AA on the light page even as large
   text. Darken the "purchasing power" figure in light mode; dark mode keeps the
   amber warning tone. */
.v-theme--light .text-warning {
  color: #c25e00 !important;
}
</style>

<!-- Layout primitives shared from ToolShell (.tool-page namespace). -->
