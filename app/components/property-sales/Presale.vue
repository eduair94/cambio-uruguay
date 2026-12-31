<!--
  A home sold before it is built, on its own page: what it costs with everything, against a finished one
  like it, and what it would leave rented out once the wait is counted. The figures are the ones of the
  job (classes/propertyyield/presale.ts); an advert without a date or a surface has only what it says.

    <PropertySalesPresale v-if="property.presale" :presale="property.presale" />
-->
<template>
  <section aria-labelledby="sale-presale-title" data-testid="sale-presale-detail">
    <h2 id="sale-presale-title" class="cu-block-title mb-3">Comprar en pozo: la cuenta</h2>
    <FactsGrid :facts="facts" class="mb-3" />
    <p v-if="presale.outOfScale" class="mb-3">
      El precio está tan lejos del de las terminadas parecidas que puede haber un error en el aviso.
      Por eso no lo comparamos: preguntá qué incluye antes de señar.
    </p>
    <p v-else-if="!presale.finished" class="mb-3">
      No la comparamos con una terminada: falta la fecha de entrega o la superficie, o hay pocas
      parecidas en la zona.
    </p>
    <p v-else-if="same" class="mb-3">
      La diferencia con una terminada es menor que el error habitual de la estimación: tomala como
      un precio parecido.
    </p>
    <p v-else-if="far" class="mb-3">
      Pide mucho menos que las terminadas. Averiguá el motivo antes de señar: metros comunes
      contados como propios, otra unidad o un error en el aviso.
    </p>
    <BulletList :items="notes" />
    <div class="cu-actions">
      <VBtn
        variant="tonal"
        prepend-icon="mdi-crane"
        :to="localePath({ path: PRESALE_PATH, hash: '#antes-de-firmar' })"
        >Qué revisar antes de firmar</VBtn
      >
    </div>
  </section>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import {
  PRESALE_FAR_BELOW_PCT,
  PRESALE_PATH,
  PRESALE_SAME_PCT,
  presaleMonth,
  presaleMonths,
  type PublicPresale,
} from '~/utils/presale'
import { propertyEstimateMoney, signedPct } from '~/utils/propertyEstimate'
import { rentPercent } from '~/utils/propertySaleRentText'
import { propertySaleMoney } from '~/utils/propertySales'

const props = defineProps<{ presale: PublicPresale }>()
const { locale } = useI18n()
const localePath = useLocalePath()

const usd = (value: number) => propertySaleMoney(value, 'USD', locale.value)
const pct = (value: number) => rentPercent(value, locale.value)
const range = (
  { lowUsd, highUsd }: { lowUsd: number; highUsd: number },
  operation: 'rent' | 'sale'
) => [lowUsd, highUsd].map(value => propertyEstimateMoney(value, operation, 'USD', 0)).join(' – ')
const same = computed(
  () => !!props.presale.finished && Math.abs(props.presale.finished.gapPct) < PRESALE_SAME_PCT
)
const far = computed(
  () => !!props.presale.finished && props.presale.finished.gapPct <= -PRESALE_FAR_BELOW_PCT
)
const facts = computed(() => {
  const { deliveryOn, totalUsd, finished, rent } = props.presale
  return [
    { label: 'Precio con gastos de ocupación', value: usd(totalUsd) },
    {
      label: 'Entrega, según el aviso',
      value: deliveryOn ? presaleMonth(deliveryOn, locale.value) : '–',
    },
    ...(deliveryOn
      ? [{ label: 'Meses de espera', value: formatNumber(presaleMonths(deliveryOn), 0) }]
      : []),
    ...(finished
      ? [
          { label: 'Una terminada parecida pide', value: range(finished, 'sale') },
          { label: 'Diferencia con una terminada', value: signedPct(finished.gapPct) },
        ]
      : []),
    ...(rent
      ? [
          { label: 'Alquiler que pediría hoy, por mes', value: range(rent, 'rent') },
          { label: 'Alquilada deja, neto al año', value: pct(rent.netPct) },
          { label: 'Neto al año, contando la espera', value: pct(rent.decadePct) },
        ]
      : []),
  ]
})
const notes = computed(() =>
  [
    props.presale.costPct === null
      ? 'El aviso no dice los gastos de ocupación. Sumamos 4 %, lo habitual entre los que sí lo dicen: preguntalos.'
      : '',
    props.presale.rent
      ? 'El neto resta un mes vacía por año, arreglos, IRPF y gastos de compra. Con la espera, reparte la renta en los diez años que empiezan hoy.'
      : '',
    props.presale.rent?.summerMarket
      ? 'Es zona de temporada: la cuenta deja dos meses vacía por año, no uno.'
      : '',
    props.presale.promoted
      ? 'El aviso dice que entra en la ley de vivienda promovida. Puede bajar el ITP y el IRPF del alquiler: pedí la resolución que lo declara promovido. La cuenta no descuenta ese beneficio.'
      : '',
    'La fecha la da el aviso y nadie la garantiza. No suponemos que el precio o el alquiler vayan a subir.',
  ].filter(Boolean)
)
</script>
