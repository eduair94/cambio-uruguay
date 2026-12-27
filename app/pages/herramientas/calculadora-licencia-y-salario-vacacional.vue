<template>
  <ToolShell
    slug="calculadora-licencia-y-salario-vacacional"
    seo-title="Calculadora: licencia y salario vacacional"
    :faq="faq"
    :sources="sources"
    content-layout="below"
    hide-disclaimer
  >
    <VCard variant="elevated" class="pa-4 pa-sm-6">
      <div class="text-overline text-grey mb-2">Qué querés calcular</div>
      <VBtnToggle
        v-model="modo"
        mandatory
        color="primary"
        class="cu-btn-grid mb-5"
        aria-label="Qué querés calcular"
      >
        <VBtn value="anual">La licencia de un año</VBtn>
        <VBtn value="egreso">Me voy de la empresa</VBtn>
      </VBtnToggle>

      <div class="text-overline text-grey mb-2">Cómo te pagan</div>
      <VBtnToggle
        v-model="regimen"
        mandatory
        color="primary"
        class="cu-btn-grid mb-6"
        aria-label="Cómo te pagan"
      >
        <VBtn value="mensual">Sueldo mensual</VBtn>
        <VBtn value="jornalero">Por jornal</VBtn>
      </VBtnToggle>

      <VRow>
        <VCol cols="12" sm="6">
          <VTextField
            v-model="ingreso"
            type="date"
            label="Fecha de ingreso a la empresa"
            hide-details
          />
        </VCol>
        <VCol v-if="modo === 'anual'" cols="12" sm="6">
          <VSelect
            v-model="anio"
            :items="ANIOS"
            label="Año en que se genera"
            :hint="`La que generás en ${anio} se goza en ${anio + 1}`"
            persistent-hint
          />
        </VCol>
        <template v-else>
          <VCol cols="12" sm="6">
            <VTextField v-model="egreso" type="date" label="Último día de trabajo" hide-details />
          </VCol>
          <VCol cols="12" sm="6">
            <VTextField
              v-model.number="pendientes"
              type="number"
              min="0"
              label="Días de años anteriores sin gozar"
              hint="Los que te quedaron de la licencia del año pasado"
              persistent-hint
            />
          </VCol>
        </template>
        <VCol v-if="regimen === 'mensual'" cols="12" sm="6">
          <DecimalField
            v-model="sueldo"
            thousands
            label="Sueldo nominal mensual"
            prefix="$"
            hint="El de cuando salís de licencia, antes de descuentos"
            persistent-hint
          />
        </VCol>
        <template v-else>
          <VCol cols="6" sm="3">
            <DecimalField
              v-model="jornal"
              thousands
              label="Jornal nominal"
              prefix="$"
              hide-details
            />
          </VCol>
          <VCol cols="6" sm="3">
            <VTextField
              v-model.number="diasPorSemana"
              type="number"
              min="1"
              max="7"
              label="Días por semana"
              hide-details
            />
          </VCol>
        </template>
      </VRow>

      <div class="d-flex flex-wrap gc-6 mt-3">
        <VCheckbox
          v-model="conHijos"
          label="Tengo hijos a cargo"
          density="compact"
          hide-details
          color="primary"
        />
        <VCheckbox
          v-model="conyugeACargo"
          label="Tengo cónyuge o concubino a cargo en FONASA"
          density="compact"
          hide-details
          color="primary"
        />
      </div>

      <VDivider class="my-6" />

      <div class="licencia-results" data-testid="licencia-resultado">
        <StatTile label="Días de licencia" :value="diasTexto(dias.total)" :note="notaDias" />
        <StatTile
          v-if="modo === 'egreso'"
          label="Licencia no gozada"
          :value="formatUYU(dinero.jornalesDeLicencia, 0)"
          note="Sin aportes al BPS; paga IRPF"
        />
        <StatTile
          label="Salario vacacional"
          :value="formatUYU(dinero.salarioVacacional, 0)"
          :note="`${diasTexto(dias.total)} días a ${formatUYU(dinero.jornalLiquido)} de jornal líquido`"
        />
        <StatTile
          label="Salario vacacional en mano"
          :value="formatUYU(dinero.salarioVacacionalNeto, 0)"
          :note="
            dinero.tasaIrpf > 0
              ? `Después del IRPF al ${pct(dinero.tasaIrpf)}`
              : 'Tu sueldo no paga IRPF, así que la suma tampoco'
          "
        />
      </div>

      <VAlert v-if="dias.diasAntiguedadSinSumar > 0" type="info" density="compact" class="mt-5">
        Llegás a {{ dias.antiguedad }} años en la empresa: con el año completo te tocarían
        {{ dias.diasAntiguedadSinSumar }}
        {{ dias.diasAntiguedadSinSumar === 1 ? 'día más' : 'días más' }} por antigüedad. La ley no
        dice si ese día se paga entero o en proporción cuando el año queda incompleto, así que la
        cuenta no lo suma. Pedile a la empresa cómo lo liquida.
      </VAlert>

      <VTable class="licencia-desglose mt-5" density="compact">
        <caption class="d-sr-only">
          Desglose de la licencia y el salario vacacional
        </caption>
        <tbody>
          <tr>
            <th scope="row">
              {{ dias.anioCompleto ? `Licencia de ${dias.anio}` : `Proporcional de ${dias.anio}` }}
              <span class="text-medium-emphasis">({{ mesesTexto }})</span>
            </th>
            <td class="cu-num">{{ diasTexto(dias.diasBase) }} días</td>
          </tr>
          <tr v-if="dias.diasAntiguedad > 0">
            <th scope="row">Por antigüedad ({{ dias.antiguedad }} años)</th>
            <td class="cu-num">+ {{ dias.diasAntiguedad }} días</td>
          </tr>
          <tr v-if="dias.diasPendientes > 0">
            <th scope="row">De años anteriores sin gozar</th>
            <td class="cu-num">+ {{ diasTexto(dias.diasPendientes) }} días</td>
          </tr>
          <tr class="is-total">
            <th scope="row">Días de licencia</th>
            <td class="cu-num">{{ diasTexto(dias.total) }} días</td>
          </tr>
          <tr>
            <th scope="row">
              {{ dinero.base === 'mes' ? 'Sueldo nominal mensual' : 'Jornal nominal' }}
            </th>
            <td class="cu-num">{{ formatUYU(dinero.baseNominal) }}</td>
          </tr>
          <tr v-for="d in dinero.descuentos" :key="d.id">
            <th scope="row" class="is-sub">{{ d.label }} ({{ pct(d.rate) }})</th>
            <td class="cu-num">− {{ formatUYU(d.amount) }}</td>
          </tr>
          <tr v-if="dinero.base === 'mes'">
            <th scope="row">Sueldo con los descuentos, ÷&nbsp;30</th>
            <td class="cu-num">{{ formatUYU(dinero.baseConDescuentos) }}</td>
          </tr>
          <tr class="is-total">
            <th scope="row">Jornal líquido de vacaciones</th>
            <td class="cu-num">{{ formatUYU(dinero.jornalLiquido) }}</td>
          </tr>
          <tr class="is-total">
            <th scope="row">× {{ diasTexto(dias.total) }} días = salario vacacional</th>
            <td class="cu-num">{{ formatUYU(dinero.salarioVacacional) }}</td>
          </tr>
          <tr>
            <th scope="row" class="is-sub">Aportes al BPS sobre la suma</th>
            <td class="cu-num">$ 0 (exenta)</td>
          </tr>
          <tr>
            <th scope="row" class="is-sub">IRPF sobre la suma ({{ pct(dinero.tasaIrpf) }})</th>
            <td class="cu-num">− {{ formatUYU(dinero.irpfSalarioVacacional) }}</td>
          </tr>
          <tr class="is-total">
            <th scope="row">Salario vacacional en mano</th>
            <td class="cu-num">{{ formatUYU(dinero.salarioVacacionalNeto) }}</td>
          </tr>
        </tbody>
      </VTable>

      <p class="text-body-2 mt-5 mb-0">
        <strong>Cuándo se paga.</strong>
        <template v-if="modo === 'anual'">
          La licencia que generás en {{ dias.anio }} se goza en {{ dias.anio + 1 }}, dentro del año
          siguiente (MTSS). El salario vacacional se paga <strong>antes de empezar</strong> la
          licencia y en proporción a los días: si la partís en dos, cada tramo lleva su parte (Ley
          16.101, art. 5; Decreto 615/989, art. 7). Los jornales de la licencia ({{
            formatUYU(dinero.jornalesDeLicencia, 0)
          }}
          por esos días)
          {{
            regimen === 'mensual'
              ? 'los cobrás con tu sueldo del mes, como siempre'
              : 'también se pagan antes de salir'
          }}
          (Ley 12.590, art. 25).
        </template>
        <template v-else>
          Con la liquidación final. La empresa te paga la licencia que generaste y no gozaste (Ley
          12.590, art. 9), que no lleva aportes al BPS, y el salario vacacional de esos días. Las
          dos pagan IRPF (DGI, Consulta 6530); el de la licencia no gozada no lo estimamos, porque
          ninguna norma fija a qué tasa se retiene.
        </template>
      </p>
      <p class="text-caption text-medium-emphasis mt-3 mb-0">
        Estimación con las tasas de aportes personales del BPS y la BPC 2026 de
        {{ formatUYU(URUGUAY.bpc, 0) }}. Supone que este es tu único ingreso, sin horas extras ni
        tickets (que también entran en el jornal), y no redondea la fracción de días, porque la ley
        no dice cómo.
        <template v-if="regimen === 'jornalero'">
          Los días del jornalero salen de la cuenta del MTSS (días por semana × 4,32 × meses ×
          0,066), y para la tasa de FONASA y del IRPF tomamos como sueldo del mes tu jornal × días
          por semana × 4,32 ({{ formatUYU(dinero.sueldoMensualEstimado, 0) }}).
        </template>
        Verificado el {{ verifiedAt }}.
      </p>
    </VCard>

    <template #content>
      <h2 class="cu-block-title mt-0">Cómo se calcula la licencia</h2>
      <p>
        Son <strong>20 días por año</strong> como mínimo (Ley 12.590, art. 1), y con más de cinco
        años en la misma empresa se suma un día por cada cuatro años de antigüedad (art. 2): 21 días
        el año en que cumplís 5, 22 a los 8, 23 a los 12. El MTSS lo cuenta por año civil: el día se
        genera el año en que cumplís los años y lo gozás al siguiente.
      </p>
      <p>
        Si todavía no completaste 12 meses dentro del año, te toca la parte proporcional del tiempo
        trabajado hasta el 31 de diciembre (art. 4). El MTSS la calcula a
        <strong>1,66 días por mes</strong> para un mensual: entrar el 1 de julio da 10 días. Para un
        jornalero, días por semana × 4,32 × meses × 0,066: cinco días por semana todo el año dan 17
        días.
      </p>

      <h2 class="cu-block-title">Qué días se cuentan: domingos, feriados y sábados</h2>
      <ProseText
        ><p>
          Dentro de la licencia <strong>no se cuentan los feriados ni los domingos</strong>, y los
          sábados sí.
        </p>
        <p>Las dos páginas del MTSS no lo dicen igual:</p>
        <BulletList
          ><li>
            <strong>Sus preguntas frecuentes:</strong> dentro de los veinte días «no se incluyen los
            feriados, ni los domingos, pero sí los días sábados».
          </li>
          <li>
            Su página «Régimen de licencia»: sólo nombra los feriados, igual que el artículo 1 de la
            Ley 12.590, y habla de domingos excluidos únicamente para los trabajadores rurales.
          </li></BulletList
        ></ProseText
      >
      <p>
        La diferencia la salva el decreto que las dos citan. El Decreto 497/978 declara que los
        sábados se computan «por no ser feriados», y recuerda que la reglamentación de la ley
        (decreto del 26 de abril de 1962) considera feriados a los domingos a estos efectos. Un
        convenio colectivo aprobado puede disponer que los feriados se cuenten (art. 1, literal B):
        si en tu empresa hay uno, manda el convenio.
      </p>

      <h2 class="cu-block-title">Cómo se calcula el salario vacacional</h2>
      <ProseText
        ><p>
          Es el <strong>100 % del jornal líquido de vacaciones</strong> por cada día de licencia
          (Ley 16.101, art. 4).
        </p>
        <p>
          El jornal se toma siempre a los valores de cuando gozás la licencia (Ley 13.556, art. 3) y
          sale así:
        </p>
        <BulletList
          ><li>
            <strong>Si sos mensual:</strong> es la treintava parte del sueldo (Ley 12.590, art. 10).
          </li>
          <li><strong>Si sos jornalero:</strong> es el jornal vigente (Ley 12.590, art. 10).</li>
          <li>
            <strong>El líquido:</strong> es ese jornal menos los aportes a la seguridad social
            (Decreto 615/989, art. 3).
          </li></BulletList
        >
        <p>
          La suma no lleva aportes al BPS, pero sí paga IRPF, aparte del sueldo y a la tasa marginal
          más alta que ya pagás (DGI).
        </p></ProseText
      >
      <p>
        El detalle de cada regla, con las fechas de pago y qué entra en la base, está en
        <NuxtLink :to="localePath('/salario-vacacional-uruguay')"
          >salario vacacional en Uruguay</NuxtLink
        >, y la licencia explicada de punta a punta en la
        <NuxtLink :to="localePath('/guias/licencia-y-salario-vacacional-uruguay')"
          >guía de licencia y salario vacacional</NuxtLink
        >. Para el resto del recibo, la
        <NuxtLink :to="localePath('/herramientas/calculadora-sueldo-liquido')"
          >calculadora de sueldo líquido</NuxtLink
        >.
      </p>

      <h2 class="cu-block-title">Lo que esta cuenta no hace</h2>
      <ProseText
        ><p>
          Es el mínimo legal de la actividad privada. Un laudo o un convenio colectivo pueden darte
          más, nunca menos.
        </p>
        <p>Hay casos con reglas o cuentas propias:</p>
        <BulletList
          ><li>
            <strong>Construcción:</strong> liquida la licencia por su propio régimen:
            <NuxtLink :to="localePath('/licencia-de-la-construccion-uruguay')"
              >licencia de la construcción</NuxtLink
            >.
          </li>
          <li><strong>Trabajador rural:</strong> también tiene reglas propias.</li>
          <li>
            Si cobrás variable (comisiones o destajo): tu jornal es el promedio de lo que cobraste
            en el año anterior a la licencia (Ley 13.556, art. 3). Calculalo y escribilo como
            jornal.
          </li>
          <li>
            <strong>Si te vas de la empresa:</strong> el resto de lo que te toca está en
            <NuxtLink :to="localePath('/renunciar-al-trabajo-uruguay')"
              >renunciar al trabajo</NuxtLink
            >.
          </li></BulletList
        ></ProseText
      >
    </template>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { URUGUAY } from '~/utils/calculators'
import { formatNumber, formatUYU } from '~/utils/format'
import {
  LICENCIA_CALCULADORA_SOURCES,
  LICENCIA_CALCULADORA_VERIFIED_AT,
  calcularDiasDeLicencia,
  calcularDineroDeLicencia,
  type ModoLicencia,
  type Regimen,
} from '~/utils/licenciaCalculadora'

const localePath = useLocalePath()

const ANIOS = [2024, 2025, 2026, 2027]

// Valores de partida para que el desglose se vea antes de tocar nada; no son una cifra publicada.
const modo = ref<ModoLicencia>('anual')
const regimen = ref<Regimen>('mensual')
const ingreso = ref('2024-03-01')
const anio = ref(2026)
const egreso = ref('2026-12-31')
const pendientes = ref(0)
const sueldo = ref<number | null>(60000)
const jornal = ref<number | null>(2000)
const diasPorSemana = ref(5)
const conHijos = ref(false)
const conyugeACargo = ref(false)

const dias = computed(() =>
  calcularDiasDeLicencia({
    modo: modo.value,
    regimen: regimen.value,
    ingreso: ingreso.value,
    anio: anio.value,
    egreso: egreso.value,
    pendientes: pendientes.value || 0,
    diasPorSemana: diasPorSemana.value || 0,
  })
)

const dinero = computed(() =>
  calcularDineroDeLicencia({
    regimen: regimen.value,
    dias: dias.value.total,
    sueldoNominal: sueldo.value || 0,
    jornalNominal: jornal.value || 0,
    diasPorSemana: diasPorSemana.value || 0,
    hijos: conHijos.value ? 1 : 0,
    conyugeACargo: conyugeACargo.value,
  })
)

const diasTexto = (n: number) => formatNumber(n, Number.isInteger(n) ? 0 : 1)
const pct = (rate: number) => `${rate.toLocaleString('es-UY', { maximumFractionDigits: 2 })} %`

const mesesTexto = computed(() => {
  const m = dias.value.meses
  if (m === 12) return '12 meses'
  return `${formatNumber(m, Number.isInteger(m) ? 0 : 2)} meses`
})

const notaDias = computed(() => {
  const d = dias.value
  if (!d.desde) return 'Revisá las fechas: no hay tiempo trabajado en ese año'
  if (modo.value === 'egreso') return `Generados hasta el egreso, más los pendientes`
  return d.anioCompleto ? `Se gozan en ${d.anio + 1}` : `Proporcional: entraste en ${d.anio}`
})

const verifiedAt = new Date(`${LICENCIA_CALCULADORA_VERIFIED_AT}T12:00:00Z`).toLocaleDateString(
  'es-UY',
  { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }
)

const sources = LICENCIA_CALCULADORA_SOURCES.map(s => ({ label: s.label, url: s.url }))

const faq = [
  {
    q: '¿Cuántos días de licencia me corresponden?',
    a: 'Veinte por año como mínimo (Ley 12.590, art. 1). Con más de cinco años en la misma empresa se suma un día por cada cuatro años de antigüedad (art. 2): según el MTSS, 21 días el año en que cumplís 5, 22 a los 8 y 23 a los 12, y así sin tope.',
  },
  {
    q: '¿Los domingos y los feriados cuentan como días de licencia?',
    a: 'No: se saltean los feriados y los domingos, y los sábados sí se cuentan. Las preguntas frecuentes del MTSS lo dicen así; su página «Régimen de licencia» y el artículo 1 de la Ley 12.590 sólo nombran los feriados. No se contradicen: el Decreto 497/978 recuerda que la reglamentación de la ley considera feriados a los domingos. Un convenio colectivo aprobado puede hacer que los feriados se cuenten.',
  },
  {
    q: 'Entré este año, ¿cuánta licencia genero?',
    a: 'La parte proporcional del tiempo trabajado hasta el 31 de diciembre (Ley 12.590, art. 4). El MTSS la calcula a 1,66 días por mes para un mensual: si entraste el 1 de julio, generás 10 días, que gozás el año siguiente.',
  },
  {
    q: '¿Cómo se calcula el salario vacacional?',
    a: 'Es el 100 % del jornal líquido de vacaciones por cada día de licencia (Ley 16.101, art. 4). Para un mensual, el MTSS lo dice así: al sueldo se le hacen los descuentos, se divide entre 30 y se multiplica por los días de licencia. No lleva aportes al BPS (Decreto 615/989, art. 4), pero sí IRPF, aparte del sueldo y a la tasa marginal más alta que ya pagás (DGI).',
  },
  {
    q: '¿Cuándo se paga el salario vacacional?',
    a: 'Antes de que empiece la licencia y en proporción a sus días (Ley 16.101, art. 5). Si la licencia se parte en dos, cada tramo lleva su parte (Decreto 615/989, art. 7). Los jornales de la licencia también se pagan antes, salvo para los mensuales, que los cobran con el sueldo (Ley 12.590, art. 25).',
  },
  {
    q: '¿Puedo cobrar la licencia sin tomármela?',
    a: 'No mientras sigas en la empresa: el MTSS recuerda que la licencia es irrenunciable y que es nulo todo acuerdo que la cambie por dinero. Se cobra sin gozar sólo cuando termina la relación laboral: la licencia no gozada se paga en la liquidación (Ley 12.590, art. 9).',
  },
  {
    q: '¿Qué pasa con la licencia si renuncio o me despiden?',
    a: 'Es lo mismo en los dos casos: al terminar el contrato por cualquiera de las partes, la empresa te paga la licencia generada y no gozada (Ley 12.590, art. 9) y el salario vacacional de esos días. Para el BPS la licencia no gozada al egreso no es materia gravada (Manual de materia gravada, 2024), y la DGI la considera gravada por IRPF, igual que el salario vacacional (Consulta 6530).',
  },
]
</script>

<style scoped>
.licencia-results {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
}

.licencia-desglose {
  max-width: 34rem;
}

.licencia-desglose th {
  font-weight: 500;
}

.licencia-desglose th.is-sub {
  padding-inline-start: 20px;
  opacity: 0.85;
}

.licencia-desglose td {
  text-align: right;
}

.licencia-desglose .is-total th,
.licencia-desglose .is-total td {
  font-weight: 700;
}

/* Columna angosta en el teléfono: el mismo ajuste que el desglose del aguinaldo. */
.licencia-desglose th,
.licencia-desglose td {
  padding-inline: 8px;
}
</style>
