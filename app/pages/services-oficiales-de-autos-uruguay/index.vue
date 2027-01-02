<!--
THESIS: quien tiene que llevar el auto sabe la marca y dónde vive. Primero elige esas dos cosas y va a los talleres que
su marca nombra; después, las marcas con su logo, qué pasa con la garantía y dónde publican el precio del service.
OWN-WORLD: la grilla de marcas de los autos usados y las piezas de las páginas del sitio.
De dónde sale cada dato: docs/app/SERVICES_OFICIALES.md.
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Services oficiales', disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead title="Services oficiales de autos en Uruguay" align="start">
      <template v-if="hub">
        <strong>{{ hub.total }}</strong> talleres de
        <strong>{{ hub.brands.length }}</strong> marcas, con dirección y teléfono. Son los que cada
        marca nombra en su sitio de Uruguay.
      </template>
      <template v-else>Los talleres que cada marca nombra en su sitio de Uruguay.</template>
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
    </PageHead>

    <LoadError v-if="!hub" @retry="refresh()" />
    <template v-else>
      <form class="os-pick" @submit.prevent="go">
        <VAutocomplete
          v-model="brand"
          :items="brandItems"
          label="Marca de tu auto"
          placeholder="Volkswagen"
          persistent-placeholder
          density="comfortable"
          variant="outlined"
          hide-details
          auto-select-first
          data-testid="official-brand"
        />
        <VSelect
          v-model="department"
          :items="departmentItems"
          label="Departamento"
          density="comfortable"
          variant="outlined"
          hide-details
          data-testid="official-department"
        />
        <VBtn type="submit" color="primary" size="large" :disabled="!brand" class="os-pick__go">
          Ver talleres
        </VBtn>
      </form>

      <div class="cu-gap-above" @click="onSpaClick">
        <PageSection id="marcas" title="Por marca" free>
          <CarsBrandGrid :brands="tiles" :path-of="officialBrandPath" :in-sight="18" />
          <p v-if="hub.unlisted.length" class="cu-note cu-links mt-4">
            <template v-for="item in hub.unlisted" :key="item.name">
              <span translate="no">{{ item.name }}</span> no dice en su sitio cuáles son sus
              talleres.
              <a :href="item.url" target="_blank" rel="noopener nofollow">Pedile hora en su sitio</a
              >.
            </template>
          </p>
        </PageSection>

        <PageSection
          id="garantia"
          title="El service y la garantía"
          intro="Antes de elegir taller, mirá qué pide la garantía de tu auto."
        >
          <NormCard
            headline="La garantía tiene que decir por escrito qué condiciones pone"
            :quote="WARRANTY_QUOTE"
            article="Ley 17.250, artículo 23, literal D"
            :url="WARRANTY_LAW.url"
          >
            Si el manual de garantía pide hacer el service en un taller oficial, guardá la factura
            de cada uno. Si no lo dice, pedile a la marca la respuesta por escrito.
          </NormCard>
        </PageSection>

        <PageSection
          id="precios"
          title="Cuánto sale el service oficial"
          intro="Tres marcas publican su lista de precios por kilómetro."
        >
          <BulletList class="cu-links">
            <li v-for="list in OFFICIAL_PRICE_LISTS" :key="list.brand">
              <a :href="list.url" target="_blank" rel="noopener nofollow" translate="no">{{
                list.name
              }}</a>
            </li>
          </BulletList>
          <template #note>
            Son precios sugeridos por la marca. Confirmá el de tu auto cuando pidas hora.
          </template>
        </PageSection>

        <PageSection id="zonas" title="Otros talleres de tu zona">
          <template #intro>
            Si el auto ya no tiene garantía, podés ir a cualquier taller. En
            <NuxtLink :to="localePath(WORKSHOPS_PATH)">talleres mecánicos</NuxtLink> están con sus
            opiniones y en el mapa.
          </template>
          <LinkRows :items="departmentRows" :visible="8" more-label="Los demás departamentos" />
        </PageSection>

        <FaqSection :items="[...OFFICIAL_HUB_FAQ]" heading="Preguntas frecuentes" />
        <PageNextSteps :links="OFFICIAL_NEXT" class="cu-gap-above" />
        <PageSources
          class="cu-gap-above"
          :sources="[WARRANTY_LAW]"
          :verified-at="hub.readAt"
          note="Cada taller enlaza la página de la marca que lo nombra."
        />
      </div>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { VAutocomplete } from '~/pickers/VAutocomplete'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import {
  OFFICIAL_SERVICES_PATH,
  type OfficialHub,
  WORKSHOPS_PATH,
  officialBrandPath,
} from '~/utils/officialServices'
import {
  MOST_SEARCHED,
  OFFICIAL_HUB_FAQ,
  OFFICIAL_NEXT,
  OFFICIAL_PRICE_LISTS,
  WARRANTY_LAW,
  WARRANTY_QUOTE,
} from '~/utils/officialServicesContent'
import { createSpaLinkHandler } from '~/utils/spaLinks'

const localePath = useLocalePath()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const { data, refresh } = await useFetch<OfficialHub>('/api/services-oficiales', {
  key: 'services-oficiales',
})
const hub = computed(() => data.value ?? null)
usePageUnavailable(!hub.value, { keepStatus: true })

const workshops = (total: number) => `${total} ${total === 1 ? 'taller' : 'talleres'}`
const rank = (slug: string) => {
  const at = MOST_SEARCHED.indexOf(slug)
  return at < 0 ? MOST_SEARCHED.length : at
}
const tiles = computed(() =>
  [...(hub.value?.brands ?? [])]
    .sort((a, b) => rank(a.slug) - rank(b.slug) || b.total - a.total)
    .map(({ slug, name, total }) => ({ slug, name, note: workshops(total) }))
)

const brand = ref<string | null>(null)
const department = ref('')
const brandItems = computed(() =>
  (hub.value?.brands ?? []).map(({ slug, name }) => ({ title: name, value: slug }))
)
/** Con la marca elegida, sólo los departamentos donde tiene taller. */
const departmentItems = computed(() => {
  const own = hub.value?.brands.find(({ slug }) => slug === brand.value)
  return [
    { title: 'Todo el país', value: '' },
    ...(hub.value?.departments ?? [])
      .filter(({ value }) => !own || own.departments.includes(value))
      .map(({ label, value }) => ({ title: label, value })),
  ]
})
watch(departmentItems, items => {
  if (!items.some(({ value }) => value === department.value)) department.value = ''
})
function go() {
  if (!brand.value) return
  return navigateTo(
    localePath({
      path: officialBrandPath(brand.value),
      query: department.value ? { departamento: department.value } : {},
    })
  )
}
const departmentRows = computed(() =>
  (hub.value?.departments ?? []).map(({ value, label }) => {
    const path = `${WORKSHOPS_PATH}/${value}`
    return { to: path, href: path, label }
  })
)

const { canonicalUrl } = usePageSeo(() => ({
  path: OFFICIAL_SERVICES_PATH,
  title: 'Services oficiales de autos en Uruguay',
  description:
    'El service oficial de tu marca en Uruguay: los talleres que cada marca nombra en su sitio, por departamento, con dirección, teléfono y mapa.',
  crumb: 'Services oficiales',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website' as const,
  card: {
    title: 'Services oficiales de autos',
    subtitle: 'Los talleres de cada marca, por departamento',
    tag: 'AUTOS · DIRECTORIO',
  },
  graph: hub.value
    ? [
        {
          '@type': 'ItemList',
          name: 'Services oficiales de autos en Uruguay, por marca',
          itemListElement: tiles.value.map(({ slug, name }, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name,
            url: `https://cambio-uruguay.com${officialBrandPath(slug)}`,
          })),
        },
      ]
    : [],
}))
</script>

<style scoped>
.os-pick {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
@media (min-width: 600px) {
  .os-pick {
    grid-template-columns: repeat(2, minmax(0, 1fr)) auto;
  }
}
.os-pick__go {
  height: 48px;
}
</style>
