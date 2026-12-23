<script setup lang="ts">
/**
 * Una fila del directorio solar. A la vista, lo que decide a quién llamar: qué hace, dónde trabaja,
 * si publica un precio y cómo contactarla. Lo demás (marcas, garantía, financiación, los otros
 * precios, en qué listados figura y las páginas de donde salió cada dato) va en el plegable, que
 * también se dibuja en el servidor.
 *
 * Un dato que la empresa no publica se dice así, «no lo publica»: nunca como que no lo tiene.
 */
import { contactHref } from '~/utils/contactHref'
import { hostnameOf } from '~/utils/outboundUtm'
import { solarUnits } from '~/utils/solarFormat'
import {
  SOLAR_AUDIENCES,
  SOLAR_KINDS,
  SOLAR_LISTING_URL,
  SOLAR_SERVICES,
  SOLAR_SYSTEMS,
  SOLAR_VAT_LABEL,
  type SolarCompany,
  solarCheapestInstalled,
  solarCoverageLine,
  solarList,
  solarListingText,
  solarSystemPrice,
} from '~/utils/solarDirectory'

const props = defineProps<{ company: SolarCompany; checkedLabel: string }>()

const labels = (list: readonly { id: string; label: string }[], chosen: readonly string[]) =>
  list.filter(item => chosen.includes(item.id)).map(item => item.label)

const kindLine = computed(() =>
  [
    SOLAR_KINDS.find(kind => kind.id === props.company.kind)?.label,
    props.company.base ? `Base en ${props.company.base}` : null,
  ].filter((part): part is string => !!part)
)
const services = computed(() => labels(SOLAR_SERVICES, props.company.does).join(' · '))
const audiences = computed(() => labels(SOLAR_AUDIENCES, props.company.serves).join(' · '))
const coverage = computed(() => solarCoverageLine(props.company))

const headline = computed(() => solarCheapestInstalled(props.company.id))
const otherSystems = computed(() =>
  SOLAR_SYSTEMS.filter(
    system => system.companyId === props.company.id && system.id !== headline.value?.id
  )
)

type Action = { href: string; label: string; icon: string; blank: boolean }
const CONTACT_ICON = {
  whatsapp: 'mdi-whatsapp',
  phone: 'mdi-phone-outline',
  email: 'mdi-email-outline',
} as const
const contacts = computed<Action[]>(() =>
  props.company.contacts.flatMap(contact => {
    const href = contactHref(contact)
    if (!href) return []
    return [
      {
        href,
        label: contact.kind === 'whatsapp' ? `WhatsApp ${contact.value}` : contact.value,
        icon: CONTACT_ICON[contact.kind],
        blank: contact.kind === 'whatsapp',
      },
    ]
  })
)
/** Dos a la vista, el sitio y la primera forma de contacto. El resto, en el plegable. */
const mainActions = computed<Action[]>(() => [
  { href: props.company.website, label: 'Ir al sitio', icon: 'mdi-open-in-new', blank: true },
  ...contacts.value.slice(0, 1),
])
const moreContacts = computed(() => contacts.value.slice(1))
const sourceLabel = (url: string): string => {
  const path = decodeURIComponent(new URL(url).pathname).replace(/\/$/, '')
  return hostnameOf(url) + (path.length > 48 ? `${path.slice(0, 47)}…` : path)
}
</script>

<template>
  <article :id="company.id" class="sol-row" data-testid="solar-row">
    <div class="sol-row__overview">
      <h3 class="sol-row__name">{{ company.name }}</h3>
      <p class="sol-row__kind">{{ kindLine.join(' · ') }}</p>
      <dl class="sol-row__facts">
        <div>
          <dt>Hace</dt>
          <dd>{{ services }}</dd>
        </div>
        <div>
          <dt>Trabaja en</dt>
          <dd :class="{ 'sol-row__muted': !coverage }">
            {{ coverage ?? 'no lo publica: preguntá por tu zona' }}
          </dd>
        </div>
        <div v-if="company.works.length">
          <dt>Obras en</dt>
          <dd>{{ solarList(company.works) }}</dd>
        </div>
      </dl>
    </div>

    <div v-if="company.publishesPrices" class="sol-row__price">
      <template v-if="headline">
        <strong class="sol-row__amount">{{ solarSystemPrice(headline) }}</strong>
        <span>{{ solarUnits(headline.product) }}, instalado</span>
        <span class="sol-row__muted">
          {{ SOLAR_VAT_LABEL[headline.vat] }} ·
          <a :href="headline.url" target="_blank" rel="noopener nofollow">fuente</a>
        </span>
      </template>
      <template v-else>
        <strong>Publica precios</strong>
        <span>{{ company.pricesText }}</span>
      </template>
    </div>

    <div class="sol-row__actions">
      <a
        v-for="action in mainActions"
        :key="action.href"
        :href="action.href"
        :target="action.blank ? '_blank' : undefined"
        :rel="action.blank ? 'noopener nofollow' : undefined"
        class="sol-row__link"
      >
        <VIcon size="18" aria-hidden="true">{{ action.icon }}</VIcon>
        {{ action.label }}
      </a>
    </div>

    <CollapsibleSection class="sol-row__more" title="Más datos y fuentes">
      <div class="sol-row__detail">
        <p v-if="company.note">{{ company.note }}</p>
        <dl class="sol-row__facts">
          <div v-if="audiences">
            <dt>Para</dt>
            <dd>{{ audiences }}</dd>
          </div>
          <div v-if="company.brands.length">
            <dt>Marcas</dt>
            <dd>{{ solarList(company.brands) }}</dd>
          </div>
          <div>
            <dt>Garantía</dt>
            <dd :class="{ 'sol-row__muted': !company.warranty }">
              {{ company.warranty ?? 'no la publica' }}
            </dd>
          </div>
          <div>
            <dt>Financiación</dt>
            <dd v-if="company.financing">
              {{ company.financing }}
              <a
                v-if="company.financingSource"
                :href="company.financingSource"
                target="_blank"
                rel="noopener nofollow"
                >fuente</a
              >
            </dd>
            <dd v-else class="sol-row__muted">no la anuncia</dd>
          </div>
          <div v-if="headline && company.pricesText">
            <dt>Precios</dt>
            <dd>{{ company.pricesText }}</dd>
          </div>
          <div v-if="company.legalName">
            <dt>Razón social</dt>
            <dd>{{ company.legalName }}</dd>
          </div>
          <div v-if="company.address">
            <dt>Dirección</dt>
            <dd>{{ company.address }}</dd>
          </div>
          <div v-if="company.listed.length">
            <dt>Listados</dt>
            <dd>
              <span
                v-for="listing in company.listed"
                :key="listing.registry"
                class="sol-row__listing"
              >
                {{ solarListingText(listing) }}
                <a
                  :href="SOLAR_LISTING_URL[listing.registry]"
                  target="_blank"
                  rel="noopener nofollow"
                  >ver</a
                >
              </span>
            </dd>
          </div>
        </dl>
        <ul v-if="otherSystems.length" class="sol-row__systems cu-list-reset">
          <li v-for="system in otherSystems" :key="system.id">
            <a :href="system.url" target="_blank" rel="noopener nofollow">{{
              solarUnits(system.product)
            }}</a>
            <span class="sol-row__nowrap">{{ solarSystemPrice(system) }}</span>
          </li>
        </ul>
        <div v-if="moreContacts.length" class="sol-row__actions">
          <a
            v-for="action in moreContacts"
            :key="action.href"
            :href="action.href"
            :target="action.blank ? '_blank' : undefined"
            :rel="action.blank ? 'noopener nofollow' : undefined"
            class="sol-row__link"
          >
            <VIcon size="18" aria-hidden="true">{{ action.icon }}</VIcon>
            {{ action.label }}
          </a>
        </div>
        <p class="sol-row__sources">
          Leído el {{ checkedLabel }} en
          <template v-for="(url, index) in company.sources" :key="url">
            <span v-if="index">, </span>
            <a :href="url" target="_blank" rel="noopener nofollow">{{ sourceLabel(url) }}</a>
          </template>
        </p>
      </div>
    </CollapsibleSection>
  </article>
</template>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.sol-row) :where(p, h3, dl, dd, ul) {
    margin: 0;
  }
}
.sol-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding: 20px 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  scroll-margin-top: 120px;
}
@media (min-width: 760px) {
  .sol-row {
    grid-template-columns: minmax(0, 1fr) minmax(220px, 0.4fr);
    gap: 8px 24px;
  }
  .sol-row__price {
    grid-row: 1 / span 2;
    grid-column: 2;
    align-self: start;
  }
  /* Sin precio publicado la segunda columna queda libre, y el contacto se iba para allá. */
  .sol-row__actions {
    grid-column: 1;
  }
  .sol-row__more {
    grid-column: 1 / -1;
  }
}
.sol-row__overview,
.sol-row__detail {
  display: grid;
  gap: 8px;
  align-content: start;
  min-width: 0;
}
.sol-row__detail {
  gap: 12px;
  max-width: 80ch;
  font-size: 0.875rem;
}
.sol-row__name {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.sol-row__kind,
.sol-row__muted,
.sol-row__sources {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.sol-row__kind,
.sol-row__facts,
.sol-row__actions,
.sol-row__price {
  font-size: 0.875rem;
}
.sol-row__facts {
  display: grid;
  gap: 4px;
}
.sol-row__facts > div {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 0 8px;
}
.sol-row__facts dt {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-weight: 600;
}
.sol-row__facts dd {
  min-width: 0;
  overflow-wrap: anywhere;
}
.sol-row__listing {
  display: block;
}
.sol-row__price {
  display: grid;
  gap: 4px;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.sol-row__amount {
  font-size: 1.25rem;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}
.sol-row__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 24px;
  align-items: center;
}
.sol-row a {
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
}
.sol-row__link {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 44px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.sol-row__systems {
  display: grid;
  gap: 8px;
}
.sol-row__systems li {
  display: flex;
  gap: 16px;
  justify-content: space-between;
}
.sol-row__nowrap {
  flex: none;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.sol-row__sources {
  overflow-wrap: anywhere;
}
</style>
