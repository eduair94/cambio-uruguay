<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Autos usados', to: localePath(CARS_PATH) },
        { title: 'Calculadora de patente' },
      ]"
      class="px-0 mb-2"
    />

    <header class="mb-6">
      <h1 class="cu-page-title mb-2">Calculadora de patente 2027: autos y motos</h1>
      <p class="text-body-1 mb-3">
        En 2027 los autos, camionetas y motos a nafta o gasoil pagan
        <strong>lo mismo que en 2026</strong>: el Congreso de Intendentes mantuvo los valores, sin
        ajustes. Poné el tipo de vehículo y su valor y te decimos la patente del año, cada una de
        las seis cuotas y cuánto ahorrás pagando contado, con la fórmula del Texto Ordenado del
        SUCIVE.
      </p>
      <OwnVideoLink page="/calculadora-de-patente-uruguay" />
    </header>

    <VRow>
      <VCol cols="12" md="5">
        <form class="patente__form" @submit.prevent>
          <VSelect
            v-model="choiceId"
            :items="choiceItems"
            label="Tipo de vehículo"
            density="comfortable"
            variant="outlined"
            hide-details
            data-testid="patente-kind"
          />

          <VBtnToggle
            v-if="canEstimate"
            v-model="mode"
            mandatory
            divided
            density="comfortable"
            variant="outlined"
            color="primary"
            class="patente__mode"
            aria-label="De dónde sale el valor"
          >
            <VBtn value="valor">Sé el valor</VBtn>
            <VBtn value="mercado" data-testid="patente-mode-market">Estimarlo</VBtn>
          </VBtnToggle>

          <template v-if="mode === 'valor' || !canEstimate">
            <div class="patente__value">
              <VTextField
                v-model="amountText"
                :label="rule.zeroKm ? 'Precio de lista (con IVA)' : 'Valor de mercado (aforo)'"
                inputmode="numeric"
                density="comfortable"
                variant="outlined"
                hide-details
                data-testid="patente-value"
              />
              <VSelect
                v-model="currency"
                :items="CURRENCY_ITEMS"
                label="Moneda"
                density="comfortable"
                variant="outlined"
                hide-details
                class="patente__currency"
              />
            </div>
          </template>
          <template v-else>
            <VAutocomplete
              v-model="marketBrand"
              :items="brandItems"
              :loading="brandsLoading"
              :label="brandsLoading ? 'Cargando marcas…' : 'Marca'"
              density="comfortable"
              variant="outlined"
              hide-details
              auto-select-first
            />
            <VAutocomplete
              v-model="marketModel"
              :items="modelItems"
              :disabled="!marketBrand || !modelItems.length"
              :loading="modelsLoading"
              :label="modelsLoading ? 'Cargando modelos…' : 'Modelo'"
              density="comfortable"
              variant="outlined"
              hide-details
              auto-select-first
            />
            <VSelect
              v-model="marketYear"
              :items="yearItems"
              :disabled="!yearItems.length"
              :loading="marketLoading"
              :label="marketLoading ? 'Cargando años…' : marketMissing ? 'Año (sin datos)' : 'Año'"
              density="comfortable"
              variant="outlined"
              hide-details
            />
            <!-- Un modelo con pocos avisos no tiene foto de mercado (`/api/cars/market/<modelo>`
                 contesta 404) y el campo Año quedaba deshabilitado sin decir por qué: en Clarity
                 (33ywfa/80nesz, 16/12) una persona elige Mitsubishi Triton y toca «Tipo de
                 vehículo» y «Elegí marca, modelo y año» con furor hasta pasarse a «Sé el valor». -->
            <VAlert
              v-if="marketMissing"
              type="info"
              variant="tonal"
              density="compact"
              data-testid="patente-no-market"
            >
              Hay muy pocos avisos de este modelo para estimar su valor. Elegí otro modelo o
              <VBtn
                variant="text"
                density="compact"
                color="primary"
                class="px-2 mx-n1 text-none"
                @click="mode = 'valor'"
              >
                poné el valor
              </VBtn>
            </VAlert>
          </template>

          <VTextField
            v-if="mode === 'valor' || !canEstimate"
            v-model="yearText"
            label="Año del modelo"
            inputmode="numeric"
            placeholder="Ej. 2018"
            density="comfortable"
            variant="outlined"
            :hint="rule.moto ? '' : 'Los modelos de 1991 o anteriores pagan un monto fijo.'"
            :persistent-hint="!rule.moto"
            :hide-details="rule.moto ? 'auto' : false"
            :rules="[yearRule]"
            validate-on="blur"
          />
          <VTextField
            v-if="rule.moto"
            v-model="ccText"
            label="Cilindrada (cc)"
            inputmode="numeric"
            placeholder="Ej. 650"
            density="comfortable"
            variant="outlined"
            hide-details
            data-testid="patente-cc"
          />
        </form>
        <!-- Debajo del formulario: arriba, lo dejaba a más de una pantalla en un teléfono, y en
             Clarity (21–23/12) quien llegaba tocaba dos veces y se iba a la consulta del SUCIVE. -->
        <VAlert type="info" variant="outlined" density="comfortable" class="mt-4">
          La fórmula es pública; el valor sobre el que se aplica, no. El <strong>aforo</strong> de
          cada vehículo lo fija el SUCIVE y sólo se ve con la matrícula y el padrón. Si no lo sabés,
          lo estimamos con lo que se pide hoy por ese modelo, y el resultado es una estimación.
        </VAlert>
      </VCol>

      <VCol cols="12" md="7">
        <section v-if="result" class="patente__panel" data-testid="patente-result">
          <p class="text-body-2 text-medium-emphasis mb-1">{{ resultLabel }}</p>
          <p class="text-h4 font-weight-bold mb-1" data-testid="patente-annual">
            {{ uyu(result.annualUyu) }}
            <span class="text-body-1 font-weight-regular">por año</span>
          </p>
          <p class="text-body-1 mb-4">{{ basisText }}</p>

          <div class="patente__options">
            <div class="patente__option">
              <p class="text-caption text-medium-emphasis mb-1">Seis cuotas, pagadas en fecha</p>
              <p class="text-h6 font-weight-bold mb-0">
                {{ uyu(result.instalmentOnTimeUyu) }} <span class="text-body-2">cada una</span>
              </p>
              <p class="text-caption mt-3 mb-0">
                10 % menos que la cuota de {{ uyu(result.instalmentUyu) }}. En el año:
                {{ uyu(result.yearOnTimeUyu) }}.
              </p>
            </div>
            <div class="patente__option patente__option--main">
              <p class="text-caption text-medium-emphasis mb-1">Contado, con la primera cuota</p>
              <p class="text-h6 font-weight-bold mb-0">
                {{ uyu(result.yearUpfrontUyu) }} <span class="text-body-2">el año</span>
              </p>
              <p class="text-caption mt-3 mb-0">
                20 % menos. Ahorrás {{ uyu(result.upfrontSavingUyu) }} contra las cuotas en fecha.
              </p>
            </div>
          </div>

          <BulletList class="text-body-2 mt-4 mb-0">
            <li v-if="estimated && declared" data-testid="patente-declared">
              <strong>Es lo que declaran los avisos:</strong> la mediana de
              {{ declared.adverts }} avisos de {{ estimatedLabel }}, que van de
              {{ uyu(declared.minUyu) }} a {{ uyu(declared.maxUyu) }} según la versión.
            </li>
            <li v-else-if="estimated" data-testid="patente-estimated">
              <ProseText class="mb-0">
                <p>
                  <strong>Es una estimación:</strong> usamos la mediana de lo que se pide hoy por
                  {{ estimatedLabel }} ({{ usd(valueUsd) }}, {{ marketRow?.n }} avisos). El aforo
                  oficial suele ser <strong>más alto</strong>.
                </p>
                <BulletList>
                  <li>
                    <strong>Por qué es más alto:</strong> para 2027 el aforo quedó congelado en los
                    valores de 2026, que se fijaron con precios de setiembre de 2025, y lo que se
                    pide por los usados bajó desde entonces.
                  </li>
                  <li>
                    <strong>Cuánto más alto:</strong> en los {{ aforoGap.cases }} casos con valor
                    imponible publicado que pudimos comparar, quedó entre
                    {{ percent(aforoGap.low) }} y {{ percent(aforoGap.high) }} por encima de la
                    mediana de hoy.
                  </li>
                  <li>
                    <strong>Qué hace el cálculo:</strong> por eso ya suma un
                    {{ percent(CAR_PATENTE_DEFAULT_FACTOR - 1) }}, lo que los avisos que declaran su
                    patente muestran de más en la mediana.
                    <NuxtLink :to="aforoTo">Ver los casos</NuxtLink>.
                  </li>
                </BulletList>
              </ProseText>
            </li>
            <li v-if="exerciseNote">{{ exerciseNote }}</li>
            <li v-if="rule.zeroKm && !rule.moto && choice.exercise === 2027">
              Un 0 km no puede pagar menos que los de su misma marca y modelo empadronados el año
              anterior: si tu resultado da menos, manda ese piso.
            </li>
            <li>
              El número exacto, con la matrícula y el padrón, sale de la
              <a :href="PATENTE_CONSULTA_URL" v-bind="NEW_TAB">consulta del SUCIVE</a>.
            </li>
          </BulletList>
        </section>

        <VAlert v-else-if="miss && miss !== 'sin-valor'" type="warning" variant="outlined">
          {{ PATENTE_MISS_TEXT[miss] }}
          <a :href="PATENTE_CONSULTA_URL" v-bind="NEW_TAB">Consultala en el SUCIVE</a>.
        </VAlert>

        <section v-else class="patente__panel">
          <p class="text-body-1 mb-0">
            {{
              mode === 'mercado' && canEstimate
                ? marketMissing
                  ? 'Ese modelo no tiene avisos suficientes: elegí otro o poné el valor del vehículo.'
                  : 'Elegí marca, modelo y año: usamos la mediana de los avisos de hoy como valor.'
                : yearUnreadable
                  ? 'Revisá el año del modelo para ver la patente.'
                  : 'Poné el valor del vehículo para ver la patente.'
            }}
          </p>
        </section>
      </VCol>
    </VRow>

    <section id="patente-2027" class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Qué se resolvió para 2027</h2>
      <BulletList class="text-body-1">
        <li>
          <ProseText class="mb-0">
            <p>
              <strong>Vehículos a nafta o gasoil:</strong> «se mantiene el valor de la patente 2026
              para todas las categorías, sin ajustes». Lo que pagaste en 2026 es lo que vas a pagar
              en 2027: no se actualizó la tabla de aforos ni se aplicó inflación.
            </p>
            <p>
              Una duda: si empadronaste un auto 0 km en 2026 pagaste 5 % sin IVA, y el texto
              ordenado de 2027 pone 4,5 % del valor de mercado para todo lo empadronado hasta 2026,
              que da un poco más.
            </p>
            <p>
              El comunicado dice que no hay ajustes; confirmá el tuyo en la consulta del SUCIVE.
            </p>
          </ProseText>
        </li>
        <li>
          <strong>Eléctricos 0 km:</strong> dejan de tener una sola alícuota.
          {{ percent(PATENTE_2027.electricNew.lowRate) }} si el valor de mercado sin IVA es menor a
          {{ usd(PATENTE_2027.electricNew.lowBelowUsd) }},
          {{ percent(PATENTE_2027.electricNew.midRate) }} hasta
          {{ usd(PATENTE_2027.electricNew.midUpToUsd) }} y
          {{ percent(PATENTE_2027.electricNew.highRate) }} por encima, como transición hacia 2028.
        </li>
        <li>
          <strong>Eléctricos que ya circulan:</strong> uno empadronado 0 km en 2026 paga
          {{ percent(PATENTE_2026.electricNewRate) }} de lo que valía sin IVA cuando se compró; uno
          empadronado hasta 2025, {{ percent(PATENTE_2026.electricUsedRate) }}.
        </li>
        <li>
          <strong>El dólar del ejercicio</strong> es el mismo de 2026:
          {{ uyuDecimals(PATENTE_2026.usdUyu) }}.
        </li>
        <li>
          <strong>La primera cuota</strong> vence el 20 de enero de 2027. El calendario entero está
          <a href="#vencimientos">más abajo</a>.
        </li>
      </BulletList>
      <p class="text-body-2 mb-0">
        Fuentes:
        <a :href="PATENTE_2027.sourceUrl" target="_blank" rel="noopener noreferrer">{{
          PATENTE_2027.source
        }}</a
        >, 15 de noviembre de 2026, y
        <a :href="PATENTE_2027.orderedTextUrl" target="_blank" rel="noopener noreferrer">{{
          PATENTE_2027.orderedText
        }}</a
        >, 9 de diciembre de 2026.
      </p>
    </section>

    <section class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Cómo se calcula, paso a paso</h2>
      <StepList class="text-body-1">
        <StepListItem :n="1">
          Se parte del <strong>valor de mercado</strong> del vehículo. El SUCIVE usa su aforo, un
          promedio de valores de comercialización que el Congreso de Intendentes aprueba una vez por
          año para cada marca, modelo y año.
        </StepListItem>
        <StepListItem :n="2">
          Si el valor está en dólares, se pasa a pesos con el dólar que fija el propio texto
          ordenado —<strong>{{ uyuDecimals(PATENTE_2026.usdUyu) }}</strong
          >, el promedio interbancario de octubre de 2024 a setiembre de 2025—, no con el de hoy.
          {{ usd(EXAMPLE_USD) }} son {{ uyu(example.valueUyu) }}.
        </StepListItem>
        <StepListItem :n="3">
          Se aplica la alícuota. A un usado a nafta o gasoil,
          {{ percent(PATENTE_2026.usedRate) }} sobre ese valor <strong>entero</strong>:
          {{ uyu(example.result.annualUyu) }} por año. El «sin IVA» es sólo para los 0 km y, en la
          cuenta de 2026, para los eléctricos.
        </StepListItem>
        <StepListItem :n="4">
          Se divide en seis cuotas bimestrales de {{ uyu(example.result.instalmentUyu) }}. Pagando
          cada una en fecha tiene 10 % de bonificación:
          {{ uyu(example.result.instalmentOnTimeUyu) }}.
        </StepListItem>
        <StepListItem :n="5">
          O se paga el año entero con la primera cuota, con 20 %:
          {{ uyu(example.result.yearUpfrontUyu) }}. Las dos bonificaciones no se suman, y el pago
          contado tiene que hacerse en un solo acto.
        </StepListItem>
      </StepList>
    </section>

    <section class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Alícuotas de la patente</h2>
      <VTable class="cu-mobile-cards cu-roomy" density="comfortable">
        <thead>
          <tr>
            <th scope="col">Vehículo</th>
            <th scope="col" class="text-end">Alícuota</th>
            <th scope="col">Sobre qué</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rateRows" :key="row.label">
            <td data-label="">{{ row.label }}</td>
            <td data-label="Alícuota" class="text-end">{{ row.rate }}</td>
            <td data-label="Sobre qué" class="cu-cell-prose">{{ row.base }}</td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-0">
        Piso: ningún modelo 1992 o posterior paga menos de
        {{ uyuDecimals(PATENTE_2026.floorUyu) }} por año. Los modelos de 1991 o anteriores pagan un
        monto fijo: {{ fixedBands }}.
      </p>
    </section>

    <section class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Patente según el valor del auto</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Auto o camioneta usado a nafta o gasoil. Vale para 2026 y para 2027.
      </p>
      <VTable class="cu-mobile-cards" density="comfortable" data-testid="patente-value-table">
        <thead>
          <tr>
            <th scope="col">Valor de mercado</th>
            <th scope="col" class="text-end">Por año</th>
            <th scope="col" class="text-end">Cuota en fecha</th>
            <th scope="col" class="text-end">Contado</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in valueRows" :key="row.valueUsd">
            <td data-label="">{{ usd(row.valueUsd) }}</td>
            <td data-label="Por año" class="text-end">{{ uyu(row.annualUyu) }}</td>
            <td data-label="Cuota en fecha" class="text-end">
              {{ uyu(row.instalmentOnTimeUyu) }}
            </td>
            <td data-label="Contado" class="text-end">{{ uyu(row.yearUpfrontUyu) }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <section v-if="modelRows.length" class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Patente estimada de los autos más publicados</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Con el precio mediano que se pide hoy por cada modelo en su año más común, más lo que el
        aforo suele quedar por encima. Es una estimación: en la página de cada modelo está la
        patente que declaran sus avisos, año por año.
      </p>
      <DataTableTools
        :tools="false"
        :headers="modelHeaders"
        :items="modelRows"
        data-testid="patente-model-table"
      >
        <template #item.name="{ item }">
          <NuxtLink :to="localePath(carMarketPath(item.slug))">{{ item.name }}</NuxtLink>
          <span class="text-caption text-medium-emphasis ml-1">{{ item.year }}</span>
        </template>
        <template #item.priceUsd="{ item }">{{ usd(item.priceUsd) }}</template>
        <template #item.annualUyu="{ item }">{{ uyu(item.annualUyu) }}</template>
        <template #item.instalmentOnTimeUyu="{ item }">
          {{ uyu(item.instalmentOnTimeUyu) }}
        </template>
        <template #item.yearUpfrontUyu="{ item }">{{ uyu(item.yearUpfrontUyu) }}</template>
      </DataTableTools>
      <p class="text-body-2 mt-3 mb-0">
        Para un auto en particular, con sus kilómetros y lo que cuesta tenerlo por mes:
        <NuxtLink :to="localePath(CAR_VALUATION_PATH)">tasador de autos usados</NuxtLink>.
      </p>
    </section>

    <section id="vencimientos" class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Cuándo vence cada cuota en 2027</h2>
      <VAlert v-if="showCierre" type="warning" variant="tonal" class="mb-3">
        {{ SUCIVE_CIERRE.text }}
        <a :href="SUCIVE_CIERRE.url" v-bind="NEW_TAB">Aviso del Congreso de Intendentes</a>
      </VAlert>
      <p class="text-body-1 mb-2">
        Las seis cuotas de 2027 vencen el {{ dueDates }}. Marzo y noviembre corren al lunes porque
        el 20 cae sábado.
      </p>
      <p class="text-body-2 text-medium-emphasis mb-0">
        Son las fechas que publican las intendencias de Lavalleja y Salto. Qué pasa si no pagás,
        cómo consultar la deuda y por dónde se paga, en
        <NuxtLink :to="localePath('/multas-de-transito-y-patente-uruguay')"
          >multas de tránsito y patente</NuxtLink
        >.
      </p>
    </section>

    <section id="motos" class="cu-gap-above">
      <h2 class="cu-section-title mb-3">La patente de las motos</h2>
      <ProseText class="text-body-1 mb-3" :text="MOTO_CILINDRADA_RULE" />
      <p class="text-body-2 text-medium-emphasis mb-2">
        Como referencia, lo que fijó Montevideo para las motos de hasta 500 cc empadronadas 0 km
        desde 2024, con los valores de {{ PATENTE_MOTO_MONTEVIDEO.year }} (la norma los actualiza
        cada año por IPC más 5 %, y la tabla actualizada no está publicada):
      </p>
      <VTable class="cu-mobile-cards" density="compact">
        <thead>
          <tr>
            <th scope="col">Cilindrada</th>
            <th scope="col" class="text-end">Por año ({{ PATENTE_MOTO_MONTEVIDEO.year }})</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in PATENTE_MOTO_MONTEVIDEO.rows" :key="row.cc">
            <td data-label="">{{ row.cc }}</td>
            <td :data-label="`Por año (${PATENTE_MOTO_MONTEVIDEO.year})`" class="text-end">
              {{ uyu(row.amount) }}
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 mt-2 mb-0">
        Fuente:
        <a :href="PATENTE_MOTO_MONTEVIDEO.sourceUrl" target="_blank" rel="noopener noreferrer">{{
          PATENTE_MOTO_MONTEVIDEO.source
        }}</a
        >. ¿Cuánto vale la moto?
        <NuxtLink :to="localePath(MOTO_VALUATION_PATH)">Tasador de motos usadas</NuxtLink>.
      </p>
    </section>

    <FaqSection :items="[...PATENTE_CALCULATOR_FAQ]" heading="Preguntas frecuentes" />

    <section class="cu-gap-above">
      <h2 class="cu-block-title mb-2">Fuentes</h2>
      <BulletList class="text-body-2 mb-0">
        <li v-for="source in SOURCES" :key="source.href">
          <a :href="source.href" v-bind="NEW_TAB">{{ source.label }}</a
          >{{ source.note }}
        </li>
        <li>
          Precios de los modelos: avisos vigentes del
          <NuxtLink :to="localePath(CARS_PATH)">directorio de autos usados</NuxtLink>.
        </li>
      </BulletList>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { VAutocomplete } from '~/pickers/VAutocomplete'
import { CAR_PATENTE_DEFAULT_FACTOR } from '~/utils/carOwnership'
import { PATENTE_2026 } from '~/utils/carAdvisorFigures'
import { CARS_PATH, carMarketPath } from '~/utils/cars'
import type { PublicCarMarketSnapshot } from '~/utils/carsPublic'
import type { CarReportResponse } from '~/utils/carsReport'
import { CAR_VALUATION_PATH, carValuationYears } from '~/utils/carsValuation'
import { MOTO_VALUATION_PATH } from '~/utils/motoValuation'
import { parseMoneyText } from '~/utils/conversion'
import {
  calculatePatente,
  PATENTE_2027,
  PATENTE_CALCULATOR_FAQ,
  PATENTE_CALCULATOR_PATH,
  PATENTE_CHOICES,
  PATENTE_EXERCISE,
  PATENTE_MISS_TEXT,
  PATENTE_MOTO_MONTEVIDEO,
  PATENTE_TABLE_VALUES_USD,
  patenteKindRule,
  patenteValueFromUsd,
} from '~/utils/patenteCalculator'
import {
  MOTO_CILINDRADA_RULE,
  PATENTE_CONSULTA_URL,
  PATENTE_DUE_DATES,
  SUCIVE_CIERRE,
  suciveCierreVisible,
} from '~/utils/trafficFines'
import { VALUATION_COMPARISON_PATH, valuationAforoGap } from '~/utils/valuationComparison'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

interface CarFacet {
  slug: string
  name: string
  count: number
}
interface CarsFacetsResponse {
  facets: { brands: CarFacet[]; models: CarFacet[] }
}

const localePath = useLocalePath()
const showCierre = suciveCierreVisible(new Date())
// En el teléfono ninguna tabla se desliza de costado: la de modelos es un VDataTable que apila cada
// fila con su rótulo, y las demás llevan `cu-mobile-cards`.
const END = 'end' as const
const modelHeaders = [
  { title: 'Modelo', key: 'name', cellProps: { class: 'cu-cell-title' } },
  { title: 'Precio típico', key: 'priceUsd', align: END },
  { title: 'Por año', key: 'annualUyu', align: END },
  { title: 'Cuota en fecha', key: 'instalmentOnTimeUyu', align: END },
  { title: 'Contado', key: 'yearUpfrontUyu', align: END },
]

/** Los enlaces a las fuentes oficiales abren en otra pestaña. */
const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' }
const SOURCES = [
  {
    href: PATENTE_2026.figure.sourceUrl,
    label: 'Texto Ordenado del SUCIVE 2026',
    note: ', artículos 2.1 (alícuotas, piso y bandas), 2.3 (motos), 8 (dólar) y 31 (bonificaciones). Aprobado por el Congreso de Intendentes el 14 de noviembre de 2025.',
  },
  {
    href: PATENTE_2027.sourceUrl,
    label: 'Comunicado del Congreso de Intendentes sobre la patente 2027',
    note: ', 15 de noviembre de 2026.',
  },
  {
    href: PATENTE_2027.orderedTextUrl,
    label: PATENTE_2027.orderedText,
    note: ', 9 de diciembre de 2026: artículos 2.1, 2.3 y 8.',
  },
  {
    href: 'https://www.gub.uy/intendencia-lavalleja/comunicacion/publicaciones/preguntas-frecuentes/preguntas-frecuentes/vence-patente-rodados',
    label: 'Intendencia de Lavalleja: vencimientos de la patente 2027',
    note: ', Resolución 4.889/026.',
  },
  {
    href: 'https://salto.gub.uy/vencimientos',
    label: 'Intendencia de Salto: vencimientos 2027',
    note: '.',
  },
]

/** El ejemplo del «paso a paso» y el valor con que abre la calculadora. */
const EXAMPLE_USD = 15_000
const CURRENCY_ITEMS = [
  { title: 'US$', value: 'USD' },
  { title: '$ (pesos)', value: 'UYU' },
]

const choiceId = ref(PATENTE_CHOICES[0]!.id)
const mode = ref<'valor' | 'mercado'>('valor')
const amountText = ref(String(EXAMPLE_USD))
const currency = ref<'USD' | 'UYU'>('USD')
const yearText = ref('')
const ccText = ref('')
const marketBrand = ref('')
const marketModel = ref('')
const marketYear = ref<number | null>(null)

const choice = computed(
  () => PATENTE_CHOICES.find(item => item.id === choiceId.value) ?? PATENTE_CHOICES[0]!
)
const rule = computed(() => patenteKindRule(choice.value.kind))
const choiceItems = PATENTE_CHOICES.map(item => ({ title: item.label, value: item.id }))
/** Sólo un usado tiene avisos de usados con que estimar su valor. */
const canEstimate = computed(() => choice.value.kind === 'auto-usado')

const digits = (value: string): number => Number(String(value).replace(/\D/g, '')) || 0

// Los datos del mercado se piden recién cuando la persona elige «Estimarlo»: la calculadora abre
// sin ningún pedido extra.
const { data: brandsData, status: brandsStatus } = await useLazyAsyncData(
  'patente-brands',
  () =>
    mode.value === 'mercado'
      ? $fetch<CarsFacetsResponse>('/api/cars', { query: { perPage: 1 } })
      : Promise.resolve(null),
  { watch: [mode] }
)
const { data: modelsData, status: modelsStatus } = await useLazyAsyncData(
  'patente-models',
  () =>
    marketBrand.value
      ? $fetch<CarsFacetsResponse>('/api/cars', { query: { brand: marketBrand.value, perPage: 1 } })
      : Promise.resolve(null),
  { watch: [marketBrand] }
)
const { data: marketData, status: marketStatus } = await useLazyAsyncData(
  'patente-market',
  () =>
    marketModel.value
      ? $fetch<{ market: PublicCarMarketSnapshot }>(`/api/cars/market/${marketModel.value}`).catch(
          () => null
        )
      : Promise.resolve(null),
  { watch: [marketModel] }
)
const { data: reportData } = await useAsyncData('car-report', () =>
  $fetch<CarReportResponse>('/api/car-report').catch(() => null)
)

// Mientras llega la lista siguiente, el campo lo dice (barra y rótulo) y no muestra la de la marca o
// el modelo anterior: en Clarity (sesión js1i84, 15/12) una persona tocaba el campo deshabilitado
// una y otra vez después de elegir la marca, sin nada que dijera que estaba cargando.
const brandsLoading = computed(() => brandsStatus.value === 'pending')
const modelsLoading = computed(() => modelsStatus.value === 'pending')
const marketLoading = computed(() => marketStatus.value === 'pending')

const brandItems = computed(() =>
  (brandsData.value?.facets.brands ?? []).map(item => ({
    title: `${item.name} (${item.count})`,
    value: item.slug,
  }))
)
const modelItems = computed(() =>
  (modelsLoading.value ? [] : (modelsData.value?.facets.models ?? [])).map(item => ({
    title: `${item.name} (${item.count})`,
    value: item.slug,
  }))
)
const market = computed(() => (marketLoading.value ? null : (marketData.value?.market ?? null)))
const yearItems = computed(() => (market.value ? carValuationYears(market.value) : []))
/** Modelo elegido y ya leído, pero sin ningún año con mediana: no hay con qué estimar. */
const marketMissing = computed(
  () => Boolean(marketModel.value) && !marketLoading.value && !yearItems.value.length
)
const marketRow = computed(
  () => market.value?.years.find(row => row.year === marketYear.value) ?? null
)
watch(marketBrand, () => {
  marketModel.value = ''
  marketYear.value = null
})
watch(marketModel, () => {
  marketYear.value = null
})

const estimated = computed(() => canEstimate.value && mode.value === 'mercado')
// Lo que le falta a una patente estimada con avisos, con los casos a la vista en la comparativa.
const aforoGap = valuationAforoGap()
const aforoTo = computed(() => ({
  path: localePath(VALUATION_COMPARISON_PATH),
  hash: '#patente',
}))
const estimatedLabel = computed(() =>
  market.value && marketYear.value
    ? `un ${market.value.brand} ${market.value.model} ${marketYear.value}`
    : ''
)
/** Lo que declaran los avisos de ese modelo y año (dos o más). */
const declared = computed(
  () => market.value?.patentes?.find(row => row.year === marketYear.value && !row.electric) ?? null
)
/** El valor en dólares cuando se conoce en dólares (para decirlo y para la franja de eléctricos). */
const valueUsd = computed(() => {
  if (estimated.value) return marketRow.value?.median ?? 0
  return currency.value === 'USD' ? parseMoneyText(amountText.value) : 0
})
const valueUyu = computed(() => {
  if (estimated.value) {
    // Con avisos que declaran la patente, el valor es el que la explica: la fórmula al revés.
    if (declared.value) return declared.value.medianUyu / PATENTE_2026.usedRate
    return patenteValueFromUsd((marketRow.value?.median ?? 0) * CAR_PATENTE_DEFAULT_FACTOR)
  }
  const amount = parseMoneyText(amountText.value)
  return currency.value === 'USD' ? patenteValueFromUsd(amount) : amount
})
const LAST_MODEL_YEAR = new Date().getFullYear() + 1
const parseModelYear = (value: string): number | null => {
  const year = digits(value)
  return year >= 1900 && year <= LAST_MODEL_YEAR ? year : null
}
// Un año que no se puede leer («18», «2050») se calculaba como si nadie lo hubiera escrito.
const yearRule = (value: string | null) =>
  !value || parseModelYear(value) !== null || `Poné las cuatro cifras, hasta ${LAST_MODEL_YEAR}.`
const modelYear = computed(() =>
  estimated.value ? marketYear.value : parseModelYear(yearText.value)
)

/** El año escrito no se entiende: se pide de nuevo, no se calcula como si faltara. */
const yearUnreadable = computed(() => !estimated.value && yearRule(yearText.value) !== true)

const outcome = computed(() =>
  calculatePatente({
    kind: choice.value.kind,
    exercise: choice.value.exercise,
    valueUyu: valueUyu.value,
    modelYear: modelYear.value,
    displacement: rule.value.moto ? digits(ccText.value) || null : null,
  })
)
const result = computed(() => (yearUnreadable.value ? null : outcome.value.result))
const miss = computed(() => (yearUnreadable.value ? null : outcome.value.miss))

const uyu = (value: number): string => `$\u00A0${Math.round(value).toLocaleString('es-UY')}`
const uyuDecimals = (value: number): string =>
  `$\u00A0${value.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`
const usd = (value: number): string => `US$\u00A0${Math.round(value).toLocaleString('es-UY')}`
const percent = (value: number): string =>
  `${(Math.round(value * 10_000) / 100).toLocaleString('es-UY')}\u00A0%`

const resultLabel = computed(() => {
  if (choice.value.id === 'electrico-0km-2027') return 'Patente 2027'
  if (choice.value.id === 'electrico-usado') return 'Patente con la cuenta de 2026'
  if (choice.value.kind === 'auto-usado' && (modelYear.value ?? 0) >= PATENTE_EXERCISE)
    return 'Patente 2027'
  return 'Patente 2027 (la misma que en 2026)'
})
const basisText = computed(() => {
  const value = result.value
  if (!value) return ''
  if (value.basis === 'banda')
    return `Es el monto fijo de los modelos de ${modelYear.value}: no depende del valor del vehículo.`
  if (value.basis === 'piso')
    return `Es el piso del sistema: el ${percent(value.rate)} de ${uyu(value.taxableUyu)} da menos de ${uyuDecimals(value.floorUyu)}, y ningún modelo 1992 o posterior paga menos que eso.`
  return `Es el ${percent(value.rate)} de ${uyu(value.taxableUyu)}${value.withoutIva ? ', el valor sin IVA' : ''}.`
})
const exerciseNote = computed(() => {
  if (choice.value.kind === 'electrico-usado')
    return 'Es la cuenta de 2026, sobre el valor sin IVA. El texto de 2027 mantiene el 2,25 % pero no aclara si se descuenta el IVA: sin descontarlo, el importe sería hasta un 22 % mayor.'
  if (choice.value.kind === 'auto-usado' && (modelYear.value ?? 0) >= PATENTE_EXERCISE)
    return 'Si lo empadronaste 0 km en 2026, ese año pagaste 5 % sin IVA, algo menos que esto. El comunicado dice que en 2027 no hay ajustes y el texto ordenado pone 4,5 % del valor de mercado: confirmalo en la consulta del SUCIVE.'
  if (choice.value.id === 'electrico-0km-2026')
    return 'Cuenta lo que valía 0 km cuando se compró, no lo que vale hoy.'
  if (choice.value.id === 'electrico-0km-2027')
    return 'La franja se decide con el valor sin IVA en dólares, al dólar que fija el texto ordenado de 2027 ($ 41,826).'
  return ''
})

const example = computed(() => {
  const exampleValue = patenteValueFromUsd(EXAMPLE_USD)
  return {
    valueUyu: exampleValue,
    result: calculatePatente({ kind: 'auto-usado', valueUyu: exampleValue, modelYear: null })
      .result!,
  }
})

const rateRows = computed(() => [
  {
    label: 'Auto o camioneta usado',
    rate: percent(PATENTE_2026.usedRate),
    base: 'Valor de mercado',
  },
  {
    label: 'Auto o camioneta 0 km',
    rate: percent(PATENTE_2026.newRate),
    base: 'Valor de mercado sin IVA',
  },
  {
    label: 'Eléctrico empadronado hasta 2025',
    rate: percent(PATENTE_2026.electricUsedRate),
    base: 'Valor de mercado (sin IVA en 2026; el texto de 2027 no lo aclara)',
  },
  {
    label: 'Eléctrico empadronado 0 km en 2026',
    rate: percent(PATENTE_2026.electricNewRate),
    base: 'Lo que valía 0 km sin IVA al comprarlo',
  },
  {
    label: 'Eléctrico 0 km empadronado en 2027',
    rate: `${percent(PATENTE_2027.electricNew.lowRate)}, ${percent(PATENTE_2027.electricNew.midRate)} o ${percent(PATENTE_2027.electricNew.highRate)}`,
    base: `Valor sin IVA: menos de ${usd(PATENTE_2027.electricNew.lowBelowUsd)}, hasta ${usd(PATENTE_2027.electricNew.midUpToUsd)} o más`,
  },
  {
    label: 'Moto usada desde 500 cc, empadronada en 2024 o 2025',
    rate: percent(PATENTE_2026.usedRate),
    base: 'Valor de mercado',
  },
  {
    label: 'Moto desde 500 cc, 0 km o empadronada 0 km en 2026',
    rate: percent(PATENTE_2026.newRate),
    base: 'Valor de mercado sin IVA',
  },
  {
    label: 'Moto hasta 499 cc',
    rate: 'Sin alícuota',
    base: 'La fija la intendencia o arrastra del año anterior',
  },
])

const fixedBands = PATENTE_2026.bands
  .map((band, index) => {
    const from = index === 0 ? null : PATENTE_2026.bands[index - 1]!.to + 1
    const years = from === null ? `hasta ${band.to}` : `${from} a ${band.to}`
    return `${years}, ${band.amount === 0 ? 'no pagan' : uyuDecimals(band.amount)}`
  })
  .join('; ')

const valueRows = computed(() =>
  PATENTE_TABLE_VALUES_USD.map(valueUsdRow => ({
    valueUsd: valueUsdRow,
    ...calculatePatente({
      kind: 'auto-usado',
      valueUyu: patenteValueFromUsd(valueUsdRow),
      modelYear: null,
    }).result!,
  }))
)

const modelRows = computed(() =>
  (reportData.value?.data.models ?? [])
    .slice(0, 20)
    .map(model => {
      const outcomeRow = calculatePatente({
        kind: 'auto-usado',
        valueUyu: patenteValueFromUsd(model.price.median * CAR_PATENTE_DEFAULT_FACTOR),
        modelYear: model.medianYear,
      }).result
      return outcomeRow
        ? {
            slug: model.marketSlug,
            name: `${model.brand} ${model.model}`,
            year: model.medianYear,
            priceUsd: model.price.median,
            ...outcomeRow,
          }
        : null
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
)

const dueDates = computed(() => {
  const list = [...PATENTE_DUE_DATES]
  return `${list.slice(0, -1).join(', ')} y ${list[list.length - 1]}`
})

const canonical = `https://cambio-uruguay.com${PATENTE_CALCULATOR_PATH}`
const title = 'Calculadora de patente 2027: autos y motos'
const description =
  'Calculá la patente 2027 con la fórmula del SUCIVE: importe del año, cada cuota y el ahorro por pago contado. Sin el aforo, lo estimamos con el mercado.'

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  robots: ROBOTS_INDEXABLE,
})

useHead({
  link: [{ rel: 'canonical', href: canonical }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebApplication',
            name: title,
            description,
            url: canonical,
            applicationCategory: 'FinanceApplication',
            operatingSystem: 'Any',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'UYU' },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Autos usados',
                item: `https://cambio-uruguay.com${CARS_PATH}`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Calculadora de patente',
                item: canonical,
              },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.patente__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.patente__mode {
  width: 100%;
}
.patente__mode .v-btn {
  flex: 1;
}
.patente__value {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 132px;
  gap: 12px;
}
.patente__panel {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 20px;
}
.patente__options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.patente__option {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 12px;
}
.patente__option--main {
  border-color: rgb(var(--v-theme-primary));
  border-width: 2px;
}
/* Sin `overflow-x`: en el teléfono las tablas se apilan, no se deslizan. */
.v-table :deep(td),
.v-table :deep(th) {
  font-variant-numeric: tabular-nums;
}
@media (max-width: 599px) {
  .patente__options {
    grid-template-columns: 1fr;
  }
}
</style>
