<template>
  <VContainer class="vacacional-page py-8 py-md-12">
    <header class="mb-6 mb-md-8">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">SUELDO Y APORTES</VChip>
      <h1 class="cu-page-title mb-4">Salario vacacional en Uruguay: cuándo se cobra y cuánto es</h1>
      <ProseText class="cu-lead mt-0 mb-6">
        <p>
          El salario vacacional se paga <strong>antes de que empiece la licencia</strong> y en
          proporción a los días que te vas a tomar, y su mínimo es el
          <strong>100 % del jornal líquido de vacaciones</strong> por cada día (Ley 16.101).
        </p>
        <p>
          Su nombre legal es <strong>suma para el mejor goce de la licencia</strong>. No lleva
          aportes al BPS, pero sí paga IRPF, aparte del resto del sueldo.
        </p>
        <p>
          La licencia son <strong>20 días</strong>, más un día complementario por cada cuatro años
          de antigüedad en la misma empresa a partir de los cinco (Ley 12.590):
        </p>
        <BulletList>
          <li><strong>A los 5 años:</strong> 21 días.</li>
          <li><strong>A los 8 años:</strong> 22 días.</li>
          <li><strong>A los 12 años:</strong> 23 días.</li>
        </BulletList>
        <p>
          Más abajo hay un <a href="#simulador" class="lead-link">simulador</a> que arma el número
          con tu sueldo.
        </p>
        <p>
          Si no sabés cuántos días te tocan, la
          <NuxtLink
            :to="localePath('/herramientas/calculadora-licencia-y-salario-vacacional')"
            class="lead-link"
            >calculadora de licencia y salario vacacional</NuxtLink
          >
          los saca de tu fecha de ingreso, también si entraste este año o te vas de la empresa.
        </p>
      </ProseText>

      <KeyNote
        icon="mdi-calculator-variant-outline"
        label="Por qué te dio menos de lo que esperabas"
      >
        Porque el 100 % no se aplica sobre el sueldo nominal de esos días sino sobre el
        <strong>jornal líquido de vacaciones</strong>, que el Decreto 615/989 define como el jornal
        nominal menos los aportes a la seguridad social. Es la confusión más común con esta partida:
        el salario vacacional <em>siempre</em> queda por debajo del sueldo nominal de la misma
        cantidad de días, y no por eso está mal liquidado. Y no es un «sueldo doble»: son los días
        que gozás, a jornal líquido.
      </KeyNote>
    </header>

    <!-- Cuándo -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Las tres fechas, y qué fija cada una</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        La licencia y su salario vacacional tienen momentos distintos: primero se genera el derecho,
        después se cobra el jornal del período, y el salario vacacional acompaña a ese pago.
      </p>

      <StepList>
        <StepListItem
          v-for="(h, i) in SALARIO_VACACIONAL_HITOS"
          :key="h.id"
          :n="i + 1"
          :title="h.label"
        >
          <p class="milestone__when mb-1">{{ h.when }}</p>
          <p class="milestone__source text-caption text-medium-emphasis mb-2">
            <VIcon icon="mdi-scale-balance" size="14" class="mr-1" />{{ h.source }}
          </p>
          <p class="milestone__detail text-body-2 mb-0">{{ h.detail }}</p>
        </StepListItem>
      </StepList>

      <VCard variant="flat" class="note-card cu-surface pa-5 mt-6">
        <ProseText class="note-text mb-0">
          <p>
            <VIcon icon="mdi-alert-circle-outline" color="warning" size="18" class="mr-1" />
            <strong
              >Si te lo pagaron después de volver, o todo junto a fin de año sin haber salido de
              licencia,</strong
            >
            no es lo que dice la norma.
          </p>
          <p>
            La suma va antes de cada tramo y en proporción a sus días (Decreto 615/989, arts. 6 y
            7). Pagarla toda en el primer tramo sólo vale porque es más favorable, no porque sea
            exigible.
          </p>
          <p>
            Un crédito laboral impago genera además, desde que es exigible, un recargo automático
            del 10 % a favor del trabajador (Ley 18.572, art. 29).
          </p>
        </ProseText>
      </VCard>
    </section>

    <!-- Cuántos días -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Cuántos días de licencia te tocan</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Veinte días es el piso para cualquier trabajador de la actividad privada. La antigüedad
        <strong>en la misma empresa</strong> suma días complementarios —uno por cada cuatro años, a
        partir de los cinco— y la Ley 12.590 aclara que el cambio de propietario de la empresa no
        corta esa antigüedad. No hay tope, y el día que generás un año se goza al siguiente.
      </p>

      <VTable class="escala-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Antigüedad en la empresa</th>
            <th>Días de licencia</th>
            <th>Detalle</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in LICENCIA_ESCALONES" :key="e.desdeAnios">
            <td data-label="Antigüedad">
              <span class="font-weight-medium">
                {{ e.desdeAnios === 0 ? 'Menos de 5 años' : `Desde los ${e.desdeAnios} años` }}
              </span>
            </td>
            <td data-label="Días" class="text-no-wrap">
              <VChip color="primary" size="small" variant="tonal">{{ e.dias }} días</VChip>
            </td>
            <td data-label="Detalle" class="text-caption text-medium-emphasis">{{ e.detail }}</td>
          </tr>
        </tbody>
      </VTable>

      <VCard variant="flat" class="note-card cu-surface pa-5 mt-6">
        <ProseText class="note-text mb-0">
          <p>
            <VIcon icon="mdi-information-outline" color="warning" size="18" class="mr-1" /> El
            derecho a la licencia entera se genera al completar
            <strong>12 meses, 24 quincenas o 52 semanas</strong> de trabajo, con uno o varios
            patronos (Ley 12.590, art. 4).
          </p>
          <BulletList>
            <li>
              <strong>Quien todavía no llegó:</strong> genera licencia
              <strong>proporcional</strong>, ajustada al año civil hasta el 31 de diciembre.
            </li>
            <li>
              <strong>Si hay convenio colectivo aprobado:</strong> la licencia puede partirse en dos
              períodos continuos, con el tramo menor nunca por debajo de <strong>10 días</strong>.
            </li>
            <li>
              <strong>Cambios legales:</strong> no hubo ninguno de la licencia anual ni del salario
              vacacional con vigencia en 2026.
            </li>
          </BulletList>
          <p>
            Lo más reciente que el MTSS lista en su régimen de licencia es el subsidio por
            paternidad de la Ley 20.312, del 2 de agosto de 2024, que no toca nada de esto.
          </p>
        </ProseText>
      </VCard>
    </section>

    <!-- Cuánto -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Cómo sale el número</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Dos pasos, los dos escritos en la norma: primero se obtiene el jornal líquido de vacaciones,
        y después se multiplica por los días que se van a gozar.
      </p>

      <VCard variant="flat" class="formula-card cu-surface pa-5 pa-md-6 mb-6">
        <div class="cu-formula mb-3">
          <span class="cu-term">jornal nominal de vacaciones</span>
          <span class="cu-formula-op">−</span>
          <span class="cu-term">aportes a la seguridad social</span>
          <span class="cu-formula-op">=</span>
          <span class="cu-term cu-term-law">jornal líquido</span>
        </div>
        <div class="cu-formula mb-3">
          <span class="cu-term cu-term-law">jornal líquido</span>
          <span class="cu-formula-op">×</span>
          <span class="cu-term">días de licencia que gozás</span>
          <span class="cu-formula-op">=</span>
          <span class="cu-term cu-term-result">salario vacacional mínimo</span>
        </div>
        <ProseText class="formula-note text-body-2 text-medium-emphasis mb-0">
          <p>
            Para un mensual, el MTSS lo dice en una frase: «a ese sueldo mensual se le hacen los
            descuentos, se divide entre 30 y lo que da se multiplica por» los días que salís.
          </p>
          <p>
            Es un <strong>mínimo</strong>: un convenio colectivo o tu contrato pueden mejorarlo,
            nunca reducirlo.
          </p>
          <BulletList>
            <li>
              <strong>Impuesto derogado:</strong> el Decreto 615/989 resta también «el impuesto a
              las retribuciones», que es el IRP, derogado en 2007 por la Ley 18.083.
            </li>
            <li>
              <strong>Retención de IRPF:</strong> ninguna norma posterior dice si ocupa el lugar del
              IRP, así que el simulador la ofrece como opción y no como regla.
            </li>
          </BulletList>
          <p>
            Para ver de dónde salen los descuentos, la
            <NuxtLink :to="localePath('/herramientas/calculadora-sueldo-liquido')"
              >calculadora de sueldo líquido</NuxtLink
            >
            desglosa aportes y IRPF sobre tu propio sueldo.
          </p>
        </ProseText>
      </VCard>

      <h3 class="text-h6 font-weight-bold mb-2">
        Mensual, jornalero o variable: cuál es tu jornal
      </h3>
      <p class="section-intro text-medium-emphasis mb-4">
        El jornal de vacaciones se define según cómo te pagan (Ley 12.590, art. 10), y siempre a los
        valores vigentes en el momento en que gozás la licencia (Ley 13.556, art. 3).
      </p>
      <VTable class="regimen-table cu-mobile-cards mb-8" density="comfortable">
        <thead>
          <tr>
            <th>Cómo te pagan</th>
            <th>Jornal de vacaciones</th>
            <th>Norma</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in SALARIO_VACACIONAL_REGIMENES" :key="r.id">
            <td data-label="Cómo te pagan" class="font-weight-medium">{{ r.label }}</td>
            <td data-label="Jornal" class="text-body-2">{{ r.jornal }}</td>
            <td data-label="Norma" class="text-caption text-medium-emphasis">{{ r.source }}</td>
          </tr>
        </tbody>
      </VTable>

      <h3 class="text-h6 font-weight-bold mb-2">Qué entra, qué se descuenta y qué queda afuera</h3>
      <p class="section-intro text-medium-emphasis mb-4">
        Lo que más se pregunta después de ver el recibo: si las horas extras cuentan, si le sacan
        aportes, si paga IRPF y si suma para el aguinaldo.
      </p>
      <VTable class="componentes-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Concepto</th>
            <th>Regla</th>
            <th>Detalle</th>
            <th>Norma</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in SALARIO_VACACIONAL_COMPONENTES" :key="c.id">
            <td data-label="" class="font-weight-medium">{{ c.concepto }}</td>
            <td data-label="Regla" class="text-no-wrap">
              <VChip
                size="small"
                variant="tonal"
                :color="
                  c.regla === 'entra' ? 'success' : c.regla === 'aparte' ? 'warning' : 'error'
                "
              >
                {{ c.reglaLabel }}
              </VChip>
            </td>
            <td data-label="Detalle" class="text-body-2">{{ c.detail }}</td>
            <td data-label="Norma" class="text-caption text-medium-emphasis">{{ c.source }}</td>
          </tr>
        </tbody>
      </VTable>

      <VCard variant="flat" class="note-card cu-surface pa-5 mt-6">
        <ProseText class="note-text mb-0">
          <p>
            <VIcon icon="mdi-scale-balance" color="warning" size="18" class="mr-1" />
            <strong>Aportes no, IRPF sí.</strong> El Decreto 615/989 declaró en 1989 la suma «libre
            de todo gravamen fiscal o social», y el BPS sigue tratándola como no gravada por las
            contribuciones a la seguridad social.
          </p>
          <BulletList>
            <li>
              <strong>Rentas del trabajo:</strong> el Decreto 148/007 (art. 48), en cambio, incluyó
              la suma en las rentas del trabajo del IRPF.
            </li>
            <li>
              Desde la Ley 19.321 (2015): el aguinaldo y el salario vacacional obligatorios por ley
              se gravan <em>aparte</em> del resto.
            </li>
            <li>
              <strong>Tasa:</strong> se gravan «aplicando una tasa proporcional equivalente a la
              tasa marginal máxima» que le tocó a los otros ingresos (art. 55 bis), cero si esos
              ingresos no pagan impuesto.
            </li>
          </BulletList>
          <p>
            Por eso el porcentaje no es uno solo: el simulador lo estima a partir del sueldo que
            escribís.
          </p>
        </ProseText>
      </VCard>
    </section>

    <!-- Simulador -->
    <section id="simulador" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Simulador: cuánto te tendrían que pagar</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Para un trabajador <strong>mensual</strong> de la actividad privada. Escribí tu sueldo
        nominal y los días de licencia que te tomás en este tramo; los aportes salen de las tasas
        del BPS y el IRPF sobre la suma se estima a la tasa marginal máxima que alcanza ese sueldo.
      </p>

      <VCard variant="flat" class="sim-card cu-surface pa-5 pa-md-6">
        <VRow class="sim-inputs">
          <VCol cols="12" sm="6">
            <VTextField
              v-model.number="sueldoNominal"
              type="number"
              min="0"
              label="Sueldo nominal mensual"
              prefix="$"
              variant="outlined"
              density="comfortable"
              hint="El de antes de descuentos, el que figura en el contrato"
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="6">
            <VTextField
              v-model.number="diasLicencia"
              type="number"
              min="0"
              max="60"
              label="Días de licencia de este tramo"
              variant="outlined"
              density="comfortable"
              :hint="`Con ${antiguedad} años en la empresa te corresponden ${diasPorAntiguedad} al año`"
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="6" md="3">
            <VTextField
              v-model.number="antiguedad"
              type="number"
              min="0"
              max="60"
              label="Años en la empresa"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </VCol>
          <VCol cols="12" sm="6" md="3">
            <VTextField
              v-model.number="hijos"
              type="number"
              min="0"
              max="15"
              label="Hijos a cargo"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </VCol>
          <VCol cols="12" md="6">
            <VSwitch
              v-model="conyugeACargo"
              color="primary"
              density="compact"
              hide-details
              label="Cónyuge o concubino/a a cargo (mueve la tasa de FONASA)"
            />
            <VSwitch
              v-model="restarIrpf"
              color="primary"
              density="compact"
              class="mt-2"
              hide-details
              label="Restar también la retención de IRPF del mes (hipótesis, no norma)"
            />
          </VCol>
        </VRow>

        <VDivider class="my-5" />

        <div class="sim-headline">
          <div class="sim-headline__box">
            <div class="text-overline text-medium-emphasis">Salario vacacional mínimo</div>
            <div class="sim-headline__value cu-section-title">
              {{ formatUYU(sim.salarioVacacional, 0) }}
            </div>
            <div class="text-caption text-medium-emphasis">
              {{ sim.dias }} días a {{ formatUYU(sim.jornalLiquido) }} de jornal líquido
            </div>
          </div>
          <div class="sim-headline__box is-net">
            <div class="text-overline text-medium-emphasis">Neto estimado después del IRPF</div>
            <div class="sim-headline__value cu-section-title">{{ formatUYU(sim.neto, 0) }}</div>
            <div class="text-caption text-medium-emphasis">
              <template v-if="sim.tasaMarginalMaxima > 0">
                IRPF a la tasa marginal máxima de tu sueldo ({{ sim.tasaMarginalMaxima }} %): −{{
                  formatUYU(sim.irpfSobreSalarioVacacional, 0)
                }}
              </template>
              <template v-else>Tu sueldo no paga IRPF, así que la suma tampoco.</template>
            </div>
          </div>
        </div>

        <div class="cu-formula sim-formula mt-5">
          <span class="cu-formula-op">(</span>
          <span class="cu-term">{{ formatUYU(sim.sueldoNominal, 0) }}</span>
          <span class="cu-formula-op">−</span>
          <span class="cu-term">{{ formatUYU(sim.descuentosAplicados, 0) }}</span>
          <span class="cu-formula-op">) ÷ 30 ×</span>
          <span class="cu-term">{{ sim.dias }} días</span>
          <span class="cu-formula-op">=</span>
          <span class="cu-term cu-term-result">{{ formatUYU(sim.salarioVacacional, 0) }}</span>
        </div>

        <dl class="slip mt-4">
          <div class="slip__row">
            <dt>Sueldo nominal mensual</dt>
            <dd>{{ formatUYU(sim.sueldoNominal, 0) }}</dd>
          </div>
          <div class="slip__row is-sub">
            <dt>Aporte jubilatorio (15 %)</dt>
            <dd>−{{ formatUYU(sim.jubilatorio, 0) }}</dd>
          </div>
          <div class="slip__row is-sub">
            <dt>FONASA ({{ sim.fonasaRate.toLocaleString('es-UY') }}&nbsp;%)</dt>
            <dd>−{{ formatUYU(sim.fonasa, 0) }}</dd>
          </div>
          <div class="slip__row is-sub">
            <dt>FRL (0,1 %)</dt>
            <dd>−{{ formatUYU(sim.frl, 0) }}</dd>
          </div>
          <div v-if="sim.restarIrpf" class="slip__row is-sub">
            <dt>Retención de IRPF del mes (hipótesis)</dt>
            <dd>−{{ formatUYU(sim.irpfRetenidoMes, 0) }}</dd>
          </div>
          <div class="slip__row is-strong">
            <dt>Sueldo con los descuentos</dt>
            <dd>{{ formatUYU(sim.sueldoNominal - sim.descuentosAplicados, 0) }}</dd>
          </div>
          <div class="slip__row">
            <dt>÷ 30 = jornal líquido de vacaciones</dt>
            <dd>{{ formatUYU(sim.jornalLiquido) }}</dd>
          </div>
          <div class="slip__row is-strong">
            <dt>× {{ sim.dias }} días = salario vacacional mínimo</dt>
            <dd>{{ formatUYU(sim.salarioVacacional, 0) }}</dd>
          </div>
          <div class="slip__row is-sub">
            <dt>Aportes al BPS sobre la suma</dt>
            <dd>$ 0 (exenta)</dd>
          </div>
          <div class="slip__row is-sub">
            <dt>IRPF sobre la suma ({{ sim.tasaMarginalMaxima }} %)</dt>
            <dd>−{{ formatUYU(sim.irpfSobreSalarioVacacional, 0) }}</dd>
          </div>
          <div class="slip__row is-strong">
            <dt>Neto estimado</dt>
            <dd>{{ formatUYU(sim.neto, 0) }}</dd>
          </div>
        </dl>

        <ProseText class="sim-note text-caption text-medium-emphasis mb-0 mt-4">
          <p>
            Estimación con las tasas de aportes personales del BPS (jubilatorio 15 %, FONASA según
            franja y situación familiar, FRL 0,10 %) y la BPC 2026 de
            {{ formatUYU(URUGUAY.bpc, 0) }}.
          </p>
          <p>
            Supone que este sueldo es tu única renta de trabajo, sin horas extras, tickets ni
            deducciones extra de IRPF, y que la licencia es de este año.
          </p>
          <p>El cálculo cambia en estos casos:</p>
          <BulletList>
            <li>
              <strong>Si sos jornalero:</strong> tu jornal es el vigente y no un treintavo del
              sueldo.
            </li>
            <li><strong>Si cobrás variable:</strong> tu jornal es el promedio del año anterior.</li>
            <li><strong>Si hay convenio:</strong> puede fijar más.</li>
          </BulletList>
          <p>
            Informativo, no asesoramiento: ante una diferencia, vale tu recibo, el MTSS o la DGI.
          </p>
        </ProseText>
      </VCard>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Preguntas frecuentes</h2>
      <FaqPanels :items="SALARIO_VACACIONAL_FAQ" />
    </section>

    <!-- Related -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-3">Seguir por acá</h2>
      <RowList>
        <RowItem :to="localePath('/herramientas/calculadora-licencia-y-salario-vacacional')">
          Calculadora de licencia y salario vacacional
        </RowItem>
        <RowItem :to="localePath('/cuando-se-cobra-el-aguinaldo-uruguay')">
          Cuándo se cobra el aguinaldo
        </RowItem>
        <RowItem :to="localePath('/herramientas/calculadora-sueldo-liquido')">
          Calculadora de sueldo líquido
        </RowItem>
        <RowItem :to="localePath('/herramientas/calculadora-irpf')"> Calculadora de IRPF </RowItem>
        <RowItem :to="localePath('/horas-extras-uruguay')"> Horas extras </RowItem>
        <RowItem :to="localePath('/cuanto-me-tienen-que-pagar-uruguay')">
          Cuánto me tienen que pagar
        </RowItem>
        <RowItem :to="localePath('/renunciar-al-trabajo-uruguay')"> Renunciar al trabajo </RowItem>
        <RowItem :to="localePath('/seguro-de-paro-uruguay')"> Seguro de paro </RowItem>
      </RowList>
    </section>

    <!-- Sources -->
    <PageSources :sources="SALARIO_VACACIONAL_SOURCES">
      Contrastado contra la normativa en IMPO y las páginas oficiales del MTSS, la DGI y el BPS el
      {{ verifiedAt }}. Esta página es informativa: ante una duda puntual vale lo que resuelva el
      organismo o el juez del caso, y un convenio colectivo de tu rama puede darte más que el mínimo
      legal.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { URUGUAY } from '~/utils/calculators'
import { formatUYU } from '~/utils/format'
import {
  LICENCIA_ESCALONES,
  SALARIO_VACACIONAL_COMPONENTES,
  SALARIO_VACACIONAL_FAQ,
  SALARIO_VACACIONAL_HITOS,
  SALARIO_VACACIONAL_REGIMENES,
  SALARIO_VACACIONAL_SOURCES,
  SALARIO_VACACIONAL_VERIFIED_AT,
  diasDeLicencia,
  simularSalarioVacacional,
} from '~/utils/salarioVacacional'

const localePath = useLocalePath()

const verifiedAt = new Date(`${SALARIO_VACACIONAL_VERIFIED_AT}T12:00:00Z`).toLocaleDateString(
  'es-UY',
  { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }
)

// Simulador. Los valores iniciales son sólo un punto de partida para que el lector vea el
// desglose antes de tocar nada; no son una cifra publicada.
const sueldoNominal = ref(60000)
const diasLicencia = ref(20)
const antiguedad = ref(2)
const hijos = ref(0)
const conyugeACargo = ref(false)
const restarIrpf = ref(false)

const diasPorAntiguedad = computed(() => diasDeLicencia(antiguedad.value || 0))

const sim = computed(() =>
  simularSalarioVacacional({
    sueldoNominal: sueldoNominal.value || 0,
    diasDeLicencia: diasLicencia.value || 0,
    hijos: hijos.value || 0,
    conyugeACargo: conyugeACargo.value,
    restarIrpf: restarIrpf.value,
  })
)

const canonicalUrl = 'https://cambio-uruguay.com/salario-vacacional-uruguay'
const title = 'Salario vacacional: cuánto es y cuándo'
const description =
  'Se paga antes de la licencia: 100 % del jornal líquido por día (Ley 16.101), sin aportes BPS y con IRPF aparte. Simulador y días por antigüedad.'

defineOgImageComponent('Cambio', {
  title: 'Salario vacacional en Uruguay',
  subtitle: '100 % del jornal líquido, pagado antes de irte de licencia',
  tag: 'LICENCIA',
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
        'salario vacacional uruguay, cuando se cobra el salario vacacional, como se calcula el salario vacacional, calcular salario vacacional, simulador salario vacacional, suma para el mejor goce de la licencia, jornal liquido de vacaciones, licencia anual uruguay, cuantos dias de licencia me corresponden, licencia por antiguedad uruguay, salario vacacional irpf, salario vacacional aportes bps, ley 16101',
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
                name: 'Salario vacacional en Uruguay',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: SALARIO_VACACIONAL_FAQ.map(f => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
          {
            '@type': 'Article',
            headline: title,
            description,
            inLanguage: 'es-UY',
            dateModified: SALARIO_VACACIONAL_VERIFIED_AT,
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
            publisher: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
            citation: SALARIO_VACACIONAL_SOURCES.map(s => ({
              '@type': 'CreativeWork',
              name: s.label,
              url: s.url,
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
/* Vuetify 4 no cero los márgenes de los bloques de texto, y un <p> que sigue a un hermano se come
   cualquier separación menor a 1em: por eso cada uno declara el suyo. Ver app/AGENTS.md. */
.lead-link {
  color: var(--cu-primary-ink);
  font-weight: 600;
  text-decoration: none;
}
.lead-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.section-intro,
.formula-note,
.sim-note {
  max-width: 72ch;
}
.note-text,
.milestone__detail,
.milestone__when {
  margin-top: 0;
}
.note-card {
  background: rgba(var(--v-theme-warning), 0.06);
}

.milestone__when {
  font-size: 0.95rem;
  color: var(--cu-primary-ink);
  font-weight: 600;
}
.milestone__source {
  margin-top: 0;
}
.milestone__detail {
  line-height: 1.55;
}

.sim-formula {
  font-variant-numeric: tabular-nums;
}
.formula-note :deep(a),
.formula-note a {
  color: var(--cu-primary-ink);
  font-weight: 600;
  text-decoration: none;
}
.formula-note :deep(a:hover),
.formula-note a:hover {
  text-decoration: var(--cu-link-hover, underline);
}

.escala-table :deep(th),
.regimen-table :deep(th),
.componentes-table :deep(th) {
  white-space: nowrap;
}

/* Simulador */
.sim-headline {
  display: grid;
  gap: 12px;
  grid-template-columns: 1fr;
}
@media (min-width: 600px) {
  .sim-headline {
    grid-template-columns: 1fr 1fr;
  }
}
.sim-headline__box {
  padding: 16px;
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.08);
}
.sim-headline__box.is-net {
  background: rgba(var(--v-theme-success), 0.12);
}
.sim-headline__value {
  font-variant-numeric: tabular-nums;
}
.slip {
  margin-bottom: 0;
  display: grid;
  gap: 4px;
  max-width: 560px;
}
.slip__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
  border-bottom: 1px dashed rgba(var(--v-border-color), 0.18);
  font-size: var(--cu-font-secondary);
}
.slip__row dt,
.slip__row dd {
  margin: 0;
}
.slip__row dd {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.slip__row.is-sub dt {
  padding-left: 14px;
  opacity: 0.8;
}
.slip__row.is-strong {
  font-weight: 700;
  border-bottom-style: solid;
}
</style>
