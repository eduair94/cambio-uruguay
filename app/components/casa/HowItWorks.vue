<template>
  <!--
    «Cómo cambiar en <casa>»: lo que hace falta para TOMAR el precio de una entidad, antes del
    histórico. Quien llega desde una tarjeta de la portada («#1 Prex $ 40,95») pregunta eso y no
    cómo se movió el precio. El porqué y las reglas están en utils/casaHowItWorks.ts.

    El orden es el de las preguntas del lector: ¿puedo? (de un vistazo), ¿a cuánto? (el precio, dicho
    desde su lado, y la cuenta con su monto), ¿cómo? (paso a paso y lo que dice la entidad) y
    ¿dónde? (las sucursales, con horario, teléfono y mapa).

    Todo el texto sale en el HTML del servidor. Lo plegable usa <details>, que no necesita script.
    Lo único que espera al navegador es «abierto ahora», porque depende de la hora del lector.
  -->
  <section v-if="visible" class="chw" :aria-labelledby="headingId" data-testid="casa-how-it-works">
    <header class="chw__head">
      <h2 :id="headingId" class="chw__title">{{ t('title', { casa }) }}</h2>
      <a v-if="historyAnchor" :href="`#${historyAnchor}`" class="chw__link chw__skip">
        {{ historyLabel || t('toHistory') }}
        <VIcon size="16" aria-hidden="true">mdi-arrow-down</VIcon>
      </a>
    </header>

    <p class="chw__meta">
      {{ t(`kind.${category}`) }}
      <template v-if="profile?.founded">· {{ t('since', { year: profile.founded }) }}</template>
    </p>
    <p class="chw__lead">{{ t(`lead.${category}`, { casa }) }}</p>

    <!-- De un vistazo: las cuatro cosas que se quieren saber antes de leer nada más. -->
    <dl class="chw__glance" data-testid="casa-how-glance">
      <div v-for="tile in glance" :key="tile.id" class="chw__tile">
        <dt class="chw__tile-q">
          <VIcon size="18" aria-hidden="true">{{ tile.icon }}</VIcon>
          {{ tile.question }}
        </dt>
        <dd class="chw__tile-a">{{ tile.answer }}</dd>
      </div>
    </dl>

    <div class="chw__group">
      <h3 class="chw__subtitle">{{ fresh ? t('pricesToday') : t('pricesLast') }}</h3>
      <p v-if="selectable" class="chw__note">{{ t('pickChannel') }}</p>
      <ul v-if="quotes.length" class="chw__quotes" data-testid="casa-how-quotes">
        <li v-for="quote in quotes" :key="quote.access">
          <component
            :is="selectable ? 'button' : 'div'"
            class="chw__quote"
            :class="{
              'chw__quote--pick': selectable,
              'chw__quote--active': selectable && quote.access === active?.access,
            }"
            v-bind="
              selectable ? { type: 'button', 'aria-pressed': quote.access === active?.access } : {}
            "
            @click="selectable && (picked = quote.access)"
          >
            <span class="chw__channel">{{ t(`channel.${quote.access}`) }}</span>
            <span class="chw__price">
              <span class="chw__price-label">{{ t('sellsAt') }}</span>
              <span class="chw__num">$ {{ fmtRate(quote.sell) }}</span>
            </span>
            <span class="chw__price">
              <span class="chw__price-label">{{ t('buysAt') }}</span>
              <span class="chw__num">$ {{ fmtRate(quote.buy) }}</span>
            </span>
            <span class="chw__how">{{ t(`how.${quote.access}`) }}</span>
          </component>
        </li>
      </ul>
      <p v-else class="chw__text">{{ t('noPrice', { casa }) }}</p>
      <!-- El WhatsApp que la entidad ofrece para operar o consultar, al lado del precio: es la
           acción que más rápido lleva de «a cuánto está» a «lo quiero». -->
      <div v-if="whatsapp" class="chw__wa" data-testid="casa-how-whatsapp">
        <a
          :href="whatsapp.href"
          target="_blank"
          rel="noopener noreferrer"
          class="chw__wa-btn"
          :data-cta="`casa-how-whatsapp-${origin}`"
        >
          <VIcon size="20" aria-hidden="true">mdi-whatsapp</VIcon>
          {{ t('whatsapp.cta') }}
        </a>
        <span class="chw__wa-what">{{ whatsapp.purpose }} · {{ whatsapp.label }}</span>
      </div>
      <p v-if="quotes.length" class="chw__note">
        {{ t('priceHint', { code: currencyCode }) }}
        <template v-if="!fresh && asOfLabel">{{ t('asOf', { date: asOfLabel }) }}</template>
      </p>
    </div>

    <!-- La cuenta con el monto del lector. Arranca con cien unidades, así el HTML del servidor ya
         trae un ejemplo resuelto. -->
    <div v-if="active" class="chw__group" data-testid="casa-how-calc">
      <h3 class="chw__subtitle">{{ t('calc.title') }}</h3>
      <div class="chw__calc">
        <div class="chw__field">
          <label :for="amountId" class="chw__field-label">{{ t('calc.amount') }}</label>
          <input
            :id="amountId"
            class="chw__input"
            type="number"
            inputmode="decimal"
            min="0"
            step="any"
            :value="amountText"
            @input="onAmount"
          />
        </div>
        <div class="chw__field">
          <span :id="unitId" class="chw__field-label">{{ t('calc.unitLabel') }}</span>
          <div class="chw__seg" role="group" :aria-labelledby="unitId">
            <button
              type="button"
              class="chw__seg-btn"
              :aria-pressed="unit === 'foreign'"
              @click="setUnit('foreign')"
            >
              {{ t('calc.unitForeign', { code: currencyCode }) }}
            </button>
            <button
              type="button"
              class="chw__seg-btn"
              :aria-pressed="unit === 'pesos'"
              @click="setUnit('pesos')"
            >
              {{ t('calc.unitPesos') }}
            </button>
          </div>
        </div>
        <dl v-if="results" class="chw__results" aria-live="polite">
          <div class="chw__result">
            <dt>{{ results.buyLabel }}</dt>
            <dd>{{ results.buyValue }}</dd>
          </div>
          <div class="chw__result">
            <dt>{{ results.sellLabel }}</dt>
            <dd>{{ results.sellValue }}</dd>
          </div>
        </dl>
      </div>
      <p class="chw__note">
        <template v-if="selectable">
          {{ t('calc.withChannel', { channel: t(`channel.${active.access}`) }) }}
        </template>
        {{ t('calc.loss', { casa, pct: fmtPct(lossPct) }) }}
        {{ t('calc.disclaimer') }}
      </p>
    </div>

    <!-- En pantalla ancha, dos columnas: a la izquierda cómo se hace, a la derecha dónde y qué
         cuesta. En el teléfono es una sola, en este mismo orden. -->
    <div class="chw__cols" :class="{ 'chw__cols--two': hasAside }">
      <div class="chw__col">
        <div class="chw__group">
          <h3 class="chw__subtitle">
            {{
              selectable && active
                ? t('stepsFor', { channel: t(`channel.${active.access}`) })
                : t('stepsTitle')
            }}
          </h3>
          <ol class="chw__steps" data-testid="casa-how-steps">
            <li v-for="(step, index) in steps" :key="index">{{ step }}</li>
          </ol>
        </div>

        <!-- Lo que la propia entidad publica sobre cómo se opera con ella, con su fuente. -->
        <div v-if="access && factGroups.length" class="chw__group" data-testid="casa-how-facts">
          <h3 class="chw__subtitle">{{ t('facts.title', { casa }) }}</h3>
          <dl class="chw__facts">
            <div v-for="group in factGroups" :key="group.topic" class="chw__fact">
              <dt>{{ t(`topic.${group.topic}`) }}</dt>
              <dd v-for="text in group.texts" :key="text">{{ text }}</dd>
            </div>
          </dl>
          <p v-if="!hasCosts" class="chw__note">
            {{ t('sourceLabel') }}:
            <template v-for="(source, index) in access.sources" :key="source.url">
              <a :href="source.url" target="_blank" rel="noopener noreferrer" class="chw__link">{{
                source.label
              }}</a
              >{{ index < access.sources.length - 1 ? ', ' : '. ' }}
            </template>
            {{ t('checked', { date: isoDayToDmy(access.checkedOn) }) }}
          </p>
        </div>
      </div>

      <div v-if="hasAside" class="chw__col">
        <div
          v-if="branches && branches.shown.length"
          class="chw__group"
          data-testid="casa-how-branches"
        >
          <h3 class="chw__subtitle">
            {{ t('branches.title') }}
            <span v-if="branches.total > branches.shown.length" class="chw__count">
              · {{ t('branches.count', { shown: branches.shown.length, total: branches.total }) }}
            </span>
          </h3>
          <ul class="chw__branches">
            <li v-for="branch in branches.shown" :key="branch.slug" class="chw__branch">
              <div class="chw__branch-head">
                <NuxtLink :to="localePath(`/sucursal/${branch.slug}`)" class="chw__link">
                  {{ branch.name }}
                </NuxtLink>
                <span
                  v-if="statusOf(branch)"
                  class="chw__status"
                  :class="`chw__status--${statusOf(branch)}`"
                >
                  {{ t(`branches.${statusOf(branch)}`) }}
                </span>
              </div>
              <p class="chw__branch-line">
                {{ branch.address }}
                <template v-if="placeOf(branch)">· {{ placeOf(branch) }}</template>
              </p>
              <p v-if="branch.hours" class="chw__branch-line">{{ branch.hours }}</p>
              <p
                v-if="branch.phone || branch.mapUrl || branch.whatsapp"
                class="chw__branch-actions"
              >
                <a v-if="branch.tel" :href="branch.tel" class="chw__link chw__action">
                  <VIcon size="16" aria-hidden="true">mdi-phone-outline</VIcon>
                  {{ branch.phone }}
                </a>
                <span v-else-if="branch.phone" class="chw__action">
                  <VIcon size="16" aria-hidden="true">mdi-phone-outline</VIcon>
                  {{ branch.phone }}
                </span>
                <a
                  v-if="branch.whatsapp"
                  :href="branch.whatsapp.href"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="chw__link chw__action"
                  :aria-label="t('whatsapp.branch', { branch: branch.name })"
                  :data-cta="`casa-how-branch-whatsapp-${origin}`"
                >
                  <VIcon size="16" aria-hidden="true">mdi-whatsapp</VIcon>
                  WhatsApp
                </a>
                <a
                  v-if="branch.mapUrl"
                  :href="branch.mapUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="chw__link chw__action"
                >
                  <VIcon size="16" aria-hidden="true">mdi-directions</VIcon>
                  {{ t('branches.directions') }}
                </a>
              </p>
            </li>
          </ul>
          <p class="chw__branch-more">
            <NuxtLink
              v-if="branches.total > branches.shown.length"
              :to="localePath(`/sucursales/${origin}`)"
              class="chw__link chw__action"
              :data-cta="`casa-how-branches-${origin}`"
            >
              {{ t('branches.all', { n: branches.total }) }}
            </NuxtLink>
            <NuxtLink
              v-if="branches.total > 1"
              :to="localePath('/casa-de-cambio-cerca-de-mi')"
              class="chw__link chw__action"
              :data-cta="`casa-how-nearest-${origin}`"
            >
              {{ t('branches.nearest') }}
            </NuxtLink>
          </p>
          <p class="chw__note">{{ t('branches.note') }}</p>
        </div>

        <details v-if="access && hasCosts" class="chw__details" open>
          <summary class="chw__summary">{{ t('costsTitle') }}</summary>
          <dl class="chw__costs" data-testid="casa-how-costs">
            <div v-for="cost in access.costs" :key="cost.label" class="chw__cost">
              <dt>{{ cost.label }}</dt>
              <dd>{{ cost.value }}</dd>
            </div>
          </dl>
          <p v-for="note in access.notes" :key="note" class="chw__note">{{ note }}</p>
          <p class="chw__note">
            {{ t('sourceLabel') }}:
            <template v-for="(source, index) in access.sources" :key="source.url">
              <a :href="source.url" target="_blank" rel="noopener noreferrer" class="chw__link">{{
                source.label
              }}</a
              >{{ index < access.sources.length - 1 ? ', ' : '. ' }}
            </template>
            {{ t('checked', { date: isoDayToDmy(access.checkedOn) }) }}
          </p>
        </details>

        <details v-if="hasReputation && profile" class="chw__details">
          <summary class="chw__summary">{{ t('reputationTitle') }}</summary>
          <div class="chw__points">
            <div v-if="profile.strengths.length">
              <h4 class="chw__points-title">{{ t('pros') }}</h4>
              <ul class="chw__list">
                <li v-for="point in profile.strengths" :key="point">{{ point }}</li>
              </ul>
            </div>
            <div v-if="profile.weaknesses.length">
              <h4 class="chw__points-title">{{ t('cons') }}</h4>
              <ul class="chw__list">
                <li v-for="point in profile.weaknesses" :key="point">{{ point }}</li>
              </ul>
            </div>
          </div>
          <p class="chw__note">
            <template v-if="profile.researchedOn">
              {{ t('researched', { date: isoDayToDmy(profile.researchedOn) }) + ' ' }}
            </template>
            <NuxtLink :to="localePath('/casas-de-cambio')" class="chw__link">{{
              t('links.sources')
            }}</NuxtLink>
          </p>
        </details>
      </div>
    </div>

    <p v-if="otherCurrencies.length" class="chw__currencies">
      <span class="chw__currencies-label">{{ t('currencies') }}:</span>
      <NuxtLink
        v-for="other in otherCurrencies"
        :key="other"
        :to="localePath(canonicalRoutePath(`/historico/${origin}/${other}`))"
        class="chw__link chw__action"
      >
        {{ other }}
      </NuxtLink>
    </p>

    <nav class="chw__links" :aria-label="t('title', { casa })">
      <a
        v-if="profile?.website"
        :href="profile.website"
        target="_blank"
        rel="noopener noreferrer"
        class="chw__link"
        :data-cta="`casa-how-website-${origin}`"
      >
        {{ t('links.website') }}
        <VIcon size="16" aria-hidden="true">mdi-open-in-new</VIcon>
      </a>
      <a
        v-if="profile?.bcu"
        :href="profile.bcu"
        target="_blank"
        rel="noopener noreferrer"
        class="chw__link"
      >
        {{ t('links.bcu') }}
        <VIcon size="16" aria-hidden="true">mdi-open-in-new</VIcon>
      </a>
      <NuxtLink
        v-if="classJourney === 'counter'"
        :to="localePath('/guias/documentos-para-cambiar-dolares-uruguay')"
        class="chw__link"
        :data-cta="`casa-how-documents-${origin}`"
      >
        {{ t('links.documents') }}
      </NuxtLink>
      <NuxtLink :to="localePath('/')" class="chw__link" :data-cta="`casa-how-compare-${origin}`">
        {{ t('links.compare') }}
      </NuxtLink>
    </nav>
  </section>
</template>

<script setup lang="ts">
import type { AccessTopic, CasaBranchCard, CasaProfile } from '~/utils/casaProfile'
import { casaHowItWorksMessages } from '~/utils/casaHowItWorksMessages'
import {
  accountAnswer,
  convertAtQuote,
  exampleAmount,
  examplePesos,
  isoDayToDmy,
  journeyFor,
  openStatus,
  quotesFor,
  type AccessJourney,
  type AmountUnit,
  type HowItWorksRow,
  type QuoteAccess,
} from '~/utils/casaHowItWorks'
import { categoryForOrigin } from '~/utils/exchangeChannel'
import { canonicalRoutePath } from '~/utils/routeCase'

const props = withDefaults(
  defineProps<{
    /** Id de la entidad (`prex`, `brou`, `cambio_principal`). */
    origin: string
    /** Nombre para mostrar. */
    casa: string
    /** Moneda de la que habla la página. */
    code?: string
    /** Filas de hoy de la entidad (o el tablero entero: se filtra por origen y moneda). */
    rows?: readonly HowItWorksRow[] | null
    /** El tipo de cotización de la URL, si la página es de uno solo (`ebrou`). */
    type?: string | null
    /** Falso cuando el último precio no es de hoy. */
    fresh?: boolean
    /** Fecha ya formateada del último precio, para cuando no es de hoy. */
    asOfLabel?: string
    /** Id del bloque de histórico de la página, para el salto. */
    historyAnchor?: string
    /** Texto del salto cuando lo que sigue no es un histórico (la tabla de todas las monedas). */
    historyLabel?: string
  }>(),
  {
    code: 'USD',
    rows: null,
    type: null,
    fresh: true,
    asOfLabel: '',
    historyAnchor: '',
    historyLabel: '',
  }
)

const { t, locale } = useI18n({ useScope: 'local', messages: casaHowItWorksMessages })
const localePath = useLocalePath()

// El BCU no es una entidad donde se cambie: publica una referencia. No se dibuja nada.
const visible = computed(
  () => Boolean(props.casa) && Boolean(props.origin) && props.origin.toLowerCase() !== 'bcu'
)
const headingId = computed(() => `como-cambiar-${props.origin}`)
const amountId = computed(() => `como-cambiar-monto-${props.origin}`)
const unitId = computed(() => `como-cambiar-unidad-${props.origin}`)
const currencyCode = computed(() => props.code.toUpperCase())

// Sucursales, sitio, lo relevado y lo que la entidad publica llegan aparte, para que esos archivos
// no entren al paquete de la página. Si falla, el bloque se dibuja igual con lo que se deduce de
// las cotizaciones.
const { data: profile } = await useFetch<CasaProfile | null>(
  () => `/api/casa-profile/${props.origin}`,
  {
    key: `casa-profile-${props.origin}`,
    immediate: visible.value,
    default: () => null,
  }
)

const category = computed(() => profile.value?.category ?? categoryForOrigin(props.origin))
const access = computed(() => profile.value?.access ?? null)
const branches = computed(() => profile.value?.branches ?? null)
const whatsapp = computed(() => profile.value?.whatsapp ?? null)
const hasReputation = computed(() =>
  Boolean(profile.value && (profile.value.strengths.length || profile.value.weaknesses.length))
)
const hasCosts = computed(() => Boolean(access.value?.costs.length))
const hasAside = computed(
  () => hasCosts.value || hasReputation.value || Boolean(branches.value?.shown.length)
)

const quotes = computed(() => quotesFor(props.rows, props.origin, currencyCode.value))
/** Con más de un precio, las filas son botones: elegir una cambia la cuenta y los pasos. */
const selectable = computed(() => quotes.value.length > 1)

/** La cotización de la que habla la página: la del tipo de la URL, o la primera del tablero. */
const primary = computed(() => {
  const wanted = String(props.type ?? '')
    .trim()
    .toUpperCase()
  return (wanted && quotes.value.find(quote => quote.type === wanted)) || quotes.value[0] || null
})
const picked = ref<QuoteAccess | null>(null)
const active = computed(
  () => quotes.value.find(quote => quote.access === picked.value) ?? primary.value
)

/** El recorrido de la clase de entidad, para cuando no hay ningún precio publicado. */
const classJourney = computed<AccessJourney>(() => {
  if (quotes.value.some(quote => journeyFor(quote.access) === 'counter')) return 'counter'
  if (quotes.value.length) return journeyFor(quotes.value[0]!.access)
  if (access.value?.defaultJourney) return access.value.defaultJourney
  return category.value === 'fintech' ? 'app' : 'counter'
})
const journey = computed<AccessJourney>(() =>
  active.value ? journeyFor(active.value.access) : classJourney.value
)

const steps = computed(() => {
  const own = access.value?.steps?.[journey.value]
  if (own?.length) return own
  return (['s1', 's2', 's3', 's4'] as const).map(key =>
    t(`steps.${journey.value}.${key}`, { casa: props.casa })
  )
})

/** Los datos de la entidad, agrupados por tema en el orden en que llegan. */
const factGroups = computed(() => {
  const groups: { topic: AccessTopic; texts: string[] }[] = []
  for (const fact of access.value?.facts ?? []) {
    const last = groups[groups.length - 1]
    if (last && last.topic === fact.topic) last.texts.push(fact.text)
    else groups.push({ topic: fact.topic, texts: [fact.text] })
  }
  return groups
})

const tag = computed(() => dateLocale(locale.value))
const fmtRate = (value: number) =>
  value.toLocaleString(tag.value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 1 ? 4 : 2,
  })
const fmtAmount = (value: number) => value.toLocaleString(tag.value, { maximumFractionDigits: 2 })
const fmtPesos = (value: number) =>
  value.toLocaleString(tag.value, {
    minimumFractionDigits: value < 1000 ? 2 : 0,
    maximumFractionDigits: value < 1000 ? 2 : 0,
  })
const fmtForeign = (value: number) =>
  value.toLocaleString(tag.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtPct = (value: number) =>
  value.toLocaleString(tag.value, { minimumFractionDigits: 1, maximumFractionDigits: 2 })
/** `09:30` → `9:30`: la hora como se lee, igual en los tres idiomas. */
const fmtClock = (clock: string) => clock.replace(/^0/, '')

// --- De un vistazo ----------------------------------------------------------------------------
const glance = computed(() => {
  const answer = accountAnswer(quotes.value, classJourney.value)
  const closed = answer === 'yes'
  const tiles: { id: string; icon: string; question: string; answer: string }[] = []

  let account = t('glance.account.no')
  if (closed) {
    account =
      category.value === 'banco'
        ? t('glance.account.yesBank')
        : t('glance.account.yesApp', { casa: props.casa })
  } else if (answer === 'depends') {
    const open = quotes.value.find(quote => !quote.needsAccount)
    const shut = quotes.value.find(quote => quote.needsAccount)
    account = t('glance.account.depends', {
      open: open ? t(`channel.${open.access}`) : '',
      closed: shut ? t(`channel.${shut.access}`) : '',
    })
  }
  tiles.push({
    id: 'account',
    icon: 'mdi-account-key-outline',
    question: t('glance.account.q'),
    answer: account,
  })

  const own = branches.value
  let where = t('glance.where.unknown')
  if (closed) {
    where = category.value === 'banco' ? t('glance.where.digital') : t('glance.where.app')
  } else if (own && own.total === 1) {
    const only = own.shown[0]
    where = t('glance.where.one', { place: only ? placeOf(only) || only.dept : '' })
  } else if (own && own.total > 1) {
    where =
      own.departments.length > 1
        ? t('glance.where.many', { n: own.total, m: own.departments.length })
        : t('glance.where.sameDept', { n: own.total, dept: own.departments[0] ?? '' })
  }
  if (!closed && (whatsapp.value || own?.shown.some(branch => branch.whatsapp))) {
    where = `${where} ${t('glance.where.alsoWhatsapp')}`
  }
  tiles.push({
    id: 'where',
    icon: 'mdi-map-marker-outline',
    question: t('glance.where.q'),
    answer: where,
  })

  let when = ''
  if (closed) when = access.value?.availability ?? ''
  else if (own?.weekday) {
    const params = {
      opens: fmtClock(own.weekday.opens),
      closes: fmtClock(own.weekday.closes),
      k: own.weekday.matching,
      n: own.weekday.total,
    }
    when =
      own.weekday.matching === own.weekday.total
        ? t('glance.when.weekday', params)
        : t('glance.when.weekdaySome', params)
  } else if (own?.shown[0]?.hours && own.shown[0].hours.length <= 72) {
    // Sin una franja que comparta la mitad de la red, el horario de la primera que se muestra
    // (la casa central cuando hay): corto, y con su nombre para que no parezca el de todas.
    const first = own.shown[0]
    when = own.total === 1 ? first.hours : first.name.concat(': ', first.hours)
  }
  if (when) {
    tiles.push({
      id: 'when',
      icon: 'mdi-clock-outline',
      question: t('glance.when.q'),
      answer: when,
    })
  }

  tiles.push({
    id: 'bring',
    icon: 'mdi-card-account-details-outline',
    question: t('glance.bring.q'),
    answer: closed
      ? t(category.value === 'banco' ? 'glance.bring.account' : 'glance.bring.app')
      : t('glance.bring.counter'),
  })
  return tiles
})

// --- La cuenta --------------------------------------------------------------------------------
const unit = ref<AmountUnit>('foreign')
/** Lo que escribió el lector; null mientras no tocó el campo y vale el monto de ejemplo. */
const typed = ref<string | null>(null)
const defaultAmount = computed(() => {
  if (!active.value) return 0
  return unit.value === 'foreign'
    ? exampleAmount(active.value.sell)
    : examplePesos(active.value.sell)
})
const amountText = computed(() => typed.value ?? String(defaultAmount.value))
const amount = computed(() => Number(amountText.value))
const onAmount = (event: Event) => {
  typed.value = (event.target as HTMLInputElement).value
}
const setUnit = (next: AmountUnit) => {
  unit.value = next
}

const results = computed(() => {
  const conversion = convertAtQuote(active.value, amount.value, unit.value)
  if (!conversion) return null
  const shown = fmtAmount(amount.value)
  return unit.value === 'foreign'
    ? {
        buyLabel: t('calc.buyForeign', { amount: shown, code: currencyCode.value }),
        buyValue: `$ ${fmtPesos(conversion.buying)}`,
        sellLabel: t('calc.sellForeign', { amount: shown, code: currencyCode.value }),
        sellValue: `$ ${fmtPesos(conversion.selling)}`,
      }
    : {
        buyLabel: t('calc.buyPesos', { amount: shown }),
        buyValue: `${fmtForeign(conversion.buying)} ${currencyCode.value}`,
        sellLabel: t('calc.sellPesos', { amount: shown }),
        sellValue: `${fmtForeign(conversion.selling)} ${currencyCode.value}`,
      }
})
const lossPct = computed(() =>
  active.value ? ((active.value.sell - active.value.buy) / active.value.sell) * 100 : 0
)

// --- Sucursales -------------------------------------------------------------------------------
/** Localidad y departamento sin repetir «Montevideo, Montevideo». */
function placeOf(branch: CasaBranchCard): string {
  const parts = [branch.locality, branch.dept].filter(Boolean)
  return [...new Set(parts.map(part => part.trim()))].join(', ')
}

// «Abierto ahora» depende de la hora del lector: el servidor no lo sabe y la página se guarda en
// el borde, así que se calcula recién en el navegador.
const now = ref<Date | null>(null)
onMounted(() => {
  now.value = new Date()
})
const statusOf = (branch: CasaBranchCard) =>
  now.value ? openStatus(branch.windows, now.value) : null

const otherCurrencies = computed(() =>
  (profile.value?.currencies ?? []).filter(other => other.toUpperCase() !== currencyCode.value)
)
</script>

<style scoped>
/* Dos intervalos y sólo dos (DESIGN.md, The Two Intervals Rule): 8px dentro de un grupo y 24px
   entre grupos. Los bloques de texto llegan sin margen y cada uno declara el suyo. */
.chw {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  padding: 16px;
}
/* El reset va en la capa de resets del sitio: una regla sin capa le gana a las utilidades de
   Vuetify (`mt-*`, `mb-*`) sin importar la especificidad. Y con `:where()`, para que no pese más
   que las clases de abajo y les borre el margen que declaran. */
@layer vuetify-overrides.cu-reset {
  :where(.chw) :where(p, h2, h3, h4, ul, ol, dl, dd) {
    margin: 0;
  }
}

.chw__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
}
.chw__title {
  font-size: 1.25rem;
  font-weight: 500;
  line-height: 1.6;
  text-wrap: balance;
}
.chw__meta {
  margin-top: 4px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.chw__lead {
  margin-top: 8px;
  max-width: 72ch;
  line-height: 1.5;
}

/* De un vistazo: cuatro respuestas cortas. Dos por fila en el teléfono, cuatro en pantalla ancha. */
.chw__glance {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 16px;
}
.chw__tile {
  min-width: 0;
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
}
.chw__tile-q {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8rem;
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.chw__tile-a {
  margin-top: 4px;
  font-size: 0.95rem;
  line-height: 1.5;
}

.chw__group,
.chw__details,
.chw__links,
.chw__cols,
.chw__currencies {
  margin-top: 24px;
}
/* Las dos columnas comparten la primera línea: el primer bloque de cada una arranca arriba. */
.chw__cols {
  display: grid;
  gap: 24px 40px;
}
.chw__col {
  min-width: 0;
}
.chw__col > :first-child {
  margin-top: 0;
}
.chw__subtitle,
.chw__summary {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.5;
}
.chw__count {
  font-size: 0.875rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.chw__text,
.chw__note {
  margin-top: 8px;
  max-width: 72ch;
  line-height: 1.5;
}
.chw__note {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* Cotizaciones: una fila por canal. En el teléfono cada fila es una tarjeta apilada que se lee de
   izquierda a derecha; desde 600px, cuatro columnas con las cifras alineadas. */
.chw__quotes {
  display: grid;
  gap: 8px;
  margin-top: 8px;
  padding: 0;
  list-style: none;
}
.chw__quote {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 16px;
  width: 100%;
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}
.chw__quote--pick {
  cursor: pointer;
}
.chw__quote--active {
  border-color: rgb(var(--v-theme-link));
  background: rgba(var(--v-theme-link), 0.06);
}
.chw__channel,
.chw__how {
  grid-column: 1 / -1;
}
.chw__channel {
  font-weight: 700;
}
.chw__price {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.chw__price-label,
.chw__field-label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.chw__num {
  font-size: 1.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.chw__how {
  font-size: 0.875rem;
  line-height: 1.5;
}

/* WhatsApp: el botón con el color de la marca, y para qué es al lado. El verde de WhatsApp con
   texto blanco no llega a 4,5:1, así que el fondo es el verde oscuro que la marca usa para eso. */
.chw__wa {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 16px;
}
.chw__wa-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 16px;
  border-radius: 8px;
  background: #075e54;
  color: #fff;
  font-weight: 700;
  text-decoration: none;
}
.chw__wa-btn:hover {
  background: #064d45;
  text-decoration: var(--cu-link-hover, underline);
}
.chw__wa-what {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* La cuenta: monto, en qué está, y las dos respuestas. */
.chw__calc {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 16px;
  margin-top: 8px;
}
.chw__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.chw__input {
  width: 9rem;
  max-width: 100%;
  /* 44px de alto: se toca con el dedo. */
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.38);
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  font: inherit;
  font-variant-numeric: tabular-nums;
}
.chw__seg {
  display: inline-flex;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.38);
  border-radius: 8px;
  overflow: hidden;
}
.chw__seg-btn {
  min-height: 44px;
  padding: 8px 12px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}
.chw__seg-btn + .chw__seg-btn {
  border-left: 1px solid rgba(var(--v-theme-on-surface), 0.38);
}
.chw__seg-btn[aria-pressed='true'] {
  background: rgba(var(--v-theme-link), 0.12);
  font-weight: 700;
}
/* Las dos respuestas van juntas, a la derecha del monto: separadas a lo ancho no se leen como
   la misma cuenta. */
.chw__results {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 40px;
}
.chw__result dt {
  font-size: 0.875rem;
  line-height: 1.5;
}
.chw__result dd {
  font-size: 1.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.chw__steps {
  display: grid;
  gap: 8px;
  margin-top: 8px;
  max-width: 72ch;
  padding-left: 24px;
  line-height: 1.5;
}

.chw__facts,
.chw__costs {
  display: grid;
  gap: 8px;
  max-width: 72ch;
}
.chw__facts {
  margin-top: 8px;
}
.chw__fact dt,
.chw__cost dt {
  font-size: 0.875rem;
  font-weight: 700;
}
.chw__fact dd,
.chw__cost dd {
  font-size: 0.95rem;
  line-height: 1.5;
}
/* Dos datos del mismo tema son dos oraciones, no un párrafo. */
.chw__fact dd + dd {
  margin-top: 4px;
}

/* Sucursales: nombre y estado en una línea, dirección, horario, y las dos acciones. */
.chw__branches {
  display: grid;
  gap: 16px;
  margin-top: 8px;
  padding: 0;
  list-style: none;
}
.chw__branch-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}
.chw__branch-line {
  font-size: 0.95rem;
  line-height: 1.5;
}
.chw__branch-actions,
.chw__branch-more,
.chw__currencies {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 24px;
}
.chw__branch-more {
  margin-top: 8px;
}
.chw__currencies-label {
  font-size: 0.875rem;
  font-weight: 700;
}
.chw__status {
  font-size: 0.8rem;
  font-weight: 700;
}
/* El tono se mezcla hacia la tinta de la superficie para llegar a contraste AA en los dos temas;
   la primera declaración queda para un navegador sin `color-mix`. */
.chw__status--open {
  color: rgb(var(--v-theme-success));
  color: color-mix(in srgb, rgb(var(--v-theme-success)) 62%, rgb(var(--v-theme-on-surface)));
}
.chw__status--closed {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.chw__summary {
  cursor: pointer;
  /* 12 + 24 de línea + 8 = 44px de alto para el dedo. El margen negativo devuelve los 12px de
     arriba, así el texto queda a la misma altura que un subtítulo y sólo crece el área de toque. */
  margin-top: -12px;
  padding-block: 12px 8px;
}
.chw__points {
  display: grid;
  gap: 16px;
}
.chw__points-title {
  font-size: 0.875rem;
  font-weight: 700;
}
.chw__list {
  display: grid;
  gap: 4px;
  margin-top: 4px;
  padding-left: 20px;
  font-size: 0.95rem;
  line-height: 1.5;
}

.chw__links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 24px;
}
.chw__link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: none;
}
.chw__link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.chw__links .chw__link,
.chw__skip,
.chw__action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  /* Enlaces sueltos: alto de toque de 44px. */
  min-height: 44px;
}
.chw__skip,
.chw__action {
  font-size: 0.875rem;
}

@media (min-width: 600px) {
  .chw {
    padding: 24px;
  }
  .chw__quote {
    grid-template-columns: minmax(7rem, 9rem) repeat(2, minmax(6rem, 8rem)) minmax(0, 1fr);
    align-items: center;
  }
  .chw__channel,
  .chw__how {
    grid-column: auto;
  }
}

@media (min-width: 960px) {
  .chw__glance {
    grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
    grid-auto-flow: column;
  }
  .chw__cols--two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
