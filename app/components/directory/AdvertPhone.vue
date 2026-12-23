<!--
  «WhatsApp o llamar» en UN aviso cuyo vendedor escribió su teléfono: Marketplace (todos los
  directorios) y motos de Mercado Libre. Se dibuja sólo si hay un número detrás: pregunta una vez a
  /api/advert-contact/<id>/exists, y el número se pide recién al tocar el botón. Lo usan la vista
  rápida de los catálogos (ReviewQuickView.vue), las fichas de motos y computadoras y, para los avisos
  de Facebook, la ficha y la vista rápida de autos (components/cars/SellerPhone.vue). Las viviendas
  tienen el suyo (components/property/PhoneReveal.vue), que junta los avisos de cada portal.

  Sólo en español, como la mesa de contactos. Política: docs/app/PRODUCT_LEADS.md, «El botón de cada
  aviso».
-->
<template>
  <ContactReveal
    v-if="id && exists?.hasContact"
    :key="id"
    :endpoint="advertContactEndpoint(id)"
    :optout-endpoint="advertContactOptOut(id)"
    title="Contactar al vendedor"
    :heading-tag="headingTag"
    :button-label="exists.whatsapp ? 'WhatsApp o llamar' : 'Llamar al vendedor'"
    :button-icon="exists.whatsapp ? 'mdi-whatsapp' : 'mdi-phone-outline'"
    :whatsapp-text="`Hola, te escribo por tu aviso: ${title}`"
    gone-text="El teléfono de este aviso ya no está disponible. Podés escribirle al vendedor desde el aviso original."
    testid="advert-phone"
    @revealed="track('contact_reveal', measured)"
    @channel="channel => track('contact_channel', { ...measured, channel })"
    @removed="track('contact_optout', measured)"
  >
    <template #intro>
      <p class="text-body-2 mb-3">Es el número que el vendedor escribió en su propio aviso.</p>
    </template>
    <template #shown="{ contact }: { contact: PublicAdvertContact }">
      <p class="text-body-2 mb-2" data-testid="advert-phone-source">
        Lo escribió el vendedor en su aviso de
        <a :href="contact.source.url" target="_blank" rel="noopener noreferrer nofollow">{{
          contact.source.name
        }}</a
        >. Leído el {{ formatCarDate(contact.source.observedAt) }}.
      </p>
      <p class="text-body-2 mb-2">
        No señes ni transfieras plata sin ver lo que comprás y a quién se lo comprás.
      </p>
    </template>
  </ContactReveal>
</template>

<script setup lang="ts">
import {
  advertContactEndpoint,
  advertContactId,
  advertContactOptOut,
  type PublicAdvertContact,
} from '~/utils/advertContact'
import { formatCarDate } from '~/utils/cars'

const props = withDefaults(
  defineProps<{
    /** El enlace al aviso original: de ahí sale cuál es. */
    href: string | null | undefined
    /** El título del aviso: abre el mensaje de WhatsApp, así el vendedor sabe por cuál es. */
    title: string
    headingTag?: 'h2' | 'h3' | 'h4'
  }>(),
  { headingTag: 'h2' }
)
const track = useTrack()

const id = computed(() => advertContactId(props.href))
const exists = useContactExists(() => (id.value ? advertContactEndpoint(id.value, 'exists') : null))
const measured = computed(() => ({
  contact_vertical: 'producto',
  contact_source: id.value?.startsWith('fb:') ? 'Facebook Marketplace' : 'Mercado Libre',
}))
</script>
