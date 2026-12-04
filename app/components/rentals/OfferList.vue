<!--
  Los avisos de una propiedad, un renglón por portal: cuánto pide cada uno y el enlace al aviso. Es
  lo que la tarjeta resume en «3 portales, desde $ 18.000» (salió de ella en el #616) y lo único
  que puede mostrar quien lee varios portales a la vez.

  Las cifras de la derecha quedan en una columna, así se comparan de un vistazo: el total mensual
  cuando el aviso publica los gastos comunes y, si no, el alquiler, con su nombre debajo para que
  no se compare un total contra un alquiler sin saberlo. Todo sale de lo que ya vino con la lista.
  El enlace no lleva aria-label: su nombre es su contenido, así el lector de pantalla también oye
  si la cifra es un total o un alquiler y cuál aviso cumple los filtros.

  Por ahora lo usa sólo la vista rápida (rentals/QuickView.vue), que se carga aparte. El panel del
  mapa conserva su propio bloque: un componente compartido entre la página y un chunk suyo que se
  carga después quedaría dentro del chunk de la página y le sacaría su entrada del manifiesto
  (modules/catalogue-prefetch/README.md, «A chunk without a facade»).
-->
<template>
  <ul class="rental-offers" data-testid="rental-offers">
    <li v-for="row in rows" :key="row.id">
      <a
        :href="row.href"
        target="_blank"
        rel="noopener noreferrer nofollow"
        class="rental-offers__row"
        data-cta="rental-quick-offer"
      >
        <span class="rental-offers__main">
          <span class="rental-offers__source">
            <span translate="no">{{ row.source }}</span>
            <VIcon icon="mdi-open-in-new" size="16" aria-hidden="true" />
          </span>
          <span v-if="row.matching" class="rental-offers__matching">{{ t('mapMatching') }}</span>
          <span class="rental-offers__breakdown">{{ row.breakdown }}</span>
        </span>
        <span class="rental-offers__figure">
          <strong>{{ row.figure }}</strong>
          <span>{{ row.figureLabel }}</span>
        </span>
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { rentalMessages } from '~/utils/rentalMessages'
import { rentalMoney, rentalTight, rentalTightList } from '~/utils/rentalPresentation'
import { rentalSavedSafeUrl } from '~/utils/rentalSaved'
import { RENTAL_SOURCE_LABEL, totalMonthlyUyu, type RentalOffer } from '~/utils/rentals'

const props = defineProps<{
  offers: readonly RentalOffer[]
  /** El aviso que cumple los filtros de la búsqueda: se señala cuando hay más de uno. */
  matching?: RentalOffer | null
  usdUyu: number
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalMessages })

const money = (value: number, currency: RentalOffer['currency'] = 'UYU') =>
  rentalTight(rentalMoney(value, currency, locale.value))

function expensesLabel(offer: RentalOffer): string {
  if (offer.commonExpenses === 0) return t('noExpenses')
  if (offer.commonExpenses === null || !offer.commonExpensesCurrency) return t('expensesUnknown')
  return `${t('expenses')}: ${money(offer.commonExpenses, offer.commonExpensesCurrency)}`
}
/**
 * Gastos comunes leídos del texto del aviso y no de un campo del portal: se dice, como en la ficha
 * y la tarjeta. Va después del dato y con espacios comunes, para que la aclaración pueda partirse.
 */
function expensesSourceNote(offer: RentalOffer): string {
  const published = !!offer.commonExpenses && !!offer.commonExpensesCurrency
  return published && offer.commonExpensesSource === 'description'
    ? ` (${t('expensesFromDescription')})`
    : ''
}

const rows = computed(() => {
  // Sólo los avisos con un enlace que se puede abrir: sin enlace no hay renglón que tocar.
  const shown = props.offers.flatMap(offer => {
    const href = rentalSavedSafeUrl(offer.url)
    return href ? [{ offer, href }] : []
  })
  return shown.map(({ offer, href }) => {
    const source = RENTAL_SOURCE_LABEL[offer.source]
    const rent = money(offer.price, offer.currency)
    const total = totalMonthlyUyu(offer, props.usdUyu)
    const figure = total === null ? rent : money(total)
    return {
      id: `${offer.source}:${offer.listingId}`,
      href,
      source,
      matching:
        shown.length > 1 &&
        offer.source === props.matching?.source &&
        offer.listingId === props.matching?.listingId,
      // Con total, el renglón dice de qué está hecho; sin total, por qué no lo hay.
      breakdown:
        rentalTightList([
          total !== null && `${rent} ${t('rent').toLowerCase()}`,
          expensesLabel(offer),
        ]) + expensesSourceNote(offer),
      figure,
      figureLabel: t(total === null ? 'rent' : 'monthlyTotal'),
    }
  })
})
</script>

<style scoped>
.rental-offers {
  margin: 0;
  padding: 0;
  list-style: none;
}
.rental-offers li + li {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-offers__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  column-gap: 16px;
  min-height: 44px;
  padding-block: 12px;
  color: inherit;
  text-decoration: none;
  font-size: 0.8rem;
  line-height: 1.4;
}
.rental-offers__main,
.rental-offers__figure {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.rental-offers__source {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgb(var(--v-theme-link));
  font-size: 0.875rem;
  font-weight: 600;
}
.rental-offers__row:hover .rental-offers__source {
  text-decoration: var(--cu-link-hover, underline);
}
.rental-offers__matching,
.rental-offers__breakdown,
.rental-offers__figure span {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-offers__figure {
  justify-items: end;
  text-align: end;
  white-space: nowrap;
}
.rental-offers__figure strong {
  font-size: 0.95rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
