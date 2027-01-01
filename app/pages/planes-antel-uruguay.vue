<template>
  <ContentPage :page="ANTEL_PLANS_PAGE">
    <template #lead>
      El celular con contrato arranca en
      <strong>$&nbsp;{{ money(cheapestMobile.price) }}</strong> por mes con
      {{ cheapestMobile.gb }} GB, y la fibra en
      <strong>$&nbsp;{{ money(limit1.price) }}</strong> con {{ limit1.gb }} GB. Ese plan de fibra
      baja a la misma velocidad que Fibra Básico, que cuesta $&nbsp;{{ money(basic.price) }}: si
      usás menos de {{ limit1.gb }} GB por mes, te alcanza.
    </template>

    <KeyNote
      v-if="outdated"
      tone="warning"
      icon="mdi-calendar-alert"
      class="cu-gap-below"
      :label="`Precios hasta el ${formatIsoDay(ANTEL_PRICES_UNTIL)}`"
    >
      Antel cambia sus tarifas cada 1.º de enero. Las tablas de abajo todavía tienen los precios
      anteriores: confirmá el tuyo en la tienda antes de firmar.
    </KeyNote>
    <KeyNote
      v-else-if="promosRunning"
      icon="mdi-calendar-clock"
      class="cu-gap-below"
      :label="`Promociones hasta el ${formatIsoDay(ANTEL_MOBILE_PROMO.validUntil)}`"
    >
      <template #block>
        <BulletList>
          <li>
            Celular: 30 % menos los primeros {{ ANTEL_MOBILE_PROMO.months }} meses al contratar o
            pasar a un plan mayor. En los 24 meses del contrato, el de 130 Gigas queda en $&nbsp;{{
              money(contractMonthlyAverage(mobile('m130').price, ANTEL_MOBILE_PROMO))
            }}
            por mes. El de 40 Gigas sólo la tiene en renovaciones.
          </li>
          <li>
            Internet en casa: 50 % menos {{ ANTEL_HOME_PROMO.months }} meses si contratás por la
            web, desde Fibra Básico para arriba. Básico queda en $&nbsp;{{
              money(contractMonthlyAverage(basic.price, ANTEL_HOME_PROMO))
            }}
            de promedio, todavía más del doble que Fibra con límite 1.
          </li>
        </BulletList>
      </template>
    </KeyNote>

    <PageSection
      id="internet"
      title="Internet en casa: cuál te alcanza"
      intro="Decí cuánto video se mira en tu casa y te muestra el plan más barato, con las recargas que harían falta."
      free
    >
      <AntelHomeChooser />
      <template #note>
        Los gigas por hora son los máximos que publica Netflix. Las recargas se cuentan a
        {{ ANTEL_HOME_TOPUP.gb }} GB por $&nbsp;{{ ANTEL_HOME_TOPUP.price }}; por MiAntel o la
        tienda traen {{ ANTEL_HOME_TOPUP.onlineGb }}.
      </template>
    </PageSection>

    <PageSection id="planes-internet" title="Todos los planes de internet en casa">
      <h3>Fibra</h3>
      <FactTable caption="Planes de fibra de Antel" :headers="HOME_HEADERS" :items="homeRows.fibra">
        <template #item.name="{ item }"><AntelPlanName :plan="item.plan" /></template>
      </FactTable>
      <h3>Inalámbrico, donde no llega la fibra</h3>
      <FactTable
        caption="Planes inalámbricos de Antel"
        :headers="WIRELESS_HEADERS"
        :items="homeRows.inalambrico"
      >
        <template #item.name="{ item }"><AntelPlanName :plan="item.plan" /></template>
      </FactTable>
      <p>
        Todos menos los Universal incluyen la cuota del teléfono fijo. Además existen Fibra DGO 1
        ($&nbsp;2.682) y DGO 2 ($&nbsp;3.062), que son la Básico con televisión de DGO, y Fibra
        Temporada ($&nbsp;908, contrato de un año), que no tiene tope de diciembre a marzo y trae
        200 GB por mes el resto del año.
      </p>
    </PageSection>

    <PageSection id="tarifa-plana" title="«Tarifa plana» no es ilimitado">
      <p>
        Cada plan tiene una cantidad de gigas. Lo que cambia es qué pasa cuando se terminan: en los
        planes con límite dejás de navegar hasta que recargás, y en los planos seguís conectado,
        pero más lento. Fibra Básico pasa de 400 a unos 3 Mbps después de los 500 GB, lo justo para
        mensajes y un video en calidad común.
      </p>
      <p>
        <strong>Disney+ y Netflix sueltos o en combo.</strong> El adicional de Disney+ Estándar
        cuesta $&nbsp;{{ ANTEL_DISNEY_ADDON.standard }}: con Fibra con límite 1 da $&nbsp;{{
          money(limit1.price + ANTEL_DISNEY_ADDON.standard)
        }}. El combo más barato que lo trae es Entretenimiento Premium, a $&nbsp;{{
          money(plan('premium').price)
        }}. Gana recién cuando ya ibas a pagar Fibra Plus: por $&nbsp;{{
          plan('premium').price - plan('plus').price
        }}
        más incluye Disney+ Premium, que suelto cuesta $&nbsp;{{ ANTEL_DISNEY_ADDON.premium }}.
      </p>
    </PageSection>

    <PageSection
      id="celular"
      title="Celular: cuál te alcanza"
      intro="WhatsApp no gasta gigas en ningún plan, así que contá sólo lo demás."
      free
    >
      <AntelMobileChooser />
    </PageSection>

    <PageSection id="planes-celular" title="Todos los planes de celular con contrato">
      <FactTable
        caption="Planes de celular de Antel con contrato"
        :headers="MOBILE_HEADERS"
        :items="mobileRows"
      >
        <template #item.name="{ item }"><AntelPlanName :plan="item.plan" /></template>
      </FactTable>
      <BulletList>
        <li>
          <strong>El de 40 casi no trae llamadas.</strong> Alcanza para unos
          {{ cheapestMobile.antelMinutes }} minutos a Antel, que salen del mismo saldo que los
          datos. El de 50 cuesta $&nbsp;{{ mobile('m50').price - cheapestMobile.price }} más y suma
          10.000 minutos.
        </li>
        <li>
          <strong>Pasando los 130 GB, el giga deja de abaratarse.</strong> De ahí para arriba pagás
          más gigas al mismo precio, más Disney+ o Netflix.
        </li>
        <li>
          <strong>Con contrato también podés recargar.</strong> Por ejemplo, 3 GB por $&nbsp;58 que
          duran 24 horas, o datos sin tope durante 3 horas por $&nbsp;60.
        </li>
      </BulletList>
    </PageSection>

    <PageSection id="con-limite-o-sin-limite" title="Con límite o sin límite: cuestan lo mismo">
      <KeyNote
        tone="warning"
        icon="mdi-alert-circle-outline"
        title="Sin límite no quiere decir ilimitado"
      >
        Los planes de 130 y 210 Gigas se venden de las dos formas al mismo precio. En el sin límite,
        lo que uses de más se cobra en la factura: unos $&nbsp;{{ money(ANTEL_OPEN_PLAN_GB) }} por
        giga, hasta $&nbsp;{{ money(ANTEL_OPEN_PLAN_CAP) }} por mes. Con límite, al terminarse el
        saldo decidís vos si recargás.
      </KeyNote>
    </PageSection>

    <PageSection id="prepago" title="Prepago: sin contrato y sin cuota">
      <p>
        Con una recarga de $&nbsp;{{ ANTEL_PREPAID_TOPUP }} o más tenés 30 días de WhatsApp gratis y
        tres destinos de Antel sin cargo (un celular, un fijo y los SMS a otro celular). Para
        navegar mucho no rinde: $&nbsp;200 de saldo son menos de 1 GB. Y si en un año no hacés
        recargas de más de $&nbsp;99, perdés el número.
      </p>
    </PageSection>

    <PageSection id="aumento-2027" title="Lo que cambió el 1.º de enero de 2027">
      <FactTable
        caption="Precios de Antel antes y después del 1 de enero de 2027"
        :headers="[
          { key: 'item', title: 'Qué' },
          { key: 'before', title: '2026', align: 'end' },
          { key: 'after', title: '2027', align: 'end' },
        ]"
        :items="changeRows"
      />
      <ProseText>
        <p>Los planes de fibra sin límite también suben archivos más rápido:</p>
        <BulletList>
          <li><strong>Fibra Básico:</strong> pasó de 30 a 100 Mbps.</li>
          <li><strong>Fibra Plus:</strong> pasó de 40 a 150 Mbps.</li>
          <li><strong>Entretenimiento Premium y Netflix:</strong> de 40 a 200 Mbps.</li>
          <li><strong>Super Entretenimiento:</strong> de 200 a 250 Mbps.</li>
          <li><strong>Planes con límite y Ultra Gamer:</strong> quedaron como estaban.</li>
        </BulletList>
        <p>
          Dos planes ya no están a la venta: el de celular de 180 Gigas y Fibra Entretenimiento
          Estándar.
        </p>
        <p>
          En
          <NuxtLink :to="localePath('/actualidad/tarifas-2027-ute-antel-ose')">
            cuánto suben UTE, Antel y OSE en 2027
          </NuxtLink>
          está la cuenta de los tres servicios juntos.
        </p>
      </ProseText>
    </PageSection>

    <PageSection id="contrato" title="Antes de firmar o de cambiar">
      <StepList :steps="CONTRACT_STEPS" />
      <template #note>
        Las condiciones del contrato, la baja y los reclamos ante URSEC están en
        <NuxtLink :to="localePath('/que-pasa-si-no-pago-antel')"
          >qué pasa si no pagás Antel</NuxtLink
        >.
      </template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { formatIsoDay, formatNumber } from '~/utils/format'
import { uruguayToday } from '~/utils/bankosTerms'
import {
  ANTEL_2027_CHANGES,
  ANTEL_DISNEY_ADDON,
  ANTEL_HOME_PLANS,
  ANTEL_HOME_PROMO,
  ANTEL_HOME_TOPUP,
  ANTEL_MOBILE_PLANS,
  ANTEL_MOBILE_PROMO,
  ANTEL_OPEN_PLAN_CAP,
  ANTEL_OPEN_PLAN_GB,
  ANTEL_PLANS_PAGE,
  ANTEL_PREPAID_TOPUP,
  ANTEL_PRICES_UNTIL,
  contractMonthlyAverage,
  type AntelHomeTech,
} from '~/utils/antelPlans'

const localePath = useLocalePath()
const money = (value: number) => formatNumber(value, 0)

/** The day the server rendered, so the browser hydrates the same notice. */
const today = useState('antel-plans-today', () => uruguayToday())
const outdated = computed(() => today.value > ANTEL_PRICES_UNTIL)
const promosRunning = computed(() => today.value <= ANTEL_MOBILE_PROMO.validUntil)

const plan = (id: string) => ANTEL_HOME_PLANS.find(option => option.id === id)!
const limit1 = plan('limite1')
const basic = plan('basico')
const cheapestMobile = ANTEL_MOBILE_PLANS[0]!
const mobile = (id: string) => ANTEL_MOBILE_PLANS.find(option => option.id === id)!

const WIRELESS_HEADERS = [
  { key: 'name', title: 'Plan' },
  { key: 'price', title: 'Por mes', align: 'end' },
  { key: 'gb', title: 'Gigas', align: 'end' },
] as const
const HOME_HEADERS = [
  ...WIRELESS_HEADERS,
  { key: 'speed', title: 'Baja / sube (Mbps)', align: 'end' },
  { key: 'after', title: 'Al terminarse', align: 'end' },
] as const
const MOBILE_HEADERS = [
  ...WIRELESS_HEADERS,
  { key: 'perGb', title: 'Cada giga', align: 'end' },
  { key: 'others', title: 'Minutos a otras', align: 'end' },
] as const

const rowsOf = (tech: AntelHomeTech) =>
  ANTEL_HOME_PLANS.filter(option => option.tech === tech).map(option => ({
    plan: option,
    price: option.landlineFee
      ? `$\u00A00 + $\u00A0${option.landlineFee} de teléfono`
      : `$\u00A0${money(option.price)}`,
    gb: money(option.gb),
    speed: option.speed ?? '—',
    after: option.slowsTo ? `Baja a ${option.slowsTo}` : 'Recargás',
  }))
const homeRows = { fibra: rowsOf('fibra'), inalambrico: rowsOf('inalambrico') }

const mobileRows = ANTEL_MOBILE_PLANS.map(option => ({
  plan: option,
  price: `$\u00A0${money(option.price)}`,
  gb: money(option.gb),
  perGb: `$\u00A0${formatNumber(option.price / option.gb, 1)}`,
  others: option.otherMinutes ? money(option.otherMinutes) : 'No incluye',
}))

const changeRows = ANTEL_2027_CHANGES.map(change => ({
  item: change.item,
  before: `$\u00A0${money(change.before)}`,
  after: `$\u00A0${money(change.after)}`,
}))

const CONTRACT_STEPS = [
  {
    title: 'Mirá cuánto usás de verdad',
    text: 'En MiAntel está el consumo de cada servicio. Tomá el mes más alto de los últimos, no el promedio.',
  },
  {
    title: 'Buscá la fecha en tu contrato',
    text: 'Son dos años en casi todos los planes. Vencido ese plazo, el servicio sigue igual y podés cambiar o irte sin multa.',
  },
  {
    title: 'Si todavía no venció, preguntá qué te cobran',
    text: 'Irte antes cuesta las mensualidades que falten. Bajar de plan con el contrato vigente cuesta $\u00A0817, y $\u00A05.775 si habías usado una promoción de renovación.',
  },
  {
    title: 'Contratá por la web',
    text: 'La promoción de internet en casa dura un mes más que en un local o por teléfono. La conexión no se cobra.',
  },
]
</script>
