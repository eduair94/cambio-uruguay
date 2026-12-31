<!-- The panel of a signed-in account. The filters live in the address, so a view can be kept. -->
<template>
  <div class="property-panel" data-testid="property-panel">
    <div class="property-panel__bar mb-4">
      <VTabs v-model="view" density="compact">
        <VTab value="propiedades">Propiedades</VTab>
        <VTab value="competencia" :disabled="!data?.zones.length">Competencia</VTab>
      </VTabs>
      <VBtn color="primary" prepend-icon="mdi-plus" data-testid="panel-add" @click="adding = true">
        Seguir una propiedad
      </VBtn>
    </div>

    <LoadError v-if="failed" @retry="load" />
    <VSkeletonLoader v-else-if="!data" type="heading, table" />
    <template v-else>
      <VAlert v-if="data.paused" type="info" variant="tonal" class="mb-4">
        <p class="mb-2">
          Tu plan actual sigue menos propiedades. Las demás quedan guardadas y en pausa.
        </p>
        <VBtn variant="outlined" :to="plans">Ver planes</VBtn>
      </VAlert>

      <EmptyResults v-if="empty" art="casa" title="Todavía no seguís ninguna propiedad">
        Pegá el enlace de tu aviso, o buscá una inmobiliaria y seguí todo lo que publica.
      </EmptyResults>

      <PropertyPanelCompetition
        v-else-if="view === 'competencia' && zone"
        :zone="zone"
        :options="zoneOptions"
        @update:zone="zone = $event"
      />

      <template v-else>
        <section v-if="data.drafts.length || missing.length" class="mb-6">
          <h2 class="cu-block-title">Sin publicar</h2>
          <RowList stack>
            <RowItem v-for="draft in drafts" :key="draft.key" icon="mdi-home-edit-outline">
              <NuxtLink class="cu-link" :to="draft.to">{{ draft.title }}</NuxtLink>
              <template #subtitle>Estimación guardada</template>
              <template #append>
                <VBtn
                  icon="mdi-close"
                  variant="text"
                  size="small"
                  aria-label="Dejar de seguir"
                  @click="removeDraft(draft.key)"
                />
              </template>
            </RowItem>
            <RowItem v-for="home in missing" :key="home.id" icon="mdi-home-off-outline">
              {{ home.title }}
              <template #subtitle>El aviso ya no está publicado</template>
              <template #append>
                <VBtn
                  icon="mdi-close"
                  variant="text"
                  size="small"
                  aria-label="Dejar de seguir"
                  @click="removeProperty(home)"
                />
              </template>
            </RowItem>
          </RowList>
        </section>

        <template v-if="data.summary.homes">
          <PropertyPanelStates
            class="mb-4"
            :summary="data.summary"
            :picked="query.state"
            @toggle="set({ state: multiFilterToggle(query.state, $event) })"
          />
          <div class="property-panel__filters mb-4">
            <DirectoryManySelect
              :model-value="multiFilterList(query.operation)"
              :items="OPERATIONS"
              label="Operación"
              placeholder="Todas"
              @update:model-value="set({ operation: listed($event) })"
            />
            <DirectoryManySelect
              :model-value="zoneList(query.zone)"
              :items="zoneOptions"
              search
              label="Zona"
              placeholder="Todas"
              @update:model-value="set({ zone: listed($event, ';') })"
            />
            <DirectoryManySelect
              v-if="data.agencies.length > 1"
              :model-value="multiFilterList(query.agency)"
              :items="agencyOptions"
              label="Inmobiliaria"
              placeholder="Todas"
              @update:model-value="set({ agency: listed($event) })"
            />
            <VSelect
              :model-value="query.sort"
              :items="SORTS"
              label="Ordenar"
              variant="outlined"
              density="comfortable"
              hide-details
              @update:model-value="set({ sort: $event === 'gap' ? '' : $event })"
            />
          </div>

          <div :aria-busy="pending" :class="{ 'property-panel__stale': pending }">
            <p class="property-panel__count mb-2" role="status">
              <span
                ><span>Propiedades:</span> <strong>{{ formatNumber(data.total, 0) }}</strong></span
              >
              <VBtn
                v-if="data.total"
                variant="tonal"
                size="small"
                prepend-icon="mdi-download"
                :loading="downloading"
                :to="data.plan === 'gratis' ? plans : undefined"
                @click="data.plan === 'gratis' ? undefined : download()"
              >
                {{ data.plan === 'gratis' ? 'Descargar con el plan Completo' : 'Descargar' }}
              </VBtn>
            </p>
            <VAlert v-if="downloadError" type="error" variant="tonal" class="mb-2">{{
              downloadError
            }}</VAlert>
            <PropertyPanelHomes
              v-if="data.homes.length"
              :homes="shownHomes"
              :usd-uyu="data.usdUyu"
              label="las propiedades que seguís"
              @remove="removeProperty"
            />
            <EmptyResults
              v-else
              art="casa"
              title="Ninguna de tus propiedades cumple esos filtros"
              clearable
              @clear="set({ operation: '', zone: '', state: '', agency: '' })"
            />
            <VPagination
              v-if="pages > 1"
              :model-value="data.page"
              :length="pages"
              :total-visible="5"
              density="comfortable"
              class="mt-4"
              @update:model-value="set({ page: $event > 1 ? String($event) : '' })"
            />
          </div>

          <VAlert v-if="data.hidden" type="info" variant="tonal" class="mt-4">
            <p class="mb-2">
              <span
                >Ves las diez de la inmobiliaria con el precio más lejos de lo estimado. Hay más
                propiedades suyas:</span
              >{{ ' ' }} <strong>{{ formatNumber(data.hidden, 0) }}</strong>
            </p>
            <VBtn color="primary" variant="flat" :to="plans">Verlas con el plan Completo</VBtn>
          </VAlert>
        </template>

        <section v-if="data.agencies.length" class="cu-gap-above">
          <h2 class="cu-block-title">Inmobiliarias que seguís</h2>
          <PropertyPanelAgencies :agencies="data.agencies" @remove="removeAgency" />
        </section>
      </template>
      <VSwitch
        v-if="!empty && (data.weekly || data.plan !== 'gratis')"
        :model-value="data.weekly"
        :loading="savingWeekly"
        color="primary"
        label="Recibir un resumen por correo los lunes"
        :error-messages="weeklyError"
        hide-details="auto"
        data-testid="panel-weekly"
        class="mt-4"
        @update:model-value="setWeekly(Boolean($event))"
      />
      <p v-if="data.generatedAt" class="text-body-2 text-medium-emphasis mt-4">
        <span>Calculado con los avisos del</span>{{ ' ' }}
        <strong>{{ closedDay(data.generatedAt, locale) }}</strong>
      </p>
    </template>

    <PropertyPanelAddDialog v-model="adding" @added="load" />
    <UndoSnackbar :undo="undo" testid="panel-undo" />
  </div>
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import { closedDay } from '~/utils/closedListings'
import { saveBlob } from '~/utils/download'
import { formatNumber } from '~/utils/format'
import { multiFilterList, multiFilterToggle } from '~/utils/multiFilter'
import { propertyEstimateQueryOf } from '~/utils/propertyEstimate'
import {
  PANEL_OPERATION_LABEL,
  PANEL_PAGE_SIZE,
  PANEL_SORT_LABEL,
  PANEL_SORTS,
  panelPlace,
  panelQueryOf,
  panelSize,
  panelZoneKind,
  zoneList,
  type PanelAgencyFollow,
  type PanelReply,
} from '~/utils/propertyPanel'
import { serverMessage } from '~/utils/serverMessage'

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { locale } = useI18n()
const { authFetch } = useAuthFetch()
const undo = useUndo()
const track = useTrack()

const plans = localePath('/cuenta/sin-publicidad?plan=completo')
const OPERATIONS = (['rent', 'sale'] as const).map(value => ({
  value,
  title: PANEL_OPERATION_LABEL[value],
}))
const SORTS = PANEL_SORTS.map(value => ({ value, title: PANEL_SORT_LABEL[value] }))

const query = computed(() => panelQueryOf(route.query))
/** Any change of a filter starts again from the first page. */
function set(change: Record<string, string>) {
  const next = { ...route.query, page: '', ...change }
  return router.replace({
    path: route.path,
    query: Object.fromEntries(Object.entries(next).filter(([, value]) => value)),
  })
}
const listed = (values: unknown, separator = ','): string =>
  (Array.isArray(values) ? values : []).join(separator)
const view = computed({
  get: () => (route.query.vista === 'competencia' ? 'competencia' : 'propiedades'),
  set: value => void set({ vista: value === 'competencia' ? value : '' }),
})

const data = shallowRef<PanelReply | null>(null)
const failed = ref(false)
const pending = ref(false)
let round = 0
// A deletion may still be saving when the page is left: its answer moves nothing any more.
let left = false
onBeforeUnmount(() => {
  left = true
})
async function load() {
  if (left) return
  const mine = ++round
  pending.value = true
  failed.value = false
  try {
    const { page, ...filters } = query.value
    const found = await authFetch<PanelReply>('/api/me/panel', { query: { ...filters, page } })
    if (mine !== round || left) return
    data.value = found
    // The last home of the last page left: go back to a page that has some.
    if (pages.value && found.page > pages.value) void set({ page: String(pages.value) })
  } catch {
    if (mine === round) failed.value = true
  } finally {
    if (mine === round) pending.value = false
  }
}
watch(() => JSON.stringify(query.value), load, { immediate: true })

const pages = computed(() => Math.ceil((data.value?.total ?? 0) / PANEL_PAGE_SIZE))
const empty = computed(() => {
  const { agencies = [], properties = [], drafts: saved = [] } = data.value ?? {}
  return !agencies.length && !properties.length && !saved.length
})
const missing = computed(() =>
  (data.value?.properties ?? []).filter(({ id, gone }) => gone && !removed.value.has(id))
)
const drafts = computed(() =>
  (data.value?.drafts ?? []).map(({ key, params }) => {
    const asked = propertyEstimateQueryOf(params)
    return {
      key,
      title: [asked.zone, panelSize({ bedrooms: asked.bedrooms, areaM2: asked.area })]
        .filter(Boolean)
        .join(' · '),
      to: localePath({ path: '/cuanto-vale-mi-propiedad-uruguay', query: params }),
    }
  })
)
const zoneOptions = computed(() =>
  (data.value?.zones ?? []).map(option => ({
    value: option.id,
    label: panelPlace(option),
    title: `${panelPlace(option)} · ${panelZoneKind(option.id)} (${option.homes})`,
  }))
)
const agencyOptions = computed(() => [
  ...new Map(
    (data.value?.agencies ?? []).map(({ node, name }) => [node, { value: node, title: name }])
  ).values(),
])
/** The zone of the competition: the one picked, or where most of the followed homes are. */
const zone = computed({
  get: () => {
    const asked = String(route.query.lugar ?? '')
    const known = data.value?.zones ?? []
    return known.some(({ id }) => id === asked) ? asked : (known[0]?.id ?? '')
  },
  set: value => void set({ lugar: value }),
})

const adding = ref(false)
/** Rows that already left the screen while the notice to undo is open. */
const removed = ref(new Set<string>())
const shownHomes = computed(() =>
  (data.value?.homes ?? []).filter(({ id }) => !removed.value.has(id))
)
const leave = (body: Record<string, unknown>) => async () => {
  await authFetch('/api/me/panel/dejar', { method: 'POST', body })
  await load()
}
const FAILED = 'No pudimos sacarla. Probá de nuevo.'
function removeProperty({ id }: { id: string }) {
  removed.value = new Set(removed.value).add(id)
  const show = () => {
    removed.value = new Set([...removed.value].filter(other => other !== id))
  }
  undo.offer({
    text: 'Dejaste de seguir la propiedad',
    undo: show,
    // Once the server knows, its answer decides: the home may still be one of a followed agency.
    commit: () => leave({ kind: 'property', id })().then(show),
    failed: FAILED,
  })
}
function removeDraft(key: string) {
  const before = data.value!
  data.value = { ...before, drafts: before.drafts.filter(draft => draft.key !== key) }
  undo.offer({
    text: 'Borraste la estimación',
    undo: () => (data.value = { ...data.value!, drafts: before.drafts }),
    commit: leave({ kind: 'draft', key }),
    failed: FAILED,
  })
}
function removeAgency(agency: PanelAgencyFollow) {
  const before = data.value!
  data.value = { ...before, agencies: before.agencies.filter(item => item !== agency) }
  const { node, operation, department, neighborhood } = agency
  undo.offer({
    text: 'Dejaste de seguir la inmobiliaria',
    undo: () => (data.value = { ...data.value!, agencies: before.agencies }),
    commit: leave({ kind: 'agency', node, operation, department, neighborhood }),
    failed: FAILED,
  })
}

const savingWeekly = ref(false)
const weeklyError = ref('')
async function setWeekly(on: boolean) {
  savingWeekly.value = true
  weeklyError.value = ''
  data.value = { ...data.value!, weekly: on }
  try {
    await authFetch('/api/me/panel/semanal', { method: 'POST', body: { on } })
    track('panel_weekly', { state: on ? 'on' : 'off' })
  } catch (error) {
    weeklyError.value = serverMessage(error, 'No pudimos guardarlo. Probá de nuevo.')
    data.value = { ...data.value!, weekly: !on }
  } finally {
    savingWeekly.value = false
  }
}

const downloading = ref(false)
const downloadError = ref('')
async function download() {
  downloading.value = true
  downloadError.value = ''
  try {
    const { page: _, ...filters } = query.value
    const file = await authFetch<Blob>('/api/me/panel/descarga', {
      query: filters,
      responseType: 'blob',
    })
    saveBlob(file, `panel-inmobiliario-${new Date().toISOString().slice(0, 10)}.csv`)
    track('panel_download')
  } catch (error) {
    downloadError.value = serverMessage(error, 'No pudimos armar el archivo. Probá de nuevo.')
  } finally {
    downloading.value = false
  }
}
</script>

<style scoped>
.property-panel__bar,
.property-panel__count {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}
.property-panel__filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 12px;
}
.property-panel__stale {
  opacity: 0.6;
}
</style>
