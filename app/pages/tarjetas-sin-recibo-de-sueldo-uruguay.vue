<!--
  /tarjetas-sin-recibo-de-sueldo-uruguay — una tarjeta con beneficios para quien no cobra sueldo en
  un banco. Prepagas sólo con cédula, cuentas que no piden recibo, crédito con sustitutos del
  recibo (certificado, RUT, factura, garantía, validación online) y el conteo VIVO de cuántos
  descuentos vale pagar con débito en cada emisor (el mismo /api/bankos/analysis que lee
  /que-banco-tiene-mas-descuentos-uruguay). Datos y fuentes en utils/cardsNoPayslip.ts.
-->
<template>
  <VContainer class="np-cards py-6">
    <!-- Hero -->
    <VCard class="overflow-hidden mb-5" elevation="4">
      <div class="np-cards__hero on-dark pa-6 pa-md-8">
        <ShareButtons corner />
        <p class="np-cards__eyebrow mb-3">Tarjetas · Sin recibo de sueldo</p>
        <h1 class="cu-page-title text-white mb-3">
          Tarjetas con beneficios sin recibo de sueldo en Uruguay
        </h1>
        <p class="text-body-1 text-grey-lighten-2 mb-3">
          Sin sueldo <strong class="text-white">sí tenés beneficios</strong>. Sólo con la cédula
          sacás una prepaga que suma puntos (OCA Blue, 1 Metro cada $&nbsp;120) o devuelve IVA
          (Prex).
          <template v-if="bestDebit">
            Y los descuentos no son sólo del crédito: pagando con débito, {{ bestDebit.name }} da
            descuento en {{ intEs(bestDebit.debit) }} de sus
            {{ intEs(bestDebit.brands) }} marcas. </template
          >Y el crédito tiene sustitutos del recibo: certificado de contador, tu RUT, una factura de
          UTE a tu nombre o un depósito en garantía.
        </p>
        <div class="d-flex flex-wrap ga-2 cu-actions">
          <VBtn color="white" variant="flat" size="small" href="#perfil">
            <VIcon start size="small">mdi-account-search-outline</VIcon>Elegí tu caso
          </VBtn>
          <VBtn
            :to="localePath('/tarjetas-de-debito-uruguay')"
            color="white"
            variant="outlined"
            size="small"
          >
            <VIcon start size="small">mdi-trophy-outline</VIcon>Top de tarjetas de débito
          </VBtn>
        </div>
      </div>
    </VCard>

    <RelatedInline class="mb-5" />

    <!-- Perfil -->
    <section id="perfil" class="mb-6" aria-labelledby="perfil-title">
      <h2 id="perfil-title" class="cu-block-title mb-1">¿Cuál es tu caso?</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Elegí el que más se parece y te decimos por dónde entrar, de lo más fácil a lo que pide más.
      </p>
      <VChipGroup v-model="profileId" mandatory column class="mb-3" aria-label="Tu caso">
        <VChip
          v-for="p in NO_PAYSLIP_PROFILES"
          :key="p.id"
          :value="p.id"
          filter
          variant="outlined"
          color="primary"
        >
          <VIcon v-if="p.id !== profileId" start size="small">{{ p.icon }}</VIcon
          >{{ p.label }}
        </VChip>
      </VChipGroup>
      <VCard
        v-for="p in NO_PAYSLIP_PROFILES"
        v-show="p.id === profileId"
        :key="p.id"
        variant="outlined"
        class="pa-4 np-card"
      >
        <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ p.label }}</h3>
        <p class="text-body-2 mb-3">{{ glueFigures(p.summary) }}</p>
        <StepList class="text-body-2">
          <StepListItem v-for="(s, i) in p.steps" :key="i" :n="i + 1">
            {{ glueFigures(s.text) }}
            <template v-if="s.to && s.linkLabel">
              <a v-if="s.to.startsWith('#')" :href="s.to">{{ s.linkLabel }}</a>
              <NuxtLink v-else :to="localePath(s.to)">{{ s.linkLabel }}</NuxtLink
              >.
            </template>
          </StepListItem>
        </StepList>
      </VCard>
    </section>

    <!-- Prepagas -->
    <section id="prepagas" class="mb-6" aria-labelledby="prepagas-title">
      <h2 id="prepagas-title" class="cu-block-title mb-1">
        Sólo con la cédula: prepagas y billeteras
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Ninguna pide comprobante de ingresos. Todas devuelven 2 puntos de IVA en compras en Uruguay;
        lo que las separa es si suman puntos y cuánto cuestan.
      </p>
      <div class="np-records">
        <VCard
          v-for="p in prepaids"
          :key="p.id"
          variant="outlined"
          class="pa-4 pa-sm-5 np-card"
          tag="article"
        >
          <h3 class="text-subtitle-1 font-weight-bold mb-3">
            <NuxtLink v-if="debitPath(p.debitCardId)" :to="localePath(debitPath(p.debitCardId)!)">{{
              p.name
            }}</NuxtLink>
            <template v-else>{{ p.name }}</template>
          </h3>
          <IssuerIncidentAlert :issuer-id="p.id" compact class="mb-3" />
          <dl class="np-dl text-body-2">
            <dt>Qué piden</dt>
            <dd>{{ glueFigures(p.requisitos) }}</dd>
            <dt>Costo</dt>
            <dd>{{ glueFigures(p.costo) }}</dd>
            <dt>Puntos</dt>
            <dd>{{ glueFigures(p.puntos) }}</dd>
            <dt>Beneficio fijo</dt>
            <dd>{{ glueFigures(p.beneficioFijo) }}</dd>
          </dl>
          <VAlert
            type="warning"
            icon="mdi-alert-circle-outline"
            density="compact"
            class="np-warn text-body-2"
          >
            <strong>Ojo:</strong> {{ glueFigures(p.ojo) }}
          </VAlert>
          <p class="np-source text-caption">
            Fuente:
            <a :href="p.sourceUrl" target="_blank" rel="noopener noreferrer nofollow">{{
              p.sourceLabel
            }}</a>
          </p>
        </VCard>
      </div>
      <p class="text-body-2 mt-3 mb-0">
        Las prepagas de bancos (BBVA, AlfaBROU) cobran emisión o anualidad y no publican un programa
        de beneficios propio. Si querés que el saldo rinda mientras tanto, está
        <NuxtLink :to="localePath('/cuenta-remunerada-uruguay')">la plata que rinde sola</NuxtLink>.
      </p>
    </section>

    <!-- Descuentos con débito: en vivo -->
    <section id="descuentos-debito" class="mb-6" aria-labelledby="descuentos-title">
      <h2 id="descuentos-title" class="cu-block-title mb-1">
        ¿Cuántos descuentos valen pagando con débito?
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Contado hoy en el catálogo de descuentos por tarjeta que lee el sitio: cuántas marcas
        descuenta cada emisor y en cuántas el beneficio vale también con débito.
        <template v-if="catalogDate">Catálogo del {{ catalogDate }}.</template>
      </p>
      <VCard v-if="debitRows.length" variant="outlined">
        <VTable class="cu-mobile-cards np-cards__table" density="comfortable">
          <thead>
            <tr>
              <th>Emisor</th>
              <th class="text-right">Marcas con descuento</th>
              <th class="text-right">Valen con débito</th>
              <th>Qué necesitás sin sueldo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in debitRows" :key="r.bankId">
              <td data-label="" class="font-weight-medium">
                <span class="np-dot" :style="{ background: r.color }" aria-hidden="true" />{{
                  r.name
                }}
              </td>
              <td data-label="Marcas con descuento" class="text-right">{{ intEs(r.brands) }}</td>
              <td data-label="Valen con débito" class="text-right text-no-wrap">
                <strong>{{ intEs(r.debit) }}</strong>
                <span class="text-medium-emphasis"> ({{ pct(r.share) }})</span>
              </td>
              <td data-label="Qué necesitás sin sueldo">{{ glueFigures(r.access) }}</td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <VAlert v-else type="info" variant="tonal" density="compact">
        El catálogo de descuentos no respondió ahora. Santander y OCA suelen dar con débito casi
        todos sus descuentos; Itaú, casi ninguno.
      </VAlert>
      <p class="text-body-2 mt-3 mb-0">
        Dos salvedades. El conteo es por marca, no por plástico: el Paquete Digital de Scotiabank
        dice "sin descuento para tarjetas de débito" aunque el banco tenga débito en su catálogo, y
        la tarjeta gratis de una cuenta básica puede quedar afuera de las promociones. Para ver qué
        descuento tenés hoy cerca, está el
        <NuxtLink :to="localePath('/descuentos-con-tarjeta-uruguay')">mapa de descuentos</NuxtLink>
        y el
        <NuxtLink :to="localePath('/que-banco-tiene-mas-descuentos-uruguay')"
          >ranking de qué banco tiene más descuentos</NuxtLink
        >.
      </p>
    </section>

    <!-- Cuenta bancaria sin sueldo -->
    <section id="cuenta" class="mb-6" aria-labelledby="cuenta-title">
      <h2 id="cuenta-title" class="cu-block-title mb-1">
        Cuenta bancaria y débito sin cobrar sueldo
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Lo que cada banco abre sin recibo, lo que cuesta y si el débito suma puntos. Ordenado por
        cuántos de sus descuentos valen con débito.
      </p>
      <VCard
        v-for="b in bankAccounts"
        :key="b.bankosId"
        variant="outlined"
        class="pa-4 mb-3 np-card"
      >
        <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-2">
          <h3 class="text-subtitle-1 font-weight-bold mb-0">{{ b.name }}</h3>
          <VChip v-if="b.debitRow" size="small" variant="tonal" color="primary">
            {{ intEs(b.debitRow.debit) }} marcas con débito
          </VChip>
        </div>
        <dl class="np-dl text-body-2">
          <dt>Cuenta sin sueldo</dt>
          <dd>{{ glueFigures(b.cuenta) }}</dd>
          <dt>Costo</dt>
          <dd>{{ glueFigures(b.costo) }}</dd>
          <dt>Puntos con débito</dt>
          <dd>{{ glueFigures(b.puntosDebito) }}</dd>
          <dt>Ojo</dt>
          <dd>{{ glueFigures(b.ojo) }}</dd>
        </dl>
        <p class="text-caption mb-0 mt-2">
          <a :href="b.sourceUrl" target="_blank" rel="noopener noreferrer nofollow">{{
            b.sourceLabel
          }}</a>
          ·
          <NuxtLink :to="localePath(debitPath(b.debitCardId) || '/tarjetas-de-debito-uruguay')"
            >su débito en el ranking</NuxtLink
          >
        </p>
      </VCard>
    </section>

    <!-- Ley 19.210 -->
    <section id="ley" class="mb-6" aria-labelledby="ley-title">
      <VCard variant="flat" class="pa-4 pa-sm-5 np-card">
        <h2 id="ley-title" class="cu-block-title mb-2">
          La cuenta gratis de la Ley 19.210 no es sólo para asalariados
        </h2>
        <BulletList class="text-body-2 mb-0">
          <li v-for="l in LAW_19210_POINTS" :key="l.id">
            {{ glueFigures(l.text) }}
            <a :href="l.sourceUrl" target="_blank" rel="noopener noreferrer">{{ l.sourceLabel }}</a>
          </li>
        </BulletList>
      </VCard>
    </section>

    <!-- Crédito -->
    <section id="credito" class="mb-6" aria-labelledby="credito-title">
      <h2 id="credito-title" class="cu-block-title mb-1">
        Tarjetas de crédito con puntos sin recibo de sueldo
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Qué acepta cada emisor en lugar del recibo, de lo que pide menos a lo que pide más. Todas
        quedan sujetas a la aprobación del emisor.
      </p>
      <div class="np-records">
        <VCard
          v-for="c in NO_PAYSLIP_CREDITS"
          :key="c.id"
          variant="outlined"
          class="pa-4 pa-sm-5 np-card"
          tag="article"
        >
          <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-3">
            <h3 class="text-subtitle-1 font-weight-bold mb-0">
              <NuxtLink v-if="creditPath(c.programId)" :to="localePath(creditPath(c.programId)!)">{{
                c.name
              }}</NuxtLink>
              <template v-else>{{ c.name }}</template>
            </h3>
            <VChip size="small" variant="tonal" :color="routeColor(c.route)">
              <VIcon start size="16" aria-hidden="true">{{ routeIcon(c.route) }}</VIcon
              >{{ CREDIT_ROUTE_LABELS[c.route] }}
            </VChip>
          </div>
          <dl class="np-dl text-body-2">
            <dt>Qué acepta</dt>
            <dd>{{ glueFigures(c.acepta) }}</dd>
            <dt>Mínimos</dt>
            <dd>{{ glueFigures(c.minimos) }}</dd>
            <dt>Costo</dt>
            <dd>{{ glueFigures(c.costo) }}</dd>
            <dt>Puntos</dt>
            <dd>{{ glueFigures(c.puntos) }}</dd>
          </dl>
          <p class="np-source text-caption">
            Fuente:
            <a :href="c.sourceUrl" target="_blank" rel="noopener noreferrer nofollow">{{
              c.sourceLabel
            }}</a>
          </p>
        </VCard>
      </div>
      <p class="text-body-2 mt-3 mb-0">
        El certificado de ingresos lo firma un contador público con tus facturas del último año; si
        todavía cobrás sin facturar, el primer paso es
        <NuxtLink :to="localePath('/facturar-en-monotributo-uruguay')"
          >facturar en monotributo</NuxtLink
        >. Para comparar cuánto rinde cada programa de puntos está el
        <NuxtLink :to="localePath('/tarjetas-de-credito-uruguay')"
          >ranking de tarjetas de crédito</NuxtLink
        >, y si lo que buscás es plata y no una tarjeta,
        <NuxtLink :to="localePath('/prestamo-sin-recibo-de-sueldo-uruguay')"
          >préstamos sin recibo de sueldo</NuxtLink
        >.
      </p>
    </section>

    <!-- Garantía y adicional -->
    <section id="garantia" class="mb-6" aria-labelledby="garantia-title">
      <VCard variant="flat" class="pa-4 pa-sm-5 np-card">
        <h2 id="garantia-title" class="cu-block-title mb-2">
          Sin ningún comprobante: garantía o adicional
        </h2>
        <p class="text-body-2 mb-2">
          <strong>Con garantía.</strong> BBVA publica el "depósito en garantía" como alternativa al
          comprobante de ingresos, sin decir la proporción. La Líder Plata de Italmundo cobra un
          pago de activación que funciona como garantía y sube el límite cada 6 meses si pagás en
          fecha. Banque Heritage pide un depósito del 120&nbsp;% del límite, pero hay que ser
          cliente del banco.
        </p>
        <p id="adicional" class="text-body-2 mb-2">
          <strong>Con una adicional.</strong> A la adicional no se le piden ingresos. Los puntos y
          la deuda son del titular:
        </p>
        <BulletList class="text-body-2 mb-0">
          <li v-for="a in ADDITIONAL_CARD_POINTS" :key="a.id">
            {{ glueFigures(a.text) }}
            <a :href="a.sourceUrl" target="_blank" rel="noopener noreferrer">{{ a.sourceLabel }}</a>
          </li>
        </BulletList>
      </VCard>
    </section>

    <!-- Top de débito -->
    <section id="top-debito" class="mb-6" aria-labelledby="top-title">
      <h2 id="top-title" class="cu-block-title mb-1">
        El top de tarjetas de débito, y cómo sacarlas sin sueldo
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        El mismo tier list del
        <NuxtLink :to="localePath('/tarjetas-de-debito-uruguay')"
          >ranking de tarjetas de débito</NuxtLink
        >, que las ordena por lo que cuesta comprar en dólares. Debajo, qué te piden por cada una de
        las {{ topDebit.length }} primeras si no cobrás sueldo.
      </p>
      <RankingTierBoard :items="tierItems" aria-label="Tier list de tarjetas de débito" />
      <h3 class="text-subtitle-1 font-weight-bold mt-6 mb-3">
        Cómo sacar las {{ topDebit.length }} primeras sin sueldo
      </h3>
      <ol class="np-top cu-list-reset">
        <li v-for="c in topDebit" :key="c.id" class="np-top__row">
          <span class="np-top__rank">{{ c.rank }}</span>
          <div class="np-top__body">
            <NuxtLink
              class="np-top__name"
              :to="localePath(debitPath(c.id) || '/tarjetas-de-debito-uruguay')"
              >{{ c.name }}</NuxtLink
            >
            <span class="np-top__access text-body-2">{{ glueFigures(c.access) }}</span>
          </div>
          <span class="np-top__score text-body-2"
            ><strong>{{ c.overall }}</strong
            ><span class="text-medium-emphasis">/100</span></span
          >
        </li>
      </ol>
      <div class="mt-3">
        <VBtn :to="localePath('/tarjetas-de-debito-uruguay')" color="primary" variant="tonal">
          <VIcon start>mdi-trophy-outline</VIcon>Ver el ranking completo de débito
        </VBtn>
      </div>
    </section>

    <!-- Mitos -->
    <VCard variant="flat" class="pa-4 pa-sm-5 mb-5 np-card">
      <h2 class="cu-block-title mb-3">Lo que se repite y no es así</h2>
      <BulletList class="text-body-2 mb-0">
        <li v-for="m in NO_PAYSLIP_MYTHS" :key="m.myth">
          <strong>{{ m.myth }}</strong> {{ glueFigures(m.fact) }}
        </li>
      </BulletList>
    </VCard>

    <FaqSection :items="faq" heading="Preguntas frecuentes" expanded />

    <VCard variant="flat" class="pa-4 pa-sm-5 mt-5">
      <h2 class="cu-block-title mb-2">También te puede servir</h2>
      <BulletList class="mb-0">
        <li>
          <NuxtLink :to="localePath('/tarjetas-de-socio-uruguay')"
            >Tarjetas de socio: descuentos sin banco</NuxtLink
          >
        </li>
        <li>
          <NuxtLink :to="localePath('/apps-de-beneficios-uruguay')"
            >Apps de beneficios y programas de fidelidad</NuxtLink
          >
        </li>
        <li>
          <NuxtLink :to="localePath('/mejores-bancos-uruguay')">Mejores bancos de Uruguay</NuxtLink>
        </li>
        <li>
          <NuxtLink :to="localePath('/alquilar-sin-recibo-de-sueldo')"
            >Alquilar sin recibo de sueldo</NuxtLink
          >
        </li>
        <li>
          <NuxtLink :to="localePath('/descuento-de-iva-con-tarjeta-uruguay')"
            >Descuento de IVA con tarjeta</NuxtLink
          >
        </li>
      </BulletList>
      <p class="text-caption text-medium-emphasis mt-3 mb-0">
        Requisitos, costos y programas leídos en la página de cada emisor, de la ley en IMPO y de la
        DGI el {{ reviewedLabel }}. El conteo de descuentos con débito se calcula con el catálogo
        del día. Los emisores aprueban cada solicitud por su cuenta: que publiquen un requisito no
        garantiza la tarjeta. No tenemos acuerdos comerciales con ninguno. Informativo, no es
        asesoramiento financiero.
      </p>
    </VCard>
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BankosAnalysis } from '~/utils/bankosAnalysis'
import {
  ADDITIONAL_CARD_POINTS,
  CREDIT_ROUTE_LABELS,
  LAW_19210_POINTS,
  NO_PAYSLIP_BANK_ACCOUNTS,
  NO_PAYSLIP_CARDS_REVIEWED,
  NO_PAYSLIP_CREDITS,
  NO_PAYSLIP_MYTHS,
  NO_PAYSLIP_PREPAIDS,
  NO_PAYSLIP_PROFILES,
  bestDebitIssuer,
  buildNoPayslipCardsFaq,
  debitDiscountRows,
  debitTop,
  type CreditRoute,
  type ProfileId,
} from '~/utils/cardsNoPayslip'
import { DEBIT_REDDIT_ENTITY } from '~/utils/debitCards'
import { cardProgramPagePath, debitCardPagePath } from '~/utils/entityPageSlugs'
import type { FaqItem } from '~/utils/faqAnswers'
import { sinkIncidents } from '~/utils/issuerIncidents'
import { glueFigures } from '~/utils/ogCardText'

const localePath = useLocalePath()

const profileId = ref<ProfileId>('independiente')

const prepaids = sinkIncidents(NO_PAYSLIP_PREPAIDS, p => p.id)

// Same key and endpoint as /que-banco-tiene-mas-descuentos-uruguay: one cached reduction of the
// Bankos catalog. SSR on purpose, the count is the answer the page gives.
const { data } = await useLazyAsyncData<
  BankosAnalysis & { source: string; generatedAt: string | null }
>('bankos-analysis', () => $fetch('/api/bankos/analysis'), { server: true })

const debitRows = computed(() => debitDiscountRows(data.value))
const bestDebit = computed(() => bestDebitIssuer(debitRows.value))

const bankAccounts = computed(() => {
  const byId = new Map(debitRows.value.map(r => [r.bankId, r]))
  return NO_PAYSLIP_BANK_ACCOUNTS.map(b => ({ ...b, debitRow: byId.get(b.bankosId) ?? null })).sort(
    (a, b) => (b.debitRow?.debit ?? -1) - (a.debitRow?.debit ?? -1)
  )
})

const topDebit = debitTop(5)

/** Display only: neither «$ 600» nor «0 %» may split at the end of a line. The data keeps spaces. */

const intEs = (n: number): string => Math.round(n).toLocaleString('es-UY')
const pct = (share: number): string => `${Math.round(share * 100)}\u00A0%`

const fmtDate = (iso: string): string => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('es-UY', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
}
const reviewedLabel = fmtDate(NO_PAYSLIP_CARDS_REVIEWED)
const catalogDate = computed(() => (data.value?.generatedAt ? fmtDate(data.value.generatedAt) : ''))

const debitPath = (id: string | null): string | undefined =>
  id ? debitCardPagePath(id) : undefined
const creditPath = (id: string | null): string | undefined =>
  id ? cardProgramPagePath(id) : undefined

// Every ranked card for the tier board, linked to its own page instead of the ranking's anchor.
const tierItems = debitTop(Number.POSITIVE_INFINITY).map(c => ({
  id: c.id,
  name: c.name,
  score: c.overall,
  href: localePath(debitPath(c.id) || '/tarjetas-de-debito-uruguay'),
  brandId: DEBIT_REDDIT_ENTITY[c.id],
}))

const ROUTE_COLORS: Record<CreditRoute, string> = {
  'sin-papeles': 'success',
  'comprobante-simple': 'success',
  certificado: 'primary',
  garantia: 'warning',
  'no-publicado': 'grey',
}
const routeColor = (r: CreditRoute): string => ROUTE_COLORS[r]
// The route is said in words and with an icon, never by the chip's colour alone.
const ROUTE_ICONS: Record<CreditRoute, string> = {
  'sin-papeles': 'mdi-cellphone-check',
  'comprobante-simple': 'mdi-file-document-check-outline',
  certificado: 'mdi-stamper',
  garantia: 'mdi-shield-lock-outline',
  'no-publicado': 'mdi-help-circle-outline',
}
const routeIcon = (r: CreditRoute): string => ROUTE_ICONS[r]

const faq = computed<FaqItem[]>(() =>
  buildNoPayslipCardsFaq({
    bestDebit: bestDebit.value,
    topDebitName: topDebit[0]?.name ?? 'OCA Blue',
  })
)

// ── SEO ──
const canonicalUrl = 'https://cambio-uruguay.com/tarjetas-sin-recibo-de-sueldo-uruguay'
const title = 'Tarjeta con beneficios sin recibo de sueldo'
const description =
  'Prepagas que suman puntos sólo con la cédula, cuentas que no piden recibo y tarjetas de crédito con certificado, RUT, factura de UTE o garantía.'

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
})

defineOgImageComponent('Cambio', {
  title: 'Tarjetas sin recibo de sueldo',
  subtitle: 'Puntos y descuentos para independientes, estudiantes y quien cobra del exterior',
  tag: 'TARJETAS',
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Tarjetas de débito',
                item: 'https://cambio-uruguay.com/tarjetas-de-debito-uruguay',
              },
              { '@type': 'ListItem', position: 3, name: title, item: canonicalUrl },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.np-cards__hero {
  background:
    radial-gradient(120% 140% at 100% 0%, rgba(var(--v-theme-primary), 0.45), transparent 55%),
    linear-gradient(135deg, #0a0e1a 0%, #121a2e 100%);
}
.np-cards__eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.78);
}
.np-card {
  border-radius: 12px;
}
.np-cards__table {
  font-variant-numeric: tabular-nums;
}
/* Records: one card per tarjeta, the same shape as the bank accounts below. A table of six
   columns of sentences made every row a wall (owner, 2026-11-30); a record reads top to bottom. */
.np-records {
  display: grid;
  gap: 12px;
}
.np-warn {
  margin: 12px 0 0;
  line-height: 1.55;
}
.np-source {
  margin: 12px 0 0;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
/* The first five of the ranking, with what each one asks without a payslip. */
.np-top {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  overflow: hidden;
}
.np-top__row {
  display: grid;
  grid-template-columns: 2rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px 16px;
  padding: 14px 16px;
}
.np-top__row + .np-top__row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.np-top__rank {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), 0.12);
  color: var(--cu-primary-ink);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.np-top__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.np-top__name {
  font-weight: 600;
  text-decoration: none;
}
.np-top__name:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.np-top__access {
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.np-top__score {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.np-dl {
  display: grid;
  grid-template-columns: minmax(8rem, max-content) 1fr;
  gap: 0.35rem 1rem;
  margin: 0;
}
.np-dl dt {
  font-weight: 600;
}
.np-dl dd {
  margin: 0;
}
@media (max-width: 599px) {
  .np-dl {
    grid-template-columns: 1fr;
  }
  .np-dl dd {
    margin-bottom: 0.4rem;
  }
}
.np-dot {
  display: inline-block;
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 50%;
  margin-right: 0.45rem;
  vertical-align: middle;
}
</style>
