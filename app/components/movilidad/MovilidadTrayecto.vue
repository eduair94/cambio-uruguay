<!--
  «Calcular en el mapa»: el botón y el popup que llenan los kilómetros por día y las subidas del
  asesor «¿Cuál te conviene?» a partir de una salida y una llegada. Lo usan el de bicicletas y el de
  monopatines, que preguntan lo mismo.

    <MovilidadTrayecto :km="input.kmDia" :terreno="input.terreno" :km-min="2" :km-max="60"
      @usar="…" />

  La cuenta y la regla de las subidas están en utils/trayecto.ts; la ruta y el buscador, en
  server/utils/trayecto.ts (BRouter, OSRM y Photon, sobre OpenStreetMap; esquinas, Google). Nada se aplica hasta que se
  toca «Usar estos datos», y después los controles se siguen moviendo a mano.
-->
<template>
  <div class="trayecto">
    <VBtn
      block
      color="primary"
      variant="tonal"
      prepend-icon="mdi-map-marker-path"
      class="cu-cta-btn"
      aria-haspopup="dialog"
      data-testid="trayecto-abrir"
      @click="open = true"
    >
      Calcular mi trayecto en el mapa
    </VBtn>
    <p class="trayecto__note" aria-live="polite">
      <template v-if="vigente">{{ resumen }}</template>
      <template v-else
        >Marcás de dónde salís y a dónde vas: completa los kilómetros y las subidas.</template
      >
    </p>

    <VDialog
      v-model="open"
      max-width="880"
      :fullscreen="compact"
      scrollable
      :close-on-back="false"
      :aria-labelledby="titleId"
      @after-enter="header?.focus({ preventScroll: true })"
      @after-leave="restoreFocus"
    >
      <VCard data-testid="trayecto-dialogo" data-clarity-mask="true">
        <DialogHeader
          ref="header"
          icon="mdi-map-marker-path"
          title="Tu trayecto"
          :title-id="titleId"
          close-label="Cerrar"
          @close="open = false"
        />
        <VCardText class="trayecto__body">
          <div class="trayecto__fields">
            <MovilidadTrayectoLugar
              v-model="desde"
              label="Salida"
              letra="A"
              data-testid="trayecto-desde"
              @activar="activo = 'desde'"
            />
            <MovilidadTrayectoLugar
              v-model="hasta"
              label="Llegada"
              letra="B"
              data-testid="trayecto-hasta"
              @activar="activo = 'hasta'"
            />
          </div>
          <p class="trayecto__hint">{{ ayuda }}</p>
          <MovilidadTrayectoMap
            :desde="desde"
            :hasta="hasta"
            :linea="ruta?.linea ?? []"
            @marcar="marcar(activo, $event)"
            @mover="marcar"
          />
          <VSwitch
            v-model="idaYVuelta"
            label="Contar ida y vuelta"
            color="primary"
            density="compact"
            hide-details
            inset
          />
          <p v-if="!idaYVuelta" class="trayecto__hint">
            Contamos sólo la ida: sirve si la podés cargar al llegar.
          </p>
          <div aria-live="polite" data-testid="trayecto-resultado">
            <LoadingState v-if="pending" variant="block" label="Calculando la ruta…" />
            <VAlert v-else-if="error" type="warning" variant="tonal">{{ error }}</VAlert>
            <template v-else-if="ruta && cuenta">
              <FactsGrid :facts="facts" />
              <p v-if="cuenta.tope" class="trayecto__hint">
                El asesor llega hasta {{ kmMax }} km por día: usamos ese máximo.
              </p>
              <p v-if="!ruta.subidas" class="trayecto__hint">
                Esta vez no pudimos leer la altura del terreno: las subidas quedan como las tenías.
              </p>
            </template>
          </div>
          <p class="trayecto__sources">
            <template v-for="source in fuentes" :key="source.url">
              <a class="cu-link" :href="source.url" target="_blank" rel="noopener">{{
                source.label
              }}</a
              >.
            </template>
            A esos servicios les mandamos sólo los dos puntos y lo que buscás, para hacer la cuenta.
          </p>
        </VCardText>
        <VCardActions class="trayecto__actions">
          <VBtn variant="text" @click="open = false">Cancelar</VBtn>
          <VBtn
            color="primary"
            variant="flat"
            :disabled="!cuenta || pending"
            data-testid="trayecto-usar"
            @click="usar"
          >
            Usar estos datos
          </VBtn>
        </VCardActions>
      </VCard>
    </VDialog>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { parseRentalReferencePoint } from '~/utils/rentalDistance'
import type { LatLng } from '~/utils/nearbyRates'
import {
  TRAYECTO_TERRENO_LABEL,
  trayectoKmDia,
  trayectoPuntoParam,
  type TrayectoLugar,
  type TrayectoLugaresResponse,
  type TrayectoResponse,
  type TrayectoTerreno,
} from '~/utils/trayecto'

type Extremo = 'desde' | 'hasta'

const props = defineProps<{
  /** Lo que el asesor tiene puesto ahora: el resumen se borra si se corrige a mano. */
  km: number
  terreno: TrayectoTerreno
  kmMin: number
  kmMax: number
}>()
const emit = defineEmits<{
  /** `terreno` es `null` cuando no se conoce la altura: el asesor deja el que tenía. */
  usar: [value: { kmDia: number; terreno: TrayectoTerreno | null }]
}>()

const open = ref(false)
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)
const { smAndDown: compact } = useDisplay()
const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)

const desde = ref<TrayectoLugar | null>(null)
const hasta = ref<TrayectoLugar | null>(null)
/** Qué punto marca el próximo toque en el mapa. */
const activo = ref<Extremo>('desde')
const idaYVuelta = ref(true)
const ruta = ref<TrayectoResponse | null>(null)
const pending = ref(false)
const error = ref('')

const ayuda = computed(() =>
  activo.value === 'desde'
    ? 'Tocá el mapa para marcar la salida (A), o buscala arriba.'
    : hasta.value
      ? 'Tocá el mapa o arrastrá un marcador para corregir.'
      : 'Ahora tocá la llegada (B), o buscala arriba.'
)

const lugares = { desde, hasta }

/** Un toque en el mapa o un marcador arrastrado. El nombre llega después; el punto ya sirve. */
async function marcar(cual: Extremo, raw: LatLng) {
  const point = parseRentalReferencePoint({ refLat: raw.lat, refLng: raw.lng })
  if (!point) {
    error.value = 'Ese punto está fuera de Uruguay.'
    return
  }
  const key = trayectoPuntoParam(point)
  const target = lugares[cual]
  target.value = { id: key, label: 'Punto marcado en el mapa', ...point }
  try {
    const { items } = await $fetch<TrayectoLugaresResponse>('/api/movilidad/lugares', {
      query: { punto: key },
      timeout: 10_000,
      retry: 0,
    })
    // Se queda el punto que se tocó; de Photon sale sólo cómo se llama lo que hay al lado.
    if (items[0] && target.value?.id === key)
      target.value = { ...target.value, label: `Cerca de ${items[0].label}` }
  } catch {
    // Sin nombre el punto vale igual.
  }
}

let request: AbortController | null = null
const par = computed(() =>
  desde.value && hasta.value
    ? { desde: trayectoPuntoParam(desde.value), hasta: trayectoPuntoParam(hasta.value) }
    : null
)
// Por el texto del par y no por el objeto: ponerle nombre a un punto no cambia la ruta.
watch(
  () => (par.value ? `${par.value.desde};${par.value.hasta}` : ''),
  () => void calcular()
)
watch([desde, hasta], () => {
  if (!desde.value) activo.value = 'desde'
  else if (!hasta.value) activo.value = 'hasta'
})

async function calcular() {
  request?.abort()
  request = null
  ruta.value = null
  error.value = ''
  pending.value = false
  if (!par.value) return
  const current = new AbortController()
  request = current
  pending.value = true
  try {
    const found = await $fetch<TrayectoResponse>('/api/movilidad/trayecto', {
      query: par.value,
      signal: current.signal,
      timeout: 25_000,
      retry: 0,
    })
    if (request !== current) return
    if (found.ok) ruta.value = found
    else error.value = found.reason ?? ''
  } catch (cause) {
    if (request !== current) return
    error.value =
      (cause as { statusCode?: number }).statusCode === 429
        ? 'Hay muchas consultas seguidas. Probá en un minuto, o elegí los kilómetros a mano.'
        : 'No pudimos calcular la ruta ahora. Probá de nuevo, o elegí los kilómetros a mano.'
  } finally {
    if (request === current) pending.value = false
  }
}
onScopeDispose(() => request?.abort())

const BUSCADORES = [
  {
    label: 'Buscador de lugares: Photon, sobre OpenStreetMap',
    url: 'https://photon.komoot.io/',
  },
  { label: 'Esquinas: Google Maps', url: 'https://www.google.com/maps' },
]
const fuentes = computed(() => [...(ruta.value?.attribution ?? []), ...BUSCADORES])

const km1 = (value: number) => value.toLocaleString('es-UY', { maximumFractionDigits: 1 })
const cuenta = computed(() =>
  ruta.value?.km
    ? trayectoKmDia(ruta.value.km, idaYVuelta.value, { min: props.kmMin, max: props.kmMax })
    : null
)
const facts = computed(() => {
  const r = ruta.value
  if (!r?.km || !cuenta.value) return []
  return [
    { label: 'Ida', value: `${km1(r.km)} km` },
    { label: 'Por día', value: `${cuenta.value.kmDia} km` },
    ...(r.subidas
      ? [
          { label: 'Subidas', value: TRAYECTO_TERRENO_LABEL[r.subidas.terreno] },
          {
            label: 'Metros que subís',
            value: `${r.subidas.idaM} a la ida, ${r.subidas.vueltaM} a la vuelta`,
          },
        ]
      : []),
  ]
})

const aplicado = ref<{ kmIda: number; kmDia: number; terreno: TrayectoTerreno | null } | null>(null)
const vigente = computed(
  () =>
    aplicado.value !== null &&
    aplicado.value.kmDia === props.km &&
    (aplicado.value.terreno === null || aplicado.value.terreno === props.terreno)
)
const resumen = computed(() => {
  const a = aplicado.value
  if (!a) return ''
  const subidas = a.terreno ? ` y subidas: ${TRAYECTO_TERRENO_LABEL[a.terreno].toLowerCase()}` : ''
  return `Según tu trayecto: ${km1(a.kmIda)} km de ida, ${a.kmDia} km por día${subidas}.`
})

function usar() {
  if (!cuenta.value || !ruta.value?.km) return
  const { kmDia } = cuenta.value
  const terreno = ruta.value.subidas?.terreno ?? null
  aplicado.value = { kmIda: ruta.value.km, kmDia, terreno }
  emit('usar', { kmDia, terreno })
  open.value = false
}
</script>

<style scoped>
.trayecto__note {
  margin: var(--cu-space-2) 0 0;
  font-size: var(--cu-font-meta);
  line-height: 1.45;
}
.trayecto__body {
  display: grid;
  gap: var(--cu-space-4);
}
.trayecto__body p {
  margin: 0;
}
.trayecto__fields {
  display: grid;
  gap: var(--cu-space-3);
}
.trayecto__fields > * {
  min-width: 0;
}
@media (min-width: 600px) {
  .trayecto__fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.trayecto__hint {
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.trayecto__body :deep(.facts-grid) + .trayecto__hint {
  margin-top: var(--cu-space-2);
}
.trayecto__sources {
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-label);
  line-height: 1.5;
}
.trayecto__actions {
  justify-content: flex-end;
  padding: var(--cu-space-3) var(--cu-space-4);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>

<!-- Sin `scoped`: el marcador del mapa lo crea Leaflet y el del campo, otro componente. -->
<style>
.cu-trayecto-pin {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1;
}
.cu-trayecto-pin--A {
  background: #1b5e20;
}
.cu-trayecto-pin--B {
  background: #b71c1c;
}
/* Con la clase de Leaflet: su hoja carga después y le pone display: block. */
.cu-trayecto-pin--map.leaflet-marker-icon {
  display: grid;
  border: 2px solid #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  font-size: 0.95rem;
}
</style>
