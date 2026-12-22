<script setup lang="ts">
/**
 * Una fila del directorio de armadores. A la vista va lo que decide —precio, zona, reseñas y cómo
 * contactarlo— y lo demás (la descripción, las condiciones de la tarifa, los otros precios, los
 * otros contactos) en un plegable por fila, dibujado también en el servidor: con todo abierto cada
 * armador ocupaba unos 900 px en el teléfono.
 *
 * Lo que cada fuente puede afirmar se dice tal cual: una tarifa relevada tiene mueble, fuente y
 * fecha; el precio de un aviso es "el que puso el anunciante"; un negocio de Google trae su
 * puntuación con la fecha de lectura. El teléfono de Google se pide al tocar "Ver teléfono" y no
 * se guarda (server/utils/armadorContact.ts).
 */
import {
  ARMADOR_ITEM_LABEL,
  ARMADOR_SOURCES,
  ARMADOR_ZONES,
  type ArmadorEntry,
  type ArmadorItem,
  armadorShownPrice,
  armadorPriceText,
} from '~/utils/armadores'

const props = defineProps<{
  entry: ArmadorEntry
  mueble: ArmadorItem | null
  headingLevel?: 'h3' | 'h4'
}>()

const SERVICE_LABEL: Record<string, string> = {
  armado: 'Armado',
  desarmado: 'Desarmado',
  traslado: 'Traslado',
  colgado: 'Colgado en pared',
  instalacion: 'Instalación',
  reparacion: 'Reparaciones',
}
const KIND_LABEL: Record<ArmadorEntry['kind'], string> = {
  empresa: 'Empresa',
  independiente: 'Independiente',
  tienda: 'Tienda',
  plataforma: 'Plataforma',
  aviso: 'Aviso',
}
const LONG_DATE = new Intl.DateTimeFormat('es-UY', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const day = (iso: string): string => {
  const value = /^\d{4}-\d{2}$/.test(iso) ? `${iso}-01` : iso
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return iso
  return /^\d{4}-\d{2}$/.test(iso)
    ? new Intl.DateTimeFormat('es-UY', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        date
      )
    : LONG_DATE.format(date)
}
/** "de enero de 2026" para un mes, "del 11 de noviembre" para un día. */
const tariffDate = (iso: string): string =>
  `${/^\d{4}-\d{2}$/.test(iso) ? 'de' : 'del'} ${day(iso)}`

const source = computed(() => ARMADOR_SOURCES.find(s => s.id === props.entry.source)!)
// Relevado a mano no es lo mismo que tarifa publicada: sin precios, sólo se relevó que existe.
const sourceLabel = computed(() =>
  props.entry.source === 'editorial'
    ? props.entry.prices.length
      ? 'Tarifa publicada'
      : 'Relevado'
    : source.value.label
)
/** "Ver teléfono" en vivo: fichas de Google, o un relevado con ficha que no publica teléfono propio. */
const canLookupPhone = computed(
  () =>
    !!props.entry.placeId &&
    (props.entry.source === 'google' ||
      !props.entry.contacts.some(c => c.type === 'phone' || c.type === 'whatsapp'))
)
/** Ni tarifa, ni lista, ni precio de aviso, ni monto simbólico: no hay panel de precio. */
const noPrice = computed(() => !props.entry.prices.length && !props.entry.symbolicPrice)
const zoneLabel = (zone: string | null) => ARMADOR_ZONES.find(z => z.id === zone)?.label ?? null
const baseLine = computed(() => {
  const { barrio, zone } = props.entry.base
  if (!barrio) return null
  const label = zoneLabel(zone)
  // "Centro (centro)" no dice nada: la zona sólo se agrega cuando no es el mismo nombre.
  const same = label?.toLowerCase() === barrio.toLowerCase()
  return label && zone !== 'metropolitana' && !same ? `${barrio} (${label.toLowerCase()})` : barrio
})
const coverageLine = computed(() => {
  const { allMontevideo, barrios, outside } = props.entry.coverage
  const named = barrios.filter(name => name !== props.entry.base.barrio)
  const parts: string[] = []
  if (allMontevideo) parts.push('todo Montevideo')
  if (named.length)
    parts.push(
      named.slice(0, 6).join(', ') + (named.length > 6 ? ` y ${named.length - 6} más` : '')
    )
  if (outside.length) parts.push(outside.slice(0, 3).join(', '))
  return parts.length ? parts.join(' · ') : null
})

// En dólares sólo si el prestador no publica nada en pesos (Naterial): se muestra, no ordena.
const headline = computed(() => armadorShownPrice(props.entry, props.mueble))
const headlineLabel = computed(() => {
  const price = headline.value
  if (!price) return null
  if (price.origin === 'ad-card') return 'Precio del aviso'
  return price.item ? ARMADOR_ITEM_LABEL[price.item] : price.label
})
const otherPrices = computed(() =>
  props.entry.prices.filter(price => price !== headline.value && price.origin !== 'ad-card')
)
const missingForMueble = computed(
  () => !!props.mueble && !headline.value && props.entry.prices.length > 0
)

type Action = { href: string; label: string; icon: string; blank: boolean }
const external = (href: string, label: string, icon = 'mdi-open-in-new'): Action => ({
  href,
  label,
  icon,
  blank: true,
})
const primaryAction = computed<Action>(() => {
  const e = props.entry
  if (e.source === 'facebook') return external(e.url, 'Ver aviso en Marketplace')
  if (e.source === 'mercadolibre') return external(e.url, 'Ver aviso en Mercado Libre')
  if (e.source === 'google') return external(e.url, 'Ver en Google Maps', 'mdi-map-marker-outline')
  if (e.website) return external(e.website, 'Ir al sitio')
  return external(e.url, 'Ver la fuente')
})

const waHref = (value: string): string => {
  let digits = value.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = `598${digits.slice(1)}`
  return `https://wa.me/${digits}`
}
const telHref = (value: string): string => `tel:${value.replace(/[^\d+]/g, '')}`
const contactActions = computed<Action[]>(() =>
  props.entry.contacts.flatMap(({ type, value }) => {
    if (type === 'whatsapp') return [external(waHref(value), `WhatsApp ${value}`, 'mdi-whatsapp')]
    if (type === 'phone')
      return [{ href: telHref(value), label: value, icon: 'mdi-phone-outline', blank: false }]
    if (type === 'email')
      return [{ href: `mailto:${value}`, label: value, icon: 'mdi-email-outline', blank: false }]
    if (type === 'instagram') {
      const href = value.startsWith('http')
        ? value
        : `https://www.instagram.com/${value.replace(/^@/, '')}/`
      return [external(href, 'Instagram', 'mdi-instagram')]
    }
    return []
  })
)
/** Dos a la vista: el aviso o sitio y la primera forma de contacto. El resto, en el plegable. */
const mainActions = computed(() => [primaryAction.value, ...contactActions.value.slice(0, 1)])
const moreActions = computed(() => contactActions.value.slice(1))

/** Lo que guarda el plegable, dicho en su título. */
const moreTitle = computed(() => {
  const prices = otherPrices.value.length
  if (prices)
    return prices === 1 ? 'Otro precio y condiciones' : `Otros ${prices} precios y condiciones`
  return 'Más datos'
})
const conditions = computed(() =>
  headline.value && headline.value.origin !== 'ad-card' ? headline.value.conditions : null
)
const hasMore = computed(
  () =>
    !!props.entry.summary ||
    !!conditions.value ||
    otherPrices.value.length > 0 ||
    moreActions.value.length > 0 ||
    props.entry.services.length > 1
)

// Teléfono de Google, en vivo.
type ContactState = 'idle' | 'loading' | 'done' | 'error' | 'limited'
const contactState = ref<ContactState>('idle')
const contact = ref<{
  phone: string | null
  internationalPhone: string | null
  website: string | null
} | null>(null)
const NO_PHONE = 'Google no publica un teléfono para este negocio.'
const AD_NOTE = 'Lo que puso el anunciante; no dice de qué mueble.'
const SYMBOLIC_NOTE = 'El aviso muestra un monto simbólico.'
const tariffSource = computed(() => props.entry.prices[0]?.sourceUrl ?? props.entry.url)
const contactTel = computed(() =>
  contact.value?.phone ? telHref(contact.value.internationalPhone ?? contact.value.phone) : ''
)
const contactMessage = computed(() =>
  contactState.value === 'error'
    ? 'No pudimos consultar a Google ahora; abrí la ficha en Maps.'
    : contactState.value === 'limited'
      ? 'Muchas consultas seguidas: probá en un minuto.'
      : ''
)

async function loadContact() {
  if (!props.entry.placeId || contactState.value === 'loading') return
  contactState.value = 'loading'
  try {
    const body = await $fetch<{
      ok: boolean
      phone: string | null
      internationalPhone: string | null
      website: string | null
    }>(`/api/armadores/contacto/${encodeURIComponent(props.entry.placeId)}`)
    contact.value = body
    contactState.value = body.ok ? 'done' : 'error'
  } catch (error) {
    contactState.value =
      (error as { statusCode?: number })?.statusCode === 429 ? 'limited' : 'error'
  }
}
</script>

<template>
  <article
    :id="entry.id.replace(/[^a-z0-9-]/gi, '-')"
    class="ar-row"
    :class="{ 'ar-row--no-price': noPrice }"
  >
    <div class="ar-row__overview">
      <component
        :is="headingLevel ?? 'h3'"
        class="ar-row__name"
        :lang="entry.source === 'editorial' ? undefined : 'es'"
      >
        {{ entry.name }}
      </component>
      <p class="ar-row__kind">
        <span>{{ sourceLabel }}</span>
        <span aria-hidden="true">·</span>
        <span
          >{{ KIND_LABEL[entry.kind]
          }}<template v-if="entry.storeOnly"> (sólo lo comprado ahí)</template></span
        >
      </p>

      <dl class="ar-row__facts">
        <div v-if="baseLine">
          <dt>Base</dt>
          <dd>{{ baseLine }}</dd>
        </div>
        <div v-if="coverageLine">
          <dt>Dice cubrir</dt>
          <dd>{{ coverageLine }}</dd>
        </div>
        <div v-if="!baseLine && !coverageLine">
          <dt>Zona</dt>
          <dd class="ar-row__muted">sin informar</dd>
        </div>
        <div v-if="noPrice">
          <dt>Precio</dt>
          <dd class="ar-row__muted">no lo publica: hay que consultar</dd>
        </div>
        <div v-if="entry.rating">
          <dt>Google</dt>
          <dd>
            <VIcon size="16" class="ar-row__star" aria-hidden="true">mdi-star</VIcon>
            {{ entry.rating.value.toLocaleString('es-UY', { maximumFractionDigits: 1 }) }}
            · {{ entry.rating.count.toLocaleString('es-UY') }}
            {{ entry.rating.count === 1 ? 'reseña' : 'reseñas' }}
            <span class="ar-row__muted">(leído el {{ day(entry.rating.observedAt) }})</span>
          </dd>
        </div>
      </dl>
    </div>

    <div v-if="!noPrice" class="ar-row__price">
      <template v-if="headline">
        <span class="ar-row__price-label">{{ headlineLabel }}</span>
        <strong class="ar-row__price-number">{{ armadorPriceText(headline) }}</strong>
        <span v-if="headline.origin === 'ad-card'" class="ar-row__price-note">{{ AD_NOTE }}</span>
      </template>
      <template v-else>
        <span class="ar-row__price-label">{{
          mueble ? ARMADOR_ITEM_LABEL[mueble] : 'Precio'
        }}</span>
        <strong class="ar-row__price-number">{{
          entry.symbolicPrice
            ? 'A consultar'
            : missingForMueble
              ? 'No lo publica'
              : 'Sin precio publicado'
        }}</strong>
        <span v-if="entry.symbolicPrice" class="ar-row__price-note">{{ SYMBOLIC_NOTE }}</span>
      </template>
      <span class="ar-row__price-note">
        <template v-if="entry.source === 'editorial'">
          <template v-if="entry.prices[0]"
            >Tarifa {{ tariffDate(entry.prices[0].observedAt) }} ·
          </template>
          <a :href="tariffSource" target="_blank" rel="noopener nofollow">fuente</a>
        </template>
        <template v-else-if="entry.source === 'google'"
          >Ficha leída el {{ day(entry.lastSeen) }}</template
        >
        <template v-else>Aviso visto el {{ day(entry.lastSeen) }}</template>
      </span>
    </div>

    <div class="ar-row__actions">
      <a
        v-for="action in mainActions"
        :key="action.href"
        :href="action.href"
        :target="action.blank ? '_blank' : undefined"
        :rel="action.blank ? 'noopener nofollow' : undefined"
        class="ar-row__link"
      >
        <VIcon size="18" aria-hidden="true">{{ action.icon }}</VIcon>
        {{ action.label }}
      </a>
      <template v-if="canLookupPhone">
        <VBtn
          v-if="contactState !== 'done'"
          variant="text"
          color="primary"
          class="cu-btn-flush text-none"
          :loading="contactState === 'loading'"
          prepend-icon="mdi-phone-outline"
          @click="loadContact"
        >
          Ver teléfono
        </VBtn>
        <span v-else-if="contact" class="ar-row__contact">
          <a v-if="contact.phone" :href="contactTel" class="ar-row__link">
            <VIcon size="18" aria-hidden="true">mdi-phone-outline</VIcon> {{ contact.phone }}
          </a>
          <a
            v-if="contact.website"
            :href="contact.website"
            target="_blank"
            rel="noopener nofollow"
            class="ar-row__link"
          >
            Sitio
          </a>
          <span v-if="!contact.phone && !contact.website" class="ar-row__muted">{{
            NO_PHONE
          }}</span>
          <span class="ar-row__attribution">Datos de Google Maps</span>
        </span>
        <span v-if="contactMessage" class="ar-row__muted" role="status">{{ contactMessage }}</span>
      </template>
    </div>

    <CollapsibleSection v-if="hasMore" class="ar-row__more" :title="moreTitle">
      <div class="ar-row__detail">
        <p v-if="entry.summary">{{ entry.summary }}</p>
        <p v-if="entry.services.length > 1">
          <span class="ar-row__muted">Hace:</span>
          {{ entry.services.map(s => SERVICE_LABEL[s] ?? s).join(' · ') }}
        </p>
        <p v-if="conditions">
          <span class="ar-row__muted">{{ headlineLabel }}:</span> {{ conditions }}
        </p>
        <ul v-if="otherPrices.length" class="ar-row__prices cu-list-reset">
          <li v-for="(price, index) in otherPrices" :key="index">
            <span>{{ price.label }}</span>
            <span class="ar-row__amount">{{ armadorPriceText(price) }}</span>
          </li>
        </ul>
        <div v-if="moreActions.length" class="ar-row__actions">
          <a
            v-for="action in moreActions"
            :key="action.href"
            :href="action.href"
            :target="action.blank ? '_blank' : undefined"
            :rel="action.blank ? 'noopener nofollow' : undefined"
            class="ar-row__link"
          >
            <VIcon size="18" aria-hidden="true">{{ action.icon }}</VIcon>
            {{ action.label }}
          </a>
        </div>
      </div>
    </CollapsibleSection>
  </article>
</template>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.ar-row) :where(p, h3, h4, dl, dd, ul) {
    margin-top: 0;
  }
}
.ar-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding: 20px 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  scroll-margin-top: 120px;
}
@media (min-width: 760px) {
  .ar-row {
    grid-template-columns: minmax(0, 1fr) minmax(220px, 0.4fr);
    gap: 8px 24px;
  }
  .ar-row__price {
    grid-row: 1 / span 2;
    grid-column: 2;
    align-self: start;
  }
  .ar-row__more,
  .ar-row--no-price > * {
    grid-column: 1 / -1;
  }
}
.ar-row__overview {
  display: grid;
  gap: 4px;
  align-content: start;
  min-width: 0;
}
.ar-row__kind {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  margin-bottom: 4px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
}
.ar-row__name {
  margin-bottom: 0;
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.ar-row__facts {
  display: grid;
  gap: 4px;
  margin-bottom: 0;
  font-size: 0.875rem;
}
.ar-row__facts > div {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 0 8px;
}
.ar-row__facts dt {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-weight: 600;
}
.ar-row__facts dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}
.ar-row__star {
  margin-top: -2px;
  color: rgb(var(--v-theme-secondary));
}
.ar-row__muted {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.ar-row__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 24px;
  align-items: center;
  font-size: 0.875rem;
}
.ar-row__actions .v-btn {
  min-height: 44px;
}
.ar-row__link {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-underline-offset: 3px;
  overflow-wrap: anywhere;
}
.ar-row__contact {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0 16px;
  align-items: center;
}
.ar-row__attribution {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.75rem;
}
.ar-row__price {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 16px;
  align-content: start;
  align-items: baseline;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.ar-row__price-label {
  font-size: 0.875rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.ar-row__price-number {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.ar-row__price-note {
  grid-column: 1 / -1;
  font-size: 0.8rem;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.ar-row__price-note a {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.ar-row__detail {
  display: grid;
  gap: 12px;
  max-width: 72ch;
  font-size: 0.95rem;
}
.ar-row__detail p {
  margin-bottom: 0;
}
.ar-row__prices {
  display: grid;
  gap: 4px;
  font-size: 0.875rem;
}
.ar-row__prices li {
  display: flex;
  gap: 8px;
  justify-content: space-between;
}
.ar-row__prices li > span:first-child {
  min-width: 0;
  overflow-wrap: anywhere;
}
.ar-row__amount {
  flex: none;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.ar-row__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
