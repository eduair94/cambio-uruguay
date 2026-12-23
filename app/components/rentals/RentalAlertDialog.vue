<template>
  <VDialog
    v-model="isOpen"
    :close-on-back="false"
    max-width="560"
    scrollable
    :aria-labelledby="headingId"
    @after-enter="heading?.focus({ preventScroll: true })"
    @after-leave="restoreFocus"
  >
    <VCard variant="elevated" class="rental-alert-dialog">
      <DialogHeader
        ref="heading"
        :title="t(draft?.editingId ? 'editAlert' : 'newAlert')"
        :title-id="headingId"
        :close-label="t('close')"
        :disabled="saving"
        @close="isOpen = false"
      />
      <div v-if="success" class="rental-alert-dialog__body">
        <VAlert type="success" role="status">{{ t(success) }}</VAlert>
        <PwaInstallAction />
        <div>
          <VBtn
            :to="localePath('/cuenta?tab=alerts')"
            variant="text"
            color="link"
            class="cu-btn-flush"
            @click="isOpen = false"
            >{{ t('manage') }}</VBtn
          >
        </div>
      </div>
      <form
        v-else-if="draft"
        id="rental-alert-form"
        class="rental-alert-dialog__body"
        @submit.prevent="submit"
      >
        <section>
          <h3>{{ t(RENTAL_ALERT_KIND_FOLLOW[draft.kind]) }}</h3>
          <RentalAlertSummary :kind="draft.kind" :filters="draft.filters" />
          <p v-if="draft.kind === 'rental-opportunity'" class="rental-alert-dialog__hint">
            {{ t('opportunitiesHint') }}
          </p>
        </section>
        <VAlert v-if="!auth.user || (capabilities && !capabilities.accountEligible)" type="info">
          <p class="rental-alert-dialog__notice-title">
            {{ t(!auth.user ? 'loginTitle' : 'accountRequired') }}
          </p>
          <p class="ma-0">{{ t('loginHint') }}</p>
        </VAlert>
        <LoadingState v-if="alerts.pending.value && !capabilities" :label="t('loading')" />
        <VAlert v-if="alerts.loadError.value" type="warning">
          {{ t('loadError') }}<VBtn variant="text" @click="check()">{{ t('checkAgain') }}</VBtn>
        </VAlert>
        <template v-if="auth.user && capabilities?.accountEligible">
          <section>
            <h3 :id="`${headingId}-where`">{{ t('where') }}</h3>
            <ul
              class="rental-alert-dialog__rows cu-list-reset"
              :aria-labelledby="`${headingId}-where`"
            >
              <li>
                <VIcon icon="mdi-email-outline" aria-hidden="true" />
                <div>
                  <span class="rental-alert-dialog__name">{{ t('email') }}</span>
                  <span class="rental-alert-dialog__hint">{{ emailStatus }}</span>
                </div>
                <VSwitch
                  v-model="draft.channels.email"
                  :aria-label="t('email')"
                  :disabled="(!emailAllowed && !draft.channels.email) || saving"
                  hide-details
                  color="primary"
                />
                <div
                  v-if="capabilities.email && !capabilities.emailVerified"
                  class="rental-alert-dialog__actions"
                >
                  <VBtn variant="outlined" :loading="verifying" @click="verifyEmail">{{
                    t('verifyEmail')
                  }}</VBtn>
                  <VBtn variant="text" :loading="checking" @click="check(true)">{{
                    t('emailChecked')
                  }}</VBtn>
                </div>
              </li>
              <li>
                <VIcon icon="mdi-cellphone" aria-hidden="true" />
                <div>
                  <span class="rental-alert-dialog__name">{{ t('thisDevice') }}</span>
                  <span class="rental-alert-dialog__hint" role="status">{{ pushStatus }}</span>
                </div>
                <VSwitch
                  :model-value="draft.channels.push"
                  :aria-label="t('thisDevice')"
                  :disabled="(!pushOffered && !draft.channels.push) || saving"
                  :loading="enabling ? 'primary' : false"
                  hide-details
                  color="primary"
                  @update:model-value="togglePush"
                />
                <div v-if="pushBlocked" class="rental-alert-dialog__actions">
                  <VBtn variant="outlined" :loading="checking" @click="check()">{{
                    t('deviceUnblocked')
                  }}</VBtn>
                </div>
              </li>
            </ul>
          </section>
          <p v-if="isLead" class="rental-alert-dialog__hint">{{ t('leadDaily') }}</p>
          <!-- Un aviso seguido avisa una vez por cambio: no hay resumen que espaciar. -->
          <section v-if="!isWatch && !isLead">
            <h3 :id="`${headingId}-often`">{{ t('howOften') }}</h3>
            <VBtnToggle
              v-model="draft.frequency"
              mandatory
              divided
              color="primary"
              class="rental-alert-dialog__often"
              :aria-labelledby="`${headingId}-often`"
            >
              <VBtn value="hourly">{{ t('everyHour') }}</VBtn>
              <VBtn value="daily">{{ t('everyDay') }}</VBtn>
            </VBtnToggle>
          </section>
          <ul
            v-if="kindSupportsPriceDrops(draft.kind)"
            class="rental-alert-dialog__rows cu-list-reset"
          >
            <li>
              <VIcon icon="mdi-trending-down" aria-hidden="true" />
              <div>
                <span class="rental-alert-dialog__name">{{ t('alsoDrops') }}</span>
                <span class="rental-alert-dialog__hint">{{ t('alsoDropsHint') }}</span>
              </div>
              <VSwitch
                v-model="draft.priceDrops"
                :aria-label="t('alsoDrops')"
                :disabled="saving"
                hide-details
                color="primary"
                data-testid="rental-alert-price-drops"
              />
            </li>
          </ul>
          <VTextField
            v-if="draft.editingId"
            v-model="draft.name"
            :label="t('name')"
            maxlength="80"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </template>
        <VAlert v-if="notice" type="info" role="status">{{ t(notice) }}</VAlert>
        <VAlert v-if="error" type="error" role="alert">{{ t(error) }}</VAlert>
        <p v-if="alerts.storageFailed.value" class="rental-alert-dialog__hint" role="status">
          {{ t('draftStorageError') }}
        </p>
      </form>
      <footer class="rental-alert-dialog__footer">
        <VBtn v-if="success" variant="text" @click="isOpen = false">{{ t('close') }}</VBtn>
        <VBtn
          v-else-if="!auth.user || (capabilities && !capabilities.accountEligible)"
          color="primary"
          :data-cta="loginCta"
          @click="alerts.signIn()"
          >{{ t('login') }}</VBtn
        >
        <template v-else-if="capabilities?.accountEligible">
          <VBtn
            type="submit"
            form="rental-alert-form"
            color="primary"
            :loading="saving"
            :disabled="!canSave || checking || enabling"
            >{{ t(draft?.editingId && !draft.activateOnSave ? 'saveChannels' : 'activate') }}</VBtn
          >
          <p class="rental-alert-dialog__hint">
            {{ t(canSave ? (isWatch ? 'onlyWatch' : 'onlyNews') : 'selectChannel') }}
          </p>
        </template>
      </footer>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { RENTAL_ALERT_KIND_FOLLOW, rentalAlertMessages } from '~/utils/rentalAlertMessages'
import { kindSupportsPriceDrops } from '~/utils/listingAlerts'
import RentalAlertSummary from './RentalAlertSummary.vue'
import { rentalAlertErrorCode } from '~/composables/useRentalAlerts'
const alerts = useRentalAlerts()
const auth = useAuthStore()
const { enablePush, getPushSupport } = usePushNotifications()
const { t } = useI18n({ useScope: 'local', messages: rentalAlertMessages })
const localePath = useLocalePath()
const headingId = useId()
const heading = ref<{ focus: (options?: FocusOptions) => void } | null>(null)
const isOpen = alerts.open
// Reabierta sola después del login (`recover`) no hay gesto de la persona y no se apila: Atrás
// hace lo de antes. Abierta con un toque, Atrás la cierra.
useOverlayHistory(isOpen)
const draft = alerts.draft
/** «Avisarme si se vende»: un aviso, no una búsqueda; sin frecuencia ni bajas de precio. */
const isWatch = computed(() => draft.value?.kind === 'listing-watch')
/** Búsqueda de una mesa de contactos: siempre diaria (el servidor la fuerza), sin bajas de precio. */
const isLead = computed(() => draft.value?.kind === 'lead-search')
// GA4 `cta_click` and Clarity: rental-alert-login, car-alert-login… (the button, the same way).
const loginCta = computed(
  () => `${(draft.value?.kind ?? 'rental-search').replace(/-search$/, '')}-alert-login`
)
const capabilities = alerts.capabilities
const support = ref<Awaited<ReturnType<typeof getPushSupport>> | null>(null)
const saving = ref(false)
const enabling = ref(false)
const verifying = ref(false)
const checking = ref(false)
const deviceEnabled = ref(false)
const needsInstall = ref(false)
const error = ref('')
const notice = ref('')
const success = ref('')
const emailReady = computed(() =>
  Boolean(
    capabilities.value?.emailAvailable &&
    capabilities.value.emailVerified &&
    capabilities.value.email
  )
)
const pushReady = computed(() =>
  Boolean(capabilities.value?.pushAvailable && capabilities.value.pushRegistered)
)
const previous = computed(() =>
  draft.value?.editingId && !draft.value.activateOnSave
    ? alerts.items.value.find(item => item.id === draft.value?.editingId)
    : undefined
)
// Keeping or removing existing consent remains possible during a channel outage.
// New channels and reactivation still require their current capability checks.
const emailAllowed = computed(() => emailReady.value || previous.value?.channels.email === true)
const pushAllowed = computed(() => pushReady.value || previous.value?.channels.push === true)
const canSave = computed(() =>
  Boolean(
    draft.value &&
    capabilities.value?.accountEligible &&
    (draft.value.channels.email || draft.value.channels.push) &&
    (!draft.value.channels.email || emailAllowed.value) &&
    (!draft.value.channels.push || pushAllowed.value)
  )
)
/** Se puede pedir el permiso acá mismo: el servicio anda y el navegador no lo bloqueó. */
const pushBlocked = computed(() => support.value?.permission === 'denied')
const pushOffered = computed(
  () =>
    pushAllowed.value ||
    Boolean(capabilities.value?.pushAvailable && support.value?.supported && !pushBlocked.value)
)
const emailStatus = computed(() => {
  const account = capabilities.value
  if (!account) return ''
  if (!account.emailVerified) return t('emailUnverified')
  return account.emailAvailable ? (account.email ?? '') : t('emailUnavailable')
})
const pushStatus = computed(() => {
  if (deviceEnabled.value) return t('pushReady')
  if (!capabilities.value?.pushAvailable) return t('pushUnavailable')
  if (pushBlocked.value) return t('deviceBlocked')
  if (support.value && !support.value.supported)
    return t(needsInstall.value ? 'pushInstall' : 'pushUnsupported')
  return pushReady.value ? '' : t('deviceAsk')
})
/**
 * Una alerta NUEVA arranca con el correo verificado encendido; nada se guarda ni se envía hasta
 * «Activar alerta». Nunca al editar ni al reanudar: quien se dio de baja del correo lo vuelve a elegir.
 */
let emailOffered = false
function offerEmail() {
  if (emailOffered || !draft.value || draft.value.editingId || !emailReady.value) return
  emailOffered = true
  if (!draft.value.channels.push) draft.value.channels.email = true
}
/** Encender «Este dispositivo» es pedir el permiso; sin permiso, el interruptor vuelve a apagarse. */
async function togglePush(value: unknown) {
  if (!draft.value) return
  if (!value) draft.value.channels.push = false
  else {
    if (!pushReady.value || !deviceEnabled.value) await enableDevice()
    draft.value.channels.push = deviceEnabled.value || pushReady.value
  }
}
const errorMessage: Record<string, string> = {
  auth_required: 'loginTitle',
  account_required: 'accountRequired',
  email_unverified: 'emailUnverified',
  email_unavailable: 'emailUnavailable',
  push_unavailable: 'pushUnavailable',
  push_not_registered: 'pushError',
  unsupported_filter: 'unsupportedFilter',
  limit_reached: 'limitReached',
  donation_required: 'leadDonationRequired',
  invalid_alert: 'saveError',
  temporarily_unavailable: 'saveError',
  too_many_requests: 'retryLater',
}
async function check(refreshUser = false) {
  if (checking.value) return
  checking.value = true
  try {
    needsInstall.value =
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
      !window.matchMedia('(display-mode: standalone)').matches
    if (refreshUser) await auth.refreshUser()
    const [, currentSupport] = await Promise.all([alerts.refresh(), getPushSupport()])
    support.value = currentSupport
    if (refreshUser && capabilities.value?.emailVerified) notice.value = ''
    offerEmail()
  } catch {
    error.value = 'loadError'
  } finally {
    checking.value = false
  }
}
async function enableDevice() {
  enabling.value = true
  error.value = ''
  notice.value = ''
  try {
    const result = await enablePush()
    deviceEnabled.value = result === 'granted'
    if (result !== 'granted')
      error.value =
        result === 'denied' ? 'pushDenied' : needsInstall.value ? 'pushInstall' : 'pushUnsupported'
    await check()
  } catch {
    error.value = 'pushError'
  } finally {
    enabling.value = false
  }
}
async function verifyEmail() {
  verifying.value = true
  error.value = ''
  notice.value = ''
  try {
    if (await auth.verifyEmail()) notice.value = 'verificationSent'
    else error.value = 'verificationError'
  } catch {
    error.value = 'verificationError'
  } finally {
    verifying.value = false
  }
}
async function submit() {
  if (saving.value) return
  if (!canSave.value) {
    error.value = 'selectChannel'
    return
  }
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const editing = Boolean(draft.value?.editingId)
    // Antes de guardar: guardar descarta el borrador y con él el tipo.
    const watching = isWatch.value
    const result = await alerts.save()
    success.value =
      'alreadyExists' in result && result.alreadyExists
        ? watching
          ? 'alreadyWatching'
          : 'alreadyExists'
        : editing
          ? 'savedChanges'
          : watching
            ? 'createdWatch'
            : 'created'
  } catch (cause) {
    const code = rentalAlertErrorCode(cause)
    error.value =
      (code === 'limit_reached' && isWatch.value
        ? 'limitReachedWatch'
        : code === 'limit_reached' && isLead.value
          ? 'limitReachedLead'
          : errorMessage[code]) || 'saveError'
  } finally {
    saving.value = false
  }
}
function restoreFocus() {
  if (auth.dialogOpen) return
  if (alerts.returnFocusId.value)
    document.getElementById(alerts.returnFocusId.value)?.focus({ preventScroll: true })
}
watch(isOpen, value => {
  if (value) {
    success.value = ''
    error.value = ''
    notice.value = ''
    deviceEnabled.value = false
    emailOffered = false
    void check()
  } else alerts.persist()
})
watch(draft, () => alerts.persist(), { deep: true })
watch(
  () => auth.dialogOpen,
  value => {
    if (!value && alerts.waitingForLogin.value && draft.value) {
      alerts.waitingForLogin.value = false
      isOpen.value = true
    }
  }
)
onMounted(() => {
  alerts.recover()
  // Mounted on first open by RentalAlertDialogHost: the draft begin() just set predates the
  // watcher above, so save it here as the watcher would have.
  if (isOpen.value) {
    alerts.persist()
    void check()
  }
})
</script>

<style scoped>
.rental-alert-dialog {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 24px);
}
.rental-alert-dialog__body {
  display: grid;
  gap: 24px;
  align-content: start;
  min-height: 0;
  padding: 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.rental-alert-dialog__body h3 {
  margin: 0 0 8px;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.5;
}
.rental-alert-dialog__hint {
  display: block;
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.78);
  overflow-wrap: anywhere;
}
.rental-alert-dialog__body > section > .rental-alert-dialog__hint {
  margin-top: 12px;
}
.rental-alert-dialog__notice-title {
  margin: 0;
  font-weight: 700;
}
.rental-alert-dialog__rows {
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-alert-dialog__rows > li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  column-gap: 16px;
  align-items: center;
  min-height: 64px;
  padding: 8px 0;
  border-top: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-alert-dialog__rows .v-icon {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-alert-dialog__name {
  display: block;
  font-weight: 600;
  line-height: 1.5;
}
/* El riel del interruptor termina en el borde del contenido, como los campos y el botón de abajo. */
.rental-alert-dialog__rows :deep(.v-switch .v-selection-control) {
  min-height: 44px;
}
.rental-alert-dialog__actions {
  grid-column: 2 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.rental-alert-dialog__often {
  display: grid;
  grid-template-columns: 1fr 1fr;
  width: 100%;
  height: 48px;
}
.rental-alert-dialog__footer {
  flex: none;
  display: grid;
  gap: 8px;
  padding: 12px 20px 16px;
  border-top: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
  text-align: center;
}
.rental-alert-dialog__footer .v-btn {
  min-height: 48px;
}
.rental-alert-dialog__actions .v-btn {
  min-height: 44px;
}
.rental-alert-dialog :deep(.v-btn__content) {
  white-space: normal;
}
.rental-alert-dialog :deep(input) {
  font-size: var(--cu-font-body);
}
</style>
