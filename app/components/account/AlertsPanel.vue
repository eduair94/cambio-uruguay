<template>
  <div class="account-alerts">
    <section :aria-labelledby="`${id}-rates`">
      <h2 :id="`${id}-rates`">{{ t('rates') }}</h2>
      <!-- A failed read is not "no alerts": saying so would invite creating them again. -->
      <VAlert v-if="loadFailed" type="warning" class="mt-4" role="status">{{
        $t('alerts.loadFailed')
      }}</VAlert>
      <p v-if="!alerts.length && !loadFailed" class="account-alerts__hint">
        {{ $t('alerts.empty') }}
      </p>
      <RowList v-if="alerts.length" stack class="mt-4">
        <RowItem v-for="a in alerts" :key="a._id" icon="mdi-bell-outline">
          {{ sentence(a) }}
          <template #subtitle>
            <template v-if="!hasChannel(a)">
              <!-- The email unsubscribe link can leave an alert with no channel: say so, offer email back. -->
              {{ $t('alerts.noChannel') }}
              <VBtn
                variant="text"
                size="small"
                color="link"
                class="account-alerts__again"
                :loading="restoring === a._id"
                @click="emailAgain(a)"
                >{{ $t('alerts.emailAgain') }}</VBtn
              >
            </template>
            <template v-else>{{ a.active ? detail(a) : t('paused') }}</template>
          </template>
          <template #append>
            <StateSwitch
              :model-value="a.active"
              :label="t('switchLabel', { name: sentence(a) })"
              :disabled="!hasChannel(a) && !a.active"
              :change="(v: boolean) => toggle(a, v)"
            />
            <RemoveBtn :label="t('removeLabel', { name: sentence(a) })" @click="remove(a)" />
          </template>
        </RowItem>
      </RowList>

      <VBtn
        v-if="!formOpen"
        block
        variant="tonal"
        color="link"
        prepend-icon="mdi-plus"
        class="account-alerts__new"
        @click="formOpen = true"
        >{{ t('newRate') }}</VBtn
      >
      <VCard v-else variant="outlined" class="account-alerts__form">
        <div class="account-alerts__fields">
          <VSelect
            v-model="form.currency"
            :items="currencyItems"
            :label="$t('alerts.currency')"
            hide-details
          />
          <VSelect v-model="form.kind" :items="kindItems" :label="$t('alerts.kind')" hide-details />
          <VSelect v-model="form.op" :items="opItems" :label="t('when')" hide-details />
          <VTextField
            v-model.number="form.target"
            type="number"
            step="any"
            inputmode="decimal"
            prefix="$"
            :label="$t('alerts.target')"
            hide-details
          />
        </div>
        <VChipGroup
          v-model="formChannels"
          multiple
          column
          filter
          selected-class="text-link"
          :aria-label="$t('alerts.channels')"
        >
          <VChip value="email" size="large" variant="outlined">{{ $t('alerts.email') }}</VChip>
          <VChip value="push" size="large" variant="outlined">{{ t('device') }}</VChip>
          <VChip value="telegram" size="large" variant="outlined">{{ $t('tg.telegram') }}</VChip>
        </VChipGroup>
        <VAlert v-if="createFailed" type="error" density="compact" role="alert">{{
          t('createFailed')
        }}</VAlert>
        <div class="account-alerts__actions">
          <VBtn variant="text" color="link" @click="formOpen = false">{{ t('cancel') }}</VBtn>
          <VBtn
            color="primary"
            :loading="creating"
            :disabled="!formChannels.length || !(form.target > 0)"
            @click="create"
            >{{ $t('alerts.create') }}</VBtn
          >
        </div>
      </VCard>
    </section>

    <section :aria-labelledby="`${id}-channels`">
      <h2 :id="`${id}-channels`">{{ t('channels') }}</h2>
      <VAlert v-if="pushMsg" :type="pushType" class="mt-4" role="status">{{ pushMsg }}</VAlert>
      <RowList stack class="mt-4">
        <RowItem icon="mdi-cellphone">
          {{ t('device') }}
          <template #subtitle>{{ deviceStatus }}</template>
          <template #append>
            <StateSwitch
              :model-value="deviceLinked && !registrationFailed"
              :label="t('deviceSwitch')"
              :disabled="!deviceLinked && !deviceCanAsk"
              :change="(v: boolean) => (v ? enable() : disable())"
            />
          </template>
        </RowItem>
        <AccountTelegramLink @change="newsletter?.refresh()" />
        <AccountNewsletterPanel ref="newsletter" />
        <AccountMarketingPanel />
      </RowList>
    </section>

    <UndoSnackbar :undo="undo" testid="rate-alert-undo" />
  </div>
</template>

<script setup lang="ts">
import { currencyDisplayName, type CurrencyCode, type CurrencyLang } from '~/utils/currencyPages'

const { authFetch } = useAuthFetch()
const auth = useAuthStore()
const { enablePush, disablePush, getPushSupport } = usePushNotifications()
const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      rates: 'Alertas de cotización',
      newRate: 'Nueva alerta de cotización',
      when: 'Avisame si está a',
      cancel: 'Cancelar',
      paused: 'Pausada: no te estamos avisando',
      switchLabel: 'Alerta activa: {name}',
      removeLabel: 'Eliminar alerta: {name}',
      removed: 'Alerta eliminada',
      removeFailed: 'No pudimos eliminar la alerta: sigue como estaba.',
      createFailed: 'No pudimos crear la alerta. Probá de nuevo en un rato.',
      channels: 'Por dónde te llegan',
      device: 'Este dispositivo',
      deviceSwitch: 'Notificaciones en este dispositivo',
      deviceOn: 'Notificaciones habilitadas',
      deviceOff: 'Sin notificaciones',
      deviceDenied: 'Notificaciones bloqueadas en el navegador',
      deviceUnsupported: 'Este navegador no las recibe',
      buy: 'Mejor compra',
      sell: 'Mejor venta',
      'op>=': 'Igual o más de',
      'op>': 'Más de',
      'op<=': 'Igual o menos de',
      'op<': 'Menos de',
      'is>=': '{currency} a $\u00A0{n} o más',
      'is>': '{currency} a más de $\u00A0{n}',
      'is<=': '{currency} a $\u00A0{n} o menos',
      'is<': '{currency} a menos de $\u00A0{n}',
    },
    en: {
      rates: 'Rate alerts',
      newRate: 'New rate alert',
      when: 'Tell me when it is',
      cancel: 'Cancel',
      paused: 'Paused: we are not notifying you',
      switchLabel: 'Alert on: {name}',
      removeLabel: 'Delete alert: {name}',
      removed: 'Alert deleted',
      removeFailed: 'We could not delete the alert: it is still there.',
      createFailed: 'We could not create the alert. Please try again shortly.',
      channels: 'How they reach you',
      device: 'This device',
      deviceSwitch: 'Notifications on this device',
      deviceOn: 'Notifications enabled',
      deviceOff: 'No notifications',
      deviceDenied: 'Notifications blocked in the browser',
      deviceUnsupported: 'This browser cannot receive them',
      buy: 'Best buy',
      sell: 'Best sell',
      'op>=': 'At or above',
      'op>': 'Above',
      'op<=': 'At or below',
      'op<': 'Below',
      'is>=': '{currency} at $\u00A0{n} or more',
      'is>': '{currency} above $\u00A0{n}',
      'is<=': '{currency} at $\u00A0{n} or less',
      'is<': '{currency} below $\u00A0{n}',
    },
    pt: {
      rates: 'Alertas de cotação',
      newRate: 'Novo alerta de cotação',
      when: 'Avise se estiver',
      cancel: 'Cancelar',
      paused: 'Pausado: não estamos avisando você',
      switchLabel: 'Alerta ativo: {name}',
      removeLabel: 'Excluir alerta: {name}',
      removed: 'Alerta excluído',
      removeFailed: 'Não conseguimos excluir o alerta: ele continua como estava.',
      createFailed: 'Não conseguimos criar o alerta. Tente novamente em instantes.',
      channels: 'Por onde chegam',
      device: 'Este dispositivo',
      deviceSwitch: 'Notificações neste dispositivo',
      deviceOn: 'Notificações habilitadas',
      deviceOff: 'Sem notificações',
      deviceDenied: 'Notificações bloqueadas no navegador',
      deviceUnsupported: 'Este navegador não as recebe',
      buy: 'Melhor compra',
      sell: 'Melhor venda',
      'op>=': 'Igual ou acima de',
      'op>': 'Acima de',
      'op<=': 'Igual ou abaixo de',
      'op<': 'Abaixo de',
      'is>=': '{currency} a $\u00A0{n} ou mais',
      'is>': '{currency} acima de $\u00A0{n}',
      'is<=': '{currency} a $\u00A0{n} ou menos',
      'is<': '{currency} abaixo de $\u00A0{n}',
    },
  },
})
const { t: tSite } = useI18n({ useScope: 'global' })
const id = useId()
const undo = useUndo()
const newsletter = ref<{ refresh: () => Promise<void> } | null>(null)
const track = useTrack()

const currencyName = (code: string) =>
  currencyDisplayName(code as CurrencyCode, locale.value as CurrencyLang)
const currencyItems = computed(() =>
  ['USD', 'EUR', 'BRL', 'ARS'].map(value => ({ title: currencyName(value), value }))
)
const kindItems = computed(() => [
  { title: tSite('alerts.bestBuy'), value: 'bestBuy' },
  { title: tSite('alerts.bestSell'), value: 'bestSell' },
])
const opItems = computed(() =>
  ['>=', '>', '<=', '<'].map(value => ({ title: t(`op${value}`), value }))
)

/** «Dólar a $ 41 o más»: the alert as a sentence, not as `USD >= 41`. */
const sentence = (a: any) =>
  t(`is${a.op}`, {
    currency: currencyName(a.currency),
    n: new Intl.NumberFormat(dateLocale(locale.value), { maximumFractionDigits: 4 }).format(
      a.target
    ),
  })
/** «Mejor compra · Correo · Telegram». */
const detail = (a: any) =>
  [
    t(a.kind === 'bestBuy' ? 'buy' : 'sell'),
    a.channels.email ? tSite('alerts.email') : '',
    a.channels.push ? t('device') : '',
    a.channels.telegram ? tSite('tg.telegram') : '',
  ]
    .filter(Boolean)
    .join(' · ')

const alerts = ref<any[]>([])
const creating = ref(false)
const pushMsg = ref('')
const pushType = ref<'success' | 'error' | 'info'>('info')
const pushBusy = ref(false)
const support = ref<Awaited<ReturnType<typeof getPushSupport>> | null>(null)
const deviceLinked = ref(false)
const registrationFailed = ref(false)
/** The browser can still ask for the permission, or already has it. */
const deviceCanAsk = computed(
  () => Boolean(support.value?.supported) && support.value?.permission !== 'denied'
)
const deviceStatus = computed(() => {
  if (deviceLinked.value && !registrationFailed.value) return t('deviceOn')
  if (support.value?.permission === 'denied') return t('deviceDenied')
  if (support.value && !support.value.supported) return t('deviceUnsupported')
  return t('deviceOff')
})

const formOpen = ref(false)
const formChannels = ref<string[]>(['push', 'email'])
const createFailed = ref(false)
const form = reactive({
  currency: 'USD',
  kind: 'bestBuy',
  op: '>=' as string,
  target: 41,
})

const loadFailed = ref(false)

async function load() {
  // A failed read keeps what is on screen and says so: emptying it would show "no alerts yet" and
  // invite the visitor to create them again (review, 2026-11-08).
  const fresh = await authFetch<any[]>('/api/me/alerts').catch(() => null)
  loadFailed.value = !fresh
  if (fresh) alerts.value = fresh
}

async function create() {
  creating.value = true
  createFailed.value = false
  try {
    await authFetch('/api/me/alerts', {
      method: 'POST',
      body: {
        currency: form.currency,
        kind: form.kind,
        op: form.op,
        target: form.target,
        channels: {
          push: formChannels.value.includes('push'),
          email: formChannels.value.includes('email'),
          telegram: formChannels.value.includes('telegram'),
        },
      },
    })
    // A GA4 key event. Emitted only after the POST resolves, so a failed create
    // never counts as a conversion. The payload mirrors the alert itself — it is
    // not per-casa, because an alert watches the best rate across all of them.
    track('alert_created', {
      currency: form.currency,
      kind: form.kind,
      op: form.op,
      target: form.target,
    })
    formOpen.value = false
    await load()
  } catch {
    createFailed.value = true
  } finally {
    creating.value = false
  }
}

const hasChannel = (a: any) =>
  Boolean(a.channels?.push || a.channels?.email || a.channels?.telegram)

async function toggle(a: any, value: boolean) {
  a.active = value
  try {
    await authFetch(`/api/me/alerts/${a._id}`, { method: 'PATCH', body: { active: value } })
  } catch {
    // Refused (409 no-channel: another tab may have changed it) or failed: show what is stored.
    a.active = !value
    await load()
  }
}

const restoring = ref<string | null>(null)

/** Turns email back on (and the alert with it) after the unsubscribe link left it without a channel. */
async function emailAgain(a: any) {
  restoring.value = a._id
  try {
    const updated = await authFetch<any>(`/api/me/alerts/${a._id}`, {
      method: 'PATCH',
      body: {
        active: true,
        channels: {
          push: Boolean(a.channels?.push),
          email: true,
          telegram: Boolean(a.channels?.telegram),
        },
      },
    })
    if (updated) Object.assign(a, updated)
  } catch {
    // Unchanged: the row keeps offering it.
  } finally {
    restoring.value = null
  }
}

function remove(alert: any) {
  const index = alerts.value.indexOf(alert)
  alerts.value.splice(index, 1)
  undo.offer({
    text: t('removed'),
    undo: () => alerts.value.splice(index, 0, alert),
    commit: () => authFetch(`/api/me/alerts/${alert._id}`, { method: 'DELETE' }),
    failed: t('removeFailed'),
  })
}

async function enable() {
  if (pushBusy.value) return
  pushBusy.value = true
  pushMsg.value = ''
  try {
    // Keep this call in the click gesture: iOS cannot prompt after a support check.
    const result = await enablePush()
    registrationFailed.value = false
    pushType.value = result === 'granted' ? 'success' : 'info'
    pushMsg.value =
      result === 'granted'
        ? tSite('alerts.pushGranted')
        : result === 'denied'
          ? tSite('engagementAccount.pushDenied')
          : tSite('engagementAccount.pushUnsupported')
  } catch {
    // The local token is retained for revocation even when registration fails.
    // Keep an explicit retry available instead of treating that token as success.
    registrationFailed.value = true
    pushType.value = 'error'
    pushMsg.value = tSite('engagementAccount.pushError')
  } finally {
    await checkPush()
    pushBusy.value = false
  }
}

async function disable() {
  if (pushBusy.value) return
  pushBusy.value = true
  pushMsg.value = ''
  try {
    if (!(await disablePush())) throw new Error('push/revocation-failed')
    pushType.value = 'success'
    pushMsg.value = tSite('engagementAccount.pushDisabled')
  } catch {
    pushType.value = 'error'
    pushMsg.value = tSite('engagementAccount.pushError')
  } finally {
    await checkPush()
    pushBusy.value = false
  }
}

async function checkPush() {
  support.value = await getPushSupport().catch(() => null)
  // On demand, like stores/auth.ts: a static import would put the Firebase messaging SDK on the
  // page-load path (tests/unit/firebaseOffEntry.test.ts).
  const { readPushDevice } = await import('~/services/firebaseMessagingApi')
  deviceLinked.value = readPushDevice()?.uid === auth.user?.uid && Boolean(auth.user)
}

onMounted(() => {
  void load()
  void checkPush()
  window.addEventListener('focus', checkPush)
})
onBeforeUnmount(() => window.removeEventListener('focus', checkPush))
watch(() => auth.user?.uid, checkPush)
</script>

<style scoped>
.account-alerts > section {
  margin-top: 40px;
}
.account-alerts h2 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.4;
}
.account-alerts__hint {
  max-width: 65ch;
  margin: 4px 0 0;
  font-size: 0.875rem;
  line-height: 20px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.account-alerts__again {
  display: flex;
  min-height: 32px;
  margin-inline-start: -12px;
  letter-spacing: normal;
  text-transform: none;
}
.account-alerts__new {
  min-height: 44px;
  margin-top: 12px;
}
.account-alerts__form {
  display: grid;
  gap: 16px;
  margin-top: 12px;
  padding: 16px;
  border-color: rgba(var(--v-border-color), var(--v-border-opacity));
}
.account-alerts__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
  gap: 12px;
}
.account-alerts__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.account-alerts__actions .v-btn {
  min-height: 44px;
}
@media (min-width: 600px) {
  .account-alerts__actions {
    grid-template-columns: auto auto;
    justify-content: end;
  }
}
</style>
