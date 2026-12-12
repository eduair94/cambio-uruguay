<!--
  El teléfono de UN aviso, revelado con un clic: el botón, los números (llamar y, si es celular,
  WhatsApp), la baja «¿Es tu número?» y los estados de espera, error, límite y número retirado.
  Nunca viene con la página: se pide a `endpoint` recién al tocar el botón, así no queda en el HTML
  que lee un buscador ni en el payload de la lista. La procedencia la escribe quien lo usa (slot
  `shown`), porque cada vertical la cuenta distinto; tiene que ir siempre al lado del número.

  Con `profile-url`, cada celular suma «Ver quién es»: el popup de WhatsApp (LeadWhatsappDialog.vue)
  con lo que la cuenta muestra a quien la agenda, y desde ahí llamar o escribir.

  Lo usan components/cars/SellerPhone.vue (autos) y components/property/PhoneReveal.vue (viviendas).
  Política: docs/app/AUTOS_CONTACTOS.md y docs/app/PROPERTY_ADVERTISERS.md.
-->
<template>
  <section class="contact-reveal" :aria-labelledby="titleId" :data-testid="testid">
    <component :is="headingTag" :id="titleId" class="text-subtitle-1 font-weight-bold mb-2">
      {{ title }}
    </component>

    <template v-if="state === 'shown' && contact">
      <ul class="contact-reveal__list">
        <li v-for="phone in contact.phones" :key="phone.value" class="contact-reveal__item">
          <a
            :href="`tel:${phone.value}`"
            class="contact-reveal__number"
            :aria-label="`Llamar al ${phone.display}`"
            @click="emit('channel', 'call')"
          >
            <VIcon icon="mdi-phone-outline" size="20" aria-hidden="true" />
            {{ phone.display }}
          </a>
          <VBtn
            v-if="phone.mobile"
            :href="whatsappHref(phone.value)"
            target="_blank"
            rel="noopener noreferrer nofollow"
            variant="tonal"
            color="success"
            prepend-icon="mdi-whatsapp"
            class="contact-reveal__whatsapp"
            @click="emit('channel', 'whatsapp')"
          >
            WhatsApp
          </VBtn>
          <VBtn
            v-if="phone.mobile && profileUrl"
            variant="text"
            color="link"
            prepend-icon="mdi-account-search-outline"
            class="contact-reveal__whatsapp"
            data-testid="contact-reveal-profile"
            @click="openProfile(phone.value)"
          >
            Ver quién es
          </VBtn>
        </li>
      </ul>
      <LeadWhatsappDialog
        v-if="profileUrl"
        v-model:open="profileOpen"
        :detail-url="profilePhone ? profileUrl(profilePhone) : null"
        heading="Quién es el vendedor"
        @channel="channel => emit('channel', channel)"
      />
      <slot name="shown" :contact="contact" />
      <div class="contact-reveal__optout text-body-2">
        <template v-if="!confirming">
          ¿Es tu número?
          <VBtn variant="text" size="small" color="link" @click="confirming = true">
            Sacalo de este sitio
          </VBtn>
        </template>
        <template v-else>
          Lo dejamos de mostrar en este y en cualquier otro aviso del sitio.
          <span class="contact-reveal__confirm">
            <VBtn color="danger" :loading="removing" @click="optOut"> Sí, sacarlo </VBtn>
            <VBtn variant="text" @click="confirming = false">Cancelar</VBtn>
          </span>
        </template>
      </div>
    </template>

    <p v-else-if="state === 'removed'" class="text-body-2 mb-0" role="status">
      Listo: ese número no se muestra más en este sitio.
    </p>
    <p v-else-if="state === 'gone'" class="text-body-2 mb-0" role="status">
      {{ goneText }}
    </p>

    <template v-else>
      <slot name="intro" />
      <VBtn
        color="primary"
        variant="tonal"
        prepend-icon="mdi-phone-outline"
        :loading="state === 'loading'"
        @click="reveal"
      >
        {{ buttonLabel }}
      </VBtn>
      <p v-if="state === 'limited'" class="text-body-2 mt-2 mb-0" role="alert">
        Hiciste muchas consultas seguidas. Probá de nuevo en unos minutos.
      </p>
      <p v-else-if="state === 'error'" class="text-body-2 mt-2 mb-0" role="alert">
        No pudimos traer el teléfono. Probá de nuevo.
      </p>
    </template>
  </section>
</template>

<script setup lang="ts" generic="T extends { phones: PublicCarContactPhone[] }">
import type { PublicCarContactPhone } from '~/utils/carsPublic'

const props = withDefaults(
  defineProps<{
    /** GET que devuelve el contacto (404 = ya no hay número, 429 = demasiadas consultas). */
    endpoint: string
    /** POST de la baja del número. */
    optoutEndpoint: string
    title: string
    /** `h3` dentro de un popup, `h4` en un panel del mapa: el nivel lo pone la página. */
    headingTag?: 'h2' | 'h3' | 'h4'
    buttonLabel: string
    /** El mensaje con que abre WhatsApp: nombra el aviso, así el anunciante sabe por cuál es. */
    whatsappText: string
    /** Qué decir cuando el número ya no está (404). */
    goneText: string
    testid?: string
    /**
     * La API del popup «Ver quién es» para un celular de este contacto (devuelve un
     * `LeadWhatsappDetail`). Sin ella no hay botón.
     */
    profileUrl?: ((phone: string) => string) | null
  }>(),
  { headingTag: 'h2', testid: undefined, profileUrl: null }
)
const emit = defineEmits<{
  revealed: [contact: T]
  channel: [channel: 'call' | 'whatsapp']
  removed: []
  profile: []
}>()
defineSlots<{
  /** Lo que se lee antes de tocar el botón: de quién es el número. */
  intro?: () => unknown
  /** Al lado del número: de dónde salió, cuándo se leyó y lo que conviene revisar. */
  shown?: (props: { contact: T }) => unknown
}>()

const titleId = useId()
type State = 'idle' | 'loading' | 'shown' | 'gone' | 'limited' | 'error' | 'removed'
const state = ref<State>('idle')
const contact = shallowRef<T | null>(null)
const confirming = ref(false)
const removing = ref(false)

const statusOf = (error: unknown): number | undefined => {
  const failure = error as { statusCode?: number; response?: { status?: number } }
  return failure?.statusCode ?? failure?.response?.status
}

async function reveal() {
  state.value = 'loading'
  try {
    contact.value = (await $fetch(props.endpoint)) as T
    state.value = 'shown'
    emit('revealed', contact.value)
  } catch (error) {
    const status = statusOf(error)
    state.value = status === 404 ? 'gone' : status === 429 ? 'limited' : 'error'
  }
}

async function optOut() {
  removing.value = true
  try {
    await $fetch(props.optoutEndpoint, { method: 'POST' })
    contact.value = null
    state.value = 'removed'
    emit('removed')
  } catch (error) {
    state.value = statusOf(error) === 404 ? 'removed' : 'error'
  } finally {
    removing.value = false
    confirming.value = false
  }
}

const profileOpen = ref(false)
const profilePhone = ref<string | null>(null)
function openProfile(value: string) {
  profilePhone.value = value
  profileOpen.value = true
  emit('profile')
}

const whatsappHref = (value: string): string =>
  `https://wa.me/${value.replace(/^\+/, '')}?text=${encodeURIComponent(props.whatsappText)}`
</script>

<style scoped>
.contact-reveal {
  margin-top: 24px;
  padding: 16px;
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.04);
  overflow-wrap: anywhere;
}
@layer vuetify-overrides.cu-reset {
  :where(.contact-reveal) :where(p, ul),
  :where(.contact-reveal) :slotted(p) {
    margin-top: 0;
  }
}
.contact-reveal__list {
  list-style: none;
  padding: 0;
  margin: 0 0 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.contact-reveal__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}
.contact-reveal__number {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  font-size: 1.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-link));
  text-underline-offset: 4px;
}
.contact-reveal__whatsapp {
  min-height: 44px;
}
.contact-reveal a,
.contact-reveal :slotted(a) {
  color: rgb(var(--v-theme-link));
}
.contact-reveal__optout {
  color: rgba(var(--v-theme-on-surface), 0.76);
}
.contact-reveal__confirm {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.contact-reveal a:focus-visible,
.contact-reveal :slotted(a:focus-visible) {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}
</style>
