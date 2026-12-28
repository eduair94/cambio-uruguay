<!--
  El popup de WhatsApp de una fila de las mesas de contactos (LeadDesk.vue): lo que el checker dijo
  del número (si tiene WhatsApp, celular o fijo, cuándo se consultó) y, a quien ve el número
  completo, el perfil de la cuenta (nombre, foto, «info», y el perfil comercial de las empresas) y
  los botones para llamarle y escribirle. Los datos los arma `/api/lead-whatsapp` con el mismo permiso
  que el teléfono de la tabla. La ficha de un auto lo abre como «Ver quién es» con `detail-url`
  (/api/cars/contact/<key>/whatsapp), donde el número ya es público. Ver docs/app/CONTACTOS_WHATSAPP.md.

  Un negocio de Google Maps (`detail.place`, components/negocios/ContactButton.vue) lo abre como «Contactar»: suma
  el horario y el sitio, y puede no tener teléfono o no saberse si tiene WhatsApp.
-->
<template>
  <VDialog
    v-model="open"
    :max-width="560"
    :fullscreen="compact"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
  >
    <VCard data-testid="lead-whatsapp-dialog">
      <DialogHeader
        :icon="placeName ? 'mdi-phone-outline' : 'mdi-whatsapp'"
        :title="heading"
        :title-id="titleId"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText class="lead-wa">
        <LoadingState v-if="pending" variant="block" :label="loadingLabel" />

        <VAlert v-else-if="error" type="warning" variant="tonal" role="alert">
          {{ error }}
          <template #append>
            <VBtn variant="text" @click="refresh()">Reintentar</VBtn>
          </template>
        </VAlert>

        <template v-else-if="detail">
          <div class="lead-wa__head">
            <VAvatar size="72" color="surface-variant" class="lead-wa__avatar">
              <VImg
                v-if="profile?.photoUrl"
                :src="profile.photoUrl"
                cover
                :alt="`Foto de perfil de WhatsApp de ${displayName ?? 'este contacto'}`"
              />
              <VIcon
                v-else
                :icon="detail.isBusiness || place ? 'mdi-storefront-outline' : 'mdi-account'"
                size="36"
              />
            </VAvatar>
            <div class="lead-wa__who">
              <p v-if="displayName" class="lead-wa__name" translate="no">{{ displayName }}</p>
              <p v-if="detail.phone" class="lead-wa__phone">{{ detail.phone }}</p>
              <p v-else>No hay un teléfono para mostrar.</p>
              <div class="lead-wa__chips">
                <VChip
                  v-if="detail.phone || place?.siteWhatsapp"
                  :color="statusChip.color"
                  :prepend-icon="statusChip.icon"
                  size="small"
                  variant="tonal"
                  class="text-no-wrap"
                >
                  {{ statusChip.label }}
                </VChip>
                <VChip v-if="detail.isBusiness" size="small" variant="tonal" class="text-no-wrap">
                  Cuenta de empresa
                </VChip>
                <VChip v-if="profile?.isVerified" size="small" variant="tonal" class="text-no-wrap">
                  Verificada
                </VChip>
                <VChip v-if="business?.official" size="small" variant="tonal" class="text-no-wrap">
                  Cuenta oficial
                </VChip>
              </div>
            </div>
          </div>

          <FactsGrid :facts="facts" />

          <section v-if="place?.hours.length" class="lead-wa__group">
            <h3 class="lead-wa__title">Horario</h3>
            <ul class="cu-list-reset lead-wa__links">
              <li v-for="day in place.hours" :key="day">{{ day }}</li>
            </ul>
          </section>
          <section v-if="place?.website" class="lead-wa__group">
            <h3 class="lead-wa__title">Sitio web</h3>
            <p class="lead-wa__text">
              <a :href="place.website" target="_blank" rel="noopener nofollow" translate="no">{{
                siteLabel(place.website)
              }}</a>
            </p>
          </section>

          <section v-if="profile?.about || profile?.aboutHistory.length" class="lead-wa__group">
            <h3 class="lead-wa__title">Info</h3>
            <p v-if="profile.about" class="lead-wa__text">{{ profile.about }}</p>
            <p v-else class="lead-wa__text text-medium-emphasis">Sin «info» ahora.</p>
            <VExpansionPanels v-if="olderAbout.length" variant="accordion" class="cu-panels">
              <VExpansionPanel :title="`Info anterior (${olderAbout.length})`">
                <VExpansionPanelText>
                  <BulletList class="mb-0">
                    <li v-for="(item, index) in olderAbout" :key="index">
                      <span>{{ item.about }}</span>
                      <span v-if="item.date" class="text-medium-emphasis">
                        · {{ formatDate(item.date) }}</span
                      >
                    </li>
                  </BulletList>
                </VExpansionPanelText>
              </VExpansionPanel>
            </VExpansionPanels>
          </section>

          <section v-if="business" class="lead-wa__group">
            <h3 class="lead-wa__title">Perfil de empresa</h3>
            <p v-if="business.description" class="lead-wa__text">{{ business.description }}</p>
            <ul class="cu-list-reset lead-wa__links">
              <li v-if="business.address">
                <VIcon icon="mdi-map-marker-outline" size="18" aria-hidden="true" />
                <a :href="mapsUrl(business)" target="_blank" rel="noopener">{{
                  business.address
                }}</a>
              </li>
              <li v-if="business.email">
                <VIcon icon="mdi-email-outline" size="18" aria-hidden="true" />
                <a :href="`mailto:${business.email}`">{{ business.email }}</a>
              </li>
              <li v-for="site in business.websites" :key="site">
                <VIcon icon="mdi-web" size="18" aria-hidden="true" />
                <a :href="site" target="_blank" rel="noopener nofollow">{{ siteLabel(site) }}</a>
              </li>
            </ul>
            <VTable v-if="hours.length" density="compact" class="lead-wa__hours">
              <caption class="text-start text-medium-emphasis">
                Horario que declara
              </caption>
              <tbody>
                <tr v-for="[day, value] in hours" :key="day">
                  <th scope="row">{{ day }}</th>
                  <td class="cu-num">{{ value }}</td>
                </tr>
              </tbody>
            </VTable>
          </section>

          <VAlert v-if="detail.masked" type="info" variant="tonal" class="lead-wa__locked">
            El perfil de WhatsApp y el botón para escribir se ven con el número completo.
            <template #append>
              <VBtn variant="text" :href="offerUrl('completo')" @click.exact.prevent="unlock">
                Ver los números
              </VBtn>
            </template>
          </VAlert>
          <p v-else-if="place && detail.phone && !detail.waUrl && !detail.status" class="cu-note">
            No sabemos si ese teléfono tiene WhatsApp.
          </p>
          <p v-else-if="!place && detail.status === 'yes' && !profile" class="cu-note">
            El perfil de esta cuenta todavía no se leyó; el barrido lo trae en las próximas horas.
          </p>
          <p v-else-if="!place && detail.status === null" class="cu-note">
            Este número todavía no se consultó; el barrido corre cada hora.
          </p>

          <ContactOptOut
            v-if="optoutEndpoint"
            :key="optoutEndpoint"
            :endpoint="optoutEndpoint"
            @removed="emit('removed')"
            @failed="error = FAILED"
          />

          <p class="lead-wa__source text-medium-emphasis">
            <template v-if="place">Teléfono, horario y sitio: Google Maps, ahora mismo. </template>
            <template v-if="place && detail.status && !profile"
              >Si tiene WhatsApp, según el WhatsApp Checker.</template
            >
            <template v-else-if="!place || detail.status"
              >Lo que muestra la cuenta a cualquiera que la agende, leído con el WhatsApp
              Checker.</template
            >
          </p>
        </template>
      </VCardText>

      <VCardActions
        v-if="detail && (!place || telHref || detail.waUrl)"
        class="cu-actions lead-wa__foot"
      >
        <VBtn
          v-if="telHref"
          variant="tonal"
          size="large"
          prepend-icon="mdi-phone-outline"
          :href="telHref"
          data-testid="lead-whatsapp-call"
          @click="emit('channel', 'call')"
        >
          Llamar
        </VBtn>
        <VBtn
          v-if="!place || detail.waUrl"
          color="success"
          variant="flat"
          size="large"
          prepend-icon="mdi-whatsapp"
          :href="detail.waUrl ?? undefined"
          :disabled="!detail.waUrl"
          target="_blank"
          rel="noopener"
          data-testid="lead-whatsapp-write"
          @click="emit('channel', 'whatsapp')"
        >
          Escribir por WhatsApp
        </VBtn>
      </VCardActions>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { siteTimeZone } from '~/utils/format'
import {
  WEEKDAY_LABELS,
  categoryLabel,
  hoursLabel,
  lineTypeLabel,
  verifiedLevelLabel,
  type LeadWaBusiness,
  type LeadWhatsappDetail,
} from '~/utils/leadWhatsapp'
import type { LeadVertical } from '~/utils/propertyLeads'

const props = withDefaults(
  defineProps<{
    vertical?: LeadVertical
    /** `listingId` de viviendas, `key` de autos, `id` de productos: la fila, no el teléfono. */
    rowId?: string | null
    /** El título del aviso, para el primer mensaje que propone el botón. */
    listingTitle?: string | null
    /**
     * Otra API que devuelve el mismo `LeadWhatsappDetail` (la ficha de un auto). Si está, manda
     * sobre `vertical` + `rowId`.
     */
    detailUrl?: string | null
    heading?: string
    /** POST de «¿Es tu número?»: sólo en la mesa de productos, cuyos avisos no tienen ficha. */
    optoutEndpoint?: string | null
    /** De un negocio con ficha en Google Maps: su nombre. */
    placeName?: string | null
  }>(),
  {
    vertical: undefined,
    rowId: null,
    listingTitle: null,
    detailUrl: null,
    heading: 'WhatsApp del contacto',
    optoutEndpoint: null,
    placeName: null,
  }
)
const emit = defineEmits<{ channel: [channel: 'call' | 'whatsapp']; removed: [] }>()
const open = defineModel<boolean>('open', { default: false })
const titleId = useId()
const { smAndDown: compact } = useDisplay()
useOverlayHistory(open)

// La oferta del aporte, como el candado de cada fila de la mesa: misma promoción, su propia entrada.
const { offerUrl, start } = useAdFreeOffer()
const route = useRoute()
function unlock() {
  start('lead-desk-whatsapp', { content_path: route.path }, 'completo')
}
// Con el token de la sesión, como la tabla: sin él la API ve un anónimo y censura todo.
const { authFetch } = useAuthFetch()
const detail = ref<LeadWhatsappDetail | null>(null)
const pending = ref(false)
const error = ref<string | null>(null)
const FAILED = 'No se pudo leer este contacto.'
const loadingLabel = computed(() =>
  props.placeName ? 'Pidiéndole el teléfono a Google Maps…' : 'Leyendo lo que dijo WhatsApp…'
)
let request = 0

const requestUrl = computed(() => {
  if (props.detailUrl) return props.detailUrl
  if (!props.vertical || !props.rowId) return null
  const query = new URLSearchParams({ vertical: props.vertical, id: props.rowId })
  if (props.listingTitle) query.set('title', props.listingTitle)
  return `/api/lead-whatsapp?${query}`
})

async function refresh(): Promise<void> {
  const url = requestUrl.value
  if (!url) return
  const mine = ++request
  pending.value = true
  error.value = null
  try {
    const answer = await authFetch<LeadWhatsappDetail>(url)
    if (mine === request) detail.value = answer
  } catch (failure) {
    if (mine !== request) return
    const { statusCode } = (failure ?? {}) as { statusCode?: number }
    error.value =
      props.placeName && statusCode === 429
        ? 'Hay muchas consultas en este momento. Probá en un minuto, o abrí la ficha en Google Maps.'
        : FAILED
  } finally {
    if (mine === request) pending.value = false
  }
}

watch(
  () => [open.value, requestUrl.value] as const,
  ([isOpen, url], previous) => {
    if (!isOpen || !url) return
    if (previous && previous[1] === url && detail.value) return
    detail.value = null
    void refresh()
  },
  { immediate: true }
)

const profile = computed(() => detail.value?.profile ?? null)
const place = computed(() => detail.value?.place ?? null)
// Llamar sólo con el número entero: uno censurado no se marca.
const telHref = computed(() => {
  const d = detail.value
  if (!d || d.masked) return null
  const digits = d.phone.replace(/[^\d+]/g, '')
  return /^\+?\d{8,15}$/.test(digits) ? `tel:${digits}` : null
})
const business = computed(() => profile.value?.business ?? null)
const accountName = computed(() => business.value?.name ?? profile.value?.name ?? null)
const displayName = computed(() => place.value?.name || accountName.value)
const olderAbout = computed(() =>
  (profile.value?.aboutHistory ?? []).filter(item => item.about !== profile.value?.about)
)

const statusChip = computed(() => {
  const status = detail.value?.status
  if (status !== 'yes' && place.value?.siteWhatsapp)
    return { label: 'WhatsApp en otro número', color: 'success', icon: 'mdi-check-circle' }
  if (status === 'yes')
    return { label: 'Tiene WhatsApp', color: 'success', icon: 'mdi-check-circle' }
  if (status === 'no')
    return { label: 'No tiene WhatsApp', color: undefined, icon: 'mdi-close-circle-outline' }
  return { label: 'Sin verificar', color: undefined, icon: 'mdi-help-circle-outline' }
})

function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString('es-UY', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: siteTimeZone(iso),
      })
    : ''
}

function monthYear(iso: string): string {
  const date = new Date(iso)
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString('es-UY', {
        month: 'long',
        year: 'numeric',
        timeZone: siteTimeZone(iso),
      })
    : ''
}

const facts = computed(() => {
  const d = detail.value
  if (!d) return []
  const out: Array<{ label: string; value: string }> = []
  // Que la cuenta se llame como el negocio dice que el número es suyo.
  if (d.place && accountName.value)
    out.push({ label: 'Nombre en WhatsApp', value: accountName.value })
  if (d.place?.siteWhatsapp)
    out.push({ label: 'WhatsApp de su sitio', value: d.place.siteWhatsapp })
  const line = lineTypeLabel(d.lineType)
  if (line) out.push({ label: 'Línea', value: line })
  if (d.checkedAt) out.push({ label: 'Consultado', value: formatDate(d.checkedAt) })
  const b = business.value
  if (b?.categories.length)
    out.push({ label: 'Rubro', value: b.categories.map(categoryLabel).join(', ') })
  if (b?.memberSince)
    out.push({ label: 'Empresa en WhatsApp desde', value: monthYear(b.memberSince) })
  const level = verifiedLevelLabel(b?.verifiedLevel ?? null)
  if (level) out.push({ label: 'Verificación', value: level })
  if (b?.linkedToFacebook) out.push({ label: 'Facebook', value: 'Cuenta vinculada' })
  if (d.profileAt) out.push({ label: 'Perfil leído', value: formatDate(d.profileAt) })
  return out
})

const hours = computed(() => {
  const config = business.value?.hours
  // El de Google Maps ya está arriba.
  if (!config || place.value?.hours.length) return []
  return WEEKDAY_LABELS.filter(([day]) => config[day]).map(
    ([day, label]) => [label, hoursLabel(config[day]!)] as const
  )
})

function mapsUrl(b: LeadWaBusiness): string {
  if (b.location)
    return `https://www.google.com/maps/search/?api=1&query=${b.location.lat},${b.location.lng}`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address ?? '')}`
}

function siteLabel(url: string): string {
  try {
    const parsed = new URL(url)
    return `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname === '/' ? '' : parsed.pathname}`
  } catch {
    return url
  }
}
</script>

<style scoped>
/* Filas a su alto: sin esto, cuando el perfil no entra en el popup la grilla encoge a 0 la fila
   de la grilla de datos (overflow: hidden la deja sin alto mínimo). */
.lead-wa {
  display: grid;
  grid-auto-rows: max-content;
  gap: 20px;
}
.lead-wa__head {
  display: flex;
  gap: 16px;
  align-items: center;
}
.lead-wa__avatar {
  flex: none;
}
.lead-wa__who {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.lead-wa__name {
  margin: 0;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.lead-wa__phone {
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.lead-wa__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.lead-wa__group {
  display: grid;
  gap: 8px;
}
.lead-wa__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
}
.lead-wa__text {
  margin: 0;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.lead-wa__links {
  display: grid;
  gap: 6px;
}
.lead-wa__links li {
  display: flex;
  gap: 8px;
  align-items: baseline;
  min-width: 0;
  overflow-wrap: anywhere;
}
.lead-wa__hours caption {
  font-size: 0.75rem;
  padding-bottom: 4px;
}
.lead-wa__hours th {
  font-weight: 500;
  width: 40%;
}
.lead-wa__source {
  margin: 0;
  font-size: 0.75rem;
}
.lead-wa__foot .v-btn {
  flex: 1 1 auto;
  min-height: 48px;
}
</style>
