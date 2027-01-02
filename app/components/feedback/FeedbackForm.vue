<!--
  The suggestion box and the bug report, one form. Lives on /contacto (#sugerencias, `?tipo=bug`
  preselects the report) and inside the end-of-page question after a "No". No modal: nothing here
  needs to interrupt the page or trap focus, and a link to /contacto#sugerencias works without JS.

  Three kinds as a radio group (VRadioGroup: real radio inputs, so arrows/space work and a screen
  reader announces "1 de 3"), one textarea whose label and example change with the kind, an
  optional email (Reply-To of the mail the owner receives) and, only for a bug, a checked box that
  attaches the technical data — listed in the hint, nothing hidden. Sent → thanks in place, focus
  moves to it, and the Trustpilot link for everyone who wrote (see reviewAskFor in
  utils/siteFeedback.ts: no gating).
-->
<template>
  <section
    :id="anchorId"
    class="feedback-form"
    :class="{ 'feedback-form--embedded': embedded }"
    :aria-labelledby="titleId"
    data-testid="feedback-form"
  >
    <template v-if="sent">
      <p :id="titleId" ref="thanks" class="feedback-form__title" tabindex="-1">
        <VIcon
          icon="mdi-check-circle-outline"
          size="22"
          class="feedback-form__ok"
          aria-hidden="true"
        />
        {{ t('form.sentTitle') }}
      </p>
      <p class="feedback-form__text">
        {{ t('form.sentText') }}
        <template v-if="sentEmail">{{ t('form.sentWithEmail', { email: sentEmail }) }}</template>
      </p>
      <FeedbackReviewAsk
        v-if="reviewMode !== 'none'"
        :mode="reviewMode"
        :trigger="`form_${sentKind}`"
      />
      <VBtn variant="text" color="link" class="feedback-form__again" @click="reset">
        {{ t('form.another') }}
      </VBtn>
    </template>

    <form v-else class="feedback-form__form" novalidate @submit.prevent="send">
      <div v-if="!embedded" class="feedback-form__head">
        <h2 :id="titleId" class="cu-block-title">{{ t('form.title') }}</h2>
        <p class="feedback-form__text">{{ t('form.intro') }}</p>
      </div>
      <p v-else :id="titleId" class="d-sr-only">{{ t('form.title') }}</p>

      <fieldset v-if="!lockKind" class="feedback-form__kinds">
        <legend class="feedback-form__legend">{{ t('form.kindLegend') }}</legend>
        <VRadioGroup v-model="kind" :name="`${uid}-kind`" color="primary" inline hide-details>
          <VRadio
            v-for="option in kindOptions"
            :key="option.value"
            :value="option.value"
            class="feedback-form__kind"
          >
            <template #label>
              <VIcon size="20" class="mr-1" aria-hidden="true">{{ option.icon }}</VIcon>
              {{ t(`form.kinds.${option.value}`) }}
            </template>
          </VRadio>
        </VRadioGroup>
      </fieldset>

      <div v-if="lines.length" class="feedback-form__lines">
        <VTextField
          v-for="line in lines"
          :key="line.key"
          v-model="lineValues[line.key]"
          density="default"
          :label="line.label"
          :placeholder="line.placeholder"
          :maxlength="lineMax(line)"
          :inputmode="line.link ? 'url' : undefined"
          :error-messages="errorField === line.key ? [line.error] : []"
          variant="outlined"
          persistent-placeholder
          hide-details="auto"
          :data-testid="`feedback-line-${line.key}`"
          @update:model-value="errorField === line.key && (errorField = null)"
        />
      </div>

      <VTextarea
        v-model="message"
        density="default"
        :label="prompt?.label ?? t(`form.messageLabel.${kind}`)"
        :placeholder="prompt?.placeholder ?? t(`form.messagePlaceholder.${kind}`)"
        :counter="textMax"
        :maxlength="textMax"
        :error-messages="errorField === 'message' ? [t('form.errors.message')] : []"
        rows="4"
        auto-grow
        variant="outlined"
        persistent-placeholder
        hide-details="auto"
        :autofocus="autofocus"
        data-testid="feedback-message"
        @update:model-value="errorField === 'message' && (errorField = null)"
      />

      <VTextField
        v-model="email"
        density="default"
        :label="t('form.emailLabel')"
        :hint="t('form.emailHint')"
        :error-messages="errorField === 'email' ? [t('form.errors.email')] : []"
        type="email"
        inputmode="email"
        autocomplete="email"
        placeholder="ana@ejemplo.com"
        variant="outlined"
        persistent-placeholder
        persistent-hint
        hide-details="auto"
        data-testid="feedback-email"
        @update:model-value="errorField === 'email' && (errorField = null)"
      />

      <VCheckbox
        v-if="kind === 'bug'"
        v-model="includeTech"
        class="feedback-form__tech"
        color="primary"
        hide-details
      >
        <template #label>
          <span>
            <strong>{{ t('form.techLabel') }}</strong>
            <span class="feedback-form__tech-hint">{{ t('form.techHint') }}</span>
          </span>
        </template>
      </VCheckbox>

      <!-- Honeypot: off-screen, unlabeled for people, skipped by tab. -->
      <div class="cu-honeypot" aria-hidden="true">
        <label>
          Website
          <input v-model="website" type="text" name="website" tabindex="-1" autocomplete="off" />
        </label>
      </div>

      <VAlert v-if="errorText" type="error" density="compact" class="feedback-form__error">
        {{ errorText }}
      </VAlert>

      <div class="feedback-form__actions">
        <VBtn
          type="submit"
          color="primary"
          size="large"
          :loading="sending"
          :disabled="sending"
          data-cta="feedback_send"
          :data-cta-kind="kind"
        >
          {{ t('form.send') }}
          <template #loader>{{ t('form.sending') }}</template>
        </VBtn>
        <p class="feedback-form__privacy">
          {{ t('form.privacy') }}
          <NuxtLink :to="localePath('/privacidad')">{{ t('form.privacyLink') }}</NuxtLink
          >.
        </p>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import {
  MESSAGE_MIN,
  freeTextMax,
  lineMax,
  messageWithLines,
  reviewAskFor,
  type FeedbackLine,
  type FormKind,
} from '~/utils/siteFeedback'
import { siteFeedbackMessages } from '~/utils/siteFeedbackMessages'

const props = withDefaults(
  defineProps<{
    initialKind?: FormKind
    /** Inside another card (the end-of-page question): no heading, no frame. */
    embedded?: boolean
    /** Hides the kind picker (the end-of-page "No" is always a suggestion). */
    lockKind?: boolean
    autofocus?: boolean
    anchorId?: string
    /** The question of the page that embeds the form, when the general one does not fit. */
    prompt?: { label: string; placeholder: string }
    /** Lines asked for over the text, all required. They are sent at the top of the message. */
    lines?: readonly FeedbackLine[]
  }>(),
  {
    initialKind: 'suggestion',
    embedded: false,
    lockKind: false,
    autofocus: false,
    anchorId: undefined,
    prompt: undefined,
    lines: () => [],
  }
)
const emit = defineEmits<{ sent: [kind: FormKind] }>()

const { t } = useI18n({ useScope: 'local', messages: siteFeedbackMessages })
const localePath = useLocalePath()
const track = useTrack()
const feedback = useSiteFeedback()
const route = useRoute()

const uid = useId()
const titleId = `${uid}-title`
const kindOptions = [
  { value: 'suggestion', icon: 'mdi-lightbulb-on-outline' },
  { value: 'bug', icon: 'mdi-bug-outline' },
  { value: 'praise', icon: 'mdi-heart-outline' },
] as const

const kind = ref<FormKind>(props.initialKind)
watch(
  () => props.initialKind,
  value => (kind.value = value)
)
const message = ref('')
const lineValues = ref<Record<string, string>>({})
const textMax = computed(() => freeTextMax(props.lines))
const email = ref('')
useAccountEmail(email)
const includeTech = ref(true)
const website = ref('')
const sending = ref(false)
const sent = ref(false)
const sentKind = ref<FormKind>('suggestion')
const sentEmail = ref('')
/** 'message', 'email' or the key of a line. */
const errorField = ref<string | null>(null)
const errorText = ref('')
const reviewMode = ref<'lead' | 'quiet' | 'none'>('none')
const thanks = ref<HTMLElement | null>(null)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i

async function send() {
  errorText.value = ''
  const written = messageWithLines(props.lines, lineValues.value, message.value)
  if ('error' in written) {
    errorField.value = written.error
    return
  }
  if (message.value.trim().length < MESSAGE_MIN) {
    errorField.value = 'message'
    return
  }
  if (email.value.trim() && !EMAIL_RE.test(email.value.trim())) {
    errorField.value = 'email'
    return
  }
  errorField.value = null
  sending.value = true
  try {
    await feedback.submit({
      kind: kind.value,
      message: written.message,
      email: email.value.trim() || undefined,
      includeTech: kind.value === 'bug' && includeTech.value,
      website: website.value,
    })
    sentKind.value = kind.value
    sentEmail.value = email.value.trim()
    const memory = feedback.remember(route.path)
    reviewMode.value = reviewAskFor(memory, kind.value, Date.now())
    sent.value = true
    track('feedback_sent', { feedback_kind: kind.value, has_email: Boolean(sentEmail.value) })
    emit('sent', kind.value)
    await nextTick()
    thanks.value?.focus()
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode
    errorText.value = status === 429 ? t('form.errors.rate') : t('form.errors.generic', { at: '@' })
  } finally {
    sending.value = false
  }
}

function reset() {
  sent.value = false
  message.value = ''
  lineValues.value = {}
  reviewMode.value = 'none'
}
</script>

<style scoped>
.feedback-form {
  display: grid;
  gap: 16px;
  padding: 24px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.03);
  color: rgb(var(--v-theme-on-surface));
  scroll-margin-top: 88px;
}
.feedback-form--embedded {
  padding: 0;
  border: 0;
  background: none;
}
@layer vuetify-overrides.cu-reset {
  .feedback-form :is(p, h2, fieldset, legend) {
    margin: 0;
  }
}
.feedback-form__form {
  display: grid;
  gap: 20px;
}
.feedback-form__lines {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(240px, 40%)), 1fr));
  gap: 20px 16px;
  align-items: start;
}
.feedback-form__head {
  display: grid;
  gap: 6px;
}

.feedback-form__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--cu-font-lead);
  font-weight: 700;
}
.feedback-form__title:focus-visible {
  outline: 2px solid rgb(var(--v-theme-link));
  outline-offset: 4px;
}
.feedback-form__ok {
  color: var(--cu-success-ink);
}
.feedback-form__text {
  font-size: var(--cu-font-secondary);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.feedback-form__kinds {
  border: 0;
  padding: 0;
  min-width: 0;
}
.feedback-form__legend {
  margin-bottom: 8px !important;
  padding: 0;
  font-size: 0.875rem;
  font-weight: 700;
}
.feedback-form__kind {
  margin-inline-end: 16px;
  font-weight: 600;
}
.feedback-form__tech-hint {
  display: block;
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.feedback-form__error {
  font-size: var(--cu-font-list);
}
.feedback-form__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
}
.feedback-form__privacy {
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.feedback-form__privacy a {
  color: rgb(var(--v-theme-link));
}
.feedback-form__again {
  justify-self: start;
}
</style>
