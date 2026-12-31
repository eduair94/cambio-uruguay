<template>
  <VContainer class="fines-page py-8 py-md-12">
    <header class="mb-6 mb-md-8">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">AUTO</VChip>
      <h1 class="cu-page-title mb-4">
        {{ t('heading') }}
      </h1>
      <p class="cu-lead cu-ink-soft mb-6">
        Para defenderte de una multa hay dos plazos de diez días — pero
        <strong>uno se cuenta en hábiles y el otro en corridos</strong>, y esa diferencia es la
        forma más común de quedarse sin instancia. Y del otro lado está la patente: cuánto se paga y
        de dónde sale ese número, qué pasa de verdad si no pagás, y por qué el departamento donde
        empadronás no se elige.
      </p>

      <nav
        :aria-label="t('navigation')"
        class="fines-navigation d-flex flex-wrap ga-2 mb-6 cu-actions"
      >
        <VBtn
          href="#circular-con-deuda"
          color="primary"
          variant="flat"
          data-cta="fines_driving_debt"
        >
          {{ t('drivingFine') }}
        </VBtn>
        <VBtn href="#pasos" variant="tonal">{{ t('appeal') }}</VBtn>
        <VBtn href="#consulta-patente" variant="tonal">{{ t('checkDebt') }}</VBtn>
        <VBtn href="#patente" variant="text">{{ t('taxAmount') }}</VBtn>
        <VBtn href="#como-pagar" variant="text">{{ t('payWays') }}</VBtn>
        <VBtn href="#motos" variant="text">{{ t('motorcycles') }}</VBtn>
        <VBtn href="#reempadronar" variant="text">{{ t('registration') }}</VBtn>
      </nav>

      <KeyNote icon="mdi-alert-outline" tone="warning" label="La trampa">
        {{ DEADLINE_TRAP }}
      </KeyNote>
    </header>

    <VAlert v-if="showCierre" type="warning" variant="tonal" class="cu-gap-below">
      {{ SUCIVE_CIERRE.text }}
      <a :href="SUCIVE_CIERRE.url" target="_blank" rel="noopener" class="fines-link">
        Aviso del Congreso de Intendentes
      </a>
    </VAlert>

    <RelatedInline class="cu-gap-below" />

    <!-- Steps -->
    <section id="pasos" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">El camino, paso a paso</h2>
      <StepList>
        <StepListItem v-for="s in FINE_STEPS" :key="s.n" :n="s.n" :title="s.title">
          <VChip
            v-if="s.deadline"
            size="x-small"
            variant="tonal"
            :color="s.businessDays ? 'info' : 'warning'"
            class="mb-2"
          >
            {{ s.deadline }}
          </VChip>
          <ProseText class="mb-0 text-medium-emphasis" :text="s.detail" />
        </StepListItem>
      </StepList>
    </section>

    <!-- Rebaja por pago al contado -->
    <section id="rebaja" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">La rebaja del 50% por pagar al contado</h2>
      <VCard variant="flat" class="cu-panel highlight-card pa-5 pa-md-6">
        <ProseText class="mb-3" :text="FINE_CASH_DISCOUNT.text" />
        <a
          :href="FINE_CASH_DISCOUNT.url"
          target="_blank"
          rel="noopener noreferrer"
          class="fines-link"
        >
          Decreto 303/023, artículo 7
        </a>
      </VCard>
    </section>

    <!-- Multas de rutas nacionales (Ley 20.582) -->
    <section id="rutas-nacionales" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Si la multa es de una ruta nacional</h2>
      <VCard variant="flat" class="cu-panel highlight-card pa-5 pa-md-6">
        <p class="mb-0">
          La Ley 20.582, promulgada el 24 de diciembre de 2026, cambia lo que cuestan las multas por
          velocidad en rutas nacionales. Por exceder el límite hasta en 20 km/h, pagás 2,5 UR si
          abonás dentro de los 180 días desde la notificación. Si el titular del vehículo registra
          tres o más infracciones iguales o similares en rutas nacionales en un mismo año
          calendario, la multa es de 5 UR aunque pague en ese plazo. En
          <NuxtLink
            :to="localePath('/actualidad/multas-velocidad-rutas-cuanto-bajan')"
            class="fines-link"
          >
            cuánto bajan las multas de velocidad en rutas
          </NuxtLink>
          están todos los precios en pesos y los que suben.
        </p>
      </VCard>
    </section>

    <!-- Prescription -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">¿Prescriben?</h2>
      <VCard variant="flat" class="cu-panel highlight-card pa-5 pa-md-6 mb-4">
        <p class="presc-n mb-1">{{ FINE_PRESCRIPTION_YEARS }} años</p>
        <p class="mb-0">{{ FINE_PRESCRIPTION_RULE }}</p>
      </VCard>

      <VRow>
        <VCol cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">Qué interrumpe el plazo</h3>
            <BulletList class="mb-0 text-medium-emphasis">
              <li v-for="(c, i) in FINE_PRESCRIPTION_INTERRUPTS" :key="i">{{ c }}</li>
            </BulletList>
          </VCard>
        </VCol>
        <VCol cols="12" md="6">
          <VCard variant="flat" class="cu-panel warn-card pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">Cuidado con este gesto</h3>
            <p class="mb-0">{{ FINE_RECOGNITION_WARNING }}</p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Refund -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Si ya pagaste algo que no correspondía</h2>
      <VRow>
        <VCol v-for="r in FINE_REFUND_ROUTES" :key="r.label" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ r.label }}</h3>
            <ProseText class="mb-0 text-medium-emphasis" :text="r.detail" />
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- Scope -->
    <section class="cu-gap-below">
      <VAlert type="info" variant="tonal" density="comfortable">
        {{ FINES_SCOPE_NOTE }}
      </VAlert>
    </section>

    <!-- Patente: cómo se calcula -->
    <section id="patente" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">La patente en el SUCIVE: de dónde sale ese número</h2>
      <VCard variant="flat" class="cu-panel highlight-card pa-5 pa-md-6 mb-4">
        <div class="text-overline mb-2">El aforo</div>
        <ProseText class="mb-0" :text="PATENTE_AFORO_RULE" />
      </VCard>

      <h3 class="text-subtitle-1 font-weight-bold mb-2">
        Alícuotas {{ PATENTE_YEAR }}, por categoría
      </h3>
      <VCard variant="flat" class="cu-panel pa-0 mb-2">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th>Cat.</th>
              <th>Vehículo</th>
              <th>Alícuota</th>
              <th>Sobre qué</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in PATENTE_RATES" :key="r.vehicle">
              <td data-label="">{{ r.category }}</td>
              <td data-label="Vehículo" class="font-weight-medium">{{ r.vehicle }}</td>
              <td data-label="Alícuota">{{ r.rate }}</td>
              <td data-label="Sobre qué" class="text-medium-emphasis">{{ r.base }}</td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <ProseText class="text-caption text-medium-emphasis mb-6">
        <p>
          Aprobadas por el Congreso de Intendentes el 15 de noviembre de 2026 para el ejercicio
          {{ PATENTE_YEAR }}. Se revotan todos los años: el mecanismo queda, los números hay que
          volver a mirarlos.
        </p>
        <p>
          Los vehículos a combustión pagan lo mismo que en 2026. El cambio está en los eléctricos 0
          km, que antes pagaban 3% cualquiera fuera su valor.
        </p>
        <p>
          Una aclaración sobre los eléctricos empadronados hasta 2025: el texto ordenado de 2026
          decía «valor de mercado sin IVA» y el de 2027 dice «valor de mercado» a secas.
        </p>
      </ProseText>

      <VRow class="mb-4">
        <VCol cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">
              Modelos viejos: bandas de valor fijo {{ PATENTE_YEAR }}
            </h3>
            <VTable class="cu-mobile-cards" density="compact">
              <thead>
                <tr>
                  <th>Modelo</th>
                  <th>Patente anual</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="b in PATENTE_FIXED_BANDS" :key="b.years">
                  <td data-label="">{{ b.years }}</td>
                  <td data-label="Patente anual" class="font-weight-medium">{{ b.amount }}</td>
                </tr>
              </tbody>
            </VTable>
            <p class="mb-0 mt-3 text-medium-emphasis text-body-2">{{ PATENTE_FLOOR_RULE }}</p>
          </VCard>
        </VCol>
        <VCol cols="12" md="6">
          <VCard variant="flat" class="cu-panel warn-card pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">
              Motos: la escala por cilindrada que no existe
            </h3>
            <ProseText class="mb-0" :text="MOTO_CILINDRADA_RULE" />
          </VCard>
        </VCol>
      </VRow>

      <VCard id="consulta-patente" variant="flat" class="cu-panel pa-5">
        <h3 class="text-subtitle-1 font-weight-bold mb-2">Cuánto pagás y cuánto debés</h3>
        <p class="mb-3 text-medium-emphasis">
          El valor de patente y la deuda se consultan gratis con matrícula, padrón y gobierno
          departamental. Es el único lugar donde sale tu número.
        </p>
        <p class="mb-3 text-medium-emphasis">{{ PATENTE_DEUDA_QUE_NECESITAS }}</p>
        <ProseText class="mb-3 text-medium-emphasis" :text="PATENTE_2027_STATUS" />
        <p class="mb-3">
          <NuxtLink :to="localePath('/calculadora-de-patente-uruguay')"
            >Calculadora de patente</NuxtLink
          >: el importe del año, cada cuota y cuánto se ahorra pagando contado, con el valor de tu
          vehículo o estimándolo con el mercado.
        </p>
        <div class="d-flex flex-wrap ga-2 cu-actions">
          <VBtn
            :href="PATENTE_CONSULTA_URL"
            target="_blank"
            rel="noopener noreferrer"
            color="primary"
            variant="flat"
            size="small"
          >
            Valor de patente en el SUCIVE
          </VBtn>
          <VBtn
            :href="PATENTE_DEUDA_URL"
            target="_blank"
            rel="noopener noreferrer"
            variant="tonal"
            data-cta="fines_check_debt"
            size="small"
          >
            Consulta de deuda
          </VBtn>
        </div>
      </VCard>
    </section>

    <!-- Vencimientos y bonificaciones -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Cuándo se paga y cuánto te descuentan</h2>
      <VRow>
        <VCol v-for="b in PATENTE_BONIFICACIONES" :key="b.label" cols="12" md="6">
          <VCard variant="flat" class="cu-panel highlight-card pa-5 h-100">
            <p class="presc-n mb-1">{{ b.pct }}</p>
            <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ b.label }}</h3>
            <ProseText class="mb-0 text-medium-emphasis" :text="b.detail" />
          </VCard>
        </VCol>
      </VRow>

      <VCard variant="flat" class="cu-panel warn-card pa-5 mt-4 mb-4">
        <h3 class="text-subtitle-1 font-weight-bold mb-2">No se acumulan</h3>
        <ProseText class="mb-0" :text="PATENTE_BONIFICACION_TRAP" />
      </VCard>

      <h3 class="text-subtitle-1 font-weight-bold mb-2">
        Calendario de vencimientos {{ PATENTE_YEAR }}
      </h3>
      <VCard variant="flat" class="cu-panel pa-0 mb-2">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th scope="col">Cuota</th>
              <th scope="col">Vence</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(d, i) in PATENTE_DUE_DATES" :key="d">
              <td data-label="Cuota" class="font-weight-medium">{{ i + 1 }}ª</td>
              <td data-label="Vence">{{ d }}</td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <p class="mb-0 text-medium-emphasis">{{ PATENTE_DUE_DATE_RULE }}</p>
    </section>

    <!-- Medios de pago -->
    <section id="como-pagar" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Cómo se paga la patente</h2>
      <VCard variant="flat" class="cu-panel pa-0 mb-2">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th scope="col">Canal</th>
              <th scope="col">Cómo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in PATENTE_PAYMENT_CHANNELS" :key="c.label">
              <td data-label="" class="font-weight-medium">{{ c.label }}</td>
              <td data-label="Cómo" class="text-medium-emphasis">
                <ProseText class="mb-0" :text="c.detail" />
              </td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <VCard variant="flat" class="cu-panel warn-card pa-5 mt-4">
        <h3 class="text-subtitle-1 font-weight-bold mb-2">¿Y con tarjeta OCA?</h3>
        <ProseText class="mb-0" :text="PATENTE_OCA_NOTE" />
      </VCard>
    </section>

    <!-- Motos -->
    <section id="motos" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Cuánto debe una moto</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Para motos de 500 cc o más, la alícuota está fijada a nivel nacional:
      </p>
      <VCard variant="flat" class="cu-panel pa-0 mb-2">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th scope="col">Moto</th>
              <th scope="col">Alícuota</th>
              <th scope="col">Sobre qué</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in motoRates" :key="r.vehicle">
              <td data-label="" class="font-weight-medium">{{ r.vehicle }}</td>
              <td data-label="Alícuota">{{ r.rate }}</td>
              <td data-label="Sobre qué" class="text-medium-emphasis">{{ r.base }}</td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <p class="text-body-2 text-medium-emphasis mb-0">
        La escala completa por cilindrada, y por qué hasta 499 cc no hay porcentaje nacional, está
        en <a href="#patente" class="fines-link">la sección de arriba</a>. El importe exacto de tu
        moto —y si tenés algo pendiente— sale de la misma consulta oficial por matrícula y padrón de
        <a href="#consulta-patente" class="fines-link">Cuánto pagás y cuánto debés</a>.
      </p>
    </section>

    <!-- Si no pagás -->
    <section id="impago" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Si no pagás la patente: qué hace el SUCIVE</h2>

      <div v-if="drivingFine" id="circular-con-deuda" class="mb-6">
        <h3 class="text-h6 font-weight-bold mb-2">{{ t('drivingFineHeading') }}</h3>
        <ProseText class="mb-3" :text="drivingFine.detail" />
        <a
          href="https://www.gub.uy/congreso-intendentes/institucional/informacion-gestion/informacion-publica/nota-circular-20626"
          target="_blank"
          rel="noopener noreferrer"
          class="fines-link"
        >
          {{ drivingFine.norm }}
        </a>
        <div class="fines-navigation d-flex flex-wrap ga-2 mt-4 cu-actions">
          <VBtn
            :href="PATENTE_DEUDA_URL"
            target="_blank"
            rel="noopener noreferrer"
            variant="tonal"
            data-cta="fines_check_debt"
          >
            {{ t('checkDebtOfficial') }}
          </VBtn>
          <VBtn href="#convenio" variant="text" data-cta="fines_payment_plan">
            {{ t('paymentPlan') }}
          </VBtn>
        </div>
      </div>

      <h3 class="text-subtitle-1 font-weight-bold mb-2">La multa por mora</h3>
      <VCard variant="flat" class="cu-panel pa-0 mb-2">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th>Cuándo pagás</th>
              <th>Multa sobre el tributo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="t in PATENTE_MORA_TIERS" :key="t.when">
              <td data-label="Cuándo pagás">{{ t.when }}</td>
              <td data-label="Multa" class="font-weight-medium">{{ t.multa }}</td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <ProseText class="text-body-2 text-medium-emphasis mb-6" :text="PATENTE_MORA_RECARGO_RULE" />

      <h3 class="text-subtitle-1 font-weight-bold mb-2">Y después, los bloqueos</h3>
      <VRow>
        <VCol v-for="c in otherConsequences" :key="c.label" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <h4 class="text-subtitle-1 font-weight-bold mb-1">{{ c.label }}</h4>
            <ProseText class="mb-2 text-medium-emphasis" :text="c.detail" />
            <VChip size="x-small" variant="tonal" color="info">{{ c.norm }}</VChip>
          </VCard>
        </VCol>
      </VRow>

      <KeyNote
        icon="mdi-help-circle-outline"
        tone="warning"
        label="¿Y el clearing?"
        class="mt-4 mb-4"
      >
        <template #block>
          <ProseText class="mb-0" :text="PATENTE_CLEARING_ABSENCE" />
        </template>
      </KeyNote>

      <VCard variant="flat" class="cu-panel highlight-card pa-5 pa-md-6">
        <p class="presc-n mb-1">{{ PATENTE_PRESCRIPTION_YEARS }} años</p>
        <h3 class="text-subtitle-1 font-weight-bold mb-2">Prescripción de la patente</h3>
        <ProseText class="mb-2" :text="PATENTE_PRESCRIPTION_RULE" />
        <ProseText class="mb-0 text-medium-emphasis" :text="PATENTE_PRESCRIPTION_TRAMITE" />
      </VCard>
    </section>

    <!-- Convenio -->
    <section id="convenio" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">El convenio de pago del SUCIVE</h2>
      <VRow>
        <VCol v-for="c in CONVENIO_FACTS" :key="c.label" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ c.label }}</h3>
            <ProseText class="mb-0 text-medium-emphasis" :text="c.detail" />
          </VCard>
        </VCol>
      </VRow>
      <VCard variant="flat" class="cu-panel warn-card pa-5 mt-4">
        <h3 class="text-subtitle-1 font-weight-bold mb-2">
          Antes de firmar, si mirás la prescripción
        </h3>
        <ProseText class="mb-0" :text="CONVENIO_VS_PRESCRIPCION_NOTE" />
      </VCard>
      <ContentTaskLinks
        :label="t('vehicleGuides')"
        :items="[
          { label: t('taxPaymentGuide'), to: localePath('/guias/pagar-patente-sucive-uruguay') },
        ]"
        placement="guide_context"
        class="mt-4"
      />
    </section>

    <!-- Reempadronar -->
    <section id="reempadronar" class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Reempadronar en otro departamento</h2>
      <VCard variant="flat" class="cu-panel highlight-card pa-5 pa-md-6 mb-4">
        <ProseText class="mb-0" :text="REEMPADRONAR_RULE" />
      </VCard>

      <VRow>
        <VCol v-for="r in REEMPADRONAR_FACTS" :key="r.label" cols="12" md="6">
          <VCard variant="flat" class="cu-panel pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-1">{{ r.label }}</h3>
            <ProseText class="mb-0 text-medium-emphasis" :text="r.detail" />
          </VCard>
        </VCol>
      </VRow>

      <VCard variant="flat" class="cu-panel pa-5 mt-4">
        <h3 class="text-subtitle-1 font-weight-bold mb-2">Cuánto cuesta</h3>
        <p class="mb-3 text-medium-emphasis">{{ REEMPADRONAR_COST_NOTE }}</p>
        <VBtn
          :href="REEMPADRONAMIENTO_URL"
          target="_blank"
          rel="noopener noreferrer"
          variant="tonal"
          size="small"
        >
          Solicitud de reempadronamiento
        </VBtn>
      </VCard>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Preguntas frecuentes</h2>
      <FaqPanels :items="FINES_FAQ" />
    </section>

    <!-- Related -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-3">{{ t('relatedHeading') }}</h2>
      <p class="text-body-2 text-medium-emphasis mb-4">{{ t('relatedIntro') }}</p>
      <RowList>
        <RowItem :to="localePath('/prescripcion-de-deudas-con-el-estado-uruguay')">{{
          t('debtPrescription')
        }}</RowItem>
        <RowItem :to="localePath('/guias/costos-de-tener-auto-uruguay')">{{
          t('carCosts')
        }}</RowItem>
        <RowItem :to="localePath('/guias/transferir-un-auto-uruguay')">{{
          t('transferCar')
        }}</RowItem>
        <RowItem :to="localePath('/a-quien-le-reclamo-uruguay')">{{ t('findAuthority') }}</RowItem>
      </RowList>
    </section>

    <!-- Sources -->
    <PageSources :sources="FINES_SOURCES">
      Plazos y procedimiento contrastados el {{ verifiedAt }} con la Intendencia de Montevideo y el
      texto ordenado del SUCIVE. Alícuotas, bandas fijas, vencimientos y bonificaciones de
      {{ PATENTE_YEAR }} contrastados el {{ patenteVerifiedAt }} con el Congreso de Intendentes y
      las intendencias de Lavalleja y Salto; los valores de patente se revotan todos los años en
      noviembre, así que el importe manda consultarlo. La consulta de deuda y los medios de pago se
      contrastaron el {{ deudaVerifiedAt }} con sucive.gub.uy. Es información de referencia: lo que
      resuelve la intendencia es lo que vale.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import { finesNavigationMessages } from '~/utils/finesNavigationMessages'
import {
  CONVENIO_FACTS,
  CONVENIO_VS_PRESCRIPCION_NOTE,
  DEADLINE_TRAP,
  FINES_FAQ,
  FINES_SCOPE_NOTE,
  FINES_SOURCES,
  FINES_VERIFIED_AT,
  FINE_PRESCRIPTION_INTERRUPTS,
  FINE_PRESCRIPTION_RULE,
  FINE_PRESCRIPTION_YEARS,
  FINE_RECOGNITION_WARNING,
  FINE_REFUND_ROUTES,
  FINE_STEPS,
  MOTO_CILINDRADA_RULE,
  PATENTE_2027_STATUS,
  PATENTE_AFORO_RULE,
  PATENTE_BONIFICACIONES,
  PATENTE_BONIFICACION_TRAP,
  PATENTE_CLEARING_ABSENCE,
  PATENTE_CONSEQUENCES,
  PATENTE_CONSULTA_URL,
  PATENTE_DEUDA_QUE_NECESITAS,
  PATENTE_DEUDA_URL,
  PATENTE_DEUDA_VERIFIED_AT,
  PATENTE_DUE_DATES,
  PATENTE_DUE_DATE_RULE,
  PATENTE_FIXED_BANDS,
  PATENTE_FLOOR_RULE,
  PATENTE_MORA_RECARGO_RULE,
  PATENTE_MORA_TIERS,
  PATENTE_OCA_NOTE,
  PATENTE_PAYMENT_CHANNELS,
  PATENTE_PRESCRIPTION_RULE,
  PATENTE_PRESCRIPTION_TRAMITE,
  PATENTE_PRESCRIPTION_YEARS,
  PATENTE_RATES,
  PATENTE_VERIFIED_AT,
  PATENTE_YEAR,
  REEMPADRONAMIENTO_URL,
  REEMPADRONAR_COST_NOTE,
  REEMPADRONAR_FACTS,
  REEMPADRONAR_RULE,
  FINE_CASH_DISCOUNT,
  SUCIVE_CIERRE,
  suciveCierreVisible,
} from '~/utils/trafficFines'

const localePath = useLocalePath()
const showCierre = suciveCierreVisible(new Date())
const { t } = useI18n({ useScope: 'local', messages: finesNavigationMessages })
const drivingFine = PATENTE_CONSEQUENCES.find(
  consequence => consequence.norm === 'Texto Ordenado del SUCIVE 2027, art. 10'
)
const otherConsequences = PATENTE_CONSEQUENCES.filter(consequence => consequence !== drivingFine)
// Sólo las dos filas con alícuota confirmada (500 cc o más): las de "hasta 499 cc" ya están en la
// tabla de Alícuotas de la sección de arriba, y repetirlas acá sería la misma tabla dos veces.
//
// Se filtra por el NOMBRE de esas dos filas, no por si el texto de la alícuota trae un signo de
// porcentaje: una fila futura redactada "Patente 2025 ajustada por IPC 5%" lo trae y NO es una
// alícuota nacional, y se colaría sola en una tabla que promete exactamente eso.
const MOTO_RATE_VEHICLES = [
  'Motos 0 km desde 500 cc',
  'Motos usadas desde 500 cc empadronadas de 2024 a 2026',
]
const motoRates = computed(() => PATENTE_RATES.filter(r => MOTO_RATE_VEHICLES.includes(r.vehicle)))

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

const verifiedAt = fmtDate(FINES_VERIFIED_AT)
const patenteVerifiedAt = fmtDate(PATENTE_VERIFIED_AT)
const deudaVerifiedAt = fmtDate(PATENTE_DEUDA_VERIFIED_AT)

const canonicalUrl = 'https://cambio-uruguay.com/multas-de-transito-y-patente-uruguay'
const title = computed(() => t('title'))
const description = computed(() => t('description'))

defineOgImageComponent('Cambio', {
  title: 'Multas y patente (SUCIVE)',
  subtitle: 'Los plazos, el aforo y la deuda que sigue al vehículo',
  tag: 'AUTO',
})

useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'multas de transito uruguay, descargo multa montevideo, apelar multa transito, prescripcion multas de transito, sucive multas, deuda de patente, devolucion multa pagada, 10 dias habiles descargo, recurso reposicion apelacion intendente, cuanto pago de patente, como se calcula la patente uruguay, patente de moto cilindrada, aforo patente de rodados, consulta patente por matricula, convenio de pago patente sucive, prescripcion deuda de patente, reempadronar en otro departamento, patente impaga clearing, sucive cuanto debo, consulta deuda sucive, sucive como pagar, sucive cuando vence, patente moto, convenio sucive, bonificacion pago contado patente',
    },
  ],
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
                name: 'Multas de tránsito y patente',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: FINES_FAQ.map(f => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.fines-page [id] {
  scroll-margin-top: 96px;
}
.fines-navigation .v-btn {
  min-height: 44px;
  height: auto;
  max-width: 100%;
  white-space: normal;
  padding-block: 8px;
}
.fines-link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}

.warn-card {
  border-color: rgba(var(--v-theme-warning), 0.5);
}
.highlight-card {
  border-color: rgba(var(--v-theme-primary), 0.45);
}
.presc-n {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--cu-primary-ink);
  font-variant-numeric: tabular-nums;
}
</style>
