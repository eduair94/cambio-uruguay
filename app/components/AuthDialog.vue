<template>
  <VDialog v-model="open" max-width="440" scrollable :aria-labelledby="titleId">
    <VCard variant="elevated">
      <DialogHeader
        :title="$t('auth.login')"
        :title-id="titleId"
        :close-label="$t('cerrar')"
        @close="store.closeDialog()"
      />

      <!-- While Google answers, the form is not shown: on a phone the Google window is another tab,
           and coming back to the full sign-in form read as "sign in again" until Firebase got the
           session a few seconds later. -->
      <VCardText v-if="store.googlePending" class="auth-pending" role="status" aria-live="polite">
        <VProgressCircular indeterminate color="primary" size="40" />
        <p class="auth-pending__title">{{ $t('auth.googlePending') }}</p>
        <p class="auth-pending__hint">{{ $t('auth.googlePendingHint') }}</p>
      </VCardText>

      <!-- The saved session is still loading: no form, and the dialog closes itself when it arrives
           (stores/auth.ts, setUser). -->
      <VCardText
        v-else-if="store.sessionPending"
        class="auth-pending"
        role="status"
        aria-live="polite"
      >
        <VProgressCircular indeterminate color="primary" size="40" />
        <p class="auth-pending__title">{{ $t('auth.sessionPending') }}</p>
      </VCardText>

      <VCardText v-else>
        <!-- Why we ask, when the reader came for something specific: «Quitar anuncios» needs an
             account, and the generic «favorites» line read as if the button had done something
             else. -->
        <p class="auth-benefit">
          {{
            adFree ? $t('engagementAccount.signInAdFree') : $t('engagementAccount.signInBenefit')
          }}
        </p>
        <VBtn
          block
          color="primary"
          class="mb-2"
          prepend-icon="mdi-google"
          :loading="store.googlePending"
          @click="store.signInWithGoogle()"
        >
          {{ $t('auth.continueGoogle') }}
        </VBtn>

        <VBtn
          block
          variant="flat"
          class="mb-4 discord-btn"
          prepend-icon="$discord"
          :disabled="store.googlePending"
          @click="goDiscord"
        >
          {{ $t('auth.continueDiscord') }}
        </VBtn>

        <VTabs v-model="tab" grow class="mb-2 auth-tabs">
          <VTab value="password">{{ $t('auth.tabPassword') }}</VTab>
          <VTab value="magic">{{ $t('auth.tabMagic') }}</VTab>
        </VTabs>

        <VTabsWindow v-model="tab">
          <VTabsWindowItem value="password">
            <VTextField
              v-model="email"
              :label="$t('auth.email')"
              type="email"
              autocomplete="email"
              variant="outlined"
              density="comfortable"
              class="mt-3"
            />
            <VTextField
              v-model="password"
              :label="$t('auth.password')"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              variant="outlined"
              density="comfortable"
            >
              <template #append-inner>
                <VBtn
                  :icon="showPassword ? 'mdi-eye-off' : 'mdi-eye'"
                  variant="text"
                  size="small"
                  density="comfortable"
                  :aria-label="$t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')"
                  :aria-pressed="showPassword"
                  @click="showPassword = !showPassword"
                />
              </template>
            </VTextField>
            <div class="auth-password-actions d-flex flex-wrap ga-2">
              <VBtn
                color="primary"
                variant="flat"
                :disabled="store.googlePending"
                @click="store.signInWithEmail(email, password)"
              >
                {{ $t('auth.signIn') }}
              </VBtn>
              <VBtn
                color="primary"
                variant="tonal"
                :disabled="store.googlePending"
                @click="store.register(email, password)"
              >
                {{ $t('auth.register') }}
              </VBtn>
            </div>
            <VBtn
              variant="text"
              size="small"
              class="mt-2 cu-btn-flush"
              :disabled="store.googlePending"
              @click="store.resetPassword(email)"
            >
              {{ $t('auth.forgotPassword') }}
            </VBtn>
          </VTabsWindowItem>

          <VTabsWindowItem value="magic">
            <VTextField
              v-model="email"
              :label="$t('auth.email')"
              type="email"
              autocomplete="email"
              variant="outlined"
              density="comfortable"
              class="mt-3"
            />
            <VBtn
              color="primary"
              variant="flat"
              :disabled="store.googlePending"
              @click="store.sendMagicLink(email)"
            >
              {{ $t('auth.sendMagicLink') }}
            </VBtn>
          </VTabsWindowItem>
        </VTabsWindow>

        <p class="auth-choice">{{ $t('engagementAccount.signInChoice') }}</p>

        <VAlert
          v-if="store.notice"
          type="success"
          variant="tonal"
          density="comfortable"
          class="mt-4"
        >
          {{ $t(store.notice) }}
        </VAlert>
        <VAlert v-if="store.error" type="error" variant="tonal" density="comfortable" class="mt-4">
          {{ errorMessage }}
        </VAlert>

        <!-- Not when the step needs an account. On the way to removing ads, for one: a guest account
             lives in this browser only, so the benefit would not reach the reader's other devices
             and would be lost with the site data. -->
        <template v-if="!store.dialogReason">
          <VDivider class="my-4" />
          <VBtn
            block
            variant="text"
            size="small"
            prepend-icon="mdi-incognito"
            :disabled="store.googlePending"
            @click="store.signInAsGuest()"
          >
            {{ $t('auth.continueGuest') }}
          </VBtn>
        </template>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
const store = useAuthStore()
const { t, te } = useI18n()
// The site's own messages are i18n keys (auth.discordUnverified, set by plugins/discordToken);
// Firebase reports codes (auth/wrong-password…), shown after the generic text as before, except
// the ones the reader can act on, which get their own sentence.
const FIREBASE_MESSAGES: Record<string, string> = {
  'auth/popup-blocked': 'auth.popupBlocked',
  'auth/web-storage-unsupported': 'auth.storageBlocked',
}
const errorMessage = computed(() => {
  const code = store.error
  if (!code) return ''
  const known = FIREBASE_MESSAGES[code]
  if (known) return t(known)
  return te(code) ? t(code) : `${t('auth.error')} (${code})`
})
const titleId = useId()
const adFree = computed(() => store.dialogReason === 'ad-free')
const tab = ref('password')
const email = ref('')
const password = ref('')
const showPassword = ref(false)

const open = computed({
  get: () => store.dialogOpen,
  set: v => (v ? store.openDialog() : store.closeDialog()),
})

// Full-page navigation kicks off the server-side Discord OAuth2 flow.
const goDiscord = () => {
  window.location.href = '/api/auth/discord/start'
}
</script>

<style scoped>
.auth-pending {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding-block: 32px;
}
.auth-pending__title {
  margin: 20px 0 8px;
  font-weight: 600;
}
.auth-pending__hint {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.78);
}
.auth-benefit {
  margin: 0 0 20px;
  line-height: 1.6;
}
.auth-choice {
  margin: 20px 0 0;
  font-size: 0.875rem;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.78);
}
.auth-password-actions .v-btn {
  flex: 1 1 auto;
}
/* Two long labels in a 440 px dialog: on a phone the second one was cut («ENLACE |»). Sentence
   case and wrapping keep both whole in every locale. */
.auth-tabs :deep(.v-tab) {
  text-transform: none;
  letter-spacing: normal;
}
.auth-tabs :deep(.v-tab .v-btn__content) {
  white-space: normal;
  text-align: center;
  line-height: 1.25;
}
.discord-btn {
  background-color: #5865f2;
  color: #fff;
}
</style>
