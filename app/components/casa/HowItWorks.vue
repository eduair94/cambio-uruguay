<template>
  <!--
    «Cómo cambiar en <casa>»: qué clase de entidad es, a qué precio opera hoy, cómo se toma ese
    precio y qué cuesta alrededor. Va ANTES del histórico en las tres páginas de una casa, porque
    quien llega desde una tarjeta de la portada («#1 Prex $ 40,95») pregunta cómo se accede a ese
    precio, no cómo se movió. El porqué y las reglas están en utils/casaHowItWorks.ts.

    Todo el texto sale en el HTML del servidor. Lo plegable usa <details>, que no necesita script
    y deja el contenido en el documento.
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

    <div class="chw__group">
      <h3 class="chw__subtitle">{{ fresh ? t('pricesToday') : t('pricesLast') }}</h3>
      <ul v-if="quotes.length" class="chw__quotes" data-testid="casa-how-quotes">
        <li v-for="quote in quotes" :key="quote.access" class="chw__quote">
          <span class="chw__channel">{{ t(`channel.${quote.access}`) }}</span>
          <span class="chw__price">
            <span class="chw__price-label">{{ t('col.buy') }}</span>
            <span class="chw__num">$ {{ fmtRate(quote.buy) }}</span>
          </span>
          <span class="chw__price">
            <span class="chw__price-label">{{ t('col.sell') }}</span>
            <span class="chw__num">$ {{ fmtRate(quote.sell) }}</span>
          </span>
          <span class="chw__how">{{ t(`how.${quote.access}`) }}</span>
        </li>
      </ul>
      <p v-else class="chw__text">{{ t('noPrice', { casa }) }}</p>
      <p v-if="quotes.length && !fresh && asOfLabel" class="chw__note">
        {{ t('asOf', { date: asOfLabel }) }}
      </p>
    </div>

    <!-- En pantalla ancha, dos columnas: a la izquierda la explicación y los pasos, a la derecha
         lo relevado de la entidad. En el teléfono es una sola, en este mismo orden. -->
    <div class="chw__cols" :class="{ 'chw__cols--two': hasAside }">
      <div class="chw__col">
        <div v-if="example && primary" class="chw__group">
          <h3 class="chw__subtitle">{{ t('meaningTitle') }}</h3>
          <p class="chw__text">{{ t('meaning', { casa, code: currencyCode }) }}</p>
          <p class="chw__text">
            {{
              t(quotes.length > 1 ? 'exampleChannel' : 'example', {
                channel: t(`channel.${primary.access}`),
                amount: fmtInt(example.amount),
                code: currencyCode,
                cost: fmtInt(example.cost),
                proceeds: fmtInt(example.proceeds),
              })
            }}
            {{ t('loss', { casa, pct: fmtPct(example.roundTripLossPct) }) }}
          </p>
        </div>

        <div class="chw__group">
          <h3 class="chw__subtitle">
            {{
              quotes.length > 1 && primary
                ? t('stepsFor', { channel: t(`channel.${primary.access}`) })
                : t('stepsTitle')
            }}
          </h3>
          <ol class="chw__steps" data-testid="casa-how-steps">
            <li v-for="(step, index) in steps" :key="index">{{ step }}</li>
          </ol>
          <p v-if="otherChannel" class="chw__note">
            {{ t('alsoOnline', { channel: t(`channel.${otherChannel.access}`) }) }}
          </p>
        </div>
      </div>
      <div v-if="hasAside" class="chw__col">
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

        <!-- Plegado cuando arriba ya hay una tabla de costos; si es lo único de la columna, abierto. -->
        <details v-if="hasReputation && profile" class="chw__details" :open="!hasCosts">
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

    <nav class="chw__links" :aria-label="t('title', { casa })">
      <NuxtLink
        v-if="hasBranches"
        :to="localePath(`/sucursales/${origin}`)"
        class="chw__link"
        :data-cta="`casa-how-branches-${origin}`"
      >
        {{ t('links.branches', { casa }) }}
      </NuxtLink>
      <NuxtLink
        v-if="journey === 'counter'"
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
import type { CasaProfile } from '~/utils/casaProfile'
import { casaHowItWorksMessages } from '~/utils/casaHowItWorksMessages'
import {
  isoDayToDmy,
  journeyFor,
  quotesFor,
  workedExample,
  type AccessJourney,
  type HowItWorksRow,
} from '~/utils/casaHowItWorks'
import { categoryForOrigin } from '~/utils/exchangeChannel'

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
    /** La entidad tiene sucursales listadas. */
    hasBranches?: boolean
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
const currencyCode = computed(() => props.code.toUpperCase())

// Lo relevado a mano (año, puntos a favor y en contra, comisiones) llega aparte para que el
// archivo de reputación no entre al paquete de la página. Si falla, el bloque se dibuja igual con
// lo que se deduce de las cotizaciones.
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
const hasReputation = computed(() =>
  Boolean(profile.value && (profile.value.strengths.length || profile.value.weaknesses.length))
)
const hasCosts = computed(() => Boolean(access.value?.costs.length))
/** Hay algo relevado de la entidad para la segunda columna. */
const hasAside = computed(() => hasCosts.value || hasReputation.value)

const quotes = computed(() => quotesFor(props.rows, props.origin, currencyCode.value))

/** La cotización de la que habla la página: la del tipo de la URL, o la primera del tablero. */
const primary = computed(() => {
  const wanted = String(props.type ?? '')
    .trim()
    .toUpperCase()
  return (wanted && quotes.value.find(quote => quote.type === wanted)) || quotes.value[0] || null
})
const example = computed(() => workedExample(primary.value))

/** Sin precio publicado, el recorrido sale de la clase de entidad. */
const journey = computed<AccessJourney>(() => {
  if (primary.value) return journeyFor(primary.value.access)
  return category.value === 'fintech' ? 'app' : 'counter'
})

const steps = computed(() => {
  if (access.value?.steps.length) return access.value.steps
  return (['s1', 's2', 's3', 's4'] as const).map(key =>
    t(`steps.${journey.value}.${key}`, { casa: props.casa })
  )
})

/** Un precio para clientes que convive con el de mostrador: vale avisarlo, no explicarlo dos veces. */
const otherChannel = computed(() =>
  journey.value === 'counter' ? (quotes.value.find(quote => quote.needsAccount) ?? null) : null
)

const tag = computed(() => dateLocale(locale.value))
const fmtRate = (value: number) =>
  value.toLocaleString(tag.value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 1 ? 4 : 2,
  })
const fmtInt = (value: number) =>
  Math.round(value).toLocaleString(tag.value, { maximumFractionDigits: 0 })
const fmtPct = (value: number) =>
  value.toLocaleString(tag.value, { minimumFractionDigits: 1, maximumFractionDigits: 2 })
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

.chw__group,
.chw__details,
.chw__links,
.chw__cols {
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
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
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
.chw__price-label {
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

.chw__steps {
  display: grid;
  gap: 8px;
  margin-top: 8px;
  max-width: 72ch;
  padding-left: 24px;
  line-height: 1.5;
}

.chw__summary {
  cursor: pointer;
  /* 12 + 24 de línea + 8 = 44px de alto para el dedo. El margen negativo devuelve los 12px de
     arriba, así el texto queda a la misma altura que un subtítulo y sólo crece el área de toque. */
  margin-top: -12px;
  padding-block: 12px 8px;
}
.chw__costs {
  display: grid;
  gap: 8px;
  max-width: 72ch;
}
.chw__cost dt {
  font-size: 0.875rem;
  font-weight: 700;
}
.chw__cost dd {
  font-size: 0.95rem;
  line-height: 1.5;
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
.chw__skip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  /* Enlaces sueltos: alto de toque de 44px. */
  min-height: 44px;
}
.chw__skip {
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
  .chw__cols--two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
