<template>
  <VContainer class="renewal-page">
    <PageHead
      align="start"
      eyebrow="CÉDULA"
      icon="mdi-card-account-details-outline"
      title="Cómo renovar la cédula de identidad en Uruguay"
    >
      Sacás una audiencia —por internet, con Tuapp, al 0900 1080 desde un fijo de Antel o en Abitab,
      Redpagos y el Correo—, vas vos el día y la hora con la cédula que tenés, aunque esté vencida o
      rota, y pagás <strong>{{ pesos(comun.arancel) }}</strong> el común o
      <strong>{{ pesos(urgente.arancel) }}</strong> el urgente. Si la perdiste, llevás la constancia
      de la seccional en su lugar.
    </PageHead>

    <!-- Paso a paso -->
    <section id="paso-a-paso" class="mb-10">
      <h2 class="cu-section-title mb-2">El trámite, en cuatro pasos</h2>
      <p class="renewal-text text-medium-emphasis mb-4">
        Es el mismo en todo el país y en cualquier oficina de la Dirección Nacional de
        Identificación Civil (DNIC).
      </p>
      <StepList :steps="RENEWAL_STEPS" />
    </section>

    <!-- Agenda -->
    <section id="agenda" class="mb-10">
      <h2 class="cu-section-title mb-2">Cómo se saca la audiencia</h2>
      <p class="renewal-text text-medium-emphasis mb-4">
        Cuatro vías, todas con el mismo arancel. La ficha no publica atención sin audiencia: pide
        agenda previa.
      </p>
      <VRow>
        <VCol v-for="channel in BOOKING_CHANNELS" :key="channel.id" cols="12" md="6">
          <SurfaceCard stretch>
            <h3 class="text-subtitle-1 font-weight-bold mb-2 d-flex align-center">
              <VIcon :icon="channel.icon" color="primary" size="small" class="mr-2" />
              {{ channel.title }}
            </h3>
            <p class="renewal-text mb-2">{{ channel.how }}</p>
            <p v-if="channel.pay" class="renewal-text text-body-2 text-medium-emphasis mb-0">
              <strong>Pago:</strong> {{ channel.pay }}
            </p>
            <a
              v-if="channel.link"
              :href="channel.link.href"
              target="_blank"
              rel="noopener noreferrer nofollow"
              class="cu-link d-inline-block mt-3"
              >{{ channel.link.label }}</a
            >
          </SurfaceCard>
        </VCol>
      </VRow>
      <p class="renewal-text text-body-2 text-medium-emphasis mt-4 mb-0">
        Atienden pero no venden audiencias: {{ withoutBooking }}. Ahí se llega con la audiencia ya
        sacada por otra vía.
      </p>
    </section>

    <!-- Papeles por caso -->
    <section id="que-llevar" class="mb-10">
      <h2 class="cu-section-title mb-2">Qué llevar, según tu caso</h2>
      <p class="renewal-text text-medium-emphasis mb-4">
        Cada caso tiene su ficha en gub.uy. Estos son los papeles que pide cada una, nada más.
      </p>
      <VTabs v-model="caseTab" color="primary" class="mb-4">
        <VTab
          v-for="item in RENEWAL_CASES"
          :id="`caso-tab-${item.id}`"
          :key="item.id"
          :value="item.id"
          :aria-controls="`caso-${item.id}`"
          >{{ item.tab }}</VTab
        >
      </VTabs>
      <VWindow v-model="caseTab">
        <VWindowItem
          v-for="item in RENEWAL_CASES"
          :id="`caso-${item.id}`"
          :key="item.id"
          :value="item.id"
          eager
          role="tabpanel"
          :aria-labelledby="`caso-tab-${item.id}`"
        >
          <SurfaceCard>
            <h3 class="text-subtitle-1 font-weight-bold mb-3">{{ item.title }}</h3>
            <template v-for="(group, index) in item.groups" :key="index">
              <h4 v-if="group.heading" class="text-body-1 font-weight-bold mt-4 mb-2">
                {{ group.heading }}
              </h4>
              <ul class="cu-list renewal-text mb-0">
                <li v-for="line in group.items" :key="line">{{ line }}</li>
              </ul>
            </template>
            <p v-if="item.note" class="renewal-text text-body-2 text-medium-emphasis mt-4 mb-0">
              {{ item.note }}
            </p>
            <p class="renewal-text cu-links text-body-2 mt-4 mb-0">
              <a :href="item.fichaUrl" target="_blank" rel="noopener noreferrer">{{
                item.fichaLabel
              }}</a>
              <template v-for="link in item.related ?? []" :key="link.to">
                ·
                <NuxtLink :to="localePath(link.to)">{{ link.label }}</NuxtLink>
              </template>
            </p>
          </SurfaceCard>
        </VWindowItem>
      </VWindow>
    </section>

    <!-- Costo -->
    <section id="costo" class="mb-10">
      <h2 class="cu-section-title mb-2">Cuánto sale</h2>
      <p class="renewal-text text-medium-emphasis mb-4">
        Los importes de las fichas de gub.uy, leídos el {{ verificado }}. Se pagan al sacar la
        audiencia.
      </p>
      <IdCardFeesTable />
      <p class="renewal-text cu-links text-body-2 text-medium-emphasis mt-4 mb-0">
        Hay dos casos en que no se paga —la renovación común por hurto o rapiña, y las personas con
        Tarjeta Uruguay Social, atendidas por Uruguay Crece Contigo o en situación de
        vulnerabilidad— y cómo se pide cada uno está en
        <NuxtLink :to="localePath(ID_CARD_PATH)">cuánto sale la cédula</NuxtLink>. Si pagaste y no
        fuiste: {{ lowerFirst(REFUND_NOTE.text) }} La devolución se pide en
        <a :href="REFUND_NOTE.url" target="_blank" rel="noopener noreferrer">Trámites en Línea</a>.
      </p>
    </section>

    <!-- Vigencia -->
    <section id="vigencia" class="mb-10">
      <h2 class="cu-section-title mb-2">Cuántos años dura y qué pasa si está vencida</h2>
      <p class="renewal-text text-medium-emphasis mb-4">
        Las fichas no lo dicen; lo dice la ley, por tramos de edad.
      </p>
      <VTable class="renewal-table cu-mobile-cards">
        <thead>
          <tr>
            <th>Edad</th>
            <th>Cuánto dura</th>
            <th>Norma</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="band in VALIDITY_BANDS" :key="band.id">
            <td data-label="">
              <span class="font-weight-medium">{{ band.who }}</span>
            </td>
            <td data-label="Cuánto dura">{{ band.lasts }}</td>
            <td data-label="Norma" class="text-no-wrap">{{ band.source }}</td>
          </tr>
        </tbody>
      </VTable>
      <ul class="cu-list renewal-text mt-4 mb-0">
        <li v-for="rule in EXPIRED_RULES" :key="rule">{{ rule }}</li>
      </ul>
    </section>

    <!-- Oficinas -->
    <section id="oficinas" class="mb-10">
      <h2 class="cu-section-title mb-2">Dónde se hace</h2>
      <p class="renewal-text cu-links text-medium-emphasis mb-4">
        La cédula se tramita en cualquier oficina de la DNIC del país. En el interior hay oficina en
        las capitales y en otras ciudades, y casi todas atienden de lunes a viernes de 9:15 a 14:30:
        cada una, con dirección y teléfono, en la
        <a :href="OFFICES_URL" target="_blank" rel="noopener noreferrer">lista oficial</a>. Las de
        Montevideo y Géant, con lo que conviene saber antes de ir:
      </p>
      <VTable class="renewal-table cu-mobile-cards">
        <thead>
          <tr>
            <th>Oficina</th>
            <th>Dirección</th>
            <th>Horario</th>
            <th>Antes de ir</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="office in MONTEVIDEO_OFFICES" :key="office.id">
            <td data-label="">
              <span class="font-weight-medium">{{ office.name }}</span>
            </td>
            <td data-label="Dirección">{{ office.address }}</td>
            <td data-label="Horario">{{ office.hours }}</td>
            <td data-label="Antes de ir">{{ office.note }}</td>
          </tr>
        </tbody>
      </VTable>
      <VAlert
        type="warning"
        variant="tonal"
        density="compact"
        class="renewal-text cu-links mt-4"
        data-testid="dnic-office-discrepancy"
      >
        <strong>{{ RINCON_DISCREPANCY.summary }}</strong>
        <template v-for="version in RINCON_DISCREPANCY.versions" :key="version.url">
          {{ ' ' }}
          <a :href="version.url" target="_blank" rel="noopener noreferrer">{{ version.source }}</a>
          dice {{ version.says }}.
        </template>
        {{ RINCON_DISCREPANCY.advice }}
      </VAlert>
      <p class="renewal-text text-body-2 text-medium-emphasis mt-4 mb-0">
        Consultas a la DNIC: {{ DNIC_CONTACT.phone }}, {{ DNIC_CONTACT.phoneHours }}, o
        {{ DNIC_CONTACT.email }}.
      </p>
    </section>

    <!-- Exterior -->
    <section id="exterior" class="mb-10">
      <h2 class="cu-section-title mb-2">Si vivís en el exterior</h2>
      <p class="renewal-text text-medium-emphasis mb-4">
        Se renueva en el consulado uruguayo que te corresponda. Lo que dicen sus páginas:
      </p>
      <ul class="cu-list renewal-text mb-0">
        <li v-for="fact in ABROAD_FACTS" :key="fact">{{ fact }}</li>
      </ul>
      <p class="renewal-text cu-links text-body-2 text-medium-emphasis mt-4 mb-0">
        Dos ejemplos de página consular:
        <template v-for="(example, index) in ABROAD_EXAMPLES" :key="example.url">
          <template v-if="index">·</template>
          <a :href="example.url" target="_blank" rel="noopener noreferrer">{{ example.label }}</a>
        </template>
      </p>
    </section>

    <!-- Lo que no publicamos -->
    <section class="mb-10">
      <h2 class="cu-section-title mb-2">Lo que acá no se contesta</h2>
      <p class="renewal-text text-medium-emphasis mb-3">
        Porque ninguna fuente oficial lo publica, y completarlo de memoria sería inventarlo.
      </p>
      <ul class="cu-list renewal-text mb-0">
        <li v-for="item in ID_CARD_RENEWAL_UNPUBLISHED" :key="item.id">{{ item.text }}</li>
      </ul>
    </section>

    <FaqSection :items="faqs" heading="Preguntas frecuentes" class="mb-10" />

    <section class="mb-10">
      <h2 class="text-h6 font-weight-bold mb-3">Seguí por acá</h2>
      <RowList>
        <RowItem v-for="link in ID_CARD_RENEWAL_RELATED" :key="link.to" :to="localePath(link.to)">{{
          link.label
        }}</RowItem>
      </RowList>
    </section>

    <section>
      <h2 class="text-h6 font-weight-bold mb-3">Fuentes</h2>
      <p class="renewal-text text-body-2 text-medium-emphasis mb-3">
        Leídas el {{ verificado }}. Los aranceles y los requisitos del Estado cambian: confirmá en
        la ficha de tu caso antes de pagar.
      </p>
      <ul class="cu-list cu-sources">
        <li v-for="source in ID_CARD_RENEWAL_SOURCES" :key="source.url">
          <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a>
        </li>
      </ul>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { ID_CARD_BY_KEY, ID_CARD_PATH, idCardDate, idCardPesos } from '~/utils/idCard'
import {
  ABROAD_EXAMPLES,
  ABROAD_FACTS,
  BOOKING_CHANNELS,
  DNIC_CONTACT,
  EXPIRED_RULES,
  ID_CARD_RENEWAL_FAQ,
  ID_CARD_RENEWAL_PATH,
  ID_CARD_RENEWAL_RELATED,
  ID_CARD_RENEWAL_SOURCES,
  ID_CARD_RENEWAL_UNPUBLISHED,
  ID_CARD_VERIFIED_AT,
  MONTEVIDEO_OFFICES,
  OFFICES_URL,
  OFFICES_WITHOUT_BOOKING,
  REFUND_NOTE,
  RENEWAL_CASES,
  RENEWAL_STEPS,
  RINCON_DISCREPANCY,
  VALIDITY_BANDS,
} from '~/utils/idCardRenewal'

const localePath = useLocalePath()

const comun = ID_CARD_BY_KEY['renovacion-comun']!
const urgente = ID_CARD_BY_KEY['renovacion-urgente']!
const pesos = idCardPesos
const verificado = idCardDate(ID_CARD_VERIFIED_AT)
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

const caseTab = ref(RENEWAL_CASES[0]!.id)
const withoutBooking = `${OFFICES_WITHOUT_BOOKING.slice(0, -1).join(', ')} y ${OFFICES_WITHOUT_BOOKING.at(-1)}`
const faqs = [...ID_CARD_RENEWAL_FAQ]

const canonicalUrl = `https://cambio-uruguay.com${ID_CARD_RENEWAL_PATH}`
const title = 'Renovar la cédula: agenda, papeles y costo'
const description = `Se agenda por internet, Tuapp, el 0900 1080 o en Abitab. Llevás la cédula aunque esté vencida o rota: ${pesos(comun.arancel)}, urgente ${pesos(urgente.arancel)}. Papeles por caso.`

defineOgImageComponent('Cambio', {
  title: 'Cómo renovar la cédula de identidad',
  subtitle: `Agenda, papeles por caso y costo: ${pesos(comun.arancel)}, urgente ${pesos(urgente.arancel)}`,
  tag: 'CÉDULA',
})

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
  meta: [
    {
      name: 'keywords',
      content:
        'renovar cedula de identidad, cedula de identidad renovacion, sacar fecha para la cedula, agenda cedula de identidad, requisitos renovar cedula uruguay, cedula vencida uruguay, cuantos años dura la cedula, renovar cedula en el exterior',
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
                name: 'Cómo renovar la cédula de identidad',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'Article',
            headline: title,
            description,
            inLanguage: 'es-UY',
            dateModified: ID_CARD_VERIFIED_AT,
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
            publisher: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
            citation: ID_CARD_RENEWAL_SOURCES.map(source => ({
              '@type': 'CreativeWork',
              name: source.label,
              url: source.url,
            })),
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
/* El renglón de lectura de la página: mismo ancho y aire en todos sus párrafos y listas. */
.renewal-text {
  max-width: 74ch;
  line-height: 1.7;
}

.renewal-table :deep(th) {
  white-space: nowrap;
}
.renewal-table :deep(td) {
  vertical-align: top;
}
</style>
