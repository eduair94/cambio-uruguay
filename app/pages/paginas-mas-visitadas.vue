<!--
  THESIS: Qué consulta la gente en Uruguay en este sitio, contado en público y sin inflar: las
  páginas más visitadas por su semana normal (no por el empujón de un día), las que están creciendo,
  las que recomiendan los asistentes de IA y cómo llega cada visita.
  OWN-WORLD: Hermana de /estadisticas-del-sitio (misma fuente, GA4, y el mismo tono de
  transparencia). La versión con decisiones de trabajo es privada (/estadisticas-por-pagina); acá
  llega un documento aparte, armado campo por campo sin nada de eso
  (classes/site-analytics/publicTopPages.ts).
  FAMILY: Sólo español; canonical literal aunque la ruta exista bajo /en/ y /pt/.
-->
<template>
  <VContainer class="top-pages py-6 py-md-10">
    <header class="mb-6">
      <p class="top-pages__eyebrow mb-2">Lo más visto · últimos 28 días</p>
      <h1 class="top-pages__title mb-3">Las páginas más visitadas de Cambio Uruguay</h1>
      <p class="text-body-1 top-pages__lead mb-2">
        Qué consulta la gente en Uruguay: las cien páginas con más visitas en una semana normal, las
        que están creciendo, las que recomiendan los asistentes de IA y cómo llega cada visita.
      </p>
      <p v-if="snapshot" class="text-body-2 text-medium-emphasis">
        Del {{ dayLabel(snapshot.range.start) }} al {{ dayLabel(snapshot.range.end) }}, sólo visitas
        desde Uruguay. Se actualiza todos los días con Google Analytics.
      </p>
    </header>

    <VAlert v-if="!snapshot" type="info" variant="tonal" class="mb-6">
      Todavía no hay datos para mostrar. Se calculan una vez por día; volvé a mirar mañana.
    </VAlert>

    <template v-else>
      <VRow class="mb-6">
        <VCol cols="12" sm="6" md="3">
          <VCard variant="tonal" class="pa-4 h-100">
            <div class="text-caption text-medium-emphasis">Visitas a páginas</div>
            <div class="text-h5 font-weight-bold">{{ prNumber(snapshot.totals.viewsUy) }}</div>
            <div class="text-caption text-medium-emphasis">en 28 días, desde Uruguay</div>
          </VCard>
        </VCol>
        <VCol cols="12" sm="6" md="3">
          <VCard variant="tonal" class="pa-4 h-100">
            <div class="text-caption text-medium-emphasis">Personas</div>
            <div class="text-h5 font-weight-bold">{{ prNumber(snapshot.totals.usersUy) }}</div>
            <div class="text-caption text-medium-emphasis">
              en {{ prNumber(snapshot.totals.sessionsUy) }} visitas al sitio
            </div>
          </VCard>
        </VCol>
        <VCol cols="12" sm="6" md="3">
          <VCard variant="tonal" class="pa-4 h-100">
            <div class="text-caption text-medium-emphasis">Páginas consultadas</div>
            <div class="text-h5 font-weight-bold">{{ prNumber(snapshot.totals.pageCount) }}</div>
            <div class="text-caption text-medium-emphasis">
              las 10 primeras juntan {{ prPercent(topTenShare) }} de las visitas
            </div>
          </VCard>
        </VCol>
        <VCol cols="12" sm="6" md="3">
          <VCard variant="tonal" class="pa-4 h-100">
            <div class="text-caption text-medium-emphasis">Desde buscadores</div>
            <div class="text-h5 font-weight-bold">
              {{ searchChange === null ? '—' : prTrend(searchChange) }}
            </div>
            <div class="text-caption text-medium-emphasis">
              visitas por semana, la última contra la primera
            </div>
          </VCard>
        </VCol>
      </VRow>

      <section class="mb-8" aria-labelledby="top-title">
        <h2 id="top-title" class="text-h6 font-weight-bold mb-1">Las 100 más visitadas</h2>
        <p class="text-body-2 text-medium-emphasis mb-3">
          Ordenadas por lo que recibe cada página en una semana normal: la mediana de sus semanas,
          sin la del empujón si lo hubo. Un enlace compartido un día no sube a nadie en esta lista.
        </p>
        <!-- Filtros: texto, sección del sitio y estado de la tendencia. Se combinan; el contador
             dice cuántas quedan y «Limpiar» vuelve a las cien. -->
        <VCard variant="outlined" class="top-pages__filters pa-3 pa-sm-4 mb-3">
          <VRow dense>
            <VCol cols="12" md="7">
              <VTextField
                v-model="query"
                clearable
                hide-details
                prepend-inner-icon="mdi-magnify"
                label="Buscar una página"
                placeholder="dólar, alquiler, jubilaciones…"
                data-testid="top-pages-search"
              />
            </VCol>
            <VCol cols="12" md="5">
              <VSelect
                v-model="sectionFilter"
                :items="sectionItems"
                clearable
                hide-details
                label="Sección del sitio"
                placeholder="Todas"
                persistent-placeholder
                data-testid="top-pages-section"
              />
            </VCol>
          </VRow>
          <VChipGroup
            v-model="stateFilter"
            column
            filter
            selected-class="text-primary"
            class="mt-2"
            aria-label="Filtrar por tendencia"
          >
            <VChip
              v-for="opt in stateItems"
              :key="opt.value"
              :value="opt.value"
              :disabled="!opt.count"
              size="small"
              variant="outlined"
            >
              {{ opt.title }} · {{ opt.count }}
            </VChip>
          </VChipGroup>
          <div class="d-flex flex-wrap align-center justify-space-between ga-2 mt-1">
            <span class="text-body-2 text-medium-emphasis" aria-live="polite">
              {{ countLabel }}
            </span>
            <VBtn
              v-if="hasFilters"
              variant="text"
              size="small"
              class="text-none"
              prepend-icon="mdi-filter-remove-outline"
              @click="clearFilters"
            >
              Limpiar filtros
            </VBtn>
          </div>
        </VCard>

        <!-- VDataTable: ordena por cualquier columna numérica (con «Ordenar por» arriba cuando se
             apila) y bajo 960 px cada página es una tarjeta. Se pagina con «Ver más» y no con el
             pie: el orden se aplica sobre todas las filtradas y se muestran las primeras `limit`. -->
        <VDataTable
          v-model:sort-by="sortBy"
          initial-sort-order="desc"
          :headers="pageHeaders"
          :items="filteredPages"
          :items-per-page="limit"
          hide-default-footer
          item-value="path"
          no-data-text="Ninguna página coincide con esos filtros."
          class="top-pages__table"
          data-testid="top-pages-table"
        >
          <template #item.label="{ item: row }">
            <div class="d-flex align-start ga-3">
              <span class="top-pages__rank">{{ row.rank }}</span>
              <div class="top-pages__name">
                <NuxtLink :to="row.path" class="font-weight-medium">{{ row.label }}</NuxtLink>
                <div class="text-caption text-medium-emphasis">{{ row.section || row.path }}</div>
              </div>
            </div>
          </template>
          <template #item.base="{ item: row }">
            <span class="font-weight-bold">{{ whole(row.base) }}</span>
          </template>
          <template #item.views="{ item: row }">{{ prNumber(row.views) }}</template>
          <template #item.weeks="{ item: row }">
            <span
              class="top-pages__bars"
              role="img"
              :aria-label="`Visitas por semana: ${row.weeks.join(', ')}`"
            >
              <span
                v-for="(h, i) in prWeekBars(row.weeks)"
                :key="i"
                class="top-pages__bar"
                :style="{ height: h > 0 ? `${Math.round(h * 100)}%` : '1px' }"
              />
            </span>
          </template>
          <template #item.trendSort="{ item: row }">
            <VChip
              v-if="row.state !== 'none'"
              size="small"
              variant="tonal"
              :color="STATE_COLORS[row.state]"
              class="text-no-wrap"
            >
              {{ trendText(row) }}
            </VChip>
            <span v-else class="text-medium-emphasis">—</span>
          </template>
          <template #item.engagementSeconds="{ item: row }">
            {{ prSeconds(row.engagementSeconds) }}
          </template>
        </VDataTable>
        <div class="d-flex justify-center mt-3">
          <VBtn
            v-if="limit < filteredPages.length"
            variant="tonal"
            class="text-none"
            @click="limit += STEP"
          >
            Ver {{ Math.min(STEP, filteredPages.length - limit) }} más
          </VBtn>
        </div>
      </section>

      <section v-if="snapshot.guides?.length" class="mb-8" aria-labelledby="guides-title">
        <h2 id="guides-title" class="text-h6 font-weight-bold mb-1">Las guías más leídas</h2>
        <p class="text-body-2 text-medium-emphasis mb-3">
          Las páginas que responden un problema concreto —trámites, bancos, deudas, alquilar,
          invertir— ordenadas por lo que se leen en una semana normal.
        </p>
        <VRow dense>
          <VCol v-for="row in snapshot.guides" :key="row.path" cols="12" sm="6" md="4">
            <VCard :to="row.path" variant="outlined" class="pa-4 h-100">
              <div class="text-body-1 font-weight-medium">{{ prLabel(row) }}</div>
              <div class="text-caption text-medium-emphasis">
                {{ topicOf(row.path, t)?.section || row.path }}
              </div>
              <div class="text-body-2 mt-2">
                {{ whole(row.base) }} lecturas por semana · {{ prSeconds(row.engagementSeconds) }}
                por persona
              </div>
            </VCard>
          </VCol>
        </VRow>
      </section>

      <VRow class="mb-8">
        <VCol cols="12" md="6">
          <section aria-labelledby="rising-title">
            <h2 id="rising-title" class="text-h6 font-weight-bold mb-1">En alza</h2>
            <p class="text-body-2 text-medium-emphasis mb-3">
              Las que más visitas por semana ganaron en las dos últimas semanas, y las nuevas que ya
              tienen lectores. Sin contar empujones de un día.
            </p>
            <VList density="compact" class="bg-transparent pa-0">
              <VListItem v-for="row in snapshot.rising" :key="row.path" class="px-0">
                <NuxtLink :to="row.path" class="font-weight-medium">{{ prLabel(row) }}</NuxtLink>
                <div class="text-caption text-medium-emphasis">{{ row.path }}</div>
                <div class="text-body-2 text-medium-emphasis">
                  <template v-if="row.before === null">
                    Nueva: {{ whole(row.after) }} visitas por semana
                  </template>
                  <template v-else>
                    De {{ whole(row.before) }} a {{ whole(row.after) }} visitas por semana
                  </template>
                </div>
              </VListItem>
            </VList>
            <p v-if="!snapshot.rising.length" class="text-body-2 text-medium-emphasis">
              Esta semana ninguna página creció lo suficiente para entrar.
            </p>
          </section>
        </VCol>
        <VCol cols="12" md="6">
          <section aria-labelledby="ai-title">
            <h2 id="ai-title" class="text-h6 font-weight-bold mb-1">
              Las que recomiendan los asistentes de IA
            </h2>
            <p class="text-body-2 text-medium-emphasis mb-3">
              Páginas a las que llegó gente desde ChatGPT, Gemini, Perplexity y parecidos: el
              asistente la citó como fuente y alguien hizo clic.
            </p>
            <VList density="compact" class="bg-transparent pa-0">
              <VListItem v-for="row in snapshot.aiCited" :key="row.path" class="px-0">
                <NuxtLink :to="row.path" class="font-weight-medium">{{ prLabel(row) }}</NuxtLink>
                <div class="text-caption text-medium-emphasis">{{ row.path }}</div>
                <div class="text-body-2 text-medium-emphasis">
                  {{ prNumber(row.aiEntrances) }} visitas desde un asistente de IA
                </div>
              </VListItem>
            </VList>
            <p v-if="!snapshot.aiCited.length" class="text-body-2 text-medium-emphasis">
              Todavía no hay suficientes visitas desde asistentes de IA para armar la lista.
            </p>
          </section>
        </VCol>
      </VRow>

      <section class="mb-8" aria-labelledby="topics-title">
        <h2 id="topics-title" class="text-h6 font-weight-bold mb-1">Los temas más consultados</h2>
        <p class="text-body-2 text-medium-emphasis mb-3">
          Las páginas agrupadas por plantilla: todos los históricos juntos, todas las guías juntas,
          todas las fichas de alquiler juntas.
        </p>
        <VDataTable
          :headers="topicHeaders"
          :items="topicRows"
          initial-sort-order="desc"
          :items-per-page="topicsExpanded ? -1 : TOPICS_STEP"
          hide-default-footer
          item-value="family"
          class="top-pages__table"
          data-testid="top-pages-topics"
        >
          <template #item.label="{ item: topic }">
            <NuxtLink v-if="topic.to" :to="topic.to" class="font-weight-medium">
              {{ topic.label }}
            </NuxtLink>
            <span v-else class="font-weight-medium">{{ topic.label }}</span>
          </template>
          <template #item.urls="{ item: topic }">{{ prNumber(topic.urls) }}</template>
          <template #item.base="{ item: topic }">
            <span class="font-weight-bold">{{ whole(topic.base) }}</span>
          </template>
          <template #item.share="{ item: topic }">
            <div class="top-pages__share">
              <span class="text-no-wrap">{{ sharePct(topic.share) }}</span>
              <VProgressLinear
                :model-value="Math.min(100, (topic.share / maxTopicShare) * 100)"
                color="primary"
                height="6"
                rounded
                aria-hidden="true"
              />
            </div>
          </template>
          <template #item.weeks="{ item: topic }">
            <span
              class="top-pages__bars"
              role="img"
              :aria-label="`Visitas por semana: ${topic.weeks.join(', ')}`"
            >
              <span
                v-for="(h, i) in prWeekBars(topic.weeks)"
                :key="i"
                class="top-pages__bar"
                :style="{ height: h > 0 ? `${Math.round(h * 100)}%` : '1px' }"
              />
            </span>
          </template>
        </VDataTable>
        <div v-if="topicRows.length > TOPICS_STEP" class="d-flex justify-center mt-3">
          <VBtn variant="tonal" class="text-none" @click="topicsExpanded = !topicsExpanded">
            {{ topicsExpanded ? 'Ver menos temas' : `Ver los ${topicRows.length} temas` }}
          </VBtn>
        </div>
      </section>

      <VRow class="mb-8">
        <VCol cols="12" md="7">
          <section aria-labelledby="channels-title">
            <h2 id="channels-title" class="text-h6 font-weight-bold mb-1">Cómo llega la gente</h2>
            <p class="text-body-2 text-medium-emphasis mb-3">
              Visitas desde Uruguay por semana, según de dónde vienen. Sitio por sitio, en
              <NuxtLink to="/origen-del-trafico">de dónde viene la gente</NuxtLink>.
            </p>
            <VDataTable
              :headers="channelHeaders"
              :items="channelRows"
              :items-per-page="-1"
              hide-default-footer
              item-value="label"
              density="compact"
              class="top-pages__table"
              data-testid="top-pages-channels"
            >
              <template #item.label="{ item: series }">
                <span class="font-weight-medium">{{ prChannelLabel(series.label) }}</span>
              </template>
              <template #item.change="{ item: series }">
                <span class="font-weight-bold" :class="channelClass(series.change)">
                  {{ series.change === null ? '—' : prTrend(series.change) }}
                </span>
              </template>
            </VDataTable>
          </section>
        </VCol>
        <VCol cols="12" md="5">
          <section aria-labelledby="devices-title">
            <h2 id="devices-title" class="text-h6 font-weight-bold mb-1">Celular o computadora</h2>
            <p class="text-body-2 text-medium-emphasis mb-3">
              Porción de las visitas en la primera y en la última semana.
            </p>
            <div v-for="d in deviceRows" :key="d.label" class="mb-3">
              <div class="d-flex justify-space-between text-body-2">
                <span>{{ deviceLabel(d.label) }}</span>
                <span class="text-no-wrap">
                  {{ prPercent(d.first) }} → <strong>{{ prPercent(d.last) }}</strong>
                </span>
              </div>
              <VProgressLinear :model-value="d.last * 100" color="primary" height="8" rounded />
            </div>
          </section>
        </VCol>
      </VRow>

      <section class="mb-4" aria-labelledby="method-title">
        <h2 id="method-title" class="text-h6 font-weight-bold mb-2">Cómo se mide</h2>
        <ul class="text-body-2 top-pages__method">
          <li>
            <strong>Sólo visitas desde Uruguay.</strong> Google Analytics también cuenta tráfico
            automatizado de otros países que no son lectores; mezclarlo cambiaría el orden de la
            lista.
          </li>
          <li>
            <strong>"Por semana" es la mediana</strong> de las semanas en que la página tuvo
            visitas, sin la semana de un pico. "28 días" es la suma, tal cual.
          </li>
          <li>
            <strong>La tendencia</strong> compara las dos últimas semanas con las anteriores, por
            semana. "Pico" es una página que tuvo una semana sola con el triple de visitas que la
            segunda mejor, y después bajó.
          </li>
          <li>
            <strong>Tiempo</strong> es el tiempo promedio que cada persona tuvo la página abierta y
            en primer plano.
          </li>
          <li>
            Quedan fuera las páginas de cuenta y las privadas, las versiones en inglés y portugués,
            las páginas de error y las páginas de detalle de los directorios (cada aviso de
            alquiler, cada auto, cada modelo de celular), que sí cuentan en los temas.
          </li>
          <li>
            Las direcciones se publican sin lo que va después del signo de pregunta: nada de lo que
            alguien escribió en el buscador aparece acá. Los totales del sitio entero, con todos los
            países, están en
            <NuxtLink to="/estadisticas-del-sitio">estadísticas del sitio</NuxtLink>.
          </li>
        </ul>
      </section>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VDataTable } from 'vuetify/components'
import {
  prChannelLabel,
  prLabel,
  prNumber,
  prPercent,
  prSeconds,
  prTrend,
  prWeekBars,
} from '~/utils/pageRanking'
import {
  channelChange,
  deviceLabel,
  familyTopic,
  topicOf,
  weekShares,
  type TopPageRow,
  type TopPagesSnapshot,
} from '~/utils/topPages'

const { t } = useI18n()

const { data } = await useFetch<TopPagesSnapshot | null>('/api/site-top-pages')
const snapshot = computed(() => (data.value && data.value.pages?.length ? data.value : null))

const STEP = 25
const limit = ref(STEP)
const query = ref<string | null>('')
const sectionFilter = ref<string | null>(null)
const stateFilter = ref<TrendState | null>(null)
const sortBy = ref<{ key: string; order: 'asc' | 'desc' }[]>([])

/**
 * Estado de la tendencia de una página, para el filtro y el color del chip. Nueva y pico mandan
 * sobre el número: una página nueva no tiene con qué compararse y un pico no es una suba.
 * ±15 % separa «estable» de un movimiento que se lee en la lista.
 */
type TrendState = 'alza' | 'nueva' | 'estable' | 'baja' | 'pico' | 'none'
const TREND_STEP = 0.15
const stateOf = (row: TopPageRow): TrendState =>
  row.isNew
    ? 'nueva'
    : row.isPeak
      ? 'pico'
      : row.trend === null
        ? 'none'
        : row.trend >= TREND_STEP
          ? 'alza'
          : row.trend <= -TREND_STEP
            ? 'baja'
            : 'estable'
const STATE_LABELS: Record<Exclude<TrendState, 'none'>, string> = {
  alza: 'En alza',
  nueva: 'Nuevas',
  estable: 'Estables',
  baja: 'En baja',
  pico: 'Pico de un día',
}
const STATE_COLORS: Record<TrendState, string | undefined> = {
  alza: 'success',
  nueva: 'info',
  estable: undefined,
  baja: 'error',
  pico: 'warning',
  none: undefined,
}
const trendText = (row: TopPageRow & { state: TrendState }) =>
  row.state === 'nueva' ? 'Nueva' : row.state === 'pico' ? 'Pico' : prTrend(row.trend)

/** Para buscar sin que importen tildes ni mayúsculas. */
const fold = (x: string) =>
  x
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()

/** Cada página con su nombre, su sección de la navegación y su estado, una sola vez. */
const pageRows = computed(() =>
  (snapshot.value?.pages || []).map(row => {
    const topic = topicOf(row.path, t)
    const label = prLabel(row)
    const state = stateOf(row)
    return {
      ...row,
      label,
      section: topic?.section || '',
      state,
      // Orden de «Tendencia»: las nuevas arriba de todo; sin comparación y picos, al fondo.
      trendSort:
        state === 'nueva'
          ? Number.MAX_SAFE_INTEGER
          : state === 'pico' || row.trend === null
            ? Number.MIN_SAFE_INTEGER
            : row.trend,
      haystack: fold(`${label} ${row.path} ${topic?.section || ''} ${topic?.label || ''}`),
    }
  })
)

const sectionItems = computed(() => {
  const counts = new Map<string, number>()
  for (const row of pageRows.value)
    if (row.section) counts.set(row.section, (counts.get(row.section) || 0) + 1)
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([section, n]) => ({ title: `${section} (${n})`, value: section }))
})

/** Las páginas que pasan el texto y la sección: sobre ellas se cuenta cada estado. */
const matchingPages = computed(() => {
  const words = fold(query.value || '')
    .split(/\s+/)
    .filter(Boolean)
  return pageRows.value.filter(
    row =>
      (!sectionFilter.value || row.section === sectionFilter.value) &&
      words.every(w => row.haystack.includes(w))
  )
})
const stateItems = computed(() =>
  (Object.keys(STATE_LABELS) as Exclude<TrendState, 'none'>[]).map(value => ({
    value,
    title: STATE_LABELS[value],
    count: matchingPages.value.filter(row => row.state === value).length,
  }))
)
const filteredPages = computed(() =>
  matchingPages.value.filter(row => !stateFilter.value || row.state === stateFilter.value)
)
const hasFilters = computed(() => !!(query.value || sectionFilter.value || stateFilter.value))
const countLabel = computed(() => {
  const all = pageRows.value.length
  const n = filteredPages.value.length
  return n === all ? `Las ${all} páginas` : `${n} de ${all} páginas`
})
const clearFilters = () => {
  query.value = ''
  sectionFilter.value = null
  stateFilter.value = null
}
watch([query, sectionFilter, stateFilter, sortBy], () => (limit.value = STEP), { deep: true })

const END = 'end' as const
const pageHeaders = [
  { title: 'Página', key: 'label', cellProps: { class: 'top-pages__subject cu-cell-title' } },
  { title: 'Por semana', key: 'base', align: END },
  { title: '28 días', key: 'views', align: END },
  { title: 'Semana a semana', key: 'weeks', sortable: false },
  { title: 'Tendencia', key: 'trendSort', align: END },
  { title: 'Tiempo', key: 'engagementSeconds', align: END },
]

const TOPICS_STEP = 10
const topicsExpanded = ref(false)
const topicRows = computed(() =>
  (snapshot.value?.topics || []).map(topic => ({ ...topic, ...familyTopic(topic.family, t) }))
)
const maxTopicShare = computed(() => Math.max(0.0001, ...topicRows.value.map(x => x.share)))
const topicHeaders = [
  { title: 'Tema', key: 'label', cellProps: { class: 'top-pages__subject cu-cell-title' } },
  { title: 'Páginas', key: 'urls', align: END },
  { title: 'Por semana', key: 'base', align: END },
  { title: 'Del total', key: 'share', align: END },
  { title: 'Semana a semana', key: 'weeks', sortable: false },
]

const topTenShare = computed(() => {
  const s = snapshot.value
  if (!s || !s.totals.viewsUy) return 0
  const top = [...s.pages]
    .sort((a, b) => b.views - a.views)
    .slice(0, 10)
    .reduce((acc, p) => acc + p.views, 0)
  return top / s.totals.viewsUy
})

/** Canales con volumen de verdad: "Otros sitios" con 1 → 5 visitas no es un +400 % que decir. */
const CHANNEL_MIN_SESSIONS = 40
const channelRows = computed(() =>
  (snapshot.value?.totals.weeklyChannels || [])
    .filter(s => s.weeks.reduce((a, b) => a + b, 0) >= CHANNEL_MIN_SESSIONS)
    .map(s => ({
      label: s.label,
      // Cambio de la primera a la última semana, sólo si la primera semana lo sostiene.
      change: (s.weeks[0] || 0) >= 20 ? channelChange(s.weeks) : null,
      ...Object.fromEntries(s.weeks.map((v, i) => [`w${i}`, v])),
    }))
)
const channelHeaders = computed(() => [
  { title: 'Canal', key: 'label', sortable: false, cellProps: { class: 'cu-cell-title' } },
  ...(snapshot.value?.weeks || []).map((w, i) => ({
    title: `Sem. ${dayLabel(w.start)}`,
    key: `w${i}`,
    align: END,
    sortable: false,
    value: (row: Record<string, unknown>) => prNumber(Number(row[`w${i}`]) || 0),
  })),
  { title: 'Cambio', key: 'change', align: END, sortable: false },
])
const channelClass = (change: number | null) =>
  change === null
    ? 'text-medium-emphasis'
    : change >= TREND_STEP
      ? 'text-success'
      : change <= -TREND_STEP
        ? 'text-error'
        : ''
const searchChange = computed(() => {
  const search = snapshot.value?.totals.weeklyChannels.find(s => s.label === 'Organic Search')
  return search ? channelChange(search.weeks) : null
})

const deviceRows = computed(() => {
  const series = snapshot.value?.totals.weeklyDevices || []
  const weeks = series[0]?.weeks.length || 0
  if (!weeks) return []
  const first = weekShares(series, 0)
  const last = weekShares(series, weeks - 1)
  // Sin la tablet en 0 % → 0 %: no dice nada.
  return series
    .map((s, i) => ({ label: s.label, first: first[i].share, last: last[i].share }))
    .filter(d => d.first >= 0.005 || d.last >= 0.005)
})

/** Las medianas pueden terminar en ,5: en una página pública se leen como enteros. */
const whole = (n: number | null) => prNumber(Math.round(n || 0))

/** Un tema chico no es "0 %". */
const sharePct = (x: number) => (x > 0 && x < 0.005 ? '<1 %' : prPercent(x))

/** `2026-09-01` → `1/9`. */
const dayLabel = (ymd: string) => {
  const [, m, d] = ymd.split('-').map(Number)
  return m && d ? `${d}/${m}` : ymd
}

// ── SEO ──────────────────────────────────────────────────────────────────────────────────────
// Absoluto y LITERAL: la página es sólo en español y el canonical tiene que ser el mismo string
// también bajo /en/ y /pt/.
const CANONICAL = 'https://cambio-uruguay.com/paginas-mas-visitadas'
const seoTitle = 'Las páginas más visitadas del sitio'
const seoDescription =
  'Las 100 páginas más visitadas desde Uruguay en 28 días, las que están creciendo, las que citan ' +
  'ChatGPT y otras IA, y cómo llega la gente.'

defineOgImageComponent('Cambio', {
  title: 'Las páginas más visitadas',
  subtitle: 'Qué se consulta en Uruguay, semana a semana',
  tag: 'TRANSPARENCIA',
})

useSeoMeta({
  title: `${seoTitle} | Cambio Uruguay`,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'website',
  ogUrl: CANONICAL,
  twitterCard: 'summary_large_image',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: CANONICAL }],
  script: [
    {
      type: 'application/ld+json',
      // `Dataset` por la misma razón que /estadisticas-del-sitio: lo que se publica es un conjunto
      // de datos con fecha, y las fechas salen del documento, no del build. `ItemList` con las diez
      // primeras para que el resultado pueda mostrarlas como lista.
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Dataset',
            '@id': CANONICAL,
            name: seoTitle,
            description: seoDescription,
            url: CANONICAL,
            inLanguage: 'es-UY',
            isAccessibleForFree: true,
            license: 'https://cambio-uruguay.com/terminos',
            creator: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
            temporalCoverage: snapshot.value
              ? `${snapshot.value.range.start}/${snapshot.value.range.end}`
              : undefined,
            dateModified: snapshot.value?.asOf ?? undefined,
            variableMeasured: ['Visitas por semana', 'Visitas en 28 días', 'Tiempo en la página'],
          },
          ...(snapshot.value
            ? [
                {
                  '@type': 'ItemList',
                  name: 'Las diez páginas más visitadas',
                  itemListElement: snapshot.value.pages.slice(0, 10).map((row, i) => ({
                    '@type': 'ListItem',
                    position: i + 1,
                    name: prLabel(row),
                    url: `https://cambio-uruguay.com${row.path === '/' ? '' : row.path}`,
                  })),
                },
              ]
            : []),
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              { '@type': 'ListItem', position: 2, name: seoTitle, item: CANONICAL },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.top-pages__eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--cu-primary-ink);
}
.top-pages__title {
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.02em;
}
.top-pages__lead {
  max-width: 48rem;
}
.top-pages__subject {
  max-width: 26rem;
  overflow-wrap: anywhere;
}
.top-pages__filters {
  border-radius: 12px;
}
.top-pages__rank {
  flex: none;
  min-width: 2rem;
  padding-top: 1px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.top-pages__name {
  min-width: 0;
}
.top-pages__share {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  width: 6rem;
}
.top-pages__bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 22px;
}
.top-pages__bar {
  width: 8px;
  background: rgb(var(--v-theme-primary));
  opacity: 0.8;
}
.top-pages__method li {
  margin-bottom: 0.4rem;
}
</style>
