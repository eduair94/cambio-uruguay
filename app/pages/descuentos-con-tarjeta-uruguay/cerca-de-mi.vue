<template>
  <VContainer class="nearby py-6" style="max-width: 720px">
    <h1 class="text-h5 font-weight-bold mb-1">¿Tengo descuento acá?</h1>
    <p class="text-body-2 text-medium-emphasis mb-5">
      Un toque y te digo si el comercio donde estás parado tiene descuento con alguna de tus
      tarjetas.
    </p>

    <CollapsibleSection
      v-model:open="pickerOpen"
      class="cards-picker mb-4"
      :title="cards.length ? cardText('selection', { count: cards.length }) : cardText('choose')"
    >
      <p class="text-body-2 text-medium-emphasis mb-3">{{ cardText('hint') }}</p>
      <div
        v-for="group in cardGroups"
        :key="group.id"
        class="cards-picker__row"
        role="group"
        :aria-label="group.name"
      >
        <span class="text-body-2 font-weight-medium">{{ group.name }}</span>
        <div class="d-flex flex-wrap ga-2">
          <VBtn
            v-for="card in group.cards"
            :key="card.id"
            :variant="cards.includes(card.id) ? 'flat' : 'outlined'"
            :color="cards.includes(card.id) ? 'primary' : undefined"
            :aria-pressed="cards.includes(card.id)"
            :aria-label="`${group.name} ${cardKindLabel(group, card)}`"
            size="small"
            class="cards-picker__choice"
            @click="cardsStore.toggle(card.id)"
          >
            {{ cardKindLabel(group, card) }}
          </VBtn>
        </div>
      </div>
      <div class="d-flex align-center flex-wrap ga-2 mt-3">
        <VBtn v-if="cards.length" variant="tonal" color="primary" @click="pickerOpen = false">
          {{ cardText('done') }}
        </VBtn>
        <VBtn v-if="cards.length" variant="text" @click="cardsStore.clear()">
          {{ cardText('clear') }}
        </VBtn>
        <span class="text-caption text-medium-emphasis">{{ cardText('saved') }}</span>
      </div>
    </CollapsibleSection>

    <template v-if="cards.length">
      <VBtn
        v-if="state !== 'ready'"
        color="primary"
        size="large"
        block
        :loading="state === 'locating' || state === 'loading'"
        prepend-icon="mdi-crosshairs-gps"
        class="mb-3"
        @click="locate"
      >
        <!-- Con el servidor cargado la consulta tardó 26 s (21/12/2026): el lector de pantalla no
             puede seguir oyendo «Ver si tengo descuento acá» mientras gira. -->
        {{
          state === 'locating'
            ? 'Buscando dónde estás…'
            : state === 'loading'
              ? 'Buscando comercios cerca…'
              : 'Ver si tengo descuento acá'
        }}
      </VBtn>

      <!-- Permiso denegado o GPS que no responde: la salida es buscar por nombre, no un callejón.
           Sin ubicación no hay lista cercana que filtrar (hasta el 21/12/2026 el campo filtraba esa
           lista vacía y nunca mostraba nada): la búsqueda va al mapa, que la corre sobre todo el
           catálogo con las mismas tarjetas. -->
      <VAlert v-if="state === 'denied'" type="warning" variant="tonal" class="mb-4">
        <div class="text-body-2 mb-2">{{ errorMessage }}</div>
        <div class="text-body-2">
          Buscá el comercio por nombre: te mostramos el descuento que tiene con tus tarjetas.
        </div>
      </VAlert>

      <form v-if="state === 'denied'" class="name-search mb-4" @submit.prevent="searchByName">
        <VTextField
          v-model="query"
          density="comfortable"
          variant="outlined"
          clearable
          hide-details
          enterkeyhint="search"
          label="Nombre del comercio"
          prepend-inner-icon="mdi-magnify"
          data-testid="cerca-name-search"
        />
        <VBtn type="submit" color="primary" :disabled="!query?.trim()" class="text-none">
          Buscar
        </VBtn>
      </form>

      <VTextField
        v-if="state === 'ready'"
        v-model="query"
        density="comfortable"
        variant="outlined"
        clearable
        hide-details
        placeholder="Buscar el comercio por nombre"
        prepend-inner-icon="mdi-magnify"
        class="mb-4"
      />

      <template v-if="state === 'ready'">
        <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-3">
          <span class="text-caption text-medium-emphasis">
            {{ found }} {{ found === 1 ? 'comercio' : 'comercios' }} en {{ radius }} m
          </span>
          <VBtnToggle v-model="radius" density="compact" variant="outlined" divided mandatory>
            <VBtn v-for="r in NEARBY_RADII" :key="r" :value="r" size="small">{{ r }} m</VBtn>
          </VBtnToggle>
        </div>

        <!-- Aviso por cercanía: opcional y explícito, porque sigue la ubicación y deja la pantalla
             prendida. Sólo funciona con la página abierta; un aviso en segundo plano necesitaría
             una app instalada, y la página lo dice en vez de prometerlo. -->
        <VCard variant="tonal" class="watch-card mb-4 pa-3">
          <VSwitch
            :model-value="watching"
            color="primary"
            density="compact"
            hide-details
            inset
            :disabled="!watchSupported"
            @update:model-value="toggleWatch"
          >
            <template #label>
              <span class="text-body-2 font-weight-medium">Avisame mientras camino</span>
            </template>
          </VSwitch>
          <div class="text-caption text-medium-emphasis mt-1">
            <template v-if="!watchSupported"
              >Este navegador no permite seguir la ubicación.</template
            >
            <template v-else-if="watching">
              {{ watchStatusText({ radius, screenKept, systemNotify }) }}
            </template>
            <template v-else-if="watchNote">{{ watchNote }}</template>
            <template v-else>
              Con esta página abierta, te aviso cuando pases cerca de un comercio donde tus tarjetas
              descuentan hoy. Una vez por comercio y por día.
            </template>
          </div>
        </VCard>

        <EmptyResults
          v-if="!visible.length"
          :title="
            query
              ? 'Ningún comercio cerca se llama así'
              : `Ningún comercio con descuento a ${radius} m`
          "
          class="mb-4"
        >
          <template v-if="!query">
            {{
              nothingNear ??
              'En un shopping el GPS suele errarle por varios metros: probá con un radio más grande.'
            }}
          </template>
          <template v-if="!query && widerRadius" #actions>
            <VBtn
              variant="tonal"
              color="primary"
              size="small"
              class="mt-2 text-none"
              @click="radius = widerRadius"
            >
              Buscar a {{ widerRadius }} m
            </VBtn>
          </template>
        </EmptyResults>

        <!-- El veredicto por marca. Una tarjeta por comercio, la respuesta arriba de todo y en
             una línea: esto se lee parado en la caja, con una mano. -->
        <VCard
          v-for="brand in visible"
          :key="brand.brandId"
          variant="outlined"
          class="mb-3 pa-4"
          :class="hasBenefitToday(brand) ? 'verdict-yes' : 'verdict-no'"
        >
          <div class="d-flex align-start justify-space-between ga-3 mb-1">
            <div>
              <div class="text-subtitle-1 font-weight-bold">{{ brand.name }}</div>
              <div class="text-caption text-medium-emphasis">
                {{ distanceLabel(brand.distanceM) }}
                <template v-if="brand.locations > 1"> · {{ brand.locations }} locales acá</template>
                <template v-if="brand.categories.length"> · {{ brand.categories[0] }}</template>
              </div>
            </div>
            <VIcon :color="hasBenefitToday(brand) ? 'success' : 'medium-emphasis'" size="28">
              {{ hasBenefitToday(brand) ? 'mdi-check-circle' : 'mdi-minus-circle-outline' }}
            </VIcon>
          </div>

          <div class="text-body-1 font-weight-medium mb-2">
            {{ verdictFor(brand, isoWeekdayToday()) }}
          </div>

          <div v-for="offer in withBenefit(brand)" :key="offer.bankId" class="text-body-2 mb-1">
            <span class="bank-dot" :style="{ background: offer.color }" aria-hidden="true" />
            <strong>{{ offer.bankName }}</strong>
            <!-- El número de SU tarjeta (con el producto que eligió en el mapa), antes de la frase. -->
            <strong v-if="offerLabel(offer)"> {{ offerLabel(offer) }}</strong>
            <template v-if="offer.debit"> · {{ offer.debit }}</template>
            <template v-if="offer.credit"> · {{ offer.credit }}</template>
            <span v-if="dayLabel(offer.days)" class="text-medium-emphasis">
              ({{ dayLabel(offer.days) }})</span
            >
          </div>

          <NuxtLink
            v-if="brand.pageSlug"
            :to="localePath(`/descuentos-con-tarjeta-uruguay/marca/${brand.pageSlug}`)"
            class="cu-link text-body-2"
          >
            Ver todo lo de {{ brand.name }}
          </NuxtLink>
        </VCard>

        <VBtn variant="text" prepend-icon="mdi-refresh" @click="locate">Volver a medir</VBtn>
      </template>
    </template>

    <p class="text-caption text-medium-emphasis mt-6">
      La ubicación se usa sólo para esta consulta (con el aviso prendido, para cada consulta
      mientras caminás) y no se guarda en ningún lado. El texto de cada beneficio es el que publica
      el emisor.
    </p>

    <VSnackbar v-model="alertShown" location="bottom" :timeout="10000" color="success" multi-line>
      <div class="font-weight-bold">{{ alertTitle }}</div>
      <div class="text-body-2">{{ alertBody }}</div>
      <template #actions>
        <VBtn variant="text" @click="alertShown = false">Cerrar</VBtn>
      </template>
    </VSnackbar>
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BANKOS_BANKS,
  BANKOS_CARDS,
  dayRestrictionLabel,
  isoWeekdayToday,
  type BankosBank,
  type BankosCard,
} from '~/utils/bankos'
import {
  NEARBY_RADII,
  NEARBY_WATCH_MAX_MS,
  alertMessage,
  benefitToday,
  brandsToAlert,
  distanceLabel,
  markAlerted,
  nextRadius,
  nothingNearText,
  shouldRequery,
  verdictFor,
  watchStatusText,
  type NearbyBrand,
  type WatchFix,
} from '~/utils/bankosNearby'
import { useBankosCardsStore } from '~/stores/bankosCards'
import { pickBest, productFor, resolveBenefit } from '~/utils/bankosBenefit'

// Herramienta, no documento: la respuesta depende de dónde está parado quien la abre, así que no
// hay nada que indexar. Va enlazada desde el mapa, no desde el sitemap.
definePageMeta({ layout: 'default' })
useHead({
  title: '¿Tengo descuento acá? | Cambio Uruguay',
  meta: [{ name: 'robots', content: 'noindex, follow' }],
})

const localePath = useLocalePath()
const cardsStore = useBankosCardsStore()
const cards = computed(() => cardsStore.cards)

/** «25%» / «hasta 25%»: lo mejor que le toca con ese emisor, o '' si la frase no trae número. */
function offerLabel(offer: NearbyBrand['yours'][number]): string {
  const best = pickBest(
    (['credit', 'debit'] as const).flatMap(kind => {
      const text = offer[kind]
      if (!text) return []
      const product = productFor(`${offer.bankId}_${kind}`, cardsStore.products)
      return [{ ...resolveBenefit(text, kind, product), bankId: offer.bankId, kind }]
    })
  )
  return best?.label ?? ''
}
// Sin tarjetas elegidas el selector arranca abierto (también en el HTML del servidor, donde todavía
// no se leyó la selección guardada) y se vuelve a abrir cuando se quitan todas: sin tarjetas no hay
// nada más que hacer en la página.
const pickerOpen = ref(!cards.value.length)
watch(
  () => cards.value.length,
  count => {
    if (!count) pickerOpen.value = true
  }
)
const cardGroups = BANKOS_BANKS.map(bank => ({
  ...bank,
  cards: BANKOS_CARDS.filter(card => card.bankId === bank.id),
}))
const { t: cardText } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      choose: 'Elegí tus tarjetas',
      selection: 'Tus tarjetas ({count})',
      hint: 'Marcá las que usás para consultar los descuentos de este lugar. No pedimos números de tarjeta.',
      saved: 'Tu selección queda guardada en este navegador.',
      done: 'Listo',
      clear: 'Quitar todas',
      credit: 'Crédito',
      debit: 'Débito',
      card: 'Tarjeta',
    },
    en: {
      choose: 'Choose your cards',
      selection: 'Your cards ({count})',
      hint: 'Select the cards you use to check discounts here. We never ask for card numbers.',
      saved: 'Your selection is saved in this browser.',
      done: 'Done',
      clear: 'Clear all',
      credit: 'Credit',
      debit: 'Debit',
      card: 'Card',
    },
    pt: {
      choose: 'Escolha seus cartões',
      selection: 'Seus cartões ({count})',
      hint: 'Marque os cartões que você usa para consultar os descontos deste lugar. Não pedimos números de cartão.',
      saved: 'Sua seleção fica salva neste navegador.',
      done: 'Pronto',
      clear: 'Remover todos',
      credit: 'Crédito',
      debit: 'Débito',
      card: 'Cartão',
    },
  },
})

function cardKindLabel(bank: BankosBank, card: BankosCard) {
  if (bank.unique === 'QR') return 'QR'
  if (bank.unique === 'Tarjeta') return cardText('card')
  return cardText(card.type)
}

type State = 'idle' | 'locating' | 'loading' | 'ready' | 'denied'
const state = ref<State>('idle')
const errorMessage = ref('')
const radius = ref<number>(NEARBY_RADII[0])
/** Metros al local más cercano cuando no hay nada en el radio (lo calcula el servidor). */
const nearestM = ref<number | null>(null)
/** The next radius up that reaches the nearest place; none when even the widest does not. */
const widerRadius = computed(() => nextRadius(radius.value, nearestM.value))
const nothingNear = computed(() => nothingNearText(nearestM.value))
const query = ref('')
const brands = ref<NearbyBrand[]>([])
const found = ref(0)
const coords = ref<{ lat: number; lng: number } | null>(null)
let requestSequence = 0

onMounted(() => {
  cardsStore.loadLocal()
  pickerOpen.value = !cards.value.length
  watchSupported.value = Boolean(navigator.geolocation?.watchPosition)
})

/**
 * Una sola lectura, no `watchPosition`.
 *
 * La pregunta es puntual —"¿acá tengo descuento?"— y un seguimiento continuo gastaría batería para
 * reordenar una lista que el visitante está leyendo. El seguimiento existe, pero sólo cuando el
 * visitante prende "Avisame mientras camino" (más abajo). `enableHighAccuracy` sí, porque a 40 m de
 * radio la diferencia entre la celda y el GPS decide la respuesta.
 */
function locate() {
  if (!import.meta.client || !navigator.geolocation) {
    state.value = 'denied'
    errorMessage.value = 'Este navegador no permite compartir la ubicación.'
    return
  }
  state.value = 'locating'
  navigator.geolocation.getCurrentPosition(
    pos => {
      coords.value = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      void fetchNearby()
    },
    err => {
      state.value = 'denied'
      errorMessage.value =
        err.code === err.PERMISSION_DENIED
          ? 'No diste permiso para usar tu ubicación.'
          : 'No se pudo leer tu ubicación (probá al aire libre o con el GPS encendido).'
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
  )
}

// ── Aviso mientras caminás ──────────────────────────────────────────────────────────────────────
// La aritmética (cuándo volver a consultar, a quién avisar, el texto) es pura y está en
// utils/bankosNearby.ts; acá sólo se conecta el GPS, la pantalla y la notificación.

const ALERTED_KEY = 'bankos_nearby_alerted_v1'
const watchSupported = ref(true)
const watching = ref(false)
/** Si el navegador dio el bloqueo de pantalla y el permiso de notificaciones: lo dice el aviso. */
const screenKept = ref(false)
const systemNotify = ref(false)
const watchNote = ref('')
const alertShown = ref(false)
const alertTitle = ref('')
const alertBody = ref('')
let watchId: number | null = null
let watchTimer: ReturnType<typeof setTimeout> | null = null
let lastQueried: WatchFix | null = null
let wakeLock: { release: () => Promise<void> } | null = null

function montevideoDay(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(new Date())
}

function readAlerted(): Record<string, string> {
  try {
    const value = JSON.parse(localStorage.getItem(ALERTED_KEY) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

function rememberAlerted(brandIds: string[]) {
  try {
    localStorage.setItem(
      ALERTED_KEY,
      JSON.stringify(markAlerted(readAlerted(), brandIds, montevideoDay()))
    )
  } catch {
    /* Sin almacenamiento el aviso puede repetirse; no es motivo para cortar. */
  }
}

/** Sin la pantalla prendida el navegador deja de leer el GPS a los segundos, y no hay aviso. */
async function keepScreenOn() {
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> }
  }
  if (!watching.value || wakeLock || !nav.wakeLock || document.visibilityState !== 'visible') return
  wakeLock = await nav.wakeLock.request('screen').catch(() => null)
  screenKept.value = wakeLock !== null
}

function onVisibility() {
  // El navegador suelta el bloqueo al ocultar la pestaña; al volver se pide de nuevo.
  wakeLock = null
  void keepScreenOn()
}

async function toggleWatch(on: boolean | null) {
  if (on) await startWatch()
  else stopWatch()
}

async function startWatch() {
  if (!navigator.geolocation?.watchPosition) return
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    // Se pide acá, con el gesto del visitante, y nunca al cargar la página. Sin permiso el aviso
    // sigue funcionando en la página (cartel y vibración).
    await Notification.requestPermission().catch(() => 'default')
  }
  systemNotify.value = typeof Notification !== 'undefined' && Notification.permission === 'granted'
  // Lo que ya está en pantalla no es novedad: se da por avisado.
  rememberAlerted(
    brandsToAlert(brands.value, {}, montevideoDay(), isoWeekdayToday()).map(b => b.brandId)
  )
  watching.value = true
  watchNote.value = ''
  lastQueried = coords.value ? { ...coords.value, accuracy: 0, at: Date.now() } : null
  watchId = navigator.geolocation.watchPosition(onFix, onWatchError, {
    enableHighAccuracy: true,
    maximumAge: 10000,
    timeout: 30000,
  })
  watchTimer = setTimeout(
    () => stopWatch('Se apagó solo después de 45 minutos, para cuidar la batería.'),
    NEARBY_WATCH_MAX_MS
  )
  document.addEventListener('visibilitychange', onVisibility)
  void keepScreenOn()
}

function stopWatch(note = '') {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId)
  if (watchTimer) clearTimeout(watchTimer)
  watchId = null
  watchTimer = null
  lastQueried = null
  watching.value = false
  watchNote.value = note
  if (import.meta.client) document.removeEventListener('visibilitychange', onVisibility)
  void wakeLock?.release().catch(() => {})
  wakeLock = null
  screenKept.value = false
}

function onFix(pos: GeolocationPosition) {
  const fix: WatchFix = {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: pos.coords.accuracy,
    // La hora de la lectura, no la de su llegada: el navegador puede entregar varias juntas.
    at: pos.timestamp || Date.now(),
  }
  if (!shouldRequery(lastQueried, fix)) return
  lastQueried = fix
  coords.value = { lat: fix.lat, lng: fix.lng }
  void fetchNearby().then(alertNew)
}

function onWatchError(err: GeolocationPositionError) {
  // Un tiempo agotado es una lectura que no llegó; el seguimiento sigue. Lo demás lo apaga.
  if (err.code === err.TIMEOUT) return
  stopWatch(
    err.code === err.PERMISSION_DENIED
      ? 'Se apagó: no diste permiso para seguir tu ubicación.'
      : 'Se apagó: el teléfono dejó de dar la ubicación.'
  )
}

function alertNew() {
  if (!watching.value || state.value !== 'ready') return
  const fresh = brandsToAlert(brands.value, readAlerted(), montevideoDay(), isoWeekdayToday())
  const message = alertMessage(fresh)
  if (!message) return
  rememberAlerted(fresh.map(b => b.brandId))
  alertTitle.value = message.title
  alertBody.value = message.body
  alertShown.value = true
  navigator.vibrate?.([120, 60, 120])
  if (document.visibilityState !== 'visible') void notify(message)
}

/** La notificación del sistema, sólo si la página no está a la vista y hay permiso. */
async function notify(message: { title: string; body: string }) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  const options = {
    body: message.body,
    icon: '/android-chrome-192x192.png',
    // Una sola a la vez: la nueva reemplaza a la anterior en vez de apilarse.
    tag: 'bankos-nearby',
    // `cuRentalAlert` es la marca con la que el service worker abre `url` al tocarla.
    data: { url: window.location.href, cuRentalAlert: true },
  }
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  if (registration) await registration.showNotification(message.title, options).catch(() => {})
  else new Notification(message.title, options)
}

onBeforeUnmount(() => stopWatch())

async function fetchNearby() {
  const request = ++requestSequence
  if (!coords.value || !cards.value.length) {
    brands.value = []
    found.value = 0
    nearestM.value = null
    state.value = 'idle'
    return
  }
  state.value = 'loading'
  try {
    const res = await $fetch<{ brands: NearbyBrand[]; found: number; nearestM?: number | null }>(
      '/api/bankos/cerca',
      {
        query: {
          lat: coords.value.lat,
          lng: coords.value.lng,
          r: radius.value,
          cards: [...cards.value].sort().join(','),
        },
      }
    )
    if (request !== requestSequence) return
    brands.value = res.brands || []
    found.value = res.found || 0
    nearestM.value = res.nearestM ?? null
    state.value = 'ready'
  } catch {
    if (request !== requestSequence) return
    state.value = 'denied'
    errorMessage.value = 'No se pudo consultar el catálogo de descuentos.'
  }
}

// Radio y tarjetas filtran en el servidor. Reusar la ubicación evita otro permiso de GPS;
// la secuencia impide que una consulta anterior reponga beneficios de tarjetas ya quitadas.
watch([radius, () => cards.value.join(',')], () => {
  if (coords.value) void fetchNearby()
})

/** Sin ubicación: la búsqueda por nombre corre en el mapa, con las tarjetas guardadas. */
function searchByName() {
  const q = query.value?.trim()
  if (!q) return
  void navigateTo({ path: localePath('/descuentos-con-tarjeta-uruguay'), query: { q } })
}

const visible = computed(() => {
  const q = query.value?.trim().toLowerCase()
  if (!q) return brands.value
  return brands.value.filter(b => b.name.toLowerCase().includes(q))
})

const withBenefit = (brand: NearbyBrand) => brand.yours.filter(y => y.credit || y.debit)
/** El tilde verde es «hoy sí»: un beneficio de otro día no se marca como respuesta. */
const hasBenefitToday = (brand: NearbyBrand) => benefitToday(brand, isoWeekdayToday())
const dayLabel = (days: number[] | null) => dayRestrictionLabel(days)
</script>

<style scoped>
.name-search {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}
.cards-picker__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding-block: 6px;
}
.cards-picker__choice {
  min-height: 44px;
}
.watch-card :deep(.v-label) {
  opacity: 1;
}
.bank-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-right: 6px;
  vertical-align: middle;
}
</style>
