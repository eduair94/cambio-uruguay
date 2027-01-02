<!-- Follows one advert, by its link, or an agency: all of it or one operation in one place. -->
<template>
  <VDialog v-model="open" max-width="560" scrollable :aria-labelledby="titleId">
    <VCard>
      <DialogHeader
        title="Seguir una propiedad"
        :title-id="titleId"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText>
        <VBtnToggle
          v-model="kind"
          mandatory
          color="primary"
          class="cu-btn-grid mb-4"
          aria-label="Qué querés seguir"
        >
          <VBtn value="property">Un aviso</VBtn>
          <VBtn value="agency">Una inmobiliaria</VBtn>
        </VBtnToggle>

        <form id="panel-add" @submit.prevent="save">
          <template v-if="kind === 'property'">
            <VTextField
              v-model="link"
              label="Enlace del aviso"
              placeholder="https://www.infocasas.com.uy/…"
              persistent-placeholder
              variant="outlined"
              inputmode="url"
              autocomplete="off"
              hide-details
              data-testid="panel-add-link"
            />
            <p class="text-body-2 text-medium-emphasis mt-2">
              <span>También sirve la dirección de nuestra ficha. Leemos estos portales:</span
              >{{ ' ' }}
              <span translate="no">InfoCasas, Casasweb, Mercado Libre, El País, Facebook</span>.
              <span>Las ventas, sólo de los dos primeros.</span>
            </p>
          </template>
          <template v-else>
            <VAutocomplete
              v-model="agency"
              v-model:search="search"
              :items="found"
              :loading="searching"
              item-title="name"
              item-value="node"
              return-object
              no-filter
              label="Nombre de la inmobiliaria"
              placeholder="Ej. Meikle"
              persistent-placeholder
              variant="outlined"
              :no-data-text="
                search.trim().length < 2
                  ? 'Escribí al menos dos letras.'
                  : searching
                    ? 'Buscando…'
                    : 'No encontramos ese nombre en los portales.'
              "
              hide-details
              data-testid="panel-add-agency"
            >
              <template #item="{ item, props: row }">
                <VListItem v-bind="row" translate="no">
                  <template #subtitle>
                    <template v-if="item.place">{{ item.place }} · </template>
                    {{ item.portals.map(portalName).join(' · ') }} ·
                    <span translate="yes">{{ formatNumber(item.adverts, 0) }} avisos</span>
                  </template>
                </VListItem>
              </template>
            </VAutocomplete>
            <template v-if="agency">
              <div class="panel-add__scope mt-4">
                <VSelect
                  v-model="operation"
                  :items="OPERATIONS"
                  label="Operación"
                  variant="outlined"
                  hide-details
                />
                <VAutocomplete
                  v-model="place"
                  :items="places"
                  label="Zona"
                  placeholder="Todas"
                  persistent-placeholder
                  variant="outlined"
                  clearable
                  hide-details
                />
              </div>
              <p class="text-body-2 mt-3" role="status">
                <span>Propiedades que vas a seguir:</span>{{ ' ' }}
                <strong>{{ agencyPlaces ? formatNumber(homesCount, 0) : '…' }}</strong>
              </p>
            </template>
          </template>
        </form>
        <VAlert
          v-if="error"
          type="error"
          variant="tonal"
          class="mt-4"
          data-testid="panel-add-error"
        >
          {{ error }}
          <template v-if="full" #append>
            <VBtn variant="text" :to="localePath('/cuenta/sin-publicidad?plan=completo')">
              Ver planes
            </VBtn>
          </template>
        </VAlert>
      </VCardText>
      <VCardActions>
        <VSpacer />
        <VBtn variant="text" @click="open = false">Cancelar</VBtn>
        <VBtn
          type="submit"
          form="panel-add"
          color="primary"
          variant="flat"
          :loading="saving"
          :disabled="kind === 'property' ? !link?.trim() : !agency"
          data-testid="panel-add-save"
        >
          Seguir
        </VBtn>
      </VCardActions>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { VAutocomplete } from '~/pickers/VAutocomplete'
import { formatNumber } from '~/utils/format'
import { panelPlace, type PanelAgencyFound, type PanelOperation } from '~/utils/propertyPanel'
import { RENTAL_SOURCE_LABEL } from '~/utils/rentals'
import { serverMessage } from '~/utils/serverMessage'

const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ added: [] }>()
const { authFetch } = useAuthFetch()
const localePath = useLocalePath()
const track = useTrack()
const titleId = useId()

const OPERATIONS: { title: string; value: PanelOperation | null }[] = [
  { title: 'Alquiler y venta', value: null },
  { title: 'Alquiler', value: 'rent' },
  { title: 'Venta', value: 'sale' },
]
const kind = ref<'property' | 'agency'>('property')
const link = ref<string | null>('')
const agency = ref<PanelAgencyFound | null>(null)
const operation = ref<PanelOperation | null>(null)
const place = ref<string | null>(null)
const error = ref('')
const full = ref(false)
const saving = ref(false)

const search = ref('')
const searching = ref(false)
const found = ref<PanelAgencyFound[]>([])
let timer: ReturnType<typeof setTimeout> | undefined
/** Only the last question counts: a slow answer to «me» never covers the one to «meikle». */
let asked = 0
watch(search, text => {
  clearTimeout(timer)
  const round = ++asked
  const q = (text ?? '').trim()
  if (q === agency.value?.name) return
  if (q.length < 2) {
    found.value = []
    searching.value = false
    return
  }
  searching.value = true
  timer = setTimeout(async () => {
    const result = await $fetch<PanelAgencyFound[]>('/api/property-panel/inmobiliarias', {
      query: { q },
    }).catch(() => [])
    if (round !== asked) return
    found.value = result
    searching.value = false
  }, 250)
})
onBeforeUnmount(() => clearTimeout(timer))

const agencyPlaces = ref<NonNullable<PanelAgencyFound['places']> | null>(null)
watch(agency, async picked => {
  agencyPlaces.value = null
  operation.value = null
  place.value = null
  if (!picked) return
  const [detail] = await $fetch<PanelAgencyFound[]>('/api/property-panel/inmobiliarias', {
    query: { node: picked.node },
  }).catch(() => [])
  if (agency.value?.node === picked.node) agencyPlaces.value = detail?.places ?? []
})
const inOperation = computed(() =>
  (agencyPlaces.value ?? []).filter(
    item => operation.value === null || item.operation === operation.value
  )
)
/** The departments first, then each barrio: «Montevideo», «Pocitos, Montevideo». */
const places = computed(() => {
  const names = (pick: (item: (typeof inOperation.value)[number]) => [string, string] | null) =>
    [...new Map(inOperation.value.map(pick).filter(item => item !== null))].map(
      ([value, title]) => ({ value, title })
    )
  return [
    ...names(({ department }) => [department, department]),
    ...names(item =>
      item.neighborhood
        ? [`${item.department}|${item.neighborhood}`, `${panelPlace(item)}, ${item.department}`]
        : null
    ),
  ]
})
watch(places, now => {
  if (!now.some(({ value }) => value === place.value)) place.value = null
})
const homesCount = computed(() =>
  inOperation.value
    .filter(item => {
      const [department, neighborhood] = (place.value ?? '').split('|')
      return (
        (!department || item.department === department) &&
        (!neighborhood || item.neighborhood === neighborhood)
      )
    })
    .reduce((sum, { homes }) => sum + homes, 0)
)

watch([kind, link, agency, open], () => {
  error.value = ''
  full.value = false
})

const portalName = (source: string): string =>
  (RENTAL_SOURCE_LABEL as Record<string, string>)[source] ?? source

async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  full.value = false
  const [department = null, neighborhood = null] = place.value?.split('|') ?? []
  try {
    await authFetch('/api/me/panel/seguir', {
      method: 'POST',
      body:
        kind.value === 'property'
          ? { kind: 'property', link: link.value?.trim() }
          : {
              kind: 'agency',
              node: agency.value!.node,
              operation: operation.value,
              department,
              neighborhood,
            },
    })
    track('panel_follow', { follow_kind: kind.value })
    link.value = ''
    agency.value = null
    search.value = ''
    open.value = false
    emit('added')
  } catch (failure) {
    full.value = (failure as { statusCode?: number })?.statusCode === 409
    error.value = serverMessage(failure, 'No pudimos guardarlo. Probá de nuevo.')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.panel-add__scope {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
@media (max-width: 599px) {
  .panel-add__scope {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
