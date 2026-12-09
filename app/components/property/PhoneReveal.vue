<!--
  El teléfono del anunciante de UNA vivienda (alquiler o venta), con un clic y sin pasar por el
  portal: llamar y, si es celular, WhatsApp. Es el mismo modelo que autos (components/cars/
  SellerPhone.vue) sobre la misma pieza (components/ContactReveal.vue); la mesa de contactos, con
  muchos números juntos, filtros y descargas, sigue siendo el producto pago.

  - No se dibuja si el contacto público de algún aviso ya trae un teléfono (`publishers`): eso lo muestra
    components/property/AdvertiserContact.vue, y dos bloques de teléfono confunden.
  - La ficha sabe de antemano si hay número (`hasContact`, viene en su payload). La vista rápida y
    el panel del mapa de alquileres no traen la ficha (`probe`): preguntan una vez por aviso a
    `/exists`, que nunca devuelve un número, y el botón aparece sólo si hay algo detrás.

  Sólo en español, como la mesa de contactos. Política: docs/app/PROPERTY_ADVERTISERS.md,
  «El teléfono de un aviso».
-->
<template>
  <ContactReveal
    v-if="visible"
    :key="`${operation}:${propertyKey}`"
    :endpoint="propertyContactEndpoint(operation, propertyKey)"
    :optout-endpoint="propertyContactEndpoint(operation, propertyKey, 'optout')"
    title="Contactar al anunciante"
    :heading-tag="headingTag"
    button-label="Ver teléfono del anunciante"
    :whatsapp-text="`Hola, te escribo por tu aviso${title ? `: ${title}` : ''}`"
    gone-text="El teléfono de este aviso ya no está disponible. Podés contactar al anunciante desde el aviso original."
    testid="property-phone-reveal"
    @revealed="onRevealed"
    @channel="channel => track('contact_channel', { contact_vertical: vertical, channel })"
    @removed="track('contact_optout', { contact_vertical: vertical })"
  >
    <template #intro>
      <p class="text-body-2 mb-3">
        Es el número que la inmobiliaria o el dueño muestra en su propio aviso.
      </p>
    </template>
    <template #shown="{ contact }">
      <p
        v-for="source in contact.sources"
        :key="source.url"
        class="text-body-2 mb-2"
        data-testid="property-phone-source"
      >
        Lo muestra {{ contact.agency || 'el anunciante' }} en su aviso de
        <a :href="source.url" target="_blank" rel="noopener noreferrer nofollow">{{
          source.name
        }}</a
        >. Leído el {{ formatCarDate(source.observedAt) }}.
      </p>
      <p class="text-body-2 mb-2">
        No pagues una seña ni transfieras plata sin ver la vivienda y confirmar quién la ofrece.
      </p>
    </template>
  </ContactReveal>
</template>

<script setup lang="ts">
import { formatCarDate } from '~/utils/cars'
import { publicAdvertiserHasPhone } from '~/utils/propertyAdvertiser'
import {
  propertyContactEndpoint,
  type PropertyContactOperation,
  type PublicPropertyContact,
} from '~/utils/propertyContact'

const props = withDefaults(
  defineProps<{
    operation: PropertyContactOperation
    /** La key pública de la ficha (la de la URL). */
    propertyKey: string
    /** El título del aviso: abre el mensaje de WhatsApp, así el anunciante sabe por cuál es. */
    title?: string | null
    /** Lo que trae el payload de la ficha: hay un número para revelar. */
    hasContact?: boolean
    /** Sin ficha (vista rápida, panel del mapa de alquileres): se pregunta una vez a `/exists`. */
    probe?: boolean
    /** Los avisos cuyo contacto público se muestra en la página: si alguno ya trae teléfono, esto no
     * se dibuja. */
    publishers?: readonly unknown[]
    headingTag?: 'h2' | 'h3' | 'h4'
  }>(),
  { title: null, hasContact: false, probe: false, publishers: () => [], headingTag: 'h2' }
)
const track = useTrack()
const vertical = computed(() => (props.operation === 'rent' ? 'alquiler' : 'venta'))

const shownElsewhere = computed(() =>
  props.publishers.some(publisher => publicAdvertiserHasPhone(publisher))
)
const probed = ref<boolean | null>(null)
const visible = computed(
  () => !shownElsewhere.value && (props.probe ? probed.value === true : props.hasContact)
)

/** Una pregunta por aviso y por visita: pasar de aviso y volver no la repite. */
const known = useState<Record<string, boolean>>('property-phone-exists', () => ({}))

async function askExists() {
  if (!props.probe || shownElsewhere.value) return
  const id = `${props.operation}:${props.propertyKey}`
  if (id in known.value) {
    probed.value = known.value[id]!
    return
  }
  probed.value = null
  try {
    const answer = await $fetch<{ hasContact: boolean }>(
      propertyContactEndpoint(props.operation, props.propertyKey, 'exists'),
      { retry: 0 }
    )
    known.value[id] = answer?.hasContact === true
  } catch {
    // Sin respuesta no hay botón: el aviso original sigue enlazado al lado.
    known.value[id] = false
  }
  // Si mientras tanto se pasó a otro aviso, esta respuesta ya no es la suya.
  if (id === `${props.operation}:${props.propertyKey}`) probed.value = known.value[id]!
}
onMounted(askExists)
watch(() => [props.operation, props.propertyKey], askExists)

function onRevealed(contact: PublicPropertyContact) {
  track('contact_reveal', {
    contact_vertical: vertical.value,
    contact_source: [...new Set(contact.sources.map(source => source.name))].join(','),
  })
}
</script>
