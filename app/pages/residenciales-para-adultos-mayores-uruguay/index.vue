<!--
THESIS: quien busca un residencial para su madre quiere saber cuáles están habilitados cerca, llamarlos
y no equivocarse en la visita. Primero la lista con sus filtros; después qué quiere decir cada estado,
qué mirar, qué firmar, cuánto sale y a quién reclamar.
OWN-WORLD: el sistema del sitio, con la forma de los directorios de negocios. El estado se dice con las
palabras de los ministerios, nunca con un color de «bueno» o «malo»: no visitamos ninguno.
De dónde sale cada dato: docs/app/RESIDENCIALES.md.
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Residenciales', disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead title="Residenciales para adultos mayores en Uruguay" align="start">
      <template v-if="editions">
        <strong>{{ summary.total }}</strong> residenciales, hogares de ancianos y casas de salud de
        todo el país. <strong>{{ summary.byStatus.habilitado }}</strong> están en la lista de
        habilitados del Ministerio de Salud Pública de
        <span>{{ residencialMonth(editions.licensed) }}</span
        >.
      </template>
      <template v-else>
        Residenciales, hogares de ancianos y casas de salud de todo el país, con lo que dicen de
        cada uno las listas oficiales.
      </template>
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      <template #after>
        <p class="cu-note cu-links">
          No visitamos ninguno, nadie paga por estar y aparecer acá no es una recomendación.
          <a href="#estados">Qué quiere decir cada estado</a>.
        </p>
        <DirectoryMostViewedLink page="residenciales" />
      </template>
    </PageHead>

    <ResidencialesDirectory :directory="directory" />

    <div class="cu-gap-above" @click="onSpaClick">
      <PageSection
        v-if="departments.length"
        id="departamentos"
        title="Residenciales por departamento"
        intro="Cuántos habilitados hay en cada uno, de todos los que nombran las listas."
      >
        <LinkRows :items="departments" :visible="8" more-label="Los demás departamentos" />
      </PageSection>

      <PageSection v-if="places.length" id="barrios" title="Por barrio y ciudad">
        <LinkRows :items="places" />
      </PageSection>

      <PageSection
        id="estados"
        title="Qué quiere decir cada estado"
        intro="Todo residencial necesita la habilitación del Ministerio de Salud Pública, que se consigue en tres etapas."
      >
        <ResidencialesStatusHelp :editions="editions" />
      </PageSection>

      <PageSection
        id="visita"
        title="Qué mirar cuando lo visitás"
        intro="Es lo que exige el decreto que regula los residenciales, y todo se puede preguntar o ver en una visita. Andá más de una vez, y una sin avisar."
      >
        <FactTable
          :headers="[
            { key: 'what', title: 'Qué mirar' },
            { key: 'rule', title: 'Qué exige la norma', prose: true },
            { key: 'article', title: 'Decreto 356/016' },
          ]"
          :items="RESIDENCIALES_CHECKS"
          caption="Qué exige el decreto en un residencial"
        />
      </PageSection>

      <PageSection
        id="contrato"
        title="Qué tiene que decir el contrato"
        intro="Se firma antes de entrar, con la persona mayor o su curador, y una copia queda para el residente."
      >
        <ul class="cu-list cu-prose">
          <li v-for="item in RESIDENCIALES_CONTRACT" :key="item">{{ item }}</li>
        </ul>
      </PageSection>

      <PageSection id="precio" title="Cuánto cuesta un residencial">
        <template #intro>
          No hay una lista oficial, y en los 124 sitios web de residenciales que revisamos no
          encontramos ninguna tarifa. Estas son las dos referencias que hay.
        </template>
        <ResidencialesPriceReference />
        <div class="cu-prose cu-links rs-text">
          <p>
            Están lejos una de la otra, y la guía no dice de dónde saca sus cifras.
            <a :href="RESIDENCIALES_AVISOS" target="_blank" rel="noopener">Los avisos</a> de Mercado
            Libre y Facebook Marketplace van de {{ formatUYU(RESIDENCIALES_PRICE_ADS.min, 0) }} a
            {{ formatUYU(RESIDENCIALES_PRICE_ADS.max, 0) }}, casi todos en Montevideo, y muchos no
            dicen el nombre de la casa ni si está habilitada. Pedilo y
            <a href="#lista">buscala en este directorio</a> antes de visitarla.
          </p>
          <p>
            La
            <a :href="RESIDENCIALES_PRECIOS" target="_blank" rel="noopener">Red de Residenciales</a
            >, un sitio comercial del rubro, dice que una habitación compartida arranca en
            {{ formatUYU(RESIDENCIALES_PRICE_GUIDE.from, 0) }} y que por debajo de
            {{ formatUYU(RESIDENCIALES_PRICE_GUIDE.doubt, 0) }} conviene desconfiar. Una habitación
            individual, un baño propio o más dependencia lo suben.
          </p>
          <p>
            Pedí el precio por escrito y preguntá qué queda afuera: pañales, medicamentos,
            acompañante, emergencia móvil, lavado de ropa, peluquería. Preguntá también cada cuánto
            ajusta y con qué índice.
          </p>
          <p>
            Para jubilados y pensionistas por sobrevivencia de ingresos bajos y sin vivienda propia,
            el BPS tiene el
            <a :href="RESIDENCIALES_CUPO_CAMA" target="_blank" rel="noopener">cupo cama</a>, que
            ayuda a pagar el residencial cuando una evaluación del organismo dice que la persona no
            puede vivir sola. Quién puede pedirlo está en
            <NuxtLink :to="localePath('/guias/viviendas-para-jubilados-bps-uruguay')"
              >viviendas para jubilados del BPS</NuxtLink
            >.
          </p>
        </div>
      </PageSection>

      <PageSection id="denuncias" title="Dónde denunciar un problema">
        <div class="cu-prose cu-links rs-text">
          <p>
            <strong>Maltrato o abuso.</strong> El servicio del MIDES para personas mayores atiende a
            la persona, a un familiar o a cualquiera que lo vea, gratis y en reserva. Cubre
            Montevideo y el área metropolitana, de lunes a viernes de 9 a 15:
            <a href="tel:+59824000302">2400 0302</a>, <a href="tel:+59898846943">098 846 943</a> o
            <a href="mailto:servicioinmayores@mides.gub.uy">servicioinmayores@mides.gub.uy</a>.
          </p>
          <p>
            <strong>Higiene, medicación, personal o falta de habilitación.</strong> El Ministerio de
            Salud Pública tiene un área para estos establecimientos: <a href="tel:1934">1934</a>,
            internos 1133, 1150 y 1081, o
            <a href="mailto:elepem2020@msp.gub.uy">elepem2020@msp.gub.uy</a>. En el interior, la
            dirección departamental de salud.
          </p>
          <p>
            No encontramos un formulario de denuncia para residenciales en ninguno de los dos
            ministerios. Escribí por correo, con fecha y lo que viste, para que quede constancia. Si
            alguien corre peligro ahora, llamá al <a href="tel:911">911</a>.
          </p>
        </div>
      </PageSection>

      <FaqSection :items="RESIDENCIALES_FAQ" heading="Preguntas frecuentes" expanded />

      <div class="rs-end">
        <PageNextSteps :links="RESIDENCIALES_NEXT" />
        <PageSources :sources="RESIDENCIALES_SOURCES" :verified-at="RESIDENCIALES_VERIFIED">
          <template v-if="readAt">
            La lista de residenciales se relee cada semana; la última vez,
            <span>{{ readAt }}</span
            >.
          </template>
        </PageSources>
      </div>
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { formatIsoDay, formatUYU } from '~/utils/format'
import {
  RESIDENCIAL_ZONES,
  RESIDENCIALES_PATH,
  residencialGroupRows,
  residencialMonth,
  residencialZonePath,
} from '~/utils/residenciales'
import {
  RESIDENCIALES_CHECKS,
  RESIDENCIALES_CONTRACT,
  RESIDENCIALES_CUPO_CAMA,
  RESIDENCIALES_FAQ,
  RESIDENCIALES_NEXT,
  RESIDENCIALES_AVISOS,
  RESIDENCIALES_PRECIOS,
  RESIDENCIALES_PRICE_ADS,
  RESIDENCIALES_PRICE_GUIDE,
  RESIDENCIALES_SOURCES,
  RESIDENCIALES_VERIFIED,
} from '~/utils/residencialesContent'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { createSpaLinkHandler } from '~/utils/spaLinks'

const localePath = useLocalePath()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const { locale } = useI18n()
const directory = useResidencialesDirectory(null)
await directory.ready
// Sin la lista, lo demás de la página (la visita, el contrato, las denuncias) sirve igual.
usePageUnavailable(directory.payload.value.unavailable, { keepStatus: true })

const summary = computed(() => directory.payload.value.summary)
const editions = computed(() => directory.payload.value.editions)
const readAt = computed(() => {
  const day = directory.payload.value.readAt
  return day ? formatIsoDay(day.slice(0, 10), locale.value) : ''
})
// Las páginas de zona existen sólo en español.
const zonePages = computed(() => locale.value === 'es')
const departments = computed(() =>
  residencialGroupRows(summary.value.groups, null, { localePath, zonePages: zonePages.value })
)
const places = computed(() =>
  zonePages.value
    ? RESIDENCIAL_ZONES.filter(zone => zone.kind === 'lugar').map(zone => ({
        to: residencialZonePath(zone),
        href: residencialZonePath(zone),
        label: `Residenciales en ${zone.name}`,
      }))
    : []
)

const { canonicalUrl } = usePageSeo(() => ({
  path: RESIDENCIALES_PATH,
  title: 'Residenciales de ancianos habilitados',
  description:
    'Residenciales y hogares de ancianos de Uruguay por departamento y barrio: cuáles están habilitados por el MSP, teléfono, plazas y qué mirar antes de elegir.',
  crumb: 'Residenciales',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: {
    title: 'Residenciales para adultos mayores',
    subtitle: 'Cuáles están habilitados, por departamento y barrio',
    tag: 'DIRECTORIO',
  },
  robots: directory.isView.value ? 'noindex, follow' : ROBOTS_INDEXABLE,
  graph: [residencialCollection()],
}))
/** Sin las fichas: son los datos de los ministerios, y los nombres solos no dicen nada. */
function residencialCollection() {
  return {
    '@type': 'CollectionPage',
    name: 'Residenciales para adultos mayores en Uruguay',
    url: `https://cambio-uruguay.com${RESIDENCIALES_PATH}`,
    inLanguage: 'es-UY',
    ...(directory.payload.value.readAt ? { dateModified: directory.payload.value.readAt } : {}),
  }
}
</script>

<style scoped>
.rs-text p {
  margin: 0 0 var(--cu-space-3);
}
.rs-end {
  display: grid;
  gap: var(--cu-space-6);
  margin-top: var(--cu-space-6);
}
</style>
