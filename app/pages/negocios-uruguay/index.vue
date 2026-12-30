<!--
THESIS: quien busca un negocio cerca (un dentista, una ferretería, un cerrajero a la noche) quiere ir a su
rubro y filtrar por lugar y por lo que hace. Esta página es la puerta: un rubro por tarjeta, con cuántos hay.
OWN-WORLD: el sistema del sitio, con las tarjetas de un índice. No dice cuál negocio es mejor.
De dónde sale cada dato: docs/superpowers/specs/2026-12-27-directorio-negocios-design.md.
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Negocios', disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead title="Negocios de Uruguay por rubro" align="start">
      <template v-if="total">
        <strong>{{ total.toLocaleString('es-UY') }}</strong> negocios de todo el país, en lista y en
        mapa. Elegí un rubro y filtrá por barrio, por horario o por lo que ofrecen.
      </template>
      <template v-else>
        Elegí un rubro y filtrá por barrio, por horario o por lo que ofrecen, en lista o en mapa.
      </template>
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      <template #after>
        <p class="cu-note">
          Los datos son de Google Maps y del sitio web de cada negocio. No visitamos ninguno, nadie
          paga por estar y aparecer acá no es una recomendación.
        </p>
        <p>
          ¿Pensás poner uno? Mirá
          <NuxtLink :to="localePath(NICHES_PATH)" class="cu-link">dónde falta cada rubro</NuxtLink>.
        </p>
      </template>
    </PageHead>

    <VAlert v-if="hub?.unavailable !== false" type="warning" variant="tonal" class="mb-4">
      No pudimos leer cuántos hay en este momento. Las listas pueden funcionar igual.
    </VAlert>
    <!-- Las páginas de cada rubro existen sólo en español: ruta cruda, sin localePath. -->
    <ul class="ng-hub cu-list-reset" data-testid="negocios-rubros">
      <li v-for="{ rubro, count, departments, ready } in cards" :key="rubro.key">
        <SurfaceCard stretch padding="compact">
          <h2 class="ng-hub__title cu-block-title">
            <VIcon color="primary" aria-hidden="true">{{ rubro.icon }}</VIcon>
            <NuxtLink v-if="ready" :to="negociosRubroPath(rubro)">{{ rubro.title }}</NuxtLink>
            <span v-else>{{ rubro.title }}</span>
          </h2>
          <p>{{ rubro.summary }}</p>
          <p v-if="count" class="text-medium-emphasis">
            <strong>{{ count.toLocaleString('es-UY') }}</strong> en
            <span v-if="departments === 1">un departamento</span>
            <span v-else>{{ departments }} departamentos</span>
          </p>
          <p v-else-if="!ready" class="text-medium-emphasis">Estamos armando esta lista.</p>
        </SurfaceCard>
      </li>
    </ul>

    <div class="cu-gap-above" @click="onSpaClick">
      <PageSection
        id="como-se-arma"
        title="Cómo se arman las listas"
        intro="Cada dato dice de dónde sale. Lo que no encontramos escrito, no lo ponemos."
      >
        <BulletList>
          <li>
            <strong>Qué negocios entran.</strong> Los que Google Maps muestra en Uruguay para cada
            rubro, con su dirección, su puntaje y cuántas opiniones tienen.
          </li>
          <li>
            <strong>Qué ofrece cada uno.</strong> Lo que dice su nombre o su sitio web. En la página
            de cada negocio está la frase.
          </li>
          <li>
            <strong>Los precios.</strong> Sólo los que el negocio publica en su sitio, con la frase
            y el día en que la leímos.
          </li>
          <li>
            <strong>El teléfono, el horario y las opiniones.</strong> Se los pedimos a Google Maps
            cuando tocás el botón. Guardamos sólo si abre de noche o el fin de semana y la cuenta de
            qué dicen las opiniones.
          </li>
          <li>
            <strong>Qué falta.</strong> Los negocios que no están en Google Maps, y lo que hacen los
            que no tienen sitio web o no lo dicen.
          </li>
        </BulletList>
      </PageSection>
      <FaqSection :items="NEGOCIOS_HUB_FAQ" heading="Preguntas frecuentes" />
      <div class="ng-end">
        <PageNextSteps :links="NEGOCIOS_NEXT" />
        <PageSources :sources="NEGOCIOS_SOURCES" />
      </div>
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { NICHES_PATH } from '~/utils/negocioNichos'
import { NEGOCIOS_PATH, type NegociosHub, negociosRubroPath } from '~/utils/negocios'
import { NEGOCIOS_HUB_FAQ, NEGOCIOS_NEXT, NEGOCIOS_SOURCES } from '~/utils/negociosContent'
import { NEGOCIO_RUBROS } from '~/utils/negociosRubros'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { createSpaLinkHandler } from '~/utils/spaLinks'

const localePath = useLocalePath()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const { data: hub } = await useFetch<NegociosHub>('/api/negocios', { key: 'negocios-hub' })
usePageUnavailable(hub.value?.unavailable !== false, { keepStatus: true })

const cards = computed(() =>
  NEGOCIO_RUBROS.map(rubro => {
    const found = hub.value?.rubros.find(item => item.key === rubro.key)
    return {
      rubro,
      count: found?.total ?? 0,
      departments: found?.departments ?? 0,
      // Si no se pudo leer nada no se sabe cuál falta: se enlazan todos.
      ready: hub.value?.unavailable !== false || Boolean(found?.total),
    }
  })
)
const total = computed(() => cards.value.reduce((sum, card) => sum + card.count, 0))

const { canonicalUrl } = usePageSeo(() => ({
  path: NEGOCIOS_PATH,
  title: 'Negocios de Uruguay por rubro y barrio',
  description:
    'Dentistas, farmacias, ferreterías, veterinarias, gimnasios, peluquerías y otros rubros de Uruguay, en lista y en mapa, con lo que ofrece cada uno.',
  crumb: 'Negocios',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: {
    title: 'Negocios de Uruguay por rubro',
    subtitle: 'En lista y en mapa, con lo que ofrece cada uno',
    tag: 'DIRECTORIO',
  },
  robots: ROBOTS_INDEXABLE,
  graph: [
    {
      '@type': 'CollectionPage',
      name: 'Negocios de Uruguay por rubro',
      url: `https://cambio-uruguay.com${NEGOCIOS_PATH}`,
      inLanguage: 'es-UY',
    },
  ],
}))
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.ng-hub) :where(p, h2) {
    margin: 0;
  }
}
.ng-hub {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: var(--cu-space-3);
}
.ng-hub > li {
  min-width: 0;
}
.ng-hub :deep(.surface-card) {
  gap: var(--cu-space-2);
}
.ng-hub__title {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 44px;
}
.ng-hub__title a {
  color: rgb(var(--v-theme-link));
}
.ng-end {
  display: grid;
  gap: var(--cu-space-6);
  margin-top: var(--cu-space-6);
}
</style>
