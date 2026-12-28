<!--
THESIS: La contribución de UN departamento, contestada arriba: cómo se calcula, cuándo vence,
qué descuento hay y dónde se paga, cada dato con la página de la intendencia que lo dice.
STORY: Leer el párrafo y las cuatro líneas del resumen, bajar a la tabla que interesa (escala,
vencimientos, descuentos), abrir el enlace oficial para pagar o ver la deuda.
FIRST VIEWPORT: Título, la respuesta en un párrafo y el resumen de cuatro líneas.
FORM: Ficha de la familia de /contribucion-inmobiliaria-uruguay; una sola plantilla dibuja el
catálogo de `utils/propertyTaxDepartments.ts`. Lo que la intendencia no publica se dice, no se
completa.
-->
<template>
  <VContainer v-if="dept" class="ci-dept py-6">
    <PageCrumbs
      class="px-0 pb-2"
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: CI_HUB_LABEL, to: localePath(CI_HUB_PATH) },
        { title: dept.name, disabled: true },
      ]"
    />

    <PageHead :title="dept.heading" align="start">{{ dept.lead }}</PageHead>

    <dl class="ci-summary cu-panel pa-4 pa-md-5 cu-gap-below">
      <div v-for="line in dept.summary" :key="line.label" class="ci-summary__row">
        <dt class="font-weight-bold">{{ line.label }}</dt>
        <dd>{{ line.text }}</dd>
      </div>
    </dl>

    <section class="cu-gap-below" aria-labelledby="calculo">
      <h2 id="calculo" class="cu-section-title mb-3">Cómo se calcula</h2>
      <ul class="cu-list ci-facts mb-4">
        <li v-for="fact in dept.calculation.facts" :key="fact.text">
          {{ fact.text }} <ContribucionSourceLink :source="source(fact.source)" />
        </li>
      </ul>

      <template v-if="dept.calculation.scale">
        <h3 class="cu-block-title mb-2">
          La escala del ejercicio {{ dept.calculation.scaleYear }}
        </h3>
        <VTable density="comfortable" class="cu-mobile-cards ci-table mb-3">
          <thead>
            <tr>
              <th>Valor imponible</th>
              <th class="text-right">Alícuota</th>
              <th v-if="dept.calculation.specialRateCap" class="text-right">
                Si el valor imponible es menor a {{ pesos(dept.calculation.specialRateCap) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tramo in dept.calculation.scale" :key="tramo.desde">
              <td data-label="Valor imponible">
                {{
                  tramo.hasta === null
                    ? `${pesos(tramo.desde)} en adelante`
                    : `${pesos(tramo.desde)} a ${pesos(tramo.hasta)}`
                }}
              </td>
              <td data-label="Alícuota" class="text-right font-weight-bold cu-num">
                {{ porcentaje(tramo.alicuota) }}
              </td>
              <td
                v-if="dept.calculation.specialRateCap"
                data-label="Tasa especial"
                class="text-right cu-num"
              >
                {{ tramo.alicuotaEspecial === null ? '—' : porcentaje(tramo.alicuotaEspecial) }}
              </td>
            </tr>
          </tbody>
        </VTable>
        <p v-if="dept.calculation.scaleSource" class="ci-small cu-ink-soft mb-4">
          Fuente: <ContribucionSourceLink :source="source(dept.calculation.scaleSource)" long />
        </p>
      </template>

      <template v-if="dept.calculation.zones">
        <h3 class="cu-block-title mb-2">Las alícuotas, según dónde está el padrón</h3>
        <VTable density="comfortable" class="cu-mobile-cards ci-table mb-3">
          <thead>
            <tr>
              <th>Zona</th>
              <th class="text-right">Primera franja</th>
              <th class="text-right">Última franja</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in dept.calculation.zones.rows" :key="row.zone">
              <td data-label="Zona" class="font-weight-bold">{{ row.zone }}</td>
              <td data-label="Primera franja" class="text-right cu-num">
                {{ porcentaje(row.from) }}
              </td>
              <td data-label="Última franja" class="text-right cu-num">{{ porcentaje(row.to) }}</td>
            </tr>
          </tbody>
        </VTable>
        <p class="ci-small cu-ink-soft mb-4">
          Fuente: <ContribucionSourceLink :source="source(dept.calculation.zones.source)" long />
        </p>
      </template>

      <template v-if="dept.calculation.minimums">
        <h3 class="cu-block-title mb-2">
          Lo mínimo que se paga en {{ dept.calculation.minimums.year }}
        </h3>
        <VTable density="comfortable" class="cu-mobile-cards ci-table mb-3">
          <thead>
            <tr>
              <th>Tributo</th>
              <th>Cómo se calcula</th>
              <th class="text-right">Mínimo por año</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in dept.calculation.minimums.rows" :key="row.name">
              <td data-label="Tributo" class="font-weight-bold">{{ row.name }}</td>
              <td data-label="Cómo se calcula">{{ row.basis }}</td>
              <td data-label="Mínimo por año" class="text-right font-weight-bold cu-num">
                {{ pesos(row.amount) }}
              </td>
            </tr>
          </tbody>
        </VTable>
        <p class="ci-text mb-2">
          Sumando los tres que paga todo padrón, ninguna factura baja de
          <strong>{{ pesos(minimumYearlyBill(dept.calculation.minimums.rows)) }}</strong> por año
          antes de descuentos y exoneraciones.
        </p>
        <p class="ci-small cu-ink-soft mb-4">
          Fuente: <ContribucionSourceLink :source="source(dept.calculation.minimums.source)" long />
        </p>
      </template>

      <p v-if="ejemplo" class="ci-text cu-links mb-0">
        Un padrón con un valor imponible de {{ pesos(ejemplo.valorImponible) }} paga
        <strong>{{ pesos(ejemplo.impuesto) }}</strong> por la escala, antes de los adicionales y de
        lo que viaja en la misma factura. El cálculo tramo por tramo está en
        <NuxtLink :to="localePath(CI_HUB_PATH)">la página nacional de la contribución</NuxtLink>.
      </p>
      <p v-else class="ci-text cu-links mb-0">
        Por qué cada intendencia tiene su escala, y qué es el valor imponible, está en
        <NuxtLink :to="localePath(CI_HUB_PATH)">la página nacional de la contribución</NuxtLink>.
        <template v-if="dept.calculation.ownValuation">
          El de tu padrón lo da el catastro de la intendencia: no es el valor de la
          <NuxtLink :to="localePath('/valor-catastral-uruguay')">cédula catastral</NuxtLink>
          nacional.
        </template>
        <template v-else>
          El de tu padrón sale en la cédula catastral:
          <NuxtLink :to="localePath('/valor-catastral-uruguay')">cómo sacarla</NuxtLink>.
        </template>
      </p>
    </section>

    <section class="cu-gap-below" aria-labelledby="vencimientos">
      <h2 id="vencimientos" class="cu-section-title mb-3">Cuándo vence</h2>
      <div v-for="calendar in dept.calendars" :key="calendar.title" class="mb-4">
        <h3 class="cu-block-title mb-2">{{ calendar.title }}</h3>
        <VTable density="comfortable" class="cu-mobile-cards ci-table mb-3">
          <thead>
            <tr>
              <th>Qué</th>
              <th>Cuándo</th>
              <th>Fuente</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in calendar.rows" :key="row.label">
              <td data-label="Qué" class="font-weight-bold">{{ row.label }}</td>
              <td data-label="Cuándo">{{ row.when }}</td>
              <td data-label="Fuente"><ContribucionSourceLink :source="source(row.source)" /></td>
            </tr>
          </tbody>
        </VTable>
        <ul v-if="calendar.notes.length" class="cu-list ci-facts mb-0">
          <li v-for="note in calendar.notes" :key="note.text">
            {{ note.text }} <ContribucionSourceLink :source="source(note.source)" />
          </li>
        </ul>
      </div>
    </section>

    <section class="cu-gap-below" aria-labelledby="descuentos">
      <h2 id="descuentos" class="cu-section-title mb-3">Bonificaciones</h2>
      <VTable density="comfortable" class="cu-mobile-cards ci-table mb-3">
        <thead>
          <tr>
            <th>Beneficio</th>
            <th class="text-right">Cuánto</th>
            <th>Quién lo tiene</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="bonus in dept.bonuses" :key="bonus.name">
            <td data-label="Beneficio" class="font-weight-bold">{{ bonus.name }}</td>
            <td data-label="Cuánto" class="text-right font-weight-bold cu-num">
              {{ bonus.rate === null ? '—' : porcentaje(bonus.rate, 0) }}
            </td>
            <td data-label="Quién lo tiene">
              {{ bonus.condition }} <ContribucionSourceLink :source="source(bonus.source)" />
            </td>
          </tr>
        </tbody>
      </VTable>
      <ul v-if="dept.bonusNotes.length" class="cu-list ci-facts mb-0">
        <li v-for="note in dept.bonusNotes" :key="note.text">
          {{ note.text }} <ContribucionSourceLink :source="source(note.source)" />
        </li>
      </ul>
      <SourceDiscrepancyAlert
        v-if="dept.bonusDiscrepancy"
        :discrepancy="dept.bonusDiscrepancy"
        class="mt-4"
      />
    </section>

    <section class="cu-gap-below" aria-labelledby="pago">
      <h2 id="pago" class="cu-section-title mb-3">Dónde y cómo se paga</h2>
      <ul class="cu-list ci-facts mb-5">
        <li v-for="fact in dept.payment" :key="fact.text">
          {{ fact.text }} <ContribucionSourceLink :source="source(fact.source)" />
        </li>
      </ul>
      <h3 class="cu-block-title mb-2">Pagar, ver la deuda o pedir la factura</h3>
      <RowList stack>
        <RowItem
          v-for="link in dept.links"
          :key="link.url"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ link.label }}
          <template #subtitle>{{ link.detail }}</template>
        </RowItem>
      </RowList>
    </section>

    <section v-if="dept.late" class="cu-gap-below" aria-labelledby="atraso">
      <h2 id="atraso" class="cu-section-title mb-3">Si pagás tarde</h2>
      <ul class="cu-list ci-facts mb-0">
        <li v-for="fact in dept.late" :key="fact.text">
          {{ fact.text }} <ContribucionSourceLink :source="source(fact.source)" />
        </li>
      </ul>
    </section>

    <section class="cu-gap-below" aria-labelledby="factura">
      <h2 id="factura" class="cu-section-title mb-3">Qué más viene en la factura</h2>
      <ul class="cu-list cu-links ci-facts mb-0">
        <li v-for="fact in dept.extras" :key="fact.text">
          {{ fact.text }} <ContribucionSourceLink :source="source(fact.source)" />
        </li>
        <li>
          El impuesto de Primaria no viene con la contribución: lo cobra la DGI aparte.
          <NuxtLink :to="localePath('/impuesto-de-primaria-uruguay')"
            >Cuándo vence y cómo se paga</NuxtLink
          >.
        </li>
      </ul>
    </section>

    <VAlert type="info" variant="tonal" class="cu-gap-below">
      <div class="font-weight-bold mb-2">
        Lo que {{ authority.subject }} todavía no publicó (al {{ verifiedLabel }})
      </div>
      <BulletList class="mb-0">
        <li v-for="item in dept.notPublished" :key="item">{{ item }}</li>
      </BulletList>
    </VAlert>

    <FaqSection :items="faq" heading="Preguntas frecuentes" class="cu-gap-below" />

    <section class="cu-gap-below" aria-labelledby="otros">
      <h2 id="otros" class="cu-section-title mb-3">Otros departamentos</h2>
      <RowList>
        <RowItem
          v-for="sibling in siblings"
          :key="sibling.slug"
          :to="localePath(ciDepartamentoPath(sibling.slug))"
        >
          {{ CI_HUB_LABEL }} en {{ sibling.name }}
        </RowItem>
        <RowItem :to="localePath(CI_HUB_PATH)">
          {{ CI_HUB_LABEL }} en Uruguay: por qué cada intendencia tiene la suya
        </RowItem>
      </RowList>
    </section>

    <PageSources :sources="dept.sources">
      Todo se leyó el {{ verifiedLabel }} en el sitio {{ authority.genitive }} o en su normativa.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import { contribucionBase } from '~/utils/propertyTax'
import {
  CI_HUB_LABEL,
  CI_HUB_PATH,
  ciDepartamentoPath,
  ciDeptSource,
  getCiDepartamento,
  listCiDepartamentos,
  minimumYearlyBill,
} from '~/utils/propertyTaxDepartments'
import type { FaqItem } from '~/utils/faqAnswers'

// El catálogo es puro: la guarda resuelve el slug antes de renderizar, así un departamento que
// no está es un 404 de verdad y no una página vacía con 200 (un soft 404 para Google). Se importa
// adentro de la guarda para que el catálogo no caiga en el chunk de entrada.
definePageMeta({
  validate: async route => {
    const catalogue = await import('~/utils/propertyTaxDepartments')
    return catalogue.isCiDepartamentoSlug(String(route.params.departamento ?? ''))
  },
})

const localePath = useLocalePath()
const route = useRoute()

const dept = computed(() => getCiDepartamento(String(route.params.departamento ?? '')))

// «la Intendencia de…», «el Gobierno de…»: el nombre propio llega sin artículo.
const authority = computed(() => {
  const name = dept.value?.authority ?? ''
  return name.startsWith('Gobierno')
    ? { subject: `el ${name}`, genitive: `del ${name}` }
    : { subject: `la ${name}`, genitive: `de la ${name}` }
})

if (!dept.value) {
  throw createError({ statusCode: 404, statusMessage: 'Departamento no encontrado' })
}

const source = (id: string) => ciDeptSource(dept.value!, id)

const siblings = computed(() =>
  listCiDepartamentos().filter(other => other.slug !== dept.value?.slug)
)

const faq = computed(() => (dept.value?.faq ?? []) as unknown as FaqItem[])

/** La liquidación por tramos de la página nacional, cuando el departamento tiene esa escala. */
const ejemplo = computed(() => {
  const valor = dept.value?.calculation.workedExample
  return valor ? contribucionBase(valor) : null
})

const pesos = (n: number): string =>
  n.toLocaleString('es-UY', {
    style: 'currency',
    currency: 'UYU',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })

const porcentaje = (n: number, decimales = 2): string =>
  `${(n * 100).toLocaleString('es-UY', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })}\u00A0%`

const verifiedLabel = computed(() =>
  new Date(`${dept.value?.verifiedAt}T12:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
)

const canonicalUrl = computed(
  () => `https://cambio-uruguay.com${ciDepartamentoPath(dept.value?.slug ?? '')}`
)

defineOgImageComponent('Cambio', {
  title: () => `Contribución en ${dept.value?.name ?? ''}`,
  subtitle: () => dept.value?.summary[1]?.text ?? '',
  tag: 'IMPUESTOS',
})

useSeoMeta({
  title: () => `${dept.value?.title ?? ''} | Cambio Uruguay`,
  description: () => dept.value?.description ?? '',
  ogTitle: () => dept.value?.title ?? '',
  ogDescription: () => dept.value?.description ?? '',
  ogType: 'article',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => dept.value?.title ?? '',
  twitterDescription: () => dept.value?.description ?? '',
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: computed(() => {
        const model = dept.value
        if (!model) return ''
        return JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: 'Inicio',
                  item: 'https://cambio-uruguay.com/',
                },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: 'Contribución inmobiliaria en Uruguay',
                  item: `https://cambio-uruguay.com${CI_HUB_PATH}`,
                },
                { '@type': 'ListItem', position: 3, name: model.name, item: canonicalUrl.value },
              ],
            },
            {
              '@type': 'Article',
              headline: model.title,
              description: model.description,
              inLanguage: 'es-UY',
              dateModified: model.verifiedAt,
              mainEntityOfPage: canonicalUrl.value,
              about: { '@type': 'AdministrativeArea', name: `${model.name}, Uruguay` },
              publisher: {
                '@type': 'Organization',
                name: 'Cambio Uruguay',
                url: 'https://cambio-uruguay.com',
              },
              citation: model.sources.map(s => ({ '@type': 'WebPage', name: s.label, url: s.url })),
            },
          ],
        })
      }),
    },
  ],
})
</script>

<style scoped>
/* Vuetify 4 no cero los márgenes de los bloques de texto (app/AGENTS.md): cada bloque declara el
   suyo. */
.ci-summary {
  display: grid;
  gap: 12px 24px;
  margin-top: 0;
}
@media (min-width: 960px) {
  .ci-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.ci-summary dd {
  margin: 4px 0 0;
  line-height: 1.55;
}
.ci-facts,
.ci-text {
  margin-top: 0;
}
.ci-facts li {
  margin-bottom: 0.5rem;
  line-height: 1.6;
}
.ci-small {
  font-size: var(--cu-font-list);
  line-height: 1.5;
  margin-top: 0;
}
.ci-table td {
  vertical-align: top;
}
</style>
