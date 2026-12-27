<script setup lang="ts">
/**
 * «Ver teléfono» de un negocio con ficha en Google Maps: se pide en vivo al tocar el botón y no se
 * guarda (server/utils/googlePlaceContact.ts). Lo usan las filas de armadores de muebles y las
 * tarjetas de desarmaderos y de /negocios-uruguay, que trae además el horario. El teléfono del vendedor de UN AVISO es otra cosa: `<ContactReveal>`.
 */
const props = withDefaults(
  defineProps<{
    /** GET que devuelve el contacto: 404 = ya no está en el directorio, 429 = demasiadas consultas. */
    endpoint: string
    label?: string
  }>(),
  { label: 'Ver teléfono' }
)

interface PlaceContact {
  ok: boolean
  phone: string | null
  internationalPhone: string | null
  website: string | null
  /** «lunes: 9:00–18:00», un renglón por día. Sólo si ese directorio lo pide. */
  hours?: string[]
}
const state = ref<'idle' | 'loading' | 'done' | 'error' | 'limited'>('idle')
const contact = ref<PlaceContact | null>(null)
const MESSAGE: Partial<Record<typeof state.value, string>> = {
  error: 'No pudimos consultar a Google ahora; abrí la ficha en Maps.',
  limited: 'Muchas consultas seguidas: probá en un minuto.',
}
const NO_PHONE = 'Google no publica un teléfono para este negocio.'
const telHref = computed(() => {
  const number = contact.value?.internationalPhone ?? contact.value?.phone
  return number ? `tel:${number.replace(/[^\d+]/g, '')}` : undefined
})

async function load() {
  if (state.value === 'loading') return
  state.value = 'loading'
  try {
    contact.value = await $fetch<PlaceContact>(props.endpoint)
    state.value = contact.value.ok ? 'done' : 'error'
  } catch (error) {
    state.value = (error as { statusCode?: number })?.statusCode === 429 ? 'limited' : 'error'
  }
}
</script>

<template>
  <span class="gp" data-testid="google-phone">
    <VBtn
      v-if="state !== 'done'"
      variant="text"
      color="primary"
      class="gp__btn cu-btn-flush text-none"
      :loading="state === 'loading'"
      prepend-icon="mdi-phone-outline"
      @click="load"
    >
      {{ label }}
    </VBtn>
    <template v-else-if="contact">
      <a v-if="contact.phone" :href="telHref" class="gp__link">
        <VIcon size="18" aria-hidden="true">mdi-phone-outline</VIcon> {{ contact.phone }}
      </a>
      <a
        v-if="contact.website"
        :href="contact.website"
        target="_blank"
        rel="noopener nofollow"
        class="gp__link"
      >
        Sitio
      </a>
      <span v-if="!contact.phone && !contact.website" class="gp__muted">{{ NO_PHONE }}</span>
      <span class="gp__source">Datos de Google Maps</span>
      <ul v-if="contact.hours?.length" class="gp__hours cu-list-reset" aria-label="Horario">
        <li v-for="day in contact.hours" :key="day">{{ day }}</li>
      </ul>
    </template>
    <span v-if="MESSAGE[state]" class="gp__muted" role="status">{{ MESSAGE[state] }}</span>
  </span>
</template>

<style scoped>
.gp {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0 16px;
  align-items: center;
}
.gp__btn {
  min-height: 44px;
}
.gp__link {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  overflow-wrap: anywhere;
}
.gp__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.gp__muted,
.gp__source {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.gp__source {
  font-size: 0.75rem;
}
/* Un renglón entero para la lista: el teléfono y el sitio quedan arriba. */
.gp__hours {
  flex-basis: 100%;
}
</style>
