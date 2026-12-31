<template>
  <ContentPage :page="CLOTHING_START_PAGE">
    <template #lead>
      Comprá pocas prendas a un mayorista de Montevideo, con boleta. Algunos venden desde
      <b>4 o 6 prendas</b>, y varios envían a tu casa. Traer ropa de Argentina para revender suma un
      impuesto de <b>60&nbsp;%</b> y puede pedir una licencia.
    </template>
    <template #after>
      <StatRow :stats="STATS" />
    </template>

    <KeyNote
      icon="mdi-alert-outline"
      tone="warning"
      title="¿Cobrás una prestación por tu salud? Preguntá antes de abrir la empresa"
      class="cu-gap-below"
    >
      Con algunas podés perder el pago si trabajás.
      <a href="#prestaciones" class="cu-link">Mirá cuáles permiten trabajar</a>.
    </KeyNote>

    <PageSection
      id="por-donde-empezar"
      title="Elegí cómo empezar"
      intro="Respondé dos preguntas. Las cuatro formas se ordenan solas."
      free
    >
      <ClothingStartRoutePicker />
    </PageSection>

    <PageSection
      id="cuanto-queda"
      title="Calculá cuánto te queda"
      intro="Los números son un ejemplo. Cambialos por los tuyos."
      free
    >
      <ClothingStartMarginCalculator />
      <template #note>
        En Mercado Libre la cuenta usa la comisión más alta, {{ ML_COMMISSION_MAX_PCT }}&nbsp;%, y
        el cargo fijo por venta. Si vendés a comisión, poné 0 en «Comprás a» y tu parte en «Vendés
        a».
      </template>
    </PageSection>

    <PageSection
      id="donde-comprar"
      title="Mayoristas que venden pocas prendas"
      intro="«Surtidas» quiere decir que podés mezclar modelos."
    >
      <FactTable :headers="WHOLESALER_HEADERS" :items="WHOLESALERS" caption="Mayoristas de ropa">
        <template #item.name="{ item }">
          <a
            :href="item.url"
            target="_blank"
            rel="noopener nofollow"
            class="cu-link"
            translate="no"
            >{{ item.name }}</a
          >
        </template>
      </FactTable>
      <template #note>
        Lo leímos en sus páginas el 30/12/2026. No tenemos relación con ellos. El dato de Morocha
        Jeans sale de su Instagram. Confirmá precio y mínimo por WhatsApp, y pedí la boleta. Hay más
        en
        <a
          href="https://lusi.com.uy/mayoristas/indumentaria"
          target="_blank"
          rel="noopener nofollow"
          class="cu-link"
          >el directorio LUSI</a
        >.
      </template>
    </PageSection>

    <PageSection
      id="traer-de-argentina"
      title="Traer ropa de Argentina para vender: qué sirve y qué no"
      intro="Las franquicias son para uso personal. Para revender hay que pagar impuestos."
    >
      <PhotoTiles :items="ARGENTINA_WAYS" icon="mdi-package-variant" />
      <KeyNote icon="mdi-email-outline" title="Preguntá por escrito antes de comprar">
        La Aduana acepta envíos para vender con el 60&nbsp;%, mínimo US$&nbsp;20, hasta US$&nbsp;800
        y 20&nbsp;kg cada uno. Los textiles piden una licencia, y un envío sin la autorización que
        necesita queda afuera. No pudimos confirmar cómo lo aplican a la ropa. Consultá a la Aduana
        y a la Dirección Nacional de Industrias, teléfono 2840&nbsp;1234.
      </KeyNote>
      <KeyNote icon="mdi-alert-outline" tone="warning" title="Pedí siempre la boleta">
        Quien compra contrabando para revender también responde ante la ley. La boleta es tu
        respaldo.
      </KeyNote>
      <p>
        Para importar otras cosas, mirá
        <NuxtLink :to="localePath('/importar-para-revender-uruguay')"
          >cómo importar para revender</NuxtLink
        >.
      </p>
    </PageSection>

    <PageSection
      id="precio-con-impuesto"
      title="Con el 60 %, la remera de Flores cuesta como una de acá"
      intro="Precio por mayor de una remera, en pesos uruguayos."
    >
      <RentGuaranteesBars :rows="SHIRT_PRICES" :max="SHIRT_MAX" />
      <template #note>
        Son dos remeras distintas, no un promedio. Celavie pide una compra mínima de 100.000 pesos
        argentinos. Usamos el dólar del 29 y 30/12/2026.
      </template>
    </PageSection>

    <PageSection id="desde-tu-casa" title="Vender sin salir de tu casa">
      <StepList :steps="HOME_STEPS" />
    </PageSection>

    <PageSection
      id="empresa"
      title="Qué empresa abrir y cuánto se paga por mes"
      intro="Cuotas de 2026. Cambian en enero de 2027."
    >
      <FactTable :headers="COMPANY_HEADERS" :items="COMPANY_OPTIONS" caption="Cuotas por mes" />
      <KeyNote icon="mdi-phone-outline" title="El MIDES pide una visita con cédula">
        Empezás con un formulario en la web y después vas a una oficina. Si no podés ir, llamá al
        2400&nbsp;0302 y pedí una alternativa.
      </KeyNote>
      <template #note>
        Las cuotas de monotributo son sin FONASA. Compará todas en
        <NuxtLink :to="localePath('/que-empresa-abrir-uruguay')">qué empresa abrir</NuxtLink>.
      </template>
    </PageSection>

    <PageSection
      id="prestaciones"
      title="Si cobrás una prestación por tu salud"
      intro="Mirá si podés trabajar antes de abrir la empresa."
    >
      <FactTable :headers="BENEFIT_HEADERS" :items="BENEFITS" caption="Prestaciones y trabajo">
        <template #item.verdict="{ item }">
          <span class="d-inline-flex align-center ga-1 text-no-wrap">
            <VIcon
              :icon="VERDICTS[item.verdict].icon"
              :color="VERDICTS[item.verdict].color"
              size="20"
              aria-hidden="true"
            />
            {{ VERDICTS[item.verdict].label }}
          </span>
        </template>
      </FactTable>
      <template #note>
        Cada caso es distinto. Confirmalo con el BPS en el *1997 y pedí la respuesta por escrito.
      </template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  ARGENTINA_WAYS,
  BENEFITS,
  CLOTHING_START_PAGE,
  COMPANY_OPTIONS,
  HOME_STEPS,
  SHIRT_PRICES,
  WHOLESALE_GARMENTS,
  WHOLESALE_PRICE,
  WHOLESALERS,
  type BenefitVerdict,
} from '~/utils/clothingStart'
import { formatUYU } from '~/utils/format'
import { ML_COMMISSION_MAX_PCT } from '~/utils/ropaPorKilo'

const localePath = useLocalePath()

const STATS = [
  { label: 'Pedido más chico', value: '4 prendas', note: 'en Megashop. Te envían desde $ 1.500' },
  {
    label: 'Primera compra',
    value: formatUYU(WHOLESALE_GARMENTS * WHOLESALE_PRICE, 0),
    note: `${WHOLESALE_GARMENTS} prendas a ${formatUYU(WHOLESALE_PRICE, 0)}`,
  },
  { label: 'Traer de Argentina', value: '+60 %', note: 'de impuesto, mínimo US$ 20' },
  { label: 'Empresa más barata', value: COMPANY_OPTIONS[0].first, note: 'por mes, el primer año' },
]

const WHOLESALER_HEADERS = [
  { key: 'name', title: 'Mayorista' },
  { key: 'minimum', title: 'Compra mínima' },
  { key: 'example', title: 'Precio que publica' },
  { key: 'delivery', title: 'Envío' },
  { key: 'where', title: 'Dónde está' },
] as const
const COMPANY_HEADERS = [
  { key: 'name', title: 'Régimen' },
  { key: 'first', title: 'Primer año', align: 'end' },
  { key: 'full', title: 'Cuota completa', align: 'end' },
  { key: 'who', title: 'Para quién', prose: true },
] as const
const BENEFIT_HEADERS = [
  { key: 'name', title: 'Prestación' },
  { key: 'verdict', title: '¿Podés trabajar?' },
  { key: 'rule', title: 'La regla', prose: true },
] as const

const VERDICTS: Record<BenefitVerdict, { label: string; icon: string; color: string }> = {
  no: { label: 'No', icon: 'mdi-close-circle', color: 'error' },
  depende: { label: 'Con límites', icon: 'mdi-alert-circle', color: 'warning' },
  'sin-tope': { label: 'Sin tope de ingresos', icon: 'mdi-check-circle', color: 'success' },
}

const SHIRT_MAX = Math.max(...SHIRT_PRICES.map(row => row.value))
</script>
