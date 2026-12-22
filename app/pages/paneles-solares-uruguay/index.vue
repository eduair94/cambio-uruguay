<!--
THESIS: primero a quién llamar. Título, una frase con el precio publicado y su límite, los filtros de
los demás directorios y la lista; después los precios en tablas, qué preguntar y las dudas.
OWN-WORLD: el sistema del sitio (Vuetify 4, tokens de DESIGN.md), con la gramática del directorio de
armadores: filas con lo que decide a la vista y el resto en un plegable.
Los datos se relevan a mano (utils/solarDirectoryData.json) y las reglas para publicarlos están en
docs/app/PANELES_SOLARES.md.
-->
<template>
  <VContainer class="sol-page">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Paneles solares', disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <header>
      <h1 class="sol-title cu-page-title">
        Paneles solares en Uruguay: empresas que instalan y precios publicados
      </h1>
      <p class="sol-lead">
        {{ SOLAR_COMPANIES.length }} empresas que instalan o venden paneles solares: qué hace cada
        una, dónde trabaja y el precio cuando lo publica. {{ bandText }}
      </p>
    </header>

    <!-- El cajón del celular: los mismos campos que la grilla del escritorio. -->
    <DirectoryFilterPanel
      v-model:open="filtersOpen"
      mobile
      :total="results.companies.length"
      noun="empresa"
      noun-plural="empresas"
      @apply="filtersOpen = false"
      @clear="clearFilters"
    >
      <SolarFilterFields :state="state" @update="update" />
    </DirectoryFilterPanel>

    <section id="directorio" aria-labelledby="sol-directorio-title">
      <DirectoryToolbar
        phone-only
        :sort="state.orden"
        :items="ordenItems"
        :active-count="filterCount"
        :open="filtersOpen"
        @open="filtersOpen = true"
        @update:sort="value => (state.orden = value as SolarState['orden'])"
      />
      <div class="sol-filters">
        <SolarFilterFields :state="state" @update="update" />
        <VSelect
          v-model="state.orden"
          :items="ordenItems"
          label="Ordenar"
          density="comfortable"
          variant="outlined"
          hide-details
        />
      </div>

      <div class="sol-results-head">
        <h2 id="sol-directorio-title" class="sol-results-title">Empresas</h2>
        <p class="sol-count" aria-live="polite" data-testid="solar-count">
          <strong>{{ results.companies.length }}</strong> {{ resultsLabel }}
        </p>
        <VBtn
          v-if="filterCount"
          variant="text"
          size="small"
          prepend-icon="mdi-filter-remove-outline"
          @click="clearFilters"
        >
          Limpiar filtros
        </VBtn>
        <ContentTaskLinks label="En esta página" :items="taskLinks" />
      </div>

      <CollapsibleSection id="fuentes" title="De dónde salen los datos y qué no verificamos">
        <div class="sol-prose">
          <p>
            Leímos el sitio de cada empresa el {{ reviewedLabel }}. Los servicios, la zona, las
            garantías y la financiación son lo que la empresa dice de sí misma; cada ficha lleva las
            páginas de donde salió. «No lo publica» quiere decir sólo eso: puede hacerlo o tenerlo
            igual.
          </p>
          <p>
            Cuando una empresa figura en el
            <a :href="SOLAR_UTE_LIST" target="_blank" rel="noopener nofollow">registro de UTE</a>,
            lo decimos. Si no lo decimos, no significa que no esté habilitada: la habilitación puede
            estar a nombre del técnico y no de la marca. UTE aclara que ese listado es informativo y
            que elegir es responsabilidad del cliente.
          </p>
          <p>
            Aparecer acá no es una recomendación: no contratamos a ninguna, nadie paga por estar y
            no verificamos la calidad de las obras. Primero van las que publican el precio de un
            sistema instalado, luego las que publican otros precios y después el resto por orden
            alfabético; con un departamento elegido, primero las que tienen la base ahí. Para
            corregir un dato o sumar una empresa, escribinos desde
            <NuxtLink :to="localePath('/contacto')">contacto</NuxtLink>.
          </p>
        </div>
      </CollapsibleSection>

      <template v-if="results.companies.length">
        <div class="sol-list">
          <SolarCompanyRow
            v-for="company in visible"
            :key="company.id"
            :company="company"
            :checked-label="reviewedLabel"
          />
        </div>
        <VBtn
          v-if="results.companies.length > visible.length"
          variant="tonal"
          color="primary"
          size="large"
          class="mt-4"
          data-testid="solar-more"
          @click="limit += PAGE"
        >
          Mostrar {{ Math.min(PAGE, results.companies.length - visible.length) }} más
        </VBtn>
      </template>
      <EmptyResults
        v-else
        art="casa"
        title="Ninguna empresa con estos filtros"
        clearable
        @clear="clearFilters"
      >
        Probá sacando «Publica precios»: la mayoría cotiza a pedido.
      </EmptyResults>
      <p v-if="results.withoutCoverage" class="sol-hidden" data-testid="solar-hidden">
        {{ results.withoutCoverage }}
        {{
          results.withoutCoverage === 1
            ? 'empresa quedó afuera porque no publica'
            : 'empresas quedaron afuera porque no publican'
        }}
        hasta dónde trabajan. Sacá el departamento para verlas.
      </p>
    </section>

    <section id="precios" class="sol-block" aria-labelledby="sol-precios-title">
      <h2 id="sol-precios-title" class="sol-section-title cu-section-title">
        Cuánto cuestan los paneles solares instalados
      </h2>
      <div class="sol-prose">
        <p>
          {{ bandText }} El rango vale sólo para ese tamaño: es el mínimo y el máximo de lo
          publicado, no un promedio ni un presupuesto. En {{ withoutPanelPower }} de esos precios el
          vendedor no dice la potencia de los paneles y la cuenta usa la del inversor o la que pone
          el aviso.
        </p>
      </div>
      <SolarSystemTable :systems="bandSystems" per-kwp :caption="bandCaption" />
      <div class="sol-panels">
        <CollapsibleSection :title="`Otros sistemas con precio publicado (${otherSystems.length})`">
          <SolarSystemTable
            :systems="otherSystems"
            caption="Fuera del rango: son de otro tamaño, no publican la potencia de los paneles o no aclaran si incluyen la instalación."
          />
        </CollapsibleSection>
        <CollapsibleSection :title="`Kits sin instalación (${SOLAR_KITS.length})`">
          <SolarKitTable :checked-label="reviewedLabel" />
        </CollapsibleSection>
      </div>
      <p class="mt-4 mb-0">
        Para comprar sólo el equipo, mirá los
        <NuxtLink :to="localePath(SOLAR_EQ_PATH)"
          >precios de paneles, inversores y baterías</NuxtLink
        >
        publicados hoy en Mercado Libre y tiendas.
      </p>
    </section>

    <section id="como-elegir" class="sol-block sol-prose" aria-labelledby="sol-elegir-title">
      <h2 id="sol-elegir-title" class="sol-section-title cu-section-title">
        Cómo elegir instalador y qué preguntarle
      </h2>
      <p>
        Pedí al menos dos presupuestos con los mismos datos: tus últimas facturas de luz, la
        potencia contratada y fotos del techo. Con eso, preguntá a cada uno:
      </p>
      <ul class="sol-checklist">
        <li>
          <strong>Cuántos kWp de paneles y cuántos kWh por mes</strong> estima, y con qué consumo
          hizo la cuenta. Sin los kWp no se pueden comparar dos precios.
        </li>
        <li>
          <strong>El total con IVA y qué incluye:</strong> estructura, protecciones, mano de obra,
          flete y trámites.
        </li>
        <li>
          <strong>Quién firma ante UTE.</strong> El pedido lo presenta una firma o técnico
          instalador categoría A o B. Podés buscarlo en el
          <a :href="SOLAR_UTE_LIST" target="_blank" rel="noopener nofollow">registro de UTE</a>
          con el nombre que te den.
        </li>
        <li>
          <strong>Las tres garantías por separado:</strong> la del panel (producto y rendimiento),
          la del inversor y la de la instalación, y quién responde por cada una.
        </li>
        <li>
          <strong>Los plazos y los pagos:</strong> cuánto demora la obra, cuánto el trámite y qué
          parte se paga recién cuando UTE habilita.
        </li>
        <li>
          <strong>Obras parecidas a la tuya</strong> que puedas ver, y qué mantenimiento necesita el
          equipo.
        </li>
      </ul>
      <h3 class="sol-subtitle">Lo que pide UTE para conectar los paneles a la red</h3>
      <ul class="sol-checklist">
        <li>La potencia del inversor no puede superar la potencia que tenés contratada.</li>
        <li>
          La energía que se estima generar en un año no puede superar tu consumo anual, así que
          sobredimensionar el sistema no sirve.
        </li>
        <li>
          Desde la resolución del Ministerio de Industria del 8 de abril de 2026, conectar
          generación o baterías en paralelo con la red también requiere el registro o la
          autorización de la Dirección Nacional de Energía.
        </li>
      </ul>
      <p>
        Fuente:
        <a :href="SOLAR_UTE_RULES" target="_blank" rel="noopener nofollow">portal de UTE</a>, leído
        el {{ reviewedLabel }}. Para saber cuánto consumís y qué tarifa tenés, mirá la guía de la
        <NuxtLink :to="localePath('/factura-de-ute-uruguay')">factura de UTE</NuxtLink>.
      </p>
    </section>

    <FaqSection :items="faqItems" heading="Preguntas frecuentes" :expanded="true" />

    <div class="sol-share">
      <ShareButtons
        text="Paneles solares en Uruguay: empresas que instalan, dónde trabajan y qué precios publican"
        variant="tonal"
        color="primary"
      />
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  SOLAR_COMPANIES,
  SOLAR_DEFAULT_STATE,
  SOLAR_KITS,
  SOLAR_RELATED_TOOLS,
  SOLAR_REVIEWED,
  SOLAR_SYSTEMS,
  SOLAR_UTE_LIST,
  SOLAR_UTE_RULES,
  type SolarState,
  solarBandReference,
  solarDepartmentsLabel,
  solarQueryFromState,
  solarResults,
  solarStateFromQuery,
} from '~/utils/solarDirectory'
import { SOLAR_EQ_PATH } from '~/utils/solarEquipment'
import { SOLAR_PATH, solarUsd, solarUsdRange } from '~/utils/solarFormat'

const localePath = useLocalePath()
const route = useRoute()
const canonicalUrl = `https://cambio-uruguay.com${SOLAR_PATH}`
const PAGE = 12

// El estado sale de la URL también en el servidor: un enlace compartido llega ya filtrado.
const state = reactive<SolarState>(solarStateFromQuery(route.query as Record<string, unknown>))
usePreciosQuerySync(() => solarQueryFromState(state))
const results = computed(() => solarResults(state))
const limit = ref(PAGE)
watch(
  () => solarQueryFromState(state),
  () => {
    limit.value = PAGE
  },
  { deep: true }
)
const visible = computed(() => results.value.companies.slice(0, limit.value))

// El cajón sólo existe en el celular: si la ventana crece con él abierto, la grilla ya está.
const { mdAndUp } = useDisplay()
const filtersOpen = ref(false)
watch(mdAndUp, wide => {
  if (wide) filtersOpen.value = false
})

function update(patch: Partial<SolarState>) {
  Object.assign(state, patch)
}
function clearFilters() {
  Object.assign(state, { ...SOLAR_DEFAULT_STATE, orden: state.orden })
}
/** Lo que cuenta la barra del celular: los filtros, no el orden. */
const filterCount = computed(
  () => Object.keys(solarQueryFromState(state)).filter(key => key !== 'orden').length
)
const resultsLabel = computed(
  () =>
    (results.value.companies.length === 1 ? 'resultado' : 'resultados') +
    (state.departamento ? ` para ${solarDepartmentsLabel(state.departamento)}` : '')
)
const ordenItems = computed(() => [
  state.departamento
    ? { title: 'Con base ahí primero', short: 'Más cerca', value: 'precios' }
    : { title: 'Con precio publicado primero', short: 'Con precio', value: 'precios' },
  { title: 'Por nombre', short: 'Por nombre', value: 'nombre' },
])

// Con los filtros puestos: un `#ancla` pelado volvería a la dirección sin ellos.
const taskLinks = computed(() => {
  const search = new URLSearchParams(solarQueryFromState(state)).toString()
  const here = `${localePath(SOLAR_PATH)}${search ? `?${search}` : ''}`
  return [
    { label: 'Precios', to: `${here}#precios` },
    { label: 'Qué preguntar', to: `${here}#como-elegir` },
    { label: 'Equipos en venta', to: localePath(SOLAR_EQ_PATH) },
    ...SOLAR_RELATED_TOOLS.map(tool => ({ label: tool.label, to: localePath(tool.to) })),
  ]
})

const reviewedLabel = new Intl.DateTimeFormat('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(`${SOLAR_REVIEWED}T12:00:00Z`))

const band = solarBandReference()!
const bandSystems = SOLAR_SYSTEMS.filter(system => system.band3to6)
const withoutPanelPower = bandSystems.filter(system => system.kwpBasis?.startsWith('kW ')).length
const otherSystems = SOLAR_SYSTEMS.filter(system => !system.band3to6)
const bandText = `Un sistema instalado de 3 a 6 kWp se publica entre ${solarUsd(band.min)} y ${solarUsd(band.max)} por kWp. Son sólo ${band.n} precios de ${band.sellers} vendedores, y en ${band.n - band.withVat} no queda claro si el IVA está incluido.`
const bandCaption = `Sistemas instalados de 3 a 6 kWp con precio publicado, leídos el ${reviewedLabel}.`

const faqItems: FaqItem[] = [
  {
    id: 'cuanto-cuesta',
    question: '¿Cuánto cuesta instalar paneles solares en una casa en Uruguay?',
    answer: `${bandText} Para otros tamaños no hay suficientes precios publicados: ${SOLAR_COMPANIES.filter(company => !company.publishesPrices).length} de las ${SOLAR_COMPANIES.length} empresas no publican ninguno y cotizan a pedido.`,
  },
  {
    id: 'habilitado',
    question: '¿Cómo sé si un instalador está habilitado por UTE?',
    answer:
      'Pedile el nombre de la firma o del técnico que va a firmar el trámite y buscalo en el registro de firmas y técnicos instaladores del portal de UTE. Tiene que ser categoría A o B. Buscar por la marca puede no dar resultado aunque esté todo en regla, porque la habilitación puede estar a nombre del técnico.',
  },
  {
    id: 'tipos',
    question: '¿Qué diferencia hay entre un sistema conectado a UTE, uno híbrido y uno sin red?',
    answer:
      'El conectado a UTE usa la energía de los paneles y toma de la red lo que falta; en general se apaga si se corta la luz. El híbrido suma baterías, que guardan energía para la noche o para un corte. El sistema sin red funciona solo, con baterías, y se usa donde no llega la línea eléctrica. El trámite ante UTE es para los que se conectan a la red.',
  },
  {
    id: 'financiar',
    question: '¿Se pueden financiar los paneles solares?',
    answer: `Sí. Al ${reviewedLabel}, Santander publica préstamos para paneles por hasta el 100 % del costo y hasta 84 meses, e Itaú publica tasa cero en dólares de 24 a 36 meses para personas. Varias empresas anuncian cuotas propias: usá el filtro «Anuncia financiación» y pedí el total financiado, no sólo la cuota.`,
  },
  {
    id: 'kit',
    question: '¿Conviene comprar un kit y hacerlo instalar aparte?',
    answer:
      'El kit parece más barato porque es sólo el equipo: faltan la mano de obra, a veces la estructura, y el trámite si se conecta a la red. Antes de comprarlo, preguntale a un técnico habilitado si acepta instalar y firmar un equipo que no vendió, y quién responde por la garantía.',
  },
  {
    id: 'aparecer',
    question: '¿Cómo sumo mi empresa al directorio?',
    answer:
      'Escribinos desde la página de contacto con la dirección de tu sitio. Publicamos lo que tu sitio dice (servicios, zona, precios, garantías), con el enlace y la fecha. Aparecer no se paga.',
    link: { label: 'Ir a contacto.', to: '/contacto' },
  },
]

// 60 con la marca: el tope del SERP (seoTitleBudget.test.ts).
const title = 'Paneles solares Uruguay: empresas y precios'
const description = `${SOLAR_COMPANIES.length} empresas que instalan o venden paneles solares: qué hacen, dónde trabajan y qué precios publican. De 3 a 6 kWp, ${solarUsdRange(band.min, band.max)} por kWp.`

defineOgImageComponent('Cambio', {
  title: 'Paneles solares en Uruguay',
  subtitle: 'Empresas que instalan, dónde trabajan y qué precios publican',
  tag: 'DIRECTORIO',
})

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

// El FAQPage lo emite FaqSection: no se repite acá.
useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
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
                item: 'https://cambio-uruguay.com/',
              },
              directoriosHubListItem(2),
              { '@type': 'ListItem', position: 3, name: 'Paneles solares', item: canonicalUrl },
            ],
          },
          {
            '@type': 'CollectionPage',
            name: title,
            url: canonicalUrl,
            inLanguage: 'es-UY',
            dateModified: SOLAR_REVIEWED,
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.sol-page) :where(p, h1, h2, h3, ul) {
    margin-top: 0;
  }
}
.sol-title {
  max-width: 28ch;
  margin-bottom: 12px;
}
.sol-lead {
  max-width: 72ch;
  margin-bottom: 8px;
  line-height: 1.55;
}
.sol-filters {
  display: none;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 16px;
  align-items: start;
  margin-top: 12px;
}
@media (min-width: 960px) {
  .sol-filters {
    display: grid;
  }
}
.sol-results-head {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  align-items: center;
  margin-block: 12px;
}
.sol-results-title {
  margin-bottom: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}
.sol-count {
  margin-bottom: 0;
  font-variant-numeric: tabular-nums;
}
.sol-list {
  margin-top: 16px;
}
.sol-hidden {
  margin-top: 16px;
  margin-bottom: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
}
.sol-block {
  margin-block: 40px;
  scroll-margin-top: 84px;
}
.sol-section-title {
  margin-bottom: 16px;
}
.sol-subtitle {
  margin-bottom: 8px;
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.4;
}
.sol-panels {
  display: grid;
  gap: 12px;
  margin-top: 16px;
}
.sol-prose p {
  max-width: 72ch;
  margin-bottom: 16px;
}
.sol-prose a {
  color: rgb(var(--v-theme-link));
}
.sol-checklist {
  display: grid;
  gap: 8px;
  max-width: 72ch;
  margin-bottom: 16px;
  padding-left: 24px;
}
.sol-share {
  margin-top: 40px;
}
</style>
