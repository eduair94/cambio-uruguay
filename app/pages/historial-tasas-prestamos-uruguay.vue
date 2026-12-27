<template>
  <ContentPage :page="RATE_HISTORY_PAGE">
    <template v-if="stats.length" #after><StatRow :stats="stats" /></template>

    <LoadError v-if="!data" class="cu-gap-below" @retry="refresh()" />
    <template v-else>
      <PageSection
        id="cuanto-cambio"
        title="Cuánto cambió cada entidad"
        intro="De la primera cifra con fecha a la última. Pasar de 40 % a 35 % son 5 puntos menos."
        free
      >
        <RateHistoryLenderTable :rows="compared" />
        <template #note>
          Son las tasas anuales que publica cada entidad. A algunas hay que sumarles el IVA:
          <NuxtLink :to="localePath('/prestamos-uruguay')">en la comparativa está aclarado</NuxtLink
          >.
          <template v-if="readOnce">
            Con una sola lectura, todavía sin comparación:
            <span class="notranslate">{{ readOnce }}</span
            >.
          </template>
        </template>
      </PageSection>

      <PageSection
        id="lecturas"
        title="Qué tasa publicaba cada una, y cuándo"
        intro="Tocá una entidad para ver sus cifras y abrir la página donde estaba cada una."
        free
      >
        <RateHistoryLenderReadings :lenders="data.lenders" />
      </PageSection>

      <PageSection
        id="topes"
        title="El máximo que permite la ley, mes a mes"
        intro="Lo fija el Banco Central. Un préstamo chico es de menos de 10.000 unidades indexadas; uno grande, de esa cifra o más."
      >
        <KeyNote
          v-if="yearBefore && current"
          icon="mdi-scale-balance"
          title="Cuánto se movió en un año"
        >
          <template #block>
            <p>
              Si pagás la cuota vos, el tope de un préstamo chico a menos de un año era
              <strong>{{ usuryPct(yearBefore.own[0]!) }}</strong> el
              <span>{{ day(yearBefore.from) }}</span> y hoy es
              <strong>{{ usuryPct(current.own[0]!) }}</strong
              >.
            </p>
            <p>
              Si te la retienen del sueldo, era
              <strong>{{ usuryPct(yearBefore.withheld[0]!) }}</strong> y hoy es
              <strong>{{ usuryPct(current.withheld[0]!) }}</strong
              >. En un Crédito de Nómina el máximo es menor: hoy,
              <strong>{{ usuryPct(current.payroll[0]!) }}</strong
              >.
            </p>
          </template>
        </KeyNote>
        <div class="page-free"><RateHistoryUsuryCaps :caps="data.caps" /></div>
        <template #note>
          Los puntos son las tablas que tenemos: todas desde febrero de 2026 y diez anteriores,
          desde setiembre de 2020.
          <template v-if="next">
            La que rige desde el <b>{{ day(next.from) }}</b> ya está publicada.
          </template>
          Un Crédito de Nómina es el que se descuenta del sueldo o de la jubilación y cumple las
          condiciones de la Ley 19.210. Si te cobran más que el tope,
          <NuxtLink :to="localePath('/ley-de-usura-uruguay')">podés reclamar</NuxtLink>.
        </template>
      </PageSection>

      <PageSection
        v-if="data.conditions"
        id="condiciones"
        title="Requisitos y condiciones que cambiaron"
        intro="Ingreso mínimo, monto, plazo, si prestan a quien está en el Clearing y otras."
      >
        <FactTable
          v-if="data.conditions.length"
          :headers="CONDITION_HEADERS"
          :items="data.conditions"
        >
          <template #item.name="{ value }">
            <span class="notranslate font-weight-medium">{{ value }}</span>
          </template>
          <template #item.condition="{ value }">{{ conditionLabel(value) }}</template>
          <template #item.before="{ item, value }">{{ conditionValue(item, value) }}</template>
          <template #item.after="{ item, value }">{{ conditionValue(item, value) }}</template>
          <template #item.date="{ item }">
            <a
              v-if="item.sourceUrl"
              :href="item.sourceUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="cu-link"
              >{{ day(item.date) }}</a
            >
            <template v-else>{{ day(item.date) }}</template>
          </template>
        </FactTable>
        <p v-else>
          Todavía no vimos ningún cambio. Empezamos a anotarlos a fines de diciembre de 2026, y uno
          se publica cuando dos lecturas seguidas lo confirman.
        </p>
      </PageSection>
    </template>

    <PageSection id="como-se-arma" title="Cómo se arma este historial">
      <BulletList>
        <li>
          <strong>Una vez por semana</strong> leemos la página de cada entidad. Guardamos una tasa
          sólo si la cifra está escrita ahí, con el enlace y la fecha.
        </li>
        <li>
          <strong>Lo anterior</strong> sale de las copias que Internet Archive guardó de esas
          páginas. La fecha es la de la copia: el cambio pudo ser antes.
        </li>
        <li>
          <strong>Los topes</strong> son los del Banco Central, que reemplaza su tabla todos los
          meses. Guardamos cada una.
        </li>
      </BulletList>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { montevideoDay } from '~/utils/emprendimientos'
import { formatIsoDay } from '~/utils/format'
import {
  RATE_HISTORY_PAGE,
  capsAYearBefore,
  capsOn,
  conditionLabel,
  conditionValue,
  rateChange,
} from '~/utils/rateHistory'
import { usuryPct } from '~/utils/usuryCaps'

const { locale } = useI18n()
const localePath = useLocalePath()
const { data, refresh } = await useFetch('/api/loan-history')

const day = (iso: string) => formatIsoDay(iso, locale.value)
const today = montevideoDay(Date.now())

/** Who moved the most, down first. */
const compared = computed(() =>
  (data.value?.lenders ?? [])
    .flatMap(({ id, name, steps }) => {
      const change = rateChange({ steps })
      return change ? [{ id, name, ...change }] : []
    })
    .sort((a, b) => a.lowest + a.highest - (b.lowest + b.highest))
)
const readOnce = computed(() =>
  (data.value?.lenders ?? [])
    .filter(lender => !rateChange(lender))
    .map(({ name }) => name)
    .join(', ')
)

const current = computed(() => capsOn(data.value?.caps ?? [], today))
const next = computed(() => data.value?.caps.find(({ from }) => from > today))
const yearBefore = computed(
  () => current.value && capsAYearBefore(data.value?.caps ?? [], current.value)
)

const stats = computed(() => {
  if (!data.value || !current.value) return []
  const total = compared.value.length
  const count = (trend: string) => compared.value.filter(row => row.trend === trend).length
  const small = 'préstamo chico, hasta un año'
  return [
    { label: 'Bajaron su tasa', value: `${count('baja')} de ${total}`, note: 'entidades' },
    { label: 'La subieron', value: `${count('sube')} de ${total}`, note: 'entidades' },
    { label: 'Tope si pagás la cuota vos', value: usuryPct(current.value.own[0]!), note: small },
    {
      label: 'Tope si la retienen del sueldo',
      value: usuryPct(current.value.withheld[0]!),
      note: small,
    },
  ]
})

const CONDITION_HEADERS = [
  { key: 'name', title: 'Entidad' },
  { key: 'condition', title: 'Qué cambió' },
  { key: 'before', title: 'Antes' },
  { key: 'after', title: 'Ahora' },
  { key: 'date', title: 'Desde cuándo' },
]
</script>
