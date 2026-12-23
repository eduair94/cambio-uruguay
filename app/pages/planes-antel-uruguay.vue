<template>
  <ContentPage :page="ANTEL_PLANS_PAGE">
    <template #lead>
      El celular con contrato arranca en <strong>$ {{ money(cheapestMobile.price) }}</strong> por
      mes con {{ cheapestMobile.gb }} GB, y la fibra en
      <strong>$ {{ money(limit1.price) }}</strong> con {{ limit1.gb }} GB. Ese plan de fibra baja a
      la misma velocidad que Fibra Básico, que cuesta $ {{ money(basic.price) }}: si usás menos de
      {{ limit1.gb }} GB por mes, te alcanza.
    </template>

    <KeyNote
      v-if="outdated"
      tone="warning"
      icon="mdi-calendar-alert"
      :label="`Precios hasta el ${formatIsoDay(ANTEL_PRICES_UNTIL)}`"
    >
      Antel cambió sus tarifas el 1.º de enero, con un aumento promedio de 4,2 %. Las tablas de
      abajo todavía tienen los precios anteriores: confirmá el tuyo en la tienda antes de firmar.
    </KeyNote>
    <KeyNote
      v-else
      icon="mdi-calendar-clock"
      :label="`Promociones hasta el ${formatIsoDay(ANTEL_MOBILE_PROMO.validUntil)}`"
    >
      <template #block>
        <ul>
          <li>
            Celular: 30 % menos los primeros {{ ANTEL_MOBILE_PROMO.months }} meses al contratar o
            pasar a un plan mayor. En los 24 meses del contrato, el de 130 Gigas queda en $
            {{ money(contractMonthlyAverage(1435, ANTEL_MOBILE_PROMO)) }} por mes. El de 40 Gigas
            sólo la tiene en renovaciones.
          </li>
          <li>
            Internet en casa: 50 % menos {{ ANTEL_HOME_PROMO.months }} meses si contratás por la
            web, desde Fibra Básico para arriba. Básico queda en $
            {{ money(contractMonthlyAverage(basic.price, ANTEL_HOME_PROMO)) }} de promedio, todavía
            más del doble que Fibra con límite 1.
          </li>
        </ul>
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
        {{ ANTEL_HOME_TOPUP.gb }} GB por $ {{ ANTEL_HOME_TOPUP.price }}; por MiAntel o la tienda
        traen {{ ANTEL_HOME_TOPUP.onlineGb }}.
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
        Todos menos los Universal incluyen la cuota del teléfono fijo. Además existen Fibra DGO 1 ($
        2.530) y DGO 2 ($ 2.889), que son la Básico con televisión de DGO, y Fibra Temporada ($ 865,
        contrato de un año), que no tiene tope de diciembre a marzo y trae 200 GB por mes el resto
        del año.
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
        cuesta $ {{ ANTEL_DISNEY_ADDON.standard }}. Con Fibra con límite 1 da $
        {{ money(limit1.price + ANTEL_DISNEY_ADDON.standard) }}, contra $
        {{ money(plan('estandar').price) }} de Entretenimiento Estándar. El combo gana recién cuando
        ya ibas a pagar Fibra Plus: por $ {{ plan('estandar').price - plan('plus').price }} más lo
        trae incluido.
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
      <ul>
        <li>
          <strong>El de 40 casi no trae llamadas.</strong> Alcanza para unos
          {{ cheapestMobile.antelMinutes }} minutos a Antel, que salen del mismo saldo que los
          datos. El de 50 cuesta $ {{ 790 - cheapestMobile.price }} más y suma 10.000 minutos.
        </li>
        <li>
          <strong>Pasando los 130 GB, el giga deja de abaratarse.</strong> De ahí para arriba pagás
          más gigas al mismo precio, más Disney+ o Netflix.
        </li>
        <li>
          <strong>Con contrato también podés recargar.</strong> Por ejemplo, 3 GB por $ 58 que duran
          24 horas, o datos sin tope durante 3 horas por $ 60.
        </li>
      </ul>
    </PageSection>

    <PageSection id="con-limite-o-sin-limite" title="Con límite o sin límite: cuestan lo mismo">
      <KeyNote tone="warning" icon="mdi-cash-alert" title="Sin límite no quiere decir ilimitado">
        Los planes de 130 y 210 Gigas se venden de las dos formas al mismo precio. En el sin límite,
        lo que uses de más se cobra en la factura: unos $ {{ money(ANTEL_OPEN_PLAN_GB) }} por giga,
        hasta $ {{ money(ANTEL_OPEN_PLAN_CAP) }} por mes. Con límite, al terminarse el saldo decidís
        vos si recargás.
      </KeyNote>
    </PageSection>

    <PageSection id="prepago" title="Prepago: sin contrato y sin cuota">
      <p>
        Con una recarga de $ {{ ANTEL_PREPAID_TOPUP }} o más tenés 30 días de WhatsApp gratis y tres
        destinos de Antel sin cargo (un celular, un fijo y los SMS a otro celular). Para navegar
        mucho no rinde: $ 200 de saldo son menos de 1 GB. Y si en un año no hacés recargas de más de
        $ 99, perdés el número.
      </p>
    </PageSection>

    <PageSection id="aumento-2027" title="Lo que cambia el 1.º de enero de 2027">
      <FactTable
        caption="Precios de Antel antes y después del 1 de enero de 2027"
        :headers="[
          { key: 'item', title: 'Qué' },
          { key: 'before', title: '2026', align: 'end' },
          { key: 'after', title: '2027', align: 'end' },
        ]"
        :items="changeRows"
      />
      <p>
        Son los únicos precios nuevos publicados hasta el
        {{ formatIsoDay(ANTEL_PLANS_VERIFIED_AT) }}. El resto sube 4,2 % en promedio. También mejora
        la velocidad de subida de varios planes: Fibra Básico pasa de 30 a 100 Mbps y Fibra Plus de
        40 a 150. Los planes con límite quedan como estaban. En
        <NuxtLink :to="localePath('/actualidad/tarifas-2027-ute-antel-ose')">
          cuánto suben UTE, Antel y OSE en 2027
        </NuxtLink>
        está la cuenta de los tres servicios juntos.
      </p>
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
  ANTEL_PLANS_VERIFIED_AT,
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

const plan = (id: string) => ANTEL_HOME_PLANS.find(option => option.id === id)!
const limit1 = plan('limite1')
const basic = plan('basico')
const cheapestMobile = ANTEL_MOBILE_PLANS[0]!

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
      ? `$ 0 + $ ${option.landlineFee} de teléfono`
      : `$ ${money(option.price)}`,
    gb: money(option.gb),
    speed: option.speed ?? '—',
    after: option.slowsTo ? `Baja a ${option.slowsTo}` : 'Recargás',
  }))
const homeRows = { fibra: rowsOf('fibra'), inalambrico: rowsOf('inalambrico') }

const mobileRows = ANTEL_MOBILE_PLANS.map(option => ({
  plan: option,
  price: `$ ${money(option.price)}`,
  gb: money(option.gb),
  perGb: `$ ${formatNumber(option.price / option.gb, 1)}`,
  others: option.otherMinutes ? money(option.otherMinutes) : 'No incluye',
}))

const changeRows = ANTEL_2027_CHANGES.map(change => ({
  item: change.item,
  before: `$ ${money(change.before)}`,
  after: `$ ${money(change.after)}`,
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
    text: 'Irte antes cuesta las mensualidades que falten. Bajar de plan con una promoción de renovación vigente tiene un cargo de $ 778 en el tarifario 2026.',
  },
  {
    title: 'Contratá por la web',
    text: 'La conexión de internet en casa no se cobra; por otros canales puede salir $ 1.556.',
  },
]
</script>
