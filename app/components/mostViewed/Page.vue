<!--
  Lo más visto de un directorio (utils/mostViewed.ts): el ranking de 7, 30 o 90 días, qué marcas,
  barrios y precios se miran más de lo que se ofrecen, las visitas por día y cómo se cuentan.
  Cada página del registro es una línea: `<MostViewedPage directory="autos" />`. docs/app/MAS_VISTOS.md.
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: page.crumb, to: localePath(page.live) },
        { title: crumb, disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead :title="page.title" align="start">
      {{ page.lead }}
      <template #share><ShareButtons corner :text="page.title" /></template>
      <template #after>
        <div class="cu-actions">
          <VBtn
            :to="localePath(page.live)"
            variant="outlined"
            size="small"
            :prepend-icon="page.icon"
            >{{ page.liveLabel }}</VBtn
          >
          <VBtn
            :to="localePath(MOST_VIEWED_PATH)"
            variant="text"
            size="small"
            prepend-icon="mdi-eye-outline"
            >Otros rubros</VBtn
          >
          <VBtn
            v-if="sold"
            :to="localePath(sold.path)"
            variant="text"
            size="small"
            prepend-icon="mdi-tag-check-outline"
          >
            {{ sold.rubro === 'alquileres' ? 'Lo que ya se alquiló' : 'Lo que ya se vendió' }}
          </VBtn>
        </div>
      </template>
    </PageHead>

    <LoadError v-if="!data || data.status === 'unavailable'" class="my-6" @retry="refresh()" />
    <VAlert
      v-else-if="data.status === 'preparing' || !period"
      type="info"
      variant="tonal"
      class="my-6"
      data-testid="most-viewed-preparing"
    >
      Estamos juntando las primeras visitas. En unas horas vas a ver el ranking acá.
    </VAlert>
    <template v-else>
      <VBtnToggle
        v-model="days"
        mandatory
        color="primary"
        class="cu-btn-grid mv-page__periods mb-4"
        aria-label="Período"
        data-testid="most-viewed-periods"
      >
        <VBtn v-for="value in VIEW_PERIODS" :key="value" :value="value">{{ value }} días</VBtn>
      </VBtnToggle>
      <StatRow :stats="stats" class="cu-gap-below" />

      <PageSection id="ranking" :title="crumb" free>
        <template #intro>
          <span>El orden es por visitas en este sitio, desde Uruguay.</span>
          {{ ' ' }}
          <span v-if="sold">Lo que ya no se ofrece sigue en su puesto, marcado.</span>
          <span v-else>Sólo lo que sigue publicado hoy.</span>
        </template>
        <template v-if="period.top.length">
          <MostViewedList :page="page" :items="ranking" data-testid="most-viewed-ranking" />
          <VBtn
            v-if="ranked.length > ranking.length"
            variant="outlined"
            class="mt-4"
            data-testid="most-viewed-more"
            @click="all = true"
          >
            Ver los {{ ranked.length }}
          </VBtn>
        </template>
        <p v-else class="cu-note">
          Nadie miró {{ page.many }} de este rubro en este período. Probá con uno más largo.
        </p>
      </PageSection>

      <PageSection
        v-if="period.segments.length"
        id="que-se-mira-mas"
        title="Qué se mira más"
        intro="La barra azul es la parte de las visitas; la gris, la parte de lo que se ofrece. Cuando la azul es más larga hay más interés que oferta."
        free
      >
        <div class="mv-page__segments">
          <MostViewedSegment
            v-for="segment in period.segments"
            :key="segment.dim"
            :title="segment.title"
            :rows="segment.rows"
            :live="page.live"
            :many="page.many"
          />
        </div>
      </PageSection>

      <PageSection
        v-if="daily.length > 1"
        id="por-dia"
        title="Visitas por día"
        intro="Tocá una barra para ver las visitas de ese día."
        free
      >
        <MostViewedBars :days="daily" class="mv-page__daily" />
      </PageSection>
    </template>

    <PageSection id="para-que-sirve" title="Para qué te sirve">
      <BulletList>
        <li>
          <b>Si buscás:</b> lo que mira mucha gente suele recibir más consultas. Si te interesa,
          contactá pronto; si no hay apuro, mirá lo que se ofrece mucho y se mira poco.
        </li>
        <li>
          <b>Si publicás:</b> cada ficha muestra sus propias visitas de la semana y del mes en
          «Cuánto se mira». Compará las tuyas con las del ranking antes de cambiar el precio o las
          fotos.
        </li>
        <li>Muchas visitas no quieren decir que algo sea bueno, barato ni confiable.</li>
      </BulletList>
    </PageSection>
    <PageSection id="como-se-cuenta" title="Cómo se cuenta">
      <MostViewedMethod :own-since="data?.ownSince ?? null" :sold="Boolean(sold)" />
    </PageSection>
    <PageSection id="otros-rubros" title="Lo más visto en otros rubros">
      <LinkRows :items="others" :visible="6" more-label="Los demás rubros" @click="onSpaClick" />
    </PageSection>
  </VContainer>
</template>

<script setup lang="ts">
import { closedPageOf } from '~/utils/closedPages'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import {
  DEFAULT_VIEW_PERIOD,
  MOST_VIEWED_PAGES,
  MOST_VIEWED_PATH,
  mostViewedPage,
  mostViewedSolid,
  VIEW_PERIODS,
  viewsNumber,
  type MostViewedKey,
  type MostViewedResponse,
  type ViewPeriod,
} from '~/utils/mostViewed'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { createSpaLinkHandler } from '~/utils/spaLinks'

const props = defineProps<{ directory: MostViewedKey }>()
const localePath = useLocalePath()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const page = mostViewedPage(props.directory)
const crumb = page.path.endsWith('vistas') ? 'Las más vistas' : 'Los más vistos'

const { data, refresh } = await useAsyncData(`mas-vistos-${props.directory}`, () =>
  $fetch<MostViewedResponse>(`/api/directorios/mas-vistos/${props.directory}`).catch(() => null)
)

const days = ref<ViewPeriod>(DEFAULT_VIEW_PERIOD)
const period = computed(() => data.value?.periods.find(item => item.days === days.value))

/** Los primeros, y el resto con un toque. */
const FIRST = 20
const all = ref(false)
const rows = computed(() => new Map(data.value?.rows.map(row => [row.id, row])))
const ranked = computed(() =>
  (period.value?.top ?? []).flatMap(top => {
    const row = rows.value.get(top.id)
    return row ? [{ row, visits: top.visits, before: top.before }] : []
  })
)
const ranking = computed(() => (all.value ? ranked.value : ranked.value.slice(0, FIRST)))
/** Un aviso que se vendió sigue en su puesto; un modelo, una tienda o una cuenta no se venden. */
const sold = closedPageOf(props.directory)

const stats = computed(() => {
  const current = period.value
  if (!current) return []
  return [
    { label: 'Visitas', value: viewsNumber(current.visits), note: `en ${current.days} días` },
    {
      label: 'Con visitas',
      value: viewsNumber(current.items),
      note: `${page.many} con al menos una visita`,
    },
    // Se cuenta desde que contamos nosotros: un cero al principio no dice que nadie siguió.
    ...(page.exit && current.exits
      ? [{ label: 'Clics', value: viewsNumber(current.exits), note: page.exit }]
      : []),
  ]
})
const daily = computed(() => (data.value?.daily ?? []).slice(-days.value))

const others = MOST_VIEWED_PAGES.filter(item => item.key !== props.directory).map(item => ({
  to: item.path,
  href: localePath(item.path),
  label: item.crumb,
  icon: item.icon,
}))

usePageSeo(() => ({
  path: page.path,
  title: page.title,
  description: page.description,
  crumb,
  parents: [
    { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
    { label: page.crumb, path: page.live },
  ],
  type: 'website',
  card: { subtitle: 'Qué se mira más esta semana y este mes', tag: 'DIRECTORIO' },
  // Con pocas visitas la lista no dice nada: se lee, pero no se ofrece a un buscador.
  robots: mostViewedSolid(page, data.value) ? ROBOTS_INDEXABLE : 'noindex, follow',
}))
</script>

<style scoped>
.mv-page__periods {
  --cu-btn-grid-min: 5rem;
  --cu-btn-grid-max: 28rem;
}
.mv-page__segments {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: var(--cu-card-gap);
}
.mv-page__daily {
  --mv-bars-height: 140px;
}
</style>
