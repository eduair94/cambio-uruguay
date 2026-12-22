<template>
  <div class="foreign-cards-page">
    <VContainer>
      <PageHead
        align="start"
        eyebrow="TARJETAS DEL EXTERIOR"
        icon="mdi-earth"
        title="Descuentos con tarjetas extranjeras en Uruguay"
      >
        Si venís de otro país, tu tarjeta te baja la cuenta acá por dos caminos distintos: el
        <strong>IVA cero de temporada</strong>, que el Estado le da a quien no reside en Uruguay, y
        los <strong>descuentos que algunos bancos</strong> les dan a sus clientes de otros países.
        Acá están los dos, con su norma, sus fechas y los comercios.
      </PageHead>

      <!-- Lo que da el Estado -->
      <section id="iva-cero" class="mb-10">
        <h2 class="cu-section-title mb-2">IVA cero con tarjeta emitida en el exterior</h2>
        <p class="foreign-text text-medium-emphasis mb-4">
          Es para personas físicas que no residen en Uruguay y pagan con una tarjeta de débito o
          crédito emitida en otro país. No hay trámite ni devolución: el IVA no se cobra al pagar.
        </p>

        <VAlert
          :type="vat.active ? 'success' : 'info'"
          variant="tonal"
          density="comfortable"
          class="mb-5"
          data-testid="foreign-vat-status"
        >
          <template v-if="vat.active">
            <strong>Vigente hoy.</strong> Rige del {{ vat.from }} al {{ vat.to }} inclusive (Decreto
            {{ vat.window.decree }}).
          </template>
          <template v-else-if="vat.upcoming">
            <strong>Todavía no empezó.</strong> Rige del {{ vat.from }} al {{ vat.to }} inclusive
            (Decreto {{ vat.window.decree }}).
          </template>
          <template v-else>
            <strong>Hoy no hay una temporada vigente publicada.</strong> La última fue del
            {{ vat.from }} al {{ vat.to }} (Decreto {{ vat.window.decree }}). Cada temporada se fija
            con un decreto nuevo.
          </template>
        </VAlert>

        <VRow>
          <VCol cols="12" md="7">
            <SurfaceCard stretch>
              <h3 class="text-subtitle-1 font-weight-bold mb-2">Qué gastos alcanza</h3>
              <ul class="cu-list foreign-text mb-0">
                <li v-for="operation in TOURIST_VAT.operations" :key="operation">
                  {{ operation }}
                </li>
              </ul>
            </SurfaceCard>
          </VCol>
          <VCol cols="12" md="5">
            <SurfaceCard stretch>
              <h3 class="text-subtitle-1 font-weight-bold mb-2">Cuánto baja la cuenta</h3>
              <p class="foreign-text mb-0">
                El IVA de esos servicios es 22 %. Sacarlo de un precio que ya lo incluye baja la
                cuenta <strong class="cu-num">{{ vatDiscount }} %</strong>: de cada $&nbsp;1.000,
                pagás $&nbsp;{{ vatExample }}.
              </p>
            </SurfaceCard>
          </VCol>
        </VRow>

        <p class="foreign-text cu-links text-body-2 text-medium-emphasis mt-4 mb-0">
          Las operaciones y las condiciones están en el
          <a v-bind="outLink(TOURIST_VAT.regimeUrl)">Decreto {{ TOURIST_VAT.regimeDecree }}</a
          ><template v-if="vatDecreeUrl"
            >; las fechas de esta temporada, en el
            <a v-bind="outLink(vatDecreeUrl)">Decreto {{ vat.window.decree }}</a></template
          >. El IVA de hoteles y los otros descuentos de IVA con tarjeta están en la
          <NuxtLink :to="localePath('/descuento-de-iva-con-tarjeta-uruguay')"
            >guía del descuento de IVA</NuxtLink
          >.
        </p>
      </section>

      <!-- Lo que dan los bancos -->
      <section id="bancos" class="mb-10">
        <h2 class="cu-section-title mb-2">Descuentos de bancos para clientes de otros países</h2>
        <p class="foreign-text text-medium-emphasis mb-4">
          Esto no es un beneficio del Estado: lo da el banco a sus propios clientes, con las bases
          del banco que emitió la tarjeta.
        </p>

        <SurfaceCard v-for="program in programs" :key="program.bankId" class="mb-5">
          <h3 class="text-subtitle-1 font-weight-bold mb-2">
            {{ program.bankName }}: clientes de {{ countryList(program.countries) }}
          </h3>
          <p class="foreign-text mb-2">
            {{ program.bankName }} Uruguay publica el beneficio para «{{ program.cardsLabel }}» de
            esos países, en restaurantes de Uruguay. No dice cuáles son las tarjetas: eso lo define
            el banco de tu país.
          </p>
          <p class="foreign-text cu-links text-body-2 mb-0">
            Bases:
            <template v-for="base in program.bases" :key="base.url">
              <a v-bind="outLink(base.url, false)">{{ program.bankName }} {{ base.country }}</a>
              ·
            </template>
            <a v-bind="outLink(program.url, false)"
              >el programa en {{ program.bankName }} Uruguay</a
            >
          </p>
        </SurfaceCard>

        <template v-if="rows.length">
          <h3 class="text-subtitle-1 font-weight-bold mb-2">Comercios con el descuento</h3>
          <DataTableTools
            :headers="headers"
            :items="rows"
            label="los comercios con descuento para tarjetas extranjeras"
            noun="comercios"
            noun-gender="m"
            class="cu-roomy"
            data-testid="foreign-merchants"
          >
            <template #item.name="{ item: row }">
              <span class="font-weight-medium">{{ row.name }}</span>
              <div v-if="row.kind" class="text-caption text-medium-emphasis">{{ row.kind }}</div>
            </template>
            <template #item.where="{ item: row }">
              <template v-if="row.where">{{ row.where }}</template>
              <div v-else-if="!row.addresses.length" class="text-medium-emphasis">
                Sin local publicado
              </div>
              <div
                v-for="address in row.addresses"
                :key="address"
                class="text-caption text-medium-emphasis"
              >
                {{ address }}
              </div>
            </template>
            <template #item.department="{ item: row }">{{ row.department || '—' }}</template>
            <template #item.percentage="{ item: row }">
              <strong class="cu-num">{{ row.percentage }} %</strong>
            </template>
          </DataTableTools>
          <p class="foreign-text cu-links text-body-2 text-medium-emphasis mt-3 mb-0">
            Lista leída de <a v-bind="outLink('https://tengui.app', false)" translate="no">Tengui</a
            ><template v-if="readOn"> el {{ readOn }}</template
            >. El programa y las bases, leídos en el sitio del banco el {{ programCheckedOn }}. El
            descuento lo aplica el banco emisor: si algo no coincide, vale lo que publique.
          </p>
        </template>
        <VAlert
          v-else
          type="info"
          variant="tonal"
          density="comfortable"
          data-testid="foreign-empty"
        >
          Hoy no pudimos leer la lista de comercios. El programa sigue publicado en el sitio de cada
          banco, con el enlace de arriba.
        </VAlert>
      </section>

      <!-- Lo que no sabemos -->
      <section class="mb-10">
        <h2 class="cu-section-title mb-2">¿Se suman los dos?</h2>
        <p class="foreign-text mb-0">
          No lo sabemos, y preferimos decirlo: el decreto no habla de descuentos de bancos y el
          banco no habla del IVA. Son beneficios de distinto origen, cada uno con sus condiciones.
          Antes de contar con los dos en la misma cuenta, preguntale a tu banco cómo liquida el
          descuento.
        </p>
      </section>

      <div class="cu-callout pa-4 pa-md-5 mb-10">
        <h2 class="text-subtitle-1 font-weight-bold mb-1">¿Tu tarjeta es uruguaya?</h2>
        <p class="foreign-text mb-3">
          Esta página no es para vos. Los descuentos de las tarjetas emitidas en Uruguay, por banco,
          rubro y zona, están en el mapa.
        </p>
        <VBtn
          color="primary"
          variant="flat"
          class="cu-cta-btn"
          :to="localePath('/descuentos-con-tarjeta-uruguay')"
        >
          <VIcon start>mdi-map-search-outline</VIcon>Descuentos con tarjetas uruguayas
        </VBtn>
      </div>

      <FaqSection :items="faqs" heading="Preguntas frecuentes" class="mb-10" />

      <section class="mb-10">
        <h2 class="text-h6 font-weight-bold mb-3">Seguí por acá</h2>
        <RowList>
          <RowItem v-for="link in FOREIGN_CARDS_RELATED" :key="link.to" :to="localePath(link.to)">{{
            link.label
          }}</RowItem>
        </RowList>
      </section>

      <section>
        <h2 class="text-h6 font-weight-bold mb-3">Fuentes</h2>
        <p class="foreign-text text-body-2 text-medium-emphasis mb-3">
          Decretos y programa del banco leídos el {{ programCheckedOn }}. Esta página es
          informativa: el IVA lo liquida el comercio según el decreto y el descuento lo aplica el
          banco.
        </p>
        <ul class="cu-list cu-sources">
          <li v-for="source in sources" :key="source.url">
            <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a>
            <span class="text-medium-emphasis"> — {{ source.publisher }}</span>
          </li>
        </ul>
      </section>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { uruguayToday } from '~/utils/bankosTerms'
import {
  FOREIGN_CARD_PROGRAMS,
  FOREIGN_CARDS_PATH,
  FOREIGN_CARDS_RELATED,
  TOURIST_VAT,
  decreeUrl,
  foreignCardsFaqs,
  foreignCardsSources,
  foreignOfferRows,
  fullDayLabel,
  seasonalVatWindow,
  type ForeignCardsResponse,
  type ForeignOfferRow,
} from '~/utils/foreignCards'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const localePath = useLocalePath()

/** Los atributos de un enlace a una fuente externa, en un solo `v-bind`. */
const outLink = (href: string, follow = true) => ({
  href,
  target: '_blank',
  rel: follow ? 'noopener noreferrer' : 'noopener noreferrer nofollow',
})

const { data } = await useFetch<ForeignCardsResponse>('/api/bankos/foreign-cards', {
  key: 'foreign-cards',
})

// «Hoy» es el del servidor que armó la respuesta (Montevideo), así el HTML y el navegador dicen
// lo mismo aunque el visitante esté en otro huso.
const today = computed(() => data.value?.today ?? uruguayToday())

const vat = computed(() => {
  const picked = seasonalVatWindow(today.value)
  return { ...picked, from: fullDayLabel(picked.window.start), to: fullDayLabel(picked.window.end) }
})
const vatDecreeUrl = computed(() => decreeUrl(vat.value.window.decree))
const vatDiscount = TOURIST_VAT.discountOnTotalPct.toLocaleString('es-UY')
const vatExample = Math.round(1000 * (1 - TOURIST_VAT.discountOnTotalPct / 100))

const programs = FOREIGN_CARD_PROGRAMS
const programCheckedOn = fullDayLabel(FOREIGN_CARD_PROGRAMS[0]!.checkedOn)
const countryList = (countries: string[]) =>
  countries.length > 1
    ? `${countries.slice(0, -1).join(', ')} y ${countries[countries.length - 1]}`
    : (countries[0] ?? '')

const rows = computed(() => foreignOfferRows(data.value?.merchants ?? [], today.value))
const readOn = computed(() =>
  data.value?.generatedAt ? fullDayLabel(uruguayToday(new Date(data.value.generatedAt))) : ''
)

const headers: DataTableToolsHeader<ForeignOfferRow>[] = [
  { title: 'Comercio', key: 'name', text: row => `${row.name} ${row.kind}` },
  {
    title: 'Dónde vale',
    key: 'where',
    text: row => [row.where, ...row.addresses].join(' '),
    filterable: false,
  },
  { title: 'Departamento', key: 'department' },
  {
    title: 'Descuento',
    key: 'percentage',
    align: 'end',
    text: row => `${row.percentage} %`,
    sortValue: row => row.percentage,
  },
  { title: 'Días', key: 'days' },
  { title: 'Vigencia', key: 'validity', sortValue: row => row.endsAtValue },
]

const faqs = computed(() => foreignCardsFaqs(vat.value.window))
const sources = computed(() => foreignCardsSources(vat.value.window))

const canonicalUrl = `https://cambio-uruguay.com${FOREIGN_CARDS_PATH}`
const title = 'Tarjeta extranjera: IVA cero y descuentos'
const description =
  'Con una tarjeta emitida fuera de Uruguay no pagás IVA en restaurantes ni alquiler de autos en temporada, y Scotiabank suma descuentos. Fechas y comercios.'

defineOgImageComponent('Cambio', { title, subtitle: description, tag: 'TARJETAS DEL EXTERIOR' })

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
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
            name: 'Descuentos con tarjeta',
            item: 'https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay',
          },
          { '@type': 'ListItem', position: 3, name: title, item: canonicalUrl },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
/* El renglón de lectura de la página: mismo ancho y aire en todos sus párrafos. */
.foreign-text {
  max-width: 74ch;
  line-height: 1.7;
}
</style>
