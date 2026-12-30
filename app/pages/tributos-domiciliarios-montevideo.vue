<template>
  <ContentPage :page="HOUSEHOLD_TAX_PAGE">
    <template #lead>
      Los paga <strong>quien vive en la casa</strong>, sea dueño o inquilino, y vencen
      <strong>cada dos meses</strong>. Son la Tasa General de la Intendencia: alumbrado, limpieza y
      cuidado de la ciudad. La contribución inmobiliaria es otra cuenta, y ésa es del dueño.
    </template>
    <template #after>
      <KeyNote icon="mdi-calendar-month-outline" label="Cuándo vencen">
        Febrero, abril, junio, agosto, octubre y diciembre. El día exacto está en cada factura.
      </KeyNote>
    </template>

    <PageSection
      id="que-factura-es"
      title="Qué factura te llegó"
      intro="A una vivienda de Montevideo le corresponden cuatro cuentas parecidas, y no todas son tuyas."
    >
      <PhotoTiles :items="bills" icon="mdi-file-document-outline" />
    </PageSection>

    <PageSection id="quien-paga" title="Primero paga el que vive ahí. Si no, el dueño">
      <NormCard
        headline="El dueño responde si el inquilino no paga"
        detail="También responden quien compró con promesa inscripta, el poseedor y el mejor postor de un remate aprobado."
        quote="serán solidariamente responsables del pago de la Tasa General Departamental en caso de incumplimiento de los ocupantes"
        article="Texto Ordenado de Tributos de Montevideo, artículo 531"
        :url="HOUSEHOLD_TAX_OWNER_URL"
      />
    </PageSection>

    <PageSection
      id="te-mudaste"
      title="Si te mudás, hacé esto con la cuenta"
      intro="Es gratis y separa lo tuyo de lo que dejó otro."
    >
      <StepList>
        <StepListItem :n="1" title="Pedí el número de cuenta corriente">
          Está en cualquier factura vieja, junto al padrón. Cada tributo tiene el suyo: el de
          saneamiento es distinto.
        </StepListItem>
        <StepListItem :n="2" title="Mirá si hay deuda">
          En la
          <a :href="HOUSEHOLD_TAX_DEBT_URL" target="_blank" rel="noopener">consulta de deuda</a>
          ves lo vencido y lo que está por vencer. Entrás con tu usuario gub.uy y el número de
          cuenta.
        </StepListItem>
        <StepListItem :n="3" title="Poné la factura a tu nombre">
          El
          <a :href="HOUSEHOLD_TAX_HOLDER_URL" target="_blank" rel="noopener">cambio de titular</a>
          se hace en línea, en
          <a :href="HOUSEHOLD_TAX_INVOICES_URL" target="_blank" rel="noopener">Mi gestión</a>, o con
          agenda en la Intendencia.
        </StepListItem>
        <StepListItem :n="4" title="Al irte, cerrá tu parte">
          Pagá hasta el día en que entregás las llaves y guardá la consulta sin deuda. Te sirve
          cuando reclames
          <NuxtLink :to="localePath('/guias/deposito-de-alquiler-uruguay')">el depósito</NuxtLink>.
        </StepListItem>
      </StepList>
    </PageSection>

    <PageSection id="cuanto-se-paga" title="De qué depende el importe">
      <BulletList>
        <li>
          <strong>El valor de la vivienda en Catastro.</strong> La base es el 1 por mil, con un
          mínimo y un máximo.
        </li>
        <li><strong>La zona.</strong> Las más céntricas llevan un aumento mayor.</li>
        <li>
          <strong>Los servicios que hay en el lugar.</strong> Baja 25&nbsp;% por cada uno que falte
          de estos cuatro: alumbrado, limpieza, mantenimiento de obras y vigilancia.
        </li>
      </BulletList>
      <template #note>
        No encontramos publicados los mínimos y máximos vigentes: los que figuran en
        <a :href="HOUSEHOLD_TAX_RULE_URL" target="_blank" rel="noopener">la norma</a> son de 2002.
        El importe seguro es el de tu última factura.
      </template>
    </PageSection>

    <PageSection id="pagar-tarde" title="Cuánto cuesta pagar tarde" free>
      <p>
        La multa es de 0,5&nbsp;% por día. A los 30 días queda en 15&nbsp;%, según el
        <a :href="HOUSEHOLD_TAX_LATE_URL" target="_blank" rel="noopener">artículo 53</a>.
      </p>
      <HouseholdTaxLateFineCalculator />
    </PageSection>

    <PageSection
      id="con-deuda"
      title="Si ya debés, hay dos convenios"
      intro="Uno es para cualquiera. El otro, más largo, es para hogares de bajos ingresos."
    >
      <FactTable :headers="PLAN_HEADERS" :items="PLAN_ROWS" />
      <template #note>
        Requisitos completos: el
        <a :href="HOUSEHOLD_TAX_PLAN_URL" target="_blank" rel="noopener">convenio común</a> y el de
        <a :href="HOUSEHOLD_TAX_PLAN_84_URL" target="_blank" rel="noopener">84 cuotas</a>, que
        también pide que la vivienda esté en el primer tramo de valor de la contribución. Mirá
        cuánto vale hoy <NuxtLink :to="localePath('/indicadores/bpc')">una BPC</NuxtLink> y
        <NuxtLink :to="localePath('/timbre-profesional-uruguay')">un timbre profesional</NuxtLink>.
      </template>
    </PageSection>

    <PageSection
      id="saneamiento"
      title="La tarifa de saneamiento es otra cuenta"
      intro="También la paga el que vive ahí, cada dos meses, si la vivienda usa la red."
    >
      <StatRow :stats="SEWER_STATS" />
      <template #note>
        Son los
        <a :href="SEWER_FEE_URL" target="_blank" rel="noopener">últimos precios publicados</a>, de
        {{ SEWER_FEE.period }}: hoy pueden ser más altos. Las viviendas de menor valor tienen
        35&nbsp;% de descuento en los primeros 10&nbsp;m³ de cada mes. En el resto del país el
        saneamiento lo cobra
        <NuxtLink :to="localePath('/factura-de-ose-uruguay')">OSE en su factura</NuxtLink>.
      </template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import {
  HOUSEHOLD_TAX_DEBT_URL,
  HOUSEHOLD_TAX_HOLDER_URL,
  HOUSEHOLD_TAX_INVOICES_URL,
  HOUSEHOLD_TAX_LATE_URL,
  HOUSEHOLD_TAX_OWNER_URL,
  HOUSEHOLD_TAX_PAGE,
  HOUSEHOLD_TAX_PLAN_84_URL,
  HOUSEHOLD_TAX_PLAN_URL,
  HOUSEHOLD_TAX_RULE_URL,
  SEWER_FEE,
  SEWER_FEE_URL,
} from '~/utils/householdTax'

const localePath = useLocalePath()

const bills = computed(() => [
  {
    key: 'tasa',
    title: 'Tributos domiciliarios',
    photo: '/img/grabados/farol.webp',
    value: 'Quien vive ahí',
    note: 'Cada dos meses',
  },
  {
    key: 'saneamiento',
    title: 'Tarifa de saneamiento',
    photo: '/img/grabados/vacio-casa.webp',
    value: 'Quien vive ahí',
    note: 'Cada dos meses',
  },
  {
    key: 'contribucion',
    title: 'Contribución inmobiliaria',
    href: localePath('/contribucion-inmobiliaria-uruguay/montevideo'),
    photo: '/img/grabados/plano-ciudad-vieja.webp',
    value: 'El dueño',
    note: 'En una, tres o doce cuotas',
  },
  {
    key: 'primaria',
    title: 'Impuesto de Primaria',
    href: localePath('/impuesto-de-primaria-uruguay'),
    photo: '/img/grabados/archivo.webp',
    value: 'El dueño',
    note: 'En tres cuotas',
  },
])

const PLAN_HEADERS = [
  { key: 'what', title: '', prose: true },
  { key: 'common', title: 'Convenio común', prose: true },
  { key: 'long', title: 'Hasta 84 cuotas', prose: true },
]
const PLAN_ROWS = [
  {
    what: 'Para quién',
    common: 'Quien ocupa la vivienda o el dueño',
    long: 'Hogar monoparental con ingresos de hasta 7,5 BPC, o familia con hasta 3 BPC por persona. Hay que vivir en la casa',
  },
  {
    what: 'Cómo se pide',
    common: 'En línea con usuario gub.uy, o con agenda',
    long: 'Con formulario y agenda',
  },
  {
    what: 'Qué cuesta',
    common: 'El trámite es gratis. La primera cuota se paga al firmar',
    long: 'Un timbre profesional. Perdona la mitad de las multas y recargos',
  },
]

const SEWER_STATS = [
  {
    label: 'Cargo fijo por vivienda',
    value: `$ ${formatNumber(SEWER_FEE.fixed, 2)}`,
    note: 'por mes',
  },
  {
    label: 'Por cada m³ de agua',
    value: `$ ${formatNumber(SEWER_FEE.perCubicMetre, 2)}`,
    note: 'se suma al cargo fijo',
  },
]
</script>
