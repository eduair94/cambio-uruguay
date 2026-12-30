<template>
  <div class="temporada-page">
    <VContainer>
      <VRow justify="center">
        <VCol cols="12" md="10" lg="8">
          <RentalsFamilyHeader :trail="crumbTrail">
            <template #share>
              <ShareButtons
                corner
                :url="canonicalUrl"
                text="Alquiler de temporada en Uruguay: 120 días, y desalojo en 15"
              />
            </template>
            <template #title>
              Alquiler de temporada en Uruguay: los {{ maxDays }} días que lo definen
            </template>
            <p>
              No lo convierte en «de temporada» que sea verano ni que lo diga el contrato: lo
              convierten dos cosas, que el inmueble esté en zona turística y que el plazo
              <strong>no pase de {{ maxDays }} días</strong>. Si entra ahí, queda fuera de la Ley de
              Arrendamientos y el desalojo pasa a ser de <strong>{{ evictionDays }} días</strong>.
            </p>
            <p class="text-caption text-medium-emphasis">
              Textos legales cotejados contra impo.com.uy y gub.uy el {{ verifiedDisplay }}. La
              redacción vigente del literal que define el contrato es la que le dio el art. 5 de la
              Ley 20.352, promulgada el 19 de setiembre de 2024.
            </p>
          </RentalsFamilyHeader>

          <VDivider class="mb-6" />

          <!-- 1. La definición y lo que cuelga de ella -->
          <section class="mb-8">
            <h2 class="cu-section-title mb-3">Las siete reglas del contrato</h2>
            <p class="text-body-1 temporada-prose mb-4">
              Todas salen del Decreto-Ley 14.219, la Ley de Arrendamientos, y las seis primeras de
              un solo literal: el A del artículo 28. Es el que dice qué contratos quedan afuera de
              la ley, y el que la Ley 20.352 reescribió en 2024.
            </p>
            <VCard
              v-for="rule in rules"
              :key="rule.id"
              variant="outlined"
              class="temporada-card pa-4 mb-3"
            >
              <p class="text-subtitle-1 font-weight-bold temporada-card-title">{{ rule.label }}</p>
              <p class="text-body-2 temporada-card-body">{{ rule.detail }}</p>
            </VCard>
            <VAlert type="info" variant="tonal" density="comfortable" class="mt-4">
              <ProseText class="text-body-2 temporada-alert">
                <p>
                  <strong>La sanción del abuso mira al dueño, no al inquilino.</strong> Es la parte
                  del literal que casi nunca se cita.
                </p>
                <p>
                  Si se comprueba que el contrato de temporada se usó para disfrazar un alquiler de
                  vivienda permanente, el condenado «preceptivamente» en tributos, costos y daños y
                  perjuicios es el arrendador.
                </p>
                <p>
                  Si lo que buscás es un alquiler para vivir todo el año, el directorio está en
                  <NuxtLink :to="localePath('/alquileres-uruguay')" class="cu-link">
                    alquileres</NuxtLink
                  >, y los plazos del régimen común en
                  <NuxtLink :to="localePath('/desalojo-de-alquiler-uruguay')" class="cu-link">
                    desalojo</NuxtLink
                  >.
                </p>
              </ProseText>
            </VAlert>
          </section>

          <!-- 2. La Ley 20.352 -->
          <section class="mb-8">
            <h2 class="cu-section-title mb-3">Si además lo ofrecés como alojamiento turístico</h2>
            <p class="text-body-1 temporada-prose mb-4">
              Alquilar por temporada y ofrecer hospedaje no son lo mismo. La Ley 20.352 alcanza al
              «hospedaje transitorio, en condiciones de inmediata ocupación en el que se ofrezcan
              uno o más servicios en forma onerosa», y a eso le llama
              <strong>inmuebles de uso turístico</strong>. Son cinco obligaciones.
            </p>
            <VTable class="temporada-table cu-mobile-cards mb-4" density="comfortable">
              <thead>
                <tr>
                  <th>Obligación</th>
                  <th>Qué dice</th>
                  <th>Artículo</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="duty in duties" :key="duty.id">
                  <td data-label="" class="font-weight-medium">{{ duty.label }}</td>
                  <td data-label="Qué dice" class="cu-cell-prose">{{ duty.detail }}</td>
                  <td data-label="Artículo">{{ duty.article }}</td>
                </tr>
              </tbody>
            </VTable>
            <VAlert type="info" variant="tonal" density="comfortable">
              <p class="text-body-2 temporada-alert">
                <strong>El reglamento ya rige.</strong> El Decreto {{ decreeNumber }} salió en el
                Diario Oficial el {{ decreeInForceDisplay }}. Quien ya alquilaba ese día tiene
                {{ transitionDays }} días corridos, hasta el
                <strong>{{ transitionEndsDisplay }}</strong
                >, para inscribirse sin que le apliquen sanciones por no estar registrado. Quien
                empieza después tiene que inscribirse antes (arts. 4 y 13).
              </p>
            </VAlert>
          </section>

          <!-- 2b. Quién entra, según el decreto -->
          <section class="mb-8">
            <h2 class="cu-section-title mb-3">¿Tu casa entra? Depende de un servicio</h2>
            <p class="text-body-1 temporada-prose mb-4">
              No alcanza con alquilarla en verano. El decreto (art. 3) llama inmueble de uso
              turístico al que se ofrece por dinero para un hospedaje de hasta {{ maxDays }} días y
              en el que se presta <strong>al menos un servicio adicional</strong>. Cuentan:
            </p>
            <BulletList class="mb-4">
              <li v-for="service in servicesIn" :key="service.id">{{ service.label }}</li>
            </BulletList>
            <p class="text-body-1 temporada-prose mb-2">Y no cuentan, aunque los hagas:</p>
            <BulletList class="mb-4">
              <li v-for="service in servicesOut" :key="service.id">{{ service.label }}</li>
            </BulletList>
            <p class="text-body-1 temporada-prose mb-4">
              Dejar sábanas, entonces, ya te hace entrar; entregar la llave y limpiar al final, no.
              Cómo es el trámite, qué hacer con cada huésped y un verificador para tu caso están en
              <NuxtLink :to="localePath('/registro-alquiler-turistico-uruguay')" class="cu-link">
                registro de alquileres turísticos</NuxtLink
              >.
            </p>

            <h3 class="text-h6 font-weight-bold mb-3">La multa</h3>
            <p class="text-body-1 temporada-prose mb-0">
              El decreto (art. 11) remite a las sanciones de la Ley 19.253, la ley de turismo:
              advertencia, amonestación y una multa de hasta <strong>{{ maxFineText }}</strong
              >, el doble si hay reincidencia. La clausura la dicta un juez, salvo la preventiva,
              que puede ordenar el Ministerio dándole cuenta en 72 horas. Cuánto es en pesos depende
              del valor del día de la unidad indexada: lo pasás en el
              <NuxtLink :to="localePath('/herramientas/conversor-unidad-indexada')" class="cu-link">
                conversor de UI</NuxtLink
              >.
            </p>
          </section>

          <!-- 3. Lo que no publicamos -->
          <section class="mb-8">
            <h2 class="cu-section-title mb-3">Cuatro cosas que acá no vas a encontrar</h2>
            <p class="text-body-1 temporada-prose mb-4">
              Porque no podemos sostenerlas con una fuente oficial vigente, y una cifra sin fuente
              en una decisión de este tamaño es peor que ninguna.
            </p>
            <BulletList>
              <li v-for="item in unpublished" :key="item.id">
                <ProseText class="mb-0" :label="`${item.label} —`" :text="item.why" />
              </li>
            </BulletList>
          </section>

          <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
               docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
          <AdSlot placement="in-article" class="mb-6" />
          <HolidayHomeSiteOffer audience="mixed" placement="alquiler-temporada" />

          <!-- 4. FAQ -->
          <section class="mb-8">
            <h2 class="cu-section-title mb-3">Preguntas frecuentes</h2>
            <FaqPanels :items="faqs" />
          </section>

          <!-- 5. Fuentes y vecinos -->
          <section class="mb-4">
            <h2 class="cu-section-title mb-3">Fuentes</h2>
            <BulletList class="mb-6">
              <li v-for="source in sources" :key="source.id">
                <a :href="source.url" target="_blank" rel="noopener noreferrer" class="cu-link">{{
                  source.label
                }}</a>
                <template v-if="source.shownAt"> — {{ displayDate(source.shownAt) }} </template>
              </li>
            </BulletList>
            <p class="text-body-2 temporada-prose">
              Los impuestos y los riesgos de ser anfitrión están en la guía de
              <NuxtLink :to="localePath('/guias/alquiler-temporario-uruguay')" class="cu-link">
                alquiler temporario y Airbnb</NuxtLink
              >. Por qué la costa concentra la vivienda cerrada nueve meses al año, en
              <NuxtLink :to="localePath('/por-que-no-baja-el-alquiler-uruguay')" class="cu-link">
                por qué no baja el alquiler</NuxtLink
              >. Y las demás páginas del tema, en
              <NuxtLink :to="localePath('/temas/alquiler-y-vivienda-uruguay')" class="cu-link">
                Alquilar en Uruguay</NuxtLink
              >.
            </p>
          </section>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import RentalsFamilyHeader from '~/components/rentals/FamilyHeader.vue'
import { useRentalFamilyCrumbs } from '~/composables/useRentalFamilyCrumbs'
import { rentalCrumbsSchema, type RentalCrumb } from '~/utils/rentalFamily'
import {
  SEASONAL_DECREE_IN_FORCE_AT,
  SEASONAL_DECREE_NUMBER,
  SEASONAL_DUTIES,
  SEASONAL_EVICTION_DAYS,
  SEASONAL_FAQ,
  SEASONAL_MAX_DAYS,
  SEASONAL_MAX_FINE_TEXT,
  SEASONAL_PATH,
  SEASONAL_RULES,
  SEASONAL_SERVICES_IN,
  SEASONAL_SERVICES_OUT,
  SEASONAL_SOURCES,
  SEASONAL_TRANSITION_DAYS,
  SEASONAL_TRANSITION_ENDS_AT,
  SEASONAL_UNPUBLISHED,
  SEASONAL_VERIFIED_AT,
} from '~/utils/seasonalRental'

const localePath = useLocalePath()

const rules = SEASONAL_RULES
const duties = SEASONAL_DUTIES
const unpublished = SEASONAL_UNPUBLISHED
const faqs = SEASONAL_FAQ
const sources = SEASONAL_SOURCES
const maxDays = SEASONAL_MAX_DAYS
const evictionDays = SEASONAL_EVICTION_DAYS
const servicesIn = SEASONAL_SERVICES_IN
const servicesOut = SEASONAL_SERVICES_OUT
const decreeNumber = SEASONAL_DECREE_NUMBER
const transitionDays = SEASONAL_TRANSITION_DAYS
const maxFineText = SEASONAL_MAX_FINE_TEXT

const displayDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

const verifiedDisplay = displayDate(SEASONAL_VERIFIED_AT)
const decreeInForceDisplay = displayDate(SEASONAL_DECREE_IN_FORCE_AT)
const transitionEndsDisplay = displayDate(SEASONAL_TRANSITION_ENDS_AT)

const canonicalUrl = `https://cambio-uruguay.com${SEASONAL_PATH}`

// El título y la descripción van como literales EN LA PÁGINA, que es la forma que leen
// `seoTitleBudget.test.ts` y `seoDescriptionBudget.test.ts` sin ejecutar la app: una cadena armada
// desde un módulo sale del control de los 60 y los 155 caracteres y del de snippets repetidos.
// Que no envejezcan contra las constantes de la ley lo vigila `seasonalRental.test.ts`.
const title = 'Alquiler de temporada en Uruguay: 120 días'
const description =
  'Hasta 120 días en zona turística y desalojo en 15: así define el contrato por temporada el art. 28 de la Ley de Arrendamientos desde la Ley 20.352.'

defineOgImageComponent('Cambio', {
  title: 'Alquiler de temporada en Uruguay',
  subtitle: `Hasta ${SEASONAL_MAX_DAYS} días, desalojo en ${SEASONAL_EVICTION_DAYS}`,
  tag: 'ALQUILER',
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

const crumbTrail: RentalCrumb[] = [{ title: 'Alquiler de temporada' }]
const crumbs = useRentalFamilyCrumbs(crumbTrail)

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'alquiler de temporada uruguay, contrato de alquiler por temporada, alquiler temporada punta del este, ley 20352 alojamiento turistico, registro de operadores turisticos mintur, desalojo alquiler de temporada, alquilar por temporada en dolares',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          rentalCrumbsSchema(crumbs.value, canonicalUrl),
          {
            '@type': 'FAQPage',
            mainEntity: faqs.map(faq => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: { '@type': 'Answer', text: faq.answer },
            })),
          },
          {
            '@type': 'Article',
            headline: title,
            description,
            inLanguage: 'es-UY',
            dateModified: SEASONAL_VERIFIED_AT,
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
            publisher: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
            citation: sources.map(source => ({
              '@type': 'CreativeWork',
              name: source.label,
              url: source.url,
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
/* Vuetify 4 no anula el margen de los bloques de texto y éste no colapsa dentro de una tarjeta ni
   de un item de flex: cada bloque declara el suyo (DESIGN.md → "The Text Block Owns Its Top
   Margin Rule"). */
.temporada-prose,
.temporada-alert,
.temporada-card-title {
  margin-top: 0;
}

.temporada-prose {
  line-height: 1.7;
}

.temporada-card-title {
  margin-bottom: 0.35rem;
}

.temporada-card-body {
  margin-top: 0;
  margin-bottom: 0;
  line-height: 1.65;
}

.temporada-table :deep(th) {
  font-weight: 700;
}
</style>
