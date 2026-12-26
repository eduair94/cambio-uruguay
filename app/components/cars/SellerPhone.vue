<!--
  El teléfono del vendedor de UN aviso. Nunca viene con la página: se pide con un clic a
  /api/cars/contact/<key>, así no queda en el HTML que lee un buscador ni en el payload del
  directorio. La procedencia y la fecha viajan con el número, y la baja está al lado.
  El botón, los números y la baja son los de components/ContactReveal.vue; acá queda lo de autos.
  Política: docs/app/AUTOS_CONTACTOS.md.
-->
<template>
  <ContactReveal
    v-if="car.hasContact"
    :endpoint="`/api/cars/contact/${encodeURIComponent(car.key)}`"
    :optout-endpoint="`/api/cars/contact/${encodeURIComponent(car.key)}/optout`"
    title="Contactar al vendedor"
    :heading-tag="headingTag"
    button-label="Ver teléfono del vendedor"
    :whatsapp-text="`Hola, te escribo por tu aviso: ${car.title}`"
    :gone-text="`El teléfono de este aviso ya no está disponible. Podés escribirle al vendedor desde el aviso en ${car.sourceName}.`"
    testid="car-seller-phone"
    :profile-url="profileUrl"
    @revealed="onRevealed"
    @profile="track('car_contact_profile', { car_source: car.source })"
    @channel="channel => track('car_contact_channel', { channel })"
    @removed="track('car_contact_optout', { car_source: car.source })"
  >
    <template #intro>
      <p class="text-body-2 mb-3">
        {{
          car.sellerType === 'dealer'
            ? 'Es el número de la automotora, tomado de su propio aviso o de su web.'
            : 'Es el número que el vendedor escribió en su propio aviso.'
        }}
      </p>
    </template>
    <template #shown="{ contact }">
      <p class="text-body-2 mb-2">
        {{ provenance(contact) }}
        <a :href="contact.sourceUrl" target="_blank" rel="noopener noreferrer nofollow">{{
          provenanceLink(contact)
        }}</a
        >. Leído el {{ formatCarDate(contact.observedAt) }}.
      </p>
      <p v-if="contact.accountTwins" class="text-body-2 mb-2" data-testid="car-seller-account">
        La cuenta que publica este aviso en {{ car.sourceName }} ofrece
        {{ contact.accountTwins }} de los mismos autos que la web de {{ contact.dealerName }}: por
        eso sabemos que es la misma automotora.
      </p>
      <p v-if="car.condition === 'new'" class="text-body-2 mb-2">
        No señes sin tener por escrito el precio final, la versión y la fecha de entrega.
      </p>
      <p v-else class="text-body-2 mb-2">
        No señes ni transfieras plata sin ver el auto, la libreta y las deudas de la matrícula.
        <NuxtLink :to="localePath('/comprar-auto-con-deuda-uruguay')">Qué revisar antes</NuxtLink>.
      </p>
    </template>
  </ContactReveal>
  <!-- `carcontacts` no guarda números de Facebook: los que el vendedor escribió en su aviso de
       Marketplace están en `advertcontacts`. -->
  <DirectoryAdvertPhone v-else :href="car.permalink" :title="car.title" :heading-tag="headingTag" />
</template>

<script setup lang="ts">
import { formatCarDate } from '~/utils/cars'
import type { PublicCarContact, PublicCarListing } from '~/utils/carsPublic'

const props = withDefaults(
  defineProps<{
    car: PublicCarListing
    /** `h3` en la vista rápida, donde el título del aviso ya es el encabezado. */
    headingTag?: 'h2' | 'h3' | 'h4'
  }>(),
  { headingTag: 'h2' }
)
const localePath = useLocalePath()
const track = useTrack()

function onRevealed(contact: PublicCarContact) {
  track('car_contact_reveal', { car_source: props.car.source, contact_origin: contact.origin })
}

// «Ver quién es»: el perfil de WhatsApp de un celular que la ficha ya muestra de este aviso.
const profileUrl = (phone: string) =>
  `/api/cars/contact/${encodeURIComponent(props.car.key)}/whatsapp?phone=${encodeURIComponent(phone)}`

function provenance(contact: PublicCarContact) {
  if (contact.origin === 'dealer_branch')
    return `Línea comercial de la sucursal ${contact.branchOffice} de ${contact.dealerName}, publicada en`
  return contact.origin === 'dealer_site'
    ? `Número comercial que ${contact.dealerName ?? props.car.sourceName} publica en`
    : `Lo escribió el vendedor en`
}
function provenanceLink(contact: PublicCarContact) {
  if (contact.origin === 'dealer_branch') return 'la web de la automotora'
  return contact.origin === 'dealer_site'
    ? 'su página de contacto'
    : `su aviso de ${props.car.sourceName}`
}
</script>
