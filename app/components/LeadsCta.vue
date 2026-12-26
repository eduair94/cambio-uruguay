<!--
  The way into a lead desk from a directory or a profile: one line of live counts (never a phone)
  and a link that opens the desk already filtered by the page's own context. The counts load in the
  browser from /api/leads/summary (public, cached); the link is in the server HTML.
  See docs/app/PROPERTY_LEADS.md, «Enlaces desde el sitio».
-->
<template>
  <section
    v-if="!closed"
    class="leads-cta cu-callout"
    :aria-label="copy.title"
    data-testid="leads-cta"
  >
    <VIcon :icon="copy.icon" size="28" class="leads-cta__icon" aria-hidden="true" />
    <div class="leads-cta__body">
      <p class="leads-cta__title">{{ copy.title }}</p>
      <p class="leads-cta__text">{{ line }} {{ copy.tail }}</p>
    </div>
    <VBtn
      :to="target"
      color="primary"
      variant="flat"
      append-icon="mdi-arrow-right"
      class="leads-cta__button cu-cta-btn"
      data-testid="leads-cta-link"
      @click="onClick"
    >
      {{ copy.button }}
    </VBtn>
  </section>
</template>

<script setup lang="ts">
import { useClosed } from '~/composables/useClosedMode'
import { leadDeskLink, type LeadSummary, type LeadVertical } from '~/utils/propertyLeads'

const props = withDefaults(
  defineProps<{
    vertical: LeadVertical
    /** Filters of the desk that describe this page (department, operation, agency, brand…). */
    filters?: Record<string, string | null | undefined>
    /** How the counts read in this page: «de Montevideo», «de esta inmobiliaria». */
    context?: string
    /** Where the link sits, for GA4 (`lead_cta_click`). */
    placement: string
  }>(),
  { filters: () => ({}), context: '' }
)
// El contacto de un aviso que ya se vendió no le sirve a nadie.
const closed = useClosed()

const COPY = {
  viviendas: {
    icon: 'mdi-card-account-phone-outline',
    title: '¿Trabajás con inmobiliarias o con quienes alquilan y venden?',
    noun: 'teléfonos de avisos de viviendas',
    fallback: 'Los teléfonos de las inmobiliarias y particulares que publican viviendas',
    tail: 'Filtralos por zona, tipo y precio y descargalos; los números completos se abren con el plan Completo.',
    button: 'Ver los contactos',
  },
  autos: {
    icon: 'mdi-card-account-phone-outline',
    title: '¿Comprás autos, vendés seguros o financiás?',
    noun: 'teléfonos de quienes venden autos',
    fallback: 'Los teléfonos de las automotoras y particulares que venden autos',
    tail: 'Filtralos por marca, año y precio y descargalos; los números completos se abren con el plan Completo.',
    button: 'Ver los contactos',
  },
  productos: {
    icon: 'mdi-card-account-phone-outline',
    title: '¿Comprás, reparás o revendés usados?',
    noun: 'teléfonos de quienes venden productos',
    fallback: 'Los teléfonos de quienes publican productos',
    tail: 'Filtralos por rubro, zona y precio y descargalos; los números completos se abren con el plan Completo.',
    button: 'Ver los contactos',
  },
} as const

const copy = computed(() => COPY[props.vertical])
const localePath = useLocalePath()
const track = useTrack()
const route = useRoute()

const cleanFilters = computed(() => {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(props.filters)) {
    if (typeof value === 'string' && value.trim()) out[key] = value.trim()
  }
  return out
})
const target = computed(() => localePath(leadDeskLink(props.vertical, cleanFilters.value)))

const { data: summary } = useFetch<LeadSummary>('/api/leads/summary', {
  query: computed(() => ({ vertical: props.vertical, ...cleanFilters.value })),
  server: false,
  lazy: true,
  default: () => null as unknown as LeadSummary,
})

const fmt = (value: number) => value.toLocaleString('es-UY')
// One sentence, built here: in the template the conditional commas drifted with the whitespace.
const line = computed(() => {
  const context = props.context ? ` ${props.context}` : ''
  const counts = summary.value
  if (!counts || counts.total <= 0) return `${copy.value.fallback}${context}.`
  const extras: string[] = []
  // La mesa de viviendas relee todo cada día: «leídos esta semana» igual al total no dice nada.
  if (counts.recent && counts.recent < counts.total)
    extras.push(`${fmt(counts.recent)} leídos esta semana`)
  if (counts.whatsapp) extras.push(`${fmt(counts.whatsapp)} con WhatsApp verificado`)
  const head = `${fmt(counts.total)} ${copy.value.noun}${context}`
  return extras.length ? `${head}: ${extras.join(' y ')}.` : `${head}.`
})

function onClick() {
  track('lead_cta_click', {
    content_path: route.path,
    lead_vertical: props.vertical,
    lead_placement: props.placement,
    filter_count: Object.keys(cleanFilters.value).length,
  })
}
</script>

<style scoped>
.leads-cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  padding: 14px 16px;
}
.leads-cta__icon {
  flex: none;
  color: var(--cu-primary-ink);
}
.leads-cta__body {
  flex: 1 1 280px;
  min-width: 0;
}
.leads-cta__title {
  margin: 0 0 2px;
  font-weight: 700;
}
.leads-cta__text {
  margin: 0;
  font-size: var(--cu-font-secondary);
  line-height: 1.5;
}
.leads-cta__button {
  flex: none;
}
</style>
