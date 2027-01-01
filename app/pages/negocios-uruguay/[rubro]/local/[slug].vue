<!--
THESIS: la página de UN negocio, para decidir si vale la pena llamarlo o ir: dónde queda, qué dice que hace,
qué precios publica y qué opinan en Google. Lo que dice su sitio va entre comillas, porque nadie de acá lo
comprobó; lo que no sabemos se calla.
OWN-WORLD: la forma de las fichas del sitio (mapa a un lado, datos al otro).
De dónde sale cada dato: docs/superpowers/specs/2026-12-27-directorio-negocios-design.md.
-->
<template>
  <VContainer>
    <ListingSequenceNav
      v-if="sequence.neighbors.value"
      :neighbors="sequence.neighbors.value"
      :to="sequenceTo"
      noun="negocio"
      @step="direction => sequence.trackStep(direction, 'bar')"
    />
    <ListingTopbar :breadcrumbs="breadcrumbs">
      <ShareButtons v-if="entry" compact variant="tonal" color="link" :url="canonicalUrl" />
    </ListingTopbar>

    <template v-if="!data || !entry">
      <h1 class="cu-section-title mb-3">
        {{ missing ? 'Este negocio no está en la lista' : 'No pudimos cargar la ficha' }}
      </h1>
      <p class="mb-4">
        {{
          missing
            ? 'Puede haber cerrado o tener otro nombre. Buscalo por nombre o por calle en la lista.'
            : 'Probá de nuevo en unos minutos.'
        }}
      </p>
      <VBtn color="primary" :to="negociosRubroPath(rubro)">Ir a la lista</VBtn>
    </template>

    <template v-else>
      <div class="ng-home__top">
        <div class="ng-home__facts">
          <h1 class="cu-section-title cu-listing-title" translate="no">{{ entry.name }}</h1>
          <p class="text-medium-emphasis">
            <span>{{ kind }}</span> · <span translate="no">{{ negocioPlace(entry) }}</span>
          </p>
          <VAlert v-if="entry.closedForNow" type="warning" variant="tonal" density="compact">
            Google Maps lo marca como cerrado por ahora.
          </VAlert>
          <VTable density="compact" class="ng-home__table cu-links">
            <tbody>
              <tr>
                <th scope="row">Dirección</th>
                <td>
                  <span v-if="entry.address" translate="no">{{ entry.address }}</span>
                  <template v-else>Google Maps no dice la calle</template>
                </td>
              </tr>
              <tr v-if="entry.official">
                <th scope="row">Service oficial de</th>
                <td>
                  <span
                    v-for="brand in entry.official"
                    :key="brand.brand"
                    class="ng-home__line"
                  >
                    <NuxtLink :to="localePath(officialBrandPath(brand.brand))" translate="no">{{
                      brand.name
                    }}</NuxtLink
                    ><template v-if="brand.work === 'chapa'"> (sólo chapa y pintura)</template>
                  </span>
                </td>
              </tr>
              <tr v-if="entry.rating">
                <th scope="row">Opiniones</th>
                <td>
                  <a href="#opiniones"
                    ><DirectoryGoogleRating
                      mark
                      :google="{ rating: entry.rating, count: entry.reviews }"
                  /></a>
                </td>
              </tr>
              <tr v-if="opens.length">
                <th scope="row">Abre</th>
                <td>
                  <span v-for="key in opens" :key="key" class="ng-home__line">{{
                    NEGOCIO_OPENINGS[key]
                  }}</span>
                </td>
              </tr>
              <tr v-if="entry.whatsapp">
                <th scope="row">WhatsApp</th>
                <td>Tiene: tocá «Contactar» para escribirle</td>
              </tr>
              <tr v-if="entry.website">
                <th scope="row">Sitio web</th>
                <td>
                  <a :href="entry.website" target="_blank" rel="noopener nofollow" translate="no">{{
                    negocioHost(entry.website)
                  }}</a>
                </td>
              </tr>
              <tr v-if="networks.length">
                <th scope="row">Redes</th>
                <td>
                  <span v-for="network in networks" :key="network.name" class="ng-home__line">
                    <a :href="network.url" target="_blank" rel="noopener nofollow" translate="no">{{
                      network.name
                    }}</a>
                  </span>
                </td>
              </tr>
            </tbody>
          </VTable>
          <div class="ng-home__actions">
            <NegociosContactButton v-if="own" :rubro="rubro" :entry="own" size="large" />
            <VBtn
              variant="outlined"
              size="large"
              prepend-icon="mdi-directions"
              :href="negocioMapsUrl(entry)"
              target="_blank"
              rel="noopener nofollow"
              >Cómo llegar</VBtn
            >
          </div>
        </div>
        <DirectoryPlaceMap :points="points" :selected="entry.slug" @open="openNear" />
      </div>

      <p class="cu-note cu-gap-above">
        No lo visitamos, no paga por estar y aparecer acá no es una recomendación.
      </p>

      <div class="cu-gap-above cu-links">
        <PageSection v-if="entry.prices.length" id="precios" title="Qué precios publica">
          <template #intro>
            <template v-if="onInstagram">Los publica en Instagram</template
            ><template v-else>Están en su sitio web</template
            ><template v-if="siteDay"
              >, leído el <span>{{ siteDay }}</span></template
            >. Pueden haber cambiado o no incluir todo: confirmalos antes de ir.
          </template>
          <FactTable
            :headers="[
              { key: 'label', title: 'Servicio' },
              { key: 'amount', title: 'Precio' },
              ...(data.ranges.some(Boolean)
                ? [{ key: 'range', title: 'Lo que publican todos' }]
                : []),
              { key: 'quote', title: 'Dónde lo dice', prose: true },
            ]"
            :items="prices"
            caption="Precios que publica este negocio"
          >
            <template #item.amount="{ item }">
              <span v-if="item.kind === 'desde'">desde </span>
              <strong>{{ negocioAmount(item) }}</strong>
              <span v-if="NEGOCIO_PRICE_KINDS[item.kind]">
                {{ NEGOCIO_PRICE_KINDS[item.kind] }}</span
              >
            </template>
            <template #item.range="{ item }">
              <template v-if="item.range">
                de <strong>{{ negocioAmount({ ...item, amount: item.range.low }) }}</strong> a
                <strong>{{ negocioAmount({ ...item, amount: item.range.high }) }}</strong>
                <span class="ng-home__label text-medium-emphasis"
                  >en {{ item.range.total }} {{ negocioPlural(rubro) }}</span
                >
              </template>
              <template v-else>Sin comparación</template>
            </template>
            <template #item.quote="{ item }">
              <template v-if="item.seenAt">
                <span v-if="item.quote" class="ng-home__label">{{ item.quote }}</span>
                <span class="ng-home__label"
                  >Lo vimos el <span>{{ formatIsoDay(item.seenAt, 'es') }}</span></span
                >
              </template>
              <span v-else>«{{ item.quote }}»</span>
              <a
                :href="item.url"
                target="_blank"
                rel="noopener nofollow"
                :aria-label="`Ver la página de ${item.label}`"
                class="ng-home__source"
                >Ver la página</a
              >
            </template>
          </FactTable>
        </PageSection>

        <PageSection v-if="services.length" id="servicios" title="Qué ofrece">
          <template #intro>
            Lo que dice de sí mismo<template v-if="siteDay"
              >. Su sitio web lo leímos el <span>{{ siteDay }}</span></template
            >. No lo comprobamos: preguntalo al llamar.
          </template>
          <FactTable
            :headers="[
              { key: 'labels', title: 'Servicio' },
              { key: 'quote', title: 'Dónde lo dice', prose: true },
            ]"
            :items="services"
            caption="Servicios que dice tener este negocio"
          >
            <template #item.labels="{ item }">
              <span v-for="label in item.labels" :key="label" class="ng-home__label">{{
                label
              }}</span>
            </template>
            <template #item.quote="{ item }">
              <span v-if="item.quote">En su sitio: «{{ item.quote }}»</span>
              <span v-else>En su nombre</span>
            </template>
          </FactTable>
        </PageSection>

        <PageSection v-if="topics.length" id="de-que-hablan" title="De qué hablan sus opiniones">
          <template #intro>
            Una IA leyó las <strong>{{ entry.opinions!.read }}</strong> opiniones escritas que
            Google Maps muestra primero, el <span>{{ opinionsDay }}</span
            >. Contamos cuántas hablan bien y cuántas mal de cada tema. No son todas: tiene
            <strong>{{ entry.reviews.toLocaleString('es-UY') }}</strong
            >.
          </template>
          <FactTable
            :headers="[
              { key: 'topic', title: 'Tema' },
              { key: 'good', title: 'Hablan bien' },
              { key: 'bad', title: 'Hablan mal' },
            ]"
            :items="topics"
            caption="De qué hablan las opiniones de este negocio"
          />
        </PageSection>

        <PageSection v-if="entry.rating" id="opiniones" title="Opiniones en Google Maps">
          <DirectoryGoogleLive
            :endpoint="`/api/negocios/${rubro.key}/google/${entry.slug}`"
            :name="entry.name"
            noun="negocio"
            :maps-url="negocioMapsUrl(entry)"
            :rating="entry.rating"
            :count="entry.reviews"
            :day="entry.seenAt.slice(0, 10)"
            testid="negocio-google"
          />
        </PageSection>

        <PageSection
          v-if="data.nearby.length"
          id="cerca"
          :title="`${rubro.feminine ? 'Otras' : 'Otros'} ${negocioPlural(rubro)} cerca`"
          intro="En línea recta, de más cerca a más lejos."
        >
          <ul class="cu-listing-grid cu-listing-grid--homes cu-list-reset">
            <li v-for="near in data.nearby" :key="near.entry.id">
              <NegociosCard :rubro="rubro" :entry="near.entry" :km="near.km" />
            </li>
          </ul>
        </PageSection>

        <PageSection id="corregir" title="¿Es tu negocio?">
          <p>
            Si hay algo mal o no querés aparecer, escribinos desde
            <NuxtLink :to="localePath('/contacto')">la página de contacto</NuxtLink>: lo corregimos
            o lo sacamos, sin costo. El nombre, la dirección y las opiniones se cambian en tu ficha
            de Google.
          </p>
        </PageSection>

        <PageSources :sources="sources" :verified-at="entry.seenAt.slice(0, 10)" />
      </div>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import {
  NEGOCIOS_PATH,
  NEGOCIO_OPENINGS,
  NEGOCIO_PRICE_KINDS,
  type NegocioFicha,
  negocioAmount,
  negocioBusinessNode,
  negocioDescription,
  negocioHost,
  negocioIndexable,
  negocioMapsUrl,
  negocioPath,
  negocioPin,
  negocioPlace,
  negocioServiceQuotes,
  negocioTitle,
  negocioZoneLabel,
  negocioZoneOf,
  negociosFeed,
  negociosRubroPath,
  negociosZonePath,
} from '~/utils/negocios'
import { OPINION_TOPICS } from '~/utils/negocioQuality'
import { NEGOCIOS_SOURCES } from '~/utils/negociosContent'
import { negocioPlural, negocioRubro } from '~/utils/negociosRubros'
import { officialBrandPath } from '~/utils/officialServices'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { siteId } from '~/utils/siteId'

// Sólo en español, como las zonas.
defineI18nRoute({ locales: ['es'] })
definePageMeta({
  validate: route => /^[a-z0-9-]{2,120}$/.test(String(route.params.slug ?? '')),
})
const localePath = useLocalePath()
const { params } = useRoute()
const found = negocioRubro(params.rubro)
if (!found) throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
const rubro = found
const slug = String(params.slug)
const { data, error } = await useFetch<NegocioFicha>(`/api/negocios/${rubro.key}/ficha/${slug}`, {
  key: `negocio-${rubro.key}-${slug}`,
})
const missing = computed(() => error.value?.statusCode === 404)
if (missing.value && import.meta.server) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
} else usePageUnavailable(!data.value)

const entry = computed(() => data.value?.entry ?? null)
/** La búsqueda de la que vino: anterior, siguiente y volver. */
const sequenceTo = (other: string) => localePath(negocioPath(rubro, other))
const sequence = useListingNeighbors({
  feeds: [negociosFeed(rubro)],
  key: () => slug,
  to: sequenceTo,
})
const kind = `${rubro.singular[0]!.toUpperCase()}${rubro.singular.slice(1)}`
const siteDay = computed(() => {
  const day = entry.value?.siteReadAt
  return day ? formatIsoDay(day.slice(0, 10), 'es') : ''
})
const opinionsDay = computed(() => {
  const day = entry.value?.opinions?.readAt
  return day ? formatIsoDay(day.slice(0, 10), 'es') : ''
})
const topics = computed(() =>
  (entry.value?.opinions?.topics ?? []).flatMap(({ key, good, bad }) => {
    const topic = OPINION_TOPICS[key]
    return topic ? [{ topic: topic.label, good, bad }] : []
  })
)
const prices = computed(() =>
  (entry.value?.prices ?? []).map((price, index) => ({
    ...price,
    range: data.value!.ranges[index],
  }))
)
const onInstagram = computed(() =>
  prices.value.every(({ url }) => siteId(url).startsWith('instagram.com/'))
)
const own = computed(() => data.value?.card ?? null)
const opens = computed(() => own.value?.opens ?? [])
const services = computed(() => negocioServiceQuotes(rubro, entry.value?.services ?? []))
const networks = computed(() =>
  [
    { name: 'Instagram', url: entry.value?.instagram },
    { name: 'Facebook', url: entry.value?.facebook },
  ].flatMap(({ name, url }) => (url ? [{ name, url }] : []))
)
/** El negocio y los más cercanos, en el mapa: tocar otro abre su página. */
const points = computed(() =>
  [own.value, ...(data.value?.nearby ?? []).map(near => near.entry)].flatMap(card =>
    card ? [negocioPin(rubro)(card)] : []
  )
)
const openNear = (id: string) => void navigateTo(negocioPath(rubro, id))
const sources = computed(() => [
  ...NEGOCIOS_SOURCES,
  ...(entry.value?.official ?? []).map(({ name, url, seenAt }) => ({
    label: `Services oficiales de ${name}, leído el ${formatIsoDay(seenAt, 'es')}`,
    url,
    publisher: name,
  })),
  ...(entry.value?.website && entry.value.siteReadAt
    ? [{ label: 'Su sitio web', url: entry.value.website, publisher: entry.value.name }]
    : []),
])

const trail = computed(() => {
  const zone = entry.value && negocioZoneOf(entry.value)
  return [
    { label: 'Negocios', path: NEGOCIOS_PATH },
    { label: rubro.title, path: negociosRubroPath(rubro) },
    ...(zone ? [{ label: negocioZoneLabel(zone), path: negociosZonePath(rubro, zone) }] : []),
  ]
})
const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  ...trail.value.map(({ label, path }) => ({ title: label, to: path })),
  { title: entry.value?.name ?? 'Ficha' },
])

const { canonicalUrl } = usePageSeo(() => {
  const place = entry.value
  const title = place ? negocioTitle(place) : rubro.title
  return {
    path: negocioPath(rubro, slug),
    title,
    description: place
      ? negocioDescription(rubro, place)
      : 'Ficha de un negocio de Uruguay: dirección, teléfono, opiniones y qué ofrece.',
    crumb: place?.name ?? title,
    parents: trail.value,
    type: 'website',
    card: {
      title,
      subtitle: place ? negocioPlace(place) : undefined,
      tag: rubro.title.toUpperCase(),
    },
    robots: place && negocioIndexable(place) ? ROBOTS_INDEXABLE : 'noindex, follow',
    graph: place ? [negocioBusinessNode(rubro, place)] : [],
  }
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.ng-home__facts) :where(p, h1) {
    margin: 0;
  }
}
.ng-home__top {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
.ng-home__facts {
  display: grid;
  gap: var(--cu-space-2);
  align-content: start;
  justify-items: start;
}
.ng-home__table {
  width: 100%;
  margin-block: var(--cu-space-2);
}
.ng-home__table th {
  width: 1%;
  white-space: nowrap;
}
.ng-home__table a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  overflow-wrap: anywhere;
}
.ng-home__line {
  display: inline-block;
  margin-right: 16px;
}
.ng-home__label {
  display: block;
  font-weight: 600;
}
.ng-home__source {
  display: flex;
  min-height: 44px;
  align-items: center;
}
.ng-home__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-3);
}
@media (min-width: 960px) {
  .ng-home__top {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
