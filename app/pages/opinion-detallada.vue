<!--
  La opinión detallada del sitio: un enlace que se le manda a quien dejó un comentario vago
  («demasiadas opciones», «no sigue lineamientos de UX/UI», «el contraste no creo que pase») para que
  vuelva concreto y comprobable: qué filtro sobra y cómo lo haría, los pasos para repetir una falla,
  qué elemento cuesta leer, con capturas. `?pagina=<ruta>` completa la página y `?origen=` dice
  dónde se compartió el enlace (whatsapp, correo, redes, otro).

  Sólo en español, noindex, fuera del sitemap, del menú y sin anuncios, como /opinion-alquileres.
  Las preguntas viven en utils/siteReview.ts, la misma lista contra la que valida el servidor
  (server/api/site-review/index.post.ts); las capturas se achican en el navegador
  (utils/screenshotPrep.ts) y el servidor las vuelve a revisar por sus bytes.
-->
<template>
  <VContainer class="review">
    <div class="review__column">
      <template v-if="sent">
        <h1 ref="thanksHeading" tabindex="-1" class="review__title">Gracias, ya llegó.</h1>
        <p class="review__lead">
          Leemos cada respuesta y probamos lo que nos contás. Si dejaste tu correo y nos diste
          permiso, puede que te escribamos para preguntarte algo más.
        </p>
        <VAlert v-if="shotsDropped" type="info" class="mt-6">
          Tu opinión llegó, pero las capturas no se guardaron: hoy llegamos al límite diario. Si son
          importantes, mandalas de nuevo mañana con una línea que diga a qué opinión van.
        </VAlert>
        <VBtn :to="backTo" color="primary" class="mt-6">Volver al sitio</VBtn>
      </template>

      <template v-else>
        <h1 class="review__title">Contanos en detalle qué cambiarías</h1>
        <p class="review__lead">
          Cada respuesta concreta se vuelve un cambio que podemos probar: qué filtro sobra, cómo lo
          harías vos, los pasos para repetir una falla o qué parte cuesta leer. Lleva de 3 a 5
          minutos. Todo es opcional, pero contanos al menos una cosa además de «Dónde»: una
          respuesta o una captura.
        </p>

        <form class="review__form" novalidate @submit.prevent="submit" @focusin="prepare">
          <section
            v-for="group in groupsBeforeShots"
            :key="group.id"
            class="review__group"
            :aria-labelledby="`review-${group.id}`"
          >
            <h2 :id="`review-${group.id}`" class="review__heading">{{ group.title }}</h2>
            <p v-if="group.lead" class="review__group-lead">{{ group.lead }}</p>
            <SurveyQuestionField
              v-for="question in group.questions"
              :key="question.id"
              v-model="answers[question.id]"
              :question="question"
            />
          </section>

          <section class="review__group" aria-labelledby="review-capturas">
            <h2 id="review-capturas" class="review__heading">Capturas</h2>
            <p class="review__group-lead">
              Hasta {{ SITE_REVIEW_SHOTS_MAX }} imágenes PNG, JPG o WebP. Las achicamos en tu
              aparato antes de enviarlas, y eso también les saca los datos de ubicación. No incluyas
              datos personales: sólo las ve el equipo, que las recibe por correo, y de nuestra base
              se borran a los {{ SITE_REVIEW_SHOT_DAYS }} días.
            </p>
            <!-- Never disabled: a disabled field dims its hint and drops the focus it has.
                 pick() refuses what does not fit, with a message per file. -->
            <VFileInput
              ref="fileField"
              v-model="picking"
              :accept="SITE_REVIEW_SHOT_TYPES.join(',')"
              :loading="preparing"
              density="default"
              label="Elegir capturas"
              prepend-icon=""
              prepend-inner-icon="mdi-image-plus-outline"
              multiple
              hide-details="auto"
              :hint="fileHint"
              persistent-hint
              @update:model-value="pick"
            />
            <VAlert
              v-for="(message, index) in shotErrors"
              :key="index"
              type="error"
              density="compact"
              class="mt-3"
              role="alert"
            >
              {{ message }}
            </VAlert>
            <ul
              v-if="shots.length"
              ref="shotList"
              class="review__shots"
              aria-label="Capturas elegidas"
            >
              <li v-for="(shot, index) in shots" :key="shot.id" class="review__shot">
                <VImg
                  :src="shot.dataUrl"
                  :alt="`Captura ${index + 1}: ${shot.name}`"
                  aspect-ratio="1"
                  cover
                  rounded="lg"
                  class="review__thumb"
                />
                <span class="review__shot-name">{{ shot.name }} · {{ kb(shot.bytes) }}</span>
                <VAlert
                  v-if="shotFailure?.id === shot.id"
                  :id="`review-shot-error-${shot.id}`"
                  type="error"
                  density="compact"
                >
                  {{ shotFailure.message }}
                </VAlert>
                <VBtn
                  variant="text"
                  size="small"
                  prepend-icon="mdi-close"
                  class="review__remove"
                  :aria-label="`Quitar la captura ${index + 1}`"
                  :aria-describedby="
                    shotFailure?.id === shot.id ? `review-shot-error-${shot.id}` : undefined
                  "
                  @click="removeShot(index)"
                >
                  Quitar
                </VBtn>
              </li>
            </ul>
          </section>

          <section
            v-for="group in groupsAfterShots"
            :key="group.id"
            class="review__group"
            :aria-labelledby="`review-${group.id}`"
          >
            <h2 :id="`review-${group.id}`" class="review__heading">{{ group.title }}</h2>
            <p v-if="group.lead" class="review__group-lead">{{ group.lead }}</p>
            <SurveyQuestionField
              v-for="question in group.questions"
              :key="question.id"
              v-model="answers[question.id]"
              :question="question"
            />
          </section>

          <section class="review__group" aria-labelledby="review-contacto">
            <h2 id="review-contacto" class="review__heading">Contacto (opcional)</h2>
            <VTextField
              v-model="email"
              type="email"
              density="default"
              label="Tu correo"
              hint="Sólo para responderte. No lo usamos para nada más."
              persistent-hint
              autocomplete="email"
              :error-messages="emailError"
            />
            <VCheckbox
              v-model="contactOk"
              :disabled="!validEmail"
              label="Pueden escribirme para preguntarme más"
              color="primary"
              hide-details
            />
          </section>

          <input
            v-model="website"
            type="text"
            name="website"
            tabindex="-1"
            autocomplete="off"
            class="review__trap"
            aria-hidden="true"
          />

          <div class="review__actions">
            <VAlert v-if="failure" type="error" density="compact" role="alert" class="w-100">
              {{ failure }}
            </VAlert>
            <!-- Enabled even with nothing answered: a disabled button cannot say why. submit()
                 says it next to the button instead. -->
            <VBtn
              type="submit"
              color="primary"
              size="large"
              :loading="sending"
              :disabled="preparing"
            >
              Enviar
            </VBtn>
            <span class="review__count">
              {{ answered }} de {{ SITE_REVIEW_CONTENT_QUESTIONS.length }} respondidas
              <template v-if="shots.length"> · {{ shotCount }}</template>
            </span>
          </div>
        </form>
      </template>
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { VFileInput } from 'vuetify/components'
import { createProofSession, requestErrorReasons, type PowChallenge } from '~/utils/proofOfWork'
import { prepareScreenshot, type ShotPrepError } from '~/utils/screenshotPrep'
import {
  isSiteReviewEmail,
  SITE_REVIEW_CONTENT_QUESTIONS,
  SITE_REVIEW_EMPTY_MESSAGE,
  SITE_REVIEW_GROUPS,
  SITE_REVIEW_SHOT_DAYS,
  SITE_REVIEW_SHOT_TYPES,
  SITE_REVIEW_SHOTS_MAX,
  siteReviewFailure,
  siteReviewHasContent,
  siteReviewPagePath,
  siteReviewSectionFor,
  siteReviewSource,
} from '~/utils/siteReview'
import { isAnswered, type SurveyAnswer } from '~/utils/surveyAnswers'

defineI18nRoute({ locales: ['es'] })

const route = useRoute()

useHead({
  title: 'Contanos en detalle qué cambiarías | Cambio Uruguay',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})

// Capturas van entre "Accesibilidad" y "Prioridad": lo que se vio, antes de priorizar.
const groupsBeforeShots = SITE_REVIEW_GROUPS.filter(group => group.id !== 'prioridad')
const groupsAfterShots = SITE_REVIEW_GROUPS.filter(group => group.id === 'prioridad')

const source = siteReviewSource(route.query.origen)
const pagePath = siteReviewPagePath(route.query.pagina)
const backTo = pagePath || '/'

const answers = reactive<Record<string, SurveyAnswer | undefined>>({})
if (pagePath) {
  answers.url = pagePath
  answers.seccion = siteReviewSectionFor(pagePath) ?? undefined
}

const email = ref('')
const contactOk = ref(false)
const website = ref('')
const sending = ref(false)
const failure = ref('')
const sent = ref(false)
const shotsDropped = ref(false)
const thanksHeading = ref<HTMLElement | null>(null)
const fileField = ref<{ $el?: HTMLElement } | null>(null)
const shotList = ref<HTMLElement | null>(null)

interface Shot {
  id: number
  name: string
  dataUrl: string
  bytes: number
}
const shots = ref<Shot[]>([])
const shotErrors = ref<string[]>([])
/** The screenshot the server refused, shown under its thumbnail. */
const shotFailure = ref<{ id: number; message: string } | null>(null)
const picking = ref<File[]>([])
const preparing = ref(false)
let shotSequence = 0

const PREP_ERROR: Record<ShotPrepError, string> = {
  type: 'no es una imagen PNG, JPG o WebP.',
  'too-big': 'pesa más de 10 MB.',
  unreadable: 'no se pudo abrir como imagen.',
  'still-big': 'sigue pesando demasiado aun achicada. Probá con un recorte.',
}

const shortName = (name: string) => (name.length > 40 ? `${name.slice(0, 37)}…` : name)
const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`
const shotCount = computed(() =>
  shots.value.length === 1 ? '1 captura' : `${shots.value.length} capturas`
)
const fileHint = computed(() => {
  if (shots.value.length >= SITE_REVIEW_SHOTS_MAX)
    return `Ya tenés ${SITE_REVIEW_SHOTS_MAX}, el máximo. Quitá una para sumar otra.`
  return preparing.value ? 'Preparando las capturas…' : ''
})

async function pick(value: File | File[] | null | undefined) {
  const files = Array.isArray(value) ? value : value ? [value] : []
  // Emptying the field below fires this again with nothing: ignored here.
  if (!files.length) return
  picking.value = []
  if (preparing.value) {
    shotErrors.value = ['Esperá a que terminen de prepararse las capturas anteriores.']
    return
  }
  shotErrors.value = []
  preparing.value = true
  try {
    for (const file of files) {
      const name = shortName(file.name || 'imagen')
      if (shots.value.length >= SITE_REVIEW_SHOTS_MAX) {
        shotErrors.value.push(
          `«${name}»: ya hay ${SITE_REVIEW_SHOTS_MAX} capturas, el máximo. Quitá una para sumar otra.`
        )
        continue
      }
      const result = await prepareScreenshot(file)
      if (typeof result === 'string') shotErrors.value.push(`«${name}» ${PREP_ERROR[result]}`)
      else
        shots.value.push({ id: ++shotSequence, name, dataUrl: result.dataUrl, bytes: result.bytes })
    }
  } finally {
    preparing.value = false
  }
}

async function removeShot(index: number) {
  const [removed] = shots.value.splice(index, 1)
  shotErrors.value = []
  // The message next to «Enviar» named this screenshot: it no longer applies.
  if (removed && shotFailure.value?.id === removed.id) {
    shotFailure.value = null
    failure.value = ''
  }
  // The focused button just left the page: focus goes to the next one, the previous one or, with
  // no screenshots left, the file field — never back to the top of the page.
  await nextTick()
  const buttons = shotList.value?.querySelectorAll<HTMLElement>('.review__remove')
  const next = buttons?.[Math.min(index, buttons.length - 1)]
  if (next) next.focus()
  else fileField.value?.$el?.querySelector<HTMLInputElement>('input[type="file"]')?.focus()
}

const answered = computed(
  () => SITE_REVIEW_CONTENT_QUESTIONS.filter(question => isAnswered(answers[question.id])).length
)
const validEmail = computed(() => isSiteReviewEmail(email.value.trim().toLowerCase()))
const emailError = computed(() =>
  email.value.trim() && !validEmail.value ? 'Revisá el correo.' : ''
)
watch(validEmail, valid => {
  if (!valid) contactOk.value = false
})

const abort = new AbortController()
onBeforeUnmount(() => abort.abort())
const proof = createProofSession(() => $fetch<PowChallenge>('/api/pow/challenge'), abort.signal)
// La prueba de trabajo se empieza a resolver al entrar al formulario: al enviar ya está lista.
const prepare = () => {
  if (!sent.value) proof.prepare()
}

async function showFailure(error: unknown) {
  const status =
    (error as { statusCode?: number; response?: { status?: number } })?.statusCode ??
    (error as { response?: { status?: number } })?.response?.status
  const result = siteReviewFailure({
    status,
    reasons: requestErrorReasons(error),
    shotNames: shots.value.map(shot => shot.name),
  })
  failure.value = result.message
  const shot = result.shot === undefined ? undefined : shots.value[result.shot]
  if (!shot) return
  // Also under the thumbnail it is about, with the focus on its «Quitar».
  shotFailure.value = { id: shot.id, message: result.message }
  await nextTick()
  shotList.value?.querySelectorAll<HTMLElement>('.review__remove')[result.shot!]?.focus()
}

async function submit() {
  if (sending.value || preparing.value) return
  failure.value = ''
  shotFailure.value = null
  if (emailError.value) {
    failure.value = emailError.value
    return
  }
  if (!siteReviewHasContent(answers, shots.value.length)) {
    failure.value = SITE_REVIEW_EMPTY_MESSAGE
    return
  }
  sending.value = true
  try {
    const response = await proof.send(pow =>
      $fetch<{ ok: boolean; shotsDropped?: boolean }>('/api/site-review', {
        method: 'POST',
        body: {
          source,
          answers: { ...answers },
          email: email.value.trim(),
          contactOk: contactOk.value,
          shots: shots.value.map(shot => shot.dataUrl),
          website: website.value,
          pow,
        },
      })
    )
    shotsDropped.value = !!response?.shotsDropped
    sent.value = true
    await nextTick()
    thanksHeading.value?.focus()
  } catch (error) {
    await showFailure(error)
    proof.reset()
  } finally {
    sending.value = false
  }
}
</script>

<style scoped>
.review__column {
  max-width: 720px;
}
@layer vuetify-overrides.cu-reset {
  .review :is(h1, h2, p, ul) {
    margin: 0;
  }
}
.review__title {
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.review__title:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 4px;
}
.review__lead {
  margin-top: 16px;
  max-width: 72ch;
  font-size: 1.075rem;
  line-height: 1.65;
  color: rgba(var(--v-theme-on-surface), 0.76);
}
.review__form {
  display: grid;
  /* Between sections 48px, between questions of a section 28px: the sections read as groups. */
  gap: 48px;
  margin-top: 40px;
}
.review__group {
  display: grid;
  gap: 28px;
  min-width: 0;
}
.review__heading {
  font-size: 1.3rem;
  font-weight: 800;
  line-height: 1.25;
}
.review__group-lead {
  /* The lead belongs to its heading: pulled up against the section's gap. */
  margin-top: -20px;
  font-size: 0.95rem;
  line-height: 1.55;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.review__shots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  gap: 16px;
  padding: 0;
  list-style: none;
}
.review__shot {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.review__thumb {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.review__shot-name {
  overflow-wrap: anywhere;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.review__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}
.review__count {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.review__trap {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  opacity: 0;
}
</style>
