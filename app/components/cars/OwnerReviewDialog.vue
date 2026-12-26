<template>
  <VDialog
    v-model="open"
    :max-width="560"
    :fullscreen="smAndDown"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    @after-enter="pow.prepare()"
    @after-leave="restoreFocus"
  >
    <VCard data-testid="car-review-dialog">
      <DialogHeader
        icon="mdi-star-plus-outline"
        title="Calificá tu auto"
        :title-id="titleId"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText>
        <VAlert
          v-if="state === 'sent'"
          type="success"
          variant="tonal"
          data-testid="car-review-sent"
        >
          Gracias, guardamos tu voto. El puntaje se actualiza dos veces por día.
        </VAlert>
        <form v-else :id="formId" class="car-review-form" @submit.prevent="send">
          <div>
            <p class="car-review-form__name notranslate">{{ name }}</p>
            <p :id="`${formId}-stars`" class="car-review-form__question">
              Si lo tenés o lo tuviste, ¿qué tan conforme estás?
            </p>
            <VRating
              v-model="draft.rating"
              :aria-labelledby="`${formId}-stars`"
              item-aria-label="{0} de {1} estrellas"
              active-color="warning"
              color="medium-emphasis"
              size="large"
              hover
              data-testid="car-review-stars"
            />
          </div>
          <div v-for="side in SIDES" :key="side.key">
            <p :id="`${formId}-${side.key}`" class="car-review-form__question">{{ side.label }}</p>
            <VChipGroup
              v-model="draft[side.key]"
              multiple
              column
              selected-class="text-primary"
              :aria-labelledby="`${formId}-${side.key}`"
            >
              <VChip
                v-for="theme in CAR_REVIEW_THEMES"
                :key="theme"
                :value="theme"
                :disabled="draft[side.other].includes(theme)"
                filter
                variant="outlined"
                >{{ CAR_REVIEW_THEME_LABELS[theme] }}</VChip
              >
            </VChipGroup>
          </div>
          <!-- Trampa para bots: una persona no lo ve. -->
          <label class="cu-honeypot" aria-hidden="true">
            Sitio web
            <input
              v-model="draft.website"
              type="text"
              name="website"
              tabindex="-1"
              autocomplete="off"
            />
          </label>
          <VAlert v-if="failure" type="error" density="compact">{{ failure }}</VAlert>
          <p class="car-review-form__note">
            Un voto por conexión y por modelo: si volvés a votar, reemplaza al anterior. No
            guardamos tu nombre ni tu dirección IP.
          </p>
        </form>
      </VCardText>
      <VCardActions class="cu-actions pa-4">
        <VBtn v-if="state === 'sent'" color="primary" variant="flat" @click="open = false">
          Listo
        </VBtn>
        <VBtn
          v-else
          type="submit"
          :form="formId"
          color="primary"
          variant="flat"
          :disabled="!draft.rating"
          :loading="state === 'sending'"
          data-testid="car-review-send"
          >Enviar mi puntaje</VBtn
        >
      </VCardActions>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VRating } from 'vuetify/components'
import {
  CAR_REVIEW_THEMES,
  CAR_REVIEW_THEME_LABELS,
  carReviewVoteOf,
  carReviewsApiPath,
} from '~/utils/carReviews'
import type { PublicCarReviewTheme } from '~/utils/carsPublic'
import {
  createProofSession,
  isBotCheckError,
  type PowChallenge,
  type PowSolution,
} from '~/utils/proofOfWork'

/** «¿Lo tenés? Calificalo»: estrellas y temas de una lista, sin texto libre. */
const props = defineProps<{ slug: string; name: string }>()
const open = defineModel<boolean>('open', { default: false })

const SIDES = [
  { key: 'likes', other: 'dislikes', label: 'Lo mejor (opcional)' },
  { key: 'dislikes', other: 'likes', label: 'Lo peor (opcional)' },
] as const

const { smAndDown } = useDisplay()
const track = useTrack()
const titleId = useId()
const formId = useId()
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)

const empty = () => ({
  rating: 0,
  likes: [] as PublicCarReviewTheme[],
  dislikes: [] as PublicCarReviewTheme[],
  website: '',
})
const draft = reactive(empty())
const state = ref<'idle' | 'sending' | 'sent'>('idle')
const failure = ref('')

const abort = new AbortController()
onBeforeUnmount(() => abort.abort())
const pow = createProofSession(() => $fetch<PowChallenge>('/api/pow/challenge'), abort.signal)

// En la ficha, «anterior/siguiente» reusa el componente: otro modelo empieza de cero.
watch(
  () => props.slug,
  () => {
    Object.assign(draft, empty())
    state.value = 'idle'
    failure.value = ''
  }
)

async function send() {
  const vote = carReviewVoteOf(draft)
  if (state.value !== 'idle' || !vote) return
  const { slug } = props
  failure.value = ''
  state.value = 'sending'
  try {
    await pow.send((solution: PowSolution) =>
      $fetch(carReviewsApiPath(slug), {
        method: 'POST',
        body: { ...vote, website: draft.website, pow: solution },
      })
    )
    state.value = 'sent'
    track('car_review_vote', { model: slug })
  } catch (error) {
    pow.reset()
    state.value = 'idle'
    failure.value = isBotCheckError(error)
      ? 'No pudimos comprobar que no sos un robot. Probá de nuevo.'
      : 'No se pudo guardar tu voto. Probá de nuevo en un rato.'
  }
}
</script>

<style scoped>
.car-review-form {
  display: grid;
  gap: var(--cu-space-5);
}
.car-review-form p {
  margin: 0;
}
.car-review-form__question {
  font-weight: 600;
}
.car-review-form__name {
  font-size: var(--cu-font-lead);
  font-weight: 700;
}
.car-review-form__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
</style>
