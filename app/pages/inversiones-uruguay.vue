<template>
  <VContainer class="inversiones-page pb-8">
    <!-- Breadcrumb -->
    <div class="mb-3">
      <VBtn :to="localePath('/herramientas')" variant="text" size="small" class="cu-btn-flush">
        <VIcon start size="small">mdi-arrow-left</VIcon>
        Herramientas
      </VBtn>
    </div>

    <!-- Header -->
    <VCard variant="elevated" class="overflow-hidden mb-4" elevation="8">
      <div class="bg-gradient-inversiones pa-6 on-dark">
        <div class="d-flex align-center ga-4">
          <VAvatar size="56" class="d-none d-md-flex flex-shrink-0 bg-white">
            <VIcon size="32" color="primary">mdi-chart-line</VIcon>
          </VAvatar>
          <div class="flex-grow-1">
            <ShareButtons
              corner
              text="Dónde invertir en Uruguay: guía completa de bancos, brokers, renta fija y cripto"
            />
            <h1 class="cu-page-title text-white mb-2">
              Dónde invertir en Uruguay: bancos, brokers, renta fija y cripto
            </h1>
            <p class="text-body-1 text-grey-lighten-2 mb-0 inversiones-intro">
              Guía comparativa de cuentas de inversión en bancos, fintech, brokers internacionales,
              renta fija local, fondos de inversión y criptomonedas disponibles desde Uruguay.
              Riesgos, mínimos, comisiones, regulación e impuestos. Datos verificados en julio de
              2026.
            </p>
          </div>
        </div>
      </div>
    </VCard>

    <!-- Por monto: las consultas con cifra que la página recibe. Las cuentas son de
         utils/inversionesResumen.ts y cada número trae su fecha. -->
    <section id="por-monto" class="mb-6">
      <h2 class="cu-block-title mb-2 inversiones-group-title">
        ¿En qué invertir 1.000, 5.000 o 10.000 dólares? ¿Y 2 millones de pesos?
      </h2>
      <p class="text-body-2 mb-3">
        En dólares, lo más simple de riesgo bajo es el plazo fijo: devuelve el capital y un interés
        pactado. Los bonos y notas del Tesoro, que también hay en dólares, figuran como riesgo bajo
        en el catálogo de abajo, pero venderlos antes del vencimiento se hace al precio de ese día.
        Fondos, acciones y ETF pueden valer menos el día que los necesites. Las cuentas de abajo
        usan tasas y tarifas publicadas, cada una con su fecha.
      </p>
      <VRow dense>
        <VCol v-for="card in cards" :key="card.id" cols="12" md="6">
          <div class="custodia-card h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ card.title }}</h3>
            <ul class="gletir-list mb-0">
              <li v-for="line in card.lines" :key="line.id">
                <strong class="d-block">{{ line.label }}</strong>
                {{ glueFigures(line.text) }}
                <template v-if="line.link">
                  <a
                    v-if="line.link.external"
                    :href="line.link.to"
                    target="_blank"
                    rel="noopener"
                    class="cu-link"
                    >{{ line.link.label }}</a
                  >
                  <a
                    v-else-if="line.link.to.startsWith('#')"
                    :href="line.link.to"
                    class="cu-link"
                    >{{ line.link.label }}</a
                  >
                  <NuxtLink v-else :to="localePath(line.link.to)" class="cu-link">{{
                    line.link.label
                  }}</NuxtLink>
                </template>
              </li>
            </ul>
          </div>
        </VCol>
      </VRow>
      <p class="text-caption text-medium-emphasis mt-3 mb-0">
        Es información, no una recomendación: más abajo están el riesgo y la regulación de cada
        opción.
      </p>
    </section>

    <RelatedInline class="mb-6" />

    <!-- Lo que paga hoy cada opción de riesgo bajo, con su fecha, su IRPF y su salida. -->
    <section id="bajo-riesgo-hoy" class="mb-6">
      <h2 class="cu-block-title mb-3 inversiones-group-title">Cuánto paga hoy lo de bajo riesgo</h2>
      <VCard variant="elevated" class="inversiones-card cu-panel pa-4 pa-sm-6">
        <VTable density="comfortable" class="inversiones-table cu-mobile-cards cu-roomy">
          <thead>
            <tr>
              <th>Opción</th>
              <th>Qué paga hoy</th>
              <th>IRPF</th>
              <th>Mínimo</th>
              <th>¿Cómo se sale?</th>
              <th>Ver</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in lowRisk" :key="row.id">
              <td class="font-weight-medium" data-label="">
                {{ row.option }}
                <div>
                  <a
                    :href="row.sourceUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="cu-link cu-target text-caption"
                    >Fuente: {{ row.sourceLabel }}</a
                  >
                </div>
              </td>
              <td class="cu-cell-prose" data-label="Qué paga hoy">
                <span v-for="line in row.pays" :key="line" class="d-block inversiones-note">{{
                  glueFigures(line)
                }}</span>
              </td>
              <td class="cu-cell-prose" data-label="IRPF">
                <span class="inversiones-note">{{ glueFigures(row.irpf) }}</span>
              </td>
              <td class="cu-cell-prose" data-label="Mínimo">
                <span class="inversiones-note">{{ glueFigures(row.minimum) }}</span>
              </td>
              <td class="cu-cell-prose" data-label="¿Cómo se sale?">
                <span class="inversiones-note">{{ glueFigures(row.exit) }}</span>
              </td>
              <td data-label="Ver">
                <a
                  v-if="row.link.external"
                  :href="row.link.to"
                  target="_blank"
                  rel="noopener"
                  class="cu-link"
                  >{{ row.link.label }}</a
                >
                <NuxtLink v-else :to="localePath(row.link.to)" class="cu-link">{{
                  row.link.label
                }}</NuxtLink>
              </td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-caption text-medium-emphasis mt-3 mb-0">
          {{ lowRiskNote }} Pizarra e-BROU: tasas efectivas anuales, sólo para personas físicas.
        </p>
      </VCard>
    </section>

    <!-- Risk framework -->
    <VAlert type="info" variant="tonal" density="comfortable" class="mb-4" icon="mdi-scale-balance">
      Cada opción de esta guía tiene un <strong>riesgo</strong> y una
      <strong>regulación</strong> distintos: <strong>Bajo</strong> (capital e interés pactado sin
      exposición a variaciones de mercado, como el plazo fijo o las Letras del BCU),
      <strong>Medio/Variable</strong> (fondos y carteras de bonos/acciones cuyo valor fluctúa según
      el instrumento elegido) y <strong>Alto</strong> (acciones, ETFs y criptomonedas, cuyo valor
      puede subir o bajar significativamente). En regulación distinguimos entre entidades
      <strong>supervisadas por el BCU</strong> como banco o corredor de bolsa local, entidades
      <strong>reguladas en el exterior</strong> (sin protección del BCU) y proveedores
      <strong>no regulados</strong> localmente (como la mayoría de los exchanges de cripto). Ni
      todos los bancos que ofrecen inversiones están inscriptos como corredores de bolsa ante el
      BCU: revisá la columna "Regulación" de cada fila antes de decidir.
    </VAlert>

    <!-- Comparison groups -->
    <div
      v-for="(group, index) in groups"
      :id="index === 0 ? 'entidades' : undefined"
      :key="group.category"
      class="mb-6"
    >
      <h2 class="cu-block-title mb-3 inversiones-group-title">
        <VIcon start size="small" color="primary">{{ groupIcon(group.category) }}</VIcon>
        {{ group.label }}
      </h2>

      <VCard variant="elevated" class="inversiones-card cu-panel pa-4 pa-sm-6">
        <!-- Desktop: table -->
        <div class="d-none d-md-block">
          <VTable density="comfortable" class="inversiones-table cu-mobile-cards">
            <thead>
              <tr>
                <th>Entidad</th>
                <th>Riesgo</th>
                <th class="text-right">Mín. inversión</th>
                <th>Regulación</th>
                <th>Comisiones</th>
                <th>Sitio</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="i in group.items" :key="i.id">
                <td class="font-weight-medium" data-label="">{{ i.name }}</td>
                <td data-label="Riesgo">{{ riskLabel(i.riskLevel) }}</td>
                <td class="text-right" data-label="Mín. inversión">{{ minInvestmentLabel(i) }}</td>
                <td class="cu-cell-prose" data-label="Regulación">
                  <span class="inversiones-note">{{ i.regulationNote }}</span>
                </td>
                <td class="cu-cell-prose" data-label="Comisiones">
                  <ProseText class="inversiones-note mb-0" :text="glueFigures(i.feesNote)" />
                </td>
                <td data-label="Sitio">
                  <a :href="i.website" target="_blank" rel="noopener noreferrer" class="cu-link">
                    {{ hostOf(i.website) }}
                  </a>
                </td>
              </tr>
            </tbody>
          </VTable>
        </div>

        <!-- Mobile: stacked cards -->
        <div class="d-md-none">
          <div v-for="i in group.items" :key="i.id" class="investment-card">
            <div class="d-flex align-center justify-space-between ga-2 mb-1">
              <span class="text-subtitle-1 font-weight-bold">{{ i.name }}</span>
              <span class="investment-risk">{{ riskLabel(i.riskLevel) }}</span>
            </div>
            <dl class="investment-specs">
              <div>
                <dt>Mín. inversión</dt>
                <dd>{{ minInvestmentLabel(i) }}</dd>
              </div>
              <div>
                <dt>Regulación</dt>
                <dd>{{ regulationBadge(i.regulation) }}</dd>
              </div>
            </dl>
            <p class="text-caption text-grey-lighten-1 mb-1">Regulación:</p>
            <p class="text-body-2 mb-2 inversiones-note">{{ i.regulationNote }}</p>
            <p class="text-caption text-grey-lighten-1 mb-1">Comisiones:</p>
            <ProseText class="text-body-2 mb-2 inversiones-note" :text="glueFigures(i.feesNote)" />
            <a
              :href="i.website"
              target="_blank"
              rel="noopener noreferrer"
              class="cu-link cu-target text-caption"
            >
              {{ hostOf(i.website) }}
            </a>
          </div>
        </div>
      </VCard>
    </div>

    <!-- Gletir deep dive -->
    <VCard
      id="gletir"
      variant="flat"
      class="inversiones-section cu-panel gletir-assessment mb-6 pa-5 pa-sm-6"
    >
      <div class="d-flex align-start justify-space-between flex-wrap ga-3 mb-3">
        <div>
          <p class="text-overline text-primary font-weight-bold mb-1">Análisis del intermediario</p>
          <h2 class="cu-block-title mb-1 inversiones-group-title">
            ¿Qué tan seguro es invertir mediante Gletir?
          </h2>
          <p class="text-caption text-medium-emphasis mb-0">
            Evidencia revisada al {{ GLETIR_SAFETY_ANALYSIS.updatedAt }}
          </p>
        </div>
        <VChip color="warning" variant="tonal" prepend-icon="mdi-shield-half-full">
          {{ GLETIR_SAFETY_ANALYSIS.verdict }}
        </VChip>
      </div>

      <p class="text-body-2 mb-4">{{ GLETIR_SAFETY_ANALYSIS.summary }}</p>

      <VRow dense class="mb-4">
        <VCol
          v-for="dimension in GLETIR_SAFETY_ANALYSIS.dimensions"
          :key="dimension.label"
          cols="12"
          sm="6"
          lg="3"
        >
          <div class="gletir-score-card h-100">
            <div class="d-flex align-center justify-space-between ga-2 mb-2">
              <strong class="text-body-2">{{ dimension.label }}</strong>
              <VChip :color="dimension.color" variant="tonal" size="x-small">
                {{ dimension.assessment }}
              </VChip>
            </div>
            <ProseText class="text-caption mb-0 gletir-detail" :text="dimension.detail" />
          </div>
        </VCol>
      </VRow>

      <VAlert type="warning" variant="tonal" density="comfortable" class="mb-4" icon="mdi-gavel">
        <strong>La sanción relevante:</strong> en junio de 2025 el BCU multó a Gletir con UI 150.000
        por incumplimientos detectados en una revisión de 2024. No fue una declaración de
        insolvencia ni una baja de licencia: Gletir continúa activa y la resolución recoge medidas
        correctivas. Sí es una señal que debe pesar en la evaluación, porque las fallas incluyeron
        información al inversor, perfiles de riesgo, registros, custodias y controles.
      </VAlert>

      <VRow>
        <VCol cols="12" md="6">
          <h3 class="text-subtitle-2 font-weight-bold mb-2">
            <VIcon start size="small" color="success">mdi-check-circle-outline</VIcon>
            Qué juega a favor
          </h3>
          <ul class="gletir-list mb-0">
            <li v-for="item in GLETIR_SAFETY_ANALYSIS.positives" :key="item">{{ item }}</li>
          </ul>
        </VCol>
        <VCol cols="12" md="6">
          <h3 class="text-subtitle-2 font-weight-bold mb-2">
            <VIcon start size="small" color="warning">mdi-alert-circle-outline</VIcon>
            Qué obliga a ser cauteloso
          </h3>
          <ul class="gletir-list mb-0">
            <li v-for="item in GLETIR_SAFETY_ANALYSIS.cautions" :key="item">{{ item }}</li>
          </ul>
        </VCol>
      </VRow>

      <div class="gletir-costs mt-2 mb-4 pa-4">
        <h3 class="text-subtitle-2 font-weight-bold mb-1">
          Costos: competitivos en servicio local, caros para órdenes pequeñas
        </h3>
        <p class="text-caption text-medium-emphasis mb-3">
          Para acciones o ETFs de EE.UU. con precio superior a USD 5, la cartilla cobra 0,75% con
          mínimo de USD 10 <strong>en cada operación</strong>. Ejemplos antes de otros cargos:
        </p>
        <div class="d-flex flex-wrap ga-2">
          <VChip
            v-for="example in GLETIR_SAFETY_ANALYSIS.costExamples"
            :key="example.orderAmount"
            variant="outlined"
            size="small"
          >
            Orden {{ formatUsd(example.orderAmount) }} → comisión
            {{ formatUsd(example.commission) }} ({{ example.effectiveRate }})
          </VChip>
        </div>
        <p class="text-caption text-medium-emphasis mt-3 mb-0">
          Comprar y luego vender duplica esos porcentajes: una orden de USD 500 enfrenta 4% de ida y
          vuelta solo por comisión; una de USD 10.000, 1,5%. Pueden sumarse conversión de moneda,
          aranceles de mercado, custodio e impuestos.
        </p>
      </div>

      <h3 class="text-subtitle-2 font-weight-bold mb-2">Antes de transferir un monto importante</h3>
      <StepList class="mb-4" :steps="GLETIR_SAFETY_ANALYSIS.checklist" />

      <CollapsibleSection class="gletir-sources" title="Ver fuentes primarias de este análisis">
        <ul class="inversiones-sources cu-links">
          <li v-for="source in GLETIR_SAFETY_ANALYSIS.sources" :key="source.url">
            <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a>
          </li>
        </ul>
      </CollapsibleSection>
    </VCard>

    <!-- Custodia e insolvencia del intermediario -->
    <VCard
      id="custodia"
      variant="flat"
      class="inversiones-section cu-panel custodia-section mb-6 pa-5 pa-sm-6"
    >
      <div class="d-flex align-start justify-space-between flex-wrap ga-3 mb-3">
        <div>
          <p class="text-overline text-primary font-weight-bold mb-1">Custodia e insolvencia</p>
          <h2 class="cu-block-title mb-1 inversiones-group-title">
            Si el corredor quiebra, ¿qué pasa con mis títulos?
          </h2>
          <p class="text-caption text-medium-emphasis mb-0">
            Normas contrastadas al {{ custodyVerifiedAt }}
          </p>
        </div>
        <VChip color="info" variant="tonal" prepend-icon="mdi-scale-balance">
          Separación patrimonial, no seguro
        </VChip>
      </div>

      <ProseText class="text-body-2 mb-4" :text="CUSTODY_INSOLVENCY.thesis" />

      <VAlert
        type="error"
        variant="tonal"
        density="comfortable"
        class="mb-4"
        icon="mdi-shield-off-outline"
      >
        <strong>No existe un COPAB para inversiones.</strong> El Fondo de Garantía de Depósitos
        Bancarios cubre depósitos en bancos y cooperativas de intermediación financiera, hasta el
        equivalente a USD 10.000 en moneda extranjera y UI 250.000 en moneda nacional por persona y
        por institución. Ni valores, ni cuotapartes de fondos, ni el efectivo que tenés en un
        corredor de bolsa. Y en Uruguay <strong>no consta</strong> que exista un fondo de
        compensación al inversor equivalente al SIPC de Estados Unidos.
      </VAlert>

      <h3 class="text-subtitle-2 font-weight-bold mb-2">
        <VIcon start size="small" color="success">mdi-lock-check-outline</VIcon>
        Lo que sí te protege
      </h3>
      <VRow dense class="mb-4">
        <VCol v-for="rule in CUSTODY_INSOLVENCY.protections" :key="rule.title" cols="12" md="6">
          <div class="custodia-card h-100">
            <strong class="text-body-2 d-block mb-1">{{ rule.title }}</strong>
            <ProseText class="text-caption mb-2 gletir-detail" :text="rule.detail" />
            <span class="text-caption text-medium-emphasis font-weight-bold">{{
              rule.source
            }}</span>
          </div>
        </VCol>
      </VRow>

      <h3 class="text-subtitle-2 font-weight-bold mb-2">
        <VIcon start size="small" color="warning">mdi-ruler</VIcon>
        Hasta dónde llega
      </h3>
      <VRow dense class="mb-4">
        <VCol v-for="rule in CUSTODY_INSOLVENCY.limits" :key="rule.title" cols="12" md="6">
          <div class="custodia-card h-100">
            <strong class="text-body-2 d-block mb-1">{{ rule.title }}</strong>
            <ProseText class="text-caption mb-2 gletir-detail" :text="rule.detail" />
            <span class="text-caption text-medium-emphasis font-weight-bold">{{
              rule.source
            }}</span>
          </div>
        </VCol>
      </VRow>

      <h3 class="text-subtitle-2 font-weight-bold mb-2">
        <VIcon start size="small" color="error">mdi-close-circle-outline</VIcon>
        Lo que la gente busca y no existe
      </h3>
      <div class="mb-4">
        <div
          v-for="absence in CUSTODY_INSOLVENCY.absences"
          :key="absence.missing"
          class="custodia-absence cu-panel"
        >
          <p class="text-body-2 font-weight-bold mb-1">{{ absence.missing }}</p>
          <ProseText class="text-body-2 mb-1 gletir-detail" :text="absence.instead" />
          <span class="text-caption text-medium-emphasis font-weight-bold">{{
            absence.source
          }}</span>
        </div>
      </div>

      <h3 class="text-subtitle-2 font-weight-bold mb-2">
        Cómo probarías que esos títulos son tuyos
      </h3>
      <ol class="gletir-list mb-4">
        <li v-for="item in CUSTODY_INSOLVENCY.checklist" :key="item">
          <ProseText class="mb-0" :text="item" />
        </li>
      </ol>

      <CollapsibleSection class="gletir-sources" title="Ver fuentes primarias de esta sección">
        <ul class="inversiones-sources cu-links">
          <li v-for="source in CUSTODY_INSOLVENCY.sources" :key="source.url">
            <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a>
          </li>
        </ul>
      </CollapsibleSection>
    </VCard>

    <!-- AFAP editorial section -->
    <!-- La unidad intermedia, en un corte de sección a mitad de página (ver
         docs/seo/adsense-growth-loop.md, decimotercera iteración). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <VCard variant="flat" class="inversiones-section cu-panel mb-6 pa-5 pa-sm-6">
      <h2 class="cu-block-title mb-3 inversiones-group-title">
        <VIcon start size="small" color="primary">mdi-piggy-bank-outline</VIcon>
        AFAP: el ahorro previsional obligatorio
      </h2>
      <p class="text-body-2 mb-3">
        Además de las inversiones voluntarias de esta guía, Uruguay tiene un pilar de ahorro
        previsional obligatorio administrado por AFAPs (Administradoras de Fondos de Ahorro
        Previsional). Hay <strong>4 AFAP habilitadas</strong>: República AFAP (estatal), AFAP SURA,
        AFAP Itaú (antes "Unión Capital AFAP") e Integración AFAP.
      </p>
      <ProseText class="text-body-2 mb-3">
        <p>
          Ojo con el corte por generación, que casi siempre se cuenta mal: el reparto obligatorio
          entre BPS y AFAP desde el primer peso no rige para todos, depende de cuándo entraste al
          sistema.
        </p>
        <BulletList>
          <li>
            <strong>Si es tu primer ingreso:</strong> el reparto rige para quienes
            <strong>ingresaron por primera vez al mercado de trabajo</strong> a partir de la
            vigencia del Sistema Previsional Común de la Ley 20.130 (2023).
          </li>
          <li>
            <strong>Si ya estabas afiliado antes:</strong> te siguen rigiendo los artículos 7 y 8 de
            la Ley 16.713, con sus topes por franja y la opción de aportar a una AFAP por debajo del
            primer tope.
          </li>
        </BulletList>
        <p>
          Podés elegir libremente tu AFAP dentro de los primeros 3 meses de aportación; si no
          elegís, BPS te asigna una de oficio.
        </p>
        <p>
          Para cambiarte de AFAP (traspaso) se requiere un mínimo de 6 meses de permanencia en la
          administradora actual antes de poder transferirte de nuevo.
        </p>
      </ProseText>
      <p class="text-body-2 mb-0">
        Los rendimientos de los fondos de las AFAP están exonerados de impuestos. Para el detalle de
        porcentajes de aporte y bandas salariales vigentes, consultá directamente
        <!-- eslint-disable-next-line vue/max-attributes-per-line -->
        <a href="https://www.bps.gub.uy" target="_blank" rel="noopener noreferrer" class="cu-link"
          >bps.gub.uy</a
        >
        o el sitio de tu AFAP, ya que las cifras se indexan cada año.
      </p>
    </VCard>

    <!-- Aprender en video: un creador uruguayo (utils/creatorVideos.ts). A mitad de página, no al
         pie: sólo 6 de 130 vistas uruguayas de un mes llegaron al 90 % (GA4 read_progress,
         10/12/2026). Lejos del anuncio intermedio, que va antes de la sección de AFAP. -->
    <CreatorVideos
      page="/inversiones-uruguay"
      title="Aprender a invertir, en video"
      intro="Un creador uruguayo que habla de inversión desde acá y, sobre todo, de la parte que más cuesta: las decisiones que tomamos con la plata. Si te sirve, suscribite a su canal."
    />

    <!-- Inmobiliario editorial section -->
    <VCard variant="flat" class="inversiones-section cu-panel mb-6 pa-5 pa-sm-6">
      <h2 class="cu-block-title mb-3 inversiones-group-title">
        <VIcon start size="small" color="primary">mdi-home-city-outline</VIcon>
        Inmobiliario
      </h2>
      <p class="text-body-2 mb-3">
        Invertir en un inmueble para alquilar es una alternativa tradicional en Uruguay, pero
        requiere un capital inicial considerablemente mayor que cualquier otra opción de esta guía
        (compra del inmueble, impuestos de compraventa, escribano y gastos de mantenimiento), además
        de menor liquidez: vender un inmueble puede tomar meses.
      </p>
      <p class="text-body-2 mb-3">
        Para mirar precios pedidos está el directorio de
        <NuxtLink :to="ventaPath" class="cu-link">viviendas en venta</NuxtLink>; las
        <NuxtLink :to="zonaPath" class="cu-link">oportunidades inmobiliarias</NuxtLink>
        comparan cada aviso con los de su zona. Las dos miran lo que se pide, no calculan
        rentabilidad.
      </p>
      <p class="text-body-2 mb-0">
        No encontramos evidencia de que exista actualmente una plataforma de
        <em>crowdfunding</em> inmobiliario específica de Uruguay en funcionamiento; si estás
        evaluando una plataforma que promete fraccionar la inversión en inmuebles, verificá primero
        su regulación y trayectoria antes de destinarle dinero.
      </p>
    </VCard>

    <!-- Impuestos editorial section -->
    <VCard variant="flat" class="inversiones-section cu-panel mb-6 pa-5 pa-sm-6">
      <h2 class="cu-block-title mb-3 inversiones-group-title">
        <VIcon start size="small" color="primary">mdi-file-percent-outline</VIcon>
        Impuestos sobre las inversiones
      </h2>
      <ProseText class="text-body-2 mb-3">
        <p>
          Los residentes fiscales uruguayos pagan
          <strong>IRPF Categoría I sobre las rentas de capital</strong> (intereses, dividendos,
          alquileres y ganancias de capital) a una tasa general del <strong>12%</strong> (los
          dividendos de fuente uruguaya, al 7%).
        </p>
        <p>Los depósitos a plazo tienen tasas reducidas según moneda y plazo:</p>
        <BulletList>
          <li>
            En <strong>pesos</strong> no indexados: 5,5% (hasta 1 año), 2,5% (de 1 a 3 años) y 0,5%
            (más de 3 años).
          </li>
          <li>En <strong>UI</strong>: 10%, 7% y 5%, para esos mismos plazos.</li>
          <li>
            En <strong>moneda extranjera</strong>: 12% hasta 1 año, 12% de 1 a 3 años y 7% a más de
            3 años.
          </li>
        </BulletList>
        <p>
          Al <strong>vender valores</strong>, el régimen por defecto es el <strong>real</strong>:
          12% sobre la ganancia (precio de venta menos costo fiscal actualizado).
        </p>
        <p>
          La base ficta del 20% del precio (≈ 2,4% efectivo)
          <strong>no es la regla general</strong>: es obligatoria solo cuando no se puede probar el
          costo.
        </p>
        <p>
          También es opcional en casos puntuales (bienes anteriores a la Ley 18.083 y, desde 2026,
          bienes en el exterior).
        </p>
      </ProseText>
      <ProseText class="text-body-2 mb-3">
        <p>
          Desde el 1° de enero de 2026, la Ley de Presupuesto (20.446) extendió el IRPF a las rentas
          y <strong>ganancias de capital de fuente extranjera</strong> que antes no estaban
          gravadas. La <strong>tasa es 12%</strong>.
        </p>
        <p>
          Es relevante para quienes invierten con brokers internacionales como eToro o XTB. Cómo se
          paga depende de con quién operes y de tu residencia:
        </p>
        <BulletList>
          <li>
            <strong>Con una entidad uruguaya:</strong> el <strong>8% no es una tasa</strong>: es una
            <strong>retención reducida</strong> que solo puede aplicar una entidad uruguaya que
            intermedie y además <strong>ejerza la custodia</strong> de esos activos (un
            bróker/custodio local).
          </li>
          <li>
            <strong>Si es definitiva:</strong> esa retención lo es únicamente
            <strong>si el contribuyente opta</strong> por tomarla como tal.
          </li>
          <li>
            <strong>Directo con un bróker del exterior:</strong>
            <strong>no hay retención uruguaya</strong>: corresponden
            <strong>anticipos semestrales</strong> al 12% o declaración jurada (Formulario 1101).
          </li>
          <li><strong>No residentes:</strong> tributan IRNR, generalmente también al 12%.</li>
        </BulletList>
        <p>
          El dato más valioso de la reforma es el <strong>step-up al 31/12/2025</strong>, para
          activos que coticen en bolsas de reconocido prestigio y hayas comprado antes de esa fecha.
        </p>
        <p>
          En esos activos, el costo fiscal es su <strong>cotización al 31/12/2025</strong>, así que
          toda la apreciación anterior a 2026 queda fuera del impuesto.
        </p>
      </ProseText>
      <ProseText class="text-body-2 mb-0">
        <p>
          Existe una <strong>exoneración confirmada</strong>: la deuda pública uruguaya está exenta
          de IRPF y de Impuesto al Patrimonio, tanto para residentes como para no residentes.
        </p>
        <p>Este es el detalle:</p>
        <BulletList>
          <li>
            <strong>Qué deuda pública:</strong> Bonos del Tesoro, Letras de Tesorería, Letras de
            Regulación Monetaria del BCU y Bonos Globales en UI.
          </li>
          <li>
            <strong>Ganancia de capital:</strong> no solo está exento el interés de esa deuda: el
            Título 7, art. 38 lit. A exonera también la ganancia de capital por transferirla.
          </li>
          <li><strong>Fondos de las AFAP:</strong> sus rendimientos también están exonerados.</li>
          <li>
            <strong>Cripto:</strong> la <strong>cripto</strong>, en cambio, es una zona gris: no hay
            norma tributaria específica (la Ley 20.345 regula a los proveedores, no la tributación).
          </li>
        </BulletList>
        <p>
          Ni el Decreto 95/026 ni la Resolución DGI 1517/2026 mencionan la cripto, así que
          <strong>no publicamos un porcentaje</strong> para ella.
        </p>
        <p>
          Estas reglas tienen matices por instrumento y situación personal:
          <strong>consultá siempre con un contador</strong> antes de declarar.
        </p>
      </ProseText>
      <VBtn
        :to="localePath('/impuestos-inversiones-uruguay')"
        variant="text"
        color="primary"
        class="cu-btn-flush mt-3"
      >
        <VIcon start size="small">mdi-file-percent-outline</VIcon>
        Ver la guía completa: impuestos sobre inversiones en Uruguay
      </VBtn>

      <!-- El IRPF es sólo un eslabón: entre el giro, los corresponsales, la comisión del bróker
           y la retención estadounidense sobre los dividendos, el rendimiento que llega a tu
           cuenta no es el que publica el fondo. -->
      <VAlert
        type="info"
        variant="tonal"
        density="comfortable"
        class="mt-4"
        icon="mdi-swap-vertical-circle-outline"
      >
        <p class="mb-2">
          <strong>El impuesto uruguayo es sólo un eslabón.</strong> Si invertís afuera, entre el
          giro de ida, la cadena de bancos corresponsales, la comisión del bróker, la retención
          estadounidense sobre los dividendos y el giro de vuelta, lo que te llega a la cuenta no es
          el rendimiento que publica el fondo.
        </p>
        <VBtn
          :to="localePath('/herramientas/costo-real-de-invertir-afuera')"
          variant="text"
          color="primary"
          class="cu-btn-flush"
        >
          <VIcon start size="small">mdi-calculator-variant-outline</VIcon>
          Calcular el costo real de invertir afuera, ida y vuelta
        </VBtn>
      </VAlert>
    </VCard>

    <!-- Las preguntas que antes sólo estaban en el JSON-LD. FaqSection emite el FAQPage; la página
         ya pone su propia unidad in-article, así que la del bloque va apagada. -->
    <FaqSection :items="faq" heading="Preguntas frecuentes" :ad="false" class="mb-6" />

    <!-- Disclaimer -->
    <VAlert
      type="warning"
      variant="tonal"
      density="comfortable"
      class="mt-4"
      icon="mdi-alert-outline"
    >
      Esta guía es
      <strong>informativa y no constituye asesoramiento financiero, legal ni tributario</strong>; no
      tenemos afiliación con las entidades listadas. Las opciones cubren niveles de riesgo muy
      distintos: desde el plazo fijo bancario y las Letras del BCU (riesgo bajo, cercano al de un
      depósito garantizado por el sistema financiero) hasta acciones, ETFs y criptomonedas (riesgo
      alto, con posibilidad real de pérdida de capital). También difieren en regulación: algunas
      entidades están <strong>supervisadas por el BCU</strong> como banco o corredor de bolsa local,
      otras están <strong>reguladas únicamente en el exterior</strong> (sin protección del BCU si
      algo sale mal) y otras —como la mayoría de los exchanges de cripto— operan
      <strong>sin regulación local específica</strong> más allá de las obligaciones de prevención de
      lavado de activos. Verificá siempre la regulación, las comisiones vigentes y los mínimos
      actualizados directamente en el sitio de cada entidad antes de invertir, y recordá que
      rentabilidades pasadas no garantizan resultados futuros.
    </VAlert>

    <!-- Sources -->
    <VCard variant="flat" class="inversiones-section cu-panel mt-4 pa-5">
      <h2 class="cu-block-title mb-2">
        <VIcon start size="small" color="primary">mdi-link-variant</VIcon>
        Fuentes y referencias
      </h2>
      <ul class="inversiones-sources cu-links">
        <li v-for="(src, i) in officialSources" :key="'o' + i">
          <a :href="src.url" target="_blank" rel="noopener noreferrer">{{ src.label }}</a>
        </li>
      </ul>
    </VCard>

    <!-- Related guides -->
    <VRow class="my-6">
      <VCol cols="12" md="6">
        <VCard
          :to="localePath('/invertir-en-proyectos-uruguayos')"
          class="cross-link cu-panel pa-4 h-100"
          hover
          variant="flat"
        >
          <VIcon color="primary" class="mb-2">mdi-sprout-outline</VIcon>
          <h2 class="cu-block-title mb-1">Invertir en proyectos uruguayos</h2>
          <p class="text-body-2 text-grey-lighten-1 mb-0">
            Crowdfunding, obligaciones negociables, fideicomisos de forestación e infraestructura,
            agro, inmobiliario y startups: cómo poner tu dinero en la economía real de Uruguay.
          </p>
        </VCard>
      </VCol>
      <VCol cols="12" md="6">
        <VCard
          :to="localePath('/salud-financiera')"
          class="cross-link cu-panel pa-4 h-100"
          hover
          variant="flat"
        >
          <VIcon color="primary" class="mb-2">mdi-heart-pulse</VIcon>
          <h2 class="cu-block-title mb-1">Salud financiera e ingresos extra</h2>
          <p class="text-body-2 text-grey-lighten-1 mb-0">
            Antes de invertir, ordená tus finanzas: hacé el diagnóstico de salud financiera y mirá
            ideas para generar ingresos extra en Uruguay.
          </p>
        </VCard>
      </VCol>
    </VRow>

    <!-- Learn-to-invest guides + external educational resources -->
    <VCard variant="flat" class="inversiones-section cu-panel mt-4 pa-5 pa-sm-6">
      <h2 class="cu-block-title mb-2">
        <VIcon start size="small" color="primary">mdi-school-outline</VIcon>
        Aprender a invertir: guías y recursos
      </h2>
      <p class="text-body-2 text-grey-lighten-1 mb-3">
        Antes de elegir un instrumento conviene entender lo básico. Estas guías te explican paso a
        paso cómo funciona invertir en Uruguay, sin tecnicismos:
      </p>
      <div class="d-flex flex-wrap ga-2 mb-4">
        <VChip
          v-for="link in learnGuides"
          :key="link.to"
          :to="localePath(link.to)"
          color="primary"
          variant="tonal"
          size="small"
          link
        >
          <VIcon start size="small">mdi-book-open-variant</VIcon>
          {{ link.label }}
        </VChip>
      </div>
      <p class="text-body-2 text-grey-lighten-1 mb-1">
        <strong>Recurso recomendado:</strong> si querés formarte en análisis fundamental y finanzas
        personales sin costo, en Uruguay existe
        <a
          href="https://foroagora.org"
          target="_blank"
          rel="noopener noreferrer"
          class="inversiones-ext-link cu-link"
          >Foro Ágora</a
        >, una iniciativa sin fines de lucro de educación financiera para jóvenes, con la premisa de
        <em>“educación antes que especulación”</em>.
      </p>
    </VCard>

    <!-- CTA -->
    <VCard class="cta-inversiones mt-6 pa-6 text-center" variant="flat">
      <h2 class="cu-block-title mb-2 text-white">¿Cuánto rendiría tu plazo fijo?</h2>
      <p class="text-body-2 text-grey-lighten-1 mb-4">
        Simulá el interés de un plazo fijo en pesos, dólares o UI, o convertí tu dinero a la moneda
        que necesitás para invertir con nuestras herramientas.
      </p>
      <div class="d-flex justify-center flex-wrap ga-3 cu-actions">
        <VBtn
          :to="localePath('/herramientas/calculadora-plazo-fijo')"
          color="primary"
          variant="elevated"
          class="cu-cta-btn"
        >
          <VIcon start>mdi-calculator</VIcon>
          Calcular plazo fijo
        </VBtn>
        <VBtn :to="localePath('/convertir')" variant="outlined" class="cu-cta-btn">
          <VIcon start>mdi-swap-horizontal</VIcon>
          Convertir moneda
        </VBtn>
      </div>
    </VCard>
  </VContainer>
</template>

<script setup lang="ts">
import {
  CUSTODY_INSOLVENCY,
  CUSTODY_VERIFIED_AT,
  GLETIR_SAFETY_ANALYSIS,
  INVESTMENTS,
  investmentsByCategory,
  riskLabel,
  minInvestmentLabel,
  type RegulationStatus,
} from '~/utils/investments'
import {
  amountCards,
  buildInversionesFaq,
  lowRiskCaption,
  lowRiskRows,
} from '~/utils/inversionesResumen'
import { glueFigures } from '~/utils/ogCardText'
import { LRM_BASELINE, usableSnapshot, type LrmSnapshotDoc } from '~/utils/lrm'

const localePath = useLocalePath()
const groups = computed(() => investmentsByCategory())
const ventaPath = localePath('/venta-viviendas-uruguay')
const zonaPath = localePath('/oportunidades-inmobiliarias-uruguay')

// Las licitaciones del BCU que sirve el job `currency-lrm`. Clave propia y forma recortada: la página
// de las LRM guarda la foto entera bajo 'lrm' (172 licitaciones) y acá sólo hacen falta las últimas
// de cada plazo y las Notas del Tesoro. Sin foto, la planilla leída a mano, que dice su fecha.
const { data: lrmData } = await useFetch<LrmSnapshotDoc | null>(
  '/api/letras-regulacion-monetaria',
  {
    key: 'lrm-resumen',
    default: () => null,
    transform: (d: LrmSnapshotDoc | null) =>
      d
        ? {
            key: d.key,
            capturedAt: d.capturedAt,
            sources: d.sources,
            latest: d.latest,
            recent: [],
            treasury: d.treasury,
            calendar: null,
            counts: d.counts,
          }
        : null,
  }
)
const snapshot = computed<LrmSnapshotDoc>(() => usableSnapshot(lrmData.value) ?? LRM_BASELINE)
const cards = computed(() => amountCards(snapshot.value))
const lowRisk = computed(() => lowRiskRows(snapshot.value))
const lowRiskNote = computed(() => lowRiskCaption(snapshot.value))
const faq = computed(() => buildInversionesFaq(snapshot.value))

// CUSTODY_VERIFIED_AT es ISO para poder ordenarlo/testearlo; acá se muestra en es-UY.
const custodyVerifiedAt = new Date(CUSTODY_VERIFIED_AT).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** «$ 100.000» y «4,25 %» no se cortan entre el signo y la cifra. */

function formatUsd(amount: number): string {
  return `US$\u00A0${new Intl.NumberFormat('es-UY').format(amount)}`
}

/** Bare host (without scheme / www) for compact source links. */
function hostOf(url: string): string {
  return url
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
}

/** Compact regulation badge label for the mobile card view. */
function regulationBadge(regulation: RegulationStatus): string {
  if (regulation === 'bcu') return 'BCU'
  if (regulation === 'exterior_regulado') return 'Exterior'
  return 'No regulado'
}

/** Icon per investment category, mirrors groupIcon() in prestamos-uruguay.vue. */
function groupIcon(category: string): string {
  const icons: Record<string, string> = {
    banco_broker: 'mdi-bank',
    fintech: 'mdi-cellphone-check',
    broker_internacional: 'mdi-earth',
    renta_fija_local: 'mdi-file-certificate-outline',
    fondo_inversion: 'mdi-chart-pie',
    cripto: 'mdi-bitcoin',
  }
  return icons[category] ?? 'mdi-finance'
}

const officialSources = [
  {
    label: 'BCU — Registro de Intermediarios de Valores',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/int_Valores.aspx',
  },
  {
    label: 'BCU — Tasas Medias de Interés (plazo fijo)',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/Tasas-Medias.aspx',
  },
  {
    label: 'BCU — Administradoras de Fondos de Inversión',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/admin_Fondos_Inv.aspx',
  },
  {
    label: 'BCU — Memoria AFAP (participación de mercado)',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/paginas/memoria-afap.aspx',
  },
  {
    label: 'MEF — Notas del Tesoro',
    url: 'https://deuda.mef.gub.uy/29186/14/areas/notas-del-tesoro.html',
  },
  {
    label: 'BVM — Corredores de bolsa',
    url: 'https://www.bvm.com.uy/operadores/corredores-de-bolsa',
  },
  {
    label: 'BPS — Administradoras de Ahorro Previsional (AFAP)',
    url: 'https://www.bps.gub.uy/21194/administradoras-de-ahorro-previsional-afap-y-distribucion.html',
  },
  {
    label: 'DGI — IRPF, rendimientos de capital mobiliario',
    url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/irpf-rendimientos-capital-mobiliario',
  },
  {
    label: 'IMPO — Ley 20.345 (activos virtuales)',
    url: 'https://www.impo.com.uy/bases/leyes-originales/20345-2024',
  },
  {
    label: 'IMPO — Ley 18.627 (Mercado de Valores)',
    url: 'https://www.impo.com.uy/bases/leyes/18627-2009',
  },
  {
    label: 'BCU — Recopilación de Normas del Mercado de Valores',
    url: 'https://www.bcu.gub.uy/Acerca-de-BCU/Normativa/Documents/Reordenamiento%20de%20la%20Recopilaci%C3%B3n/Mercado%20de%20Valores/RNMV.pdf',
  },
  {
    label: 'COPAB — Seguro de depósitos: cobertura y exclusiones',
    url: 'https://www.copab.org.uy/innovaportal/v/308/1/web/cobertura.html',
  },
]

// Educational guides that teach the fundamentals before choosing an instrument.
const learnGuides = [
  { label: 'Empezar a invertir desde cero', to: '/guias/como-empezar-a-invertir-uruguay' },
  { label: 'Interés compuesto', to: '/guias/interes-compuesto-explicado-uruguay' },
  { label: '¿Conviene un plazo fijo?', to: '/guias/plazo-fijo-en-uruguay-conviene' },
  {
    label: 'La bolsa de USA desde Uruguay',
    to: '/guias/invertir-en-la-bolsa-de-usa-desde-uruguay',
  },
  { label: 'Bonos y renta fija', to: '/guias/bonos-y-renta-fija-uruguay' },
  { label: 'Errores y estafas al invertir', to: '/guias/errores-y-estafas-al-invertir-uruguay' },
]

const canonicalUrl = 'https://cambio-uruguay.com/inversiones-uruguay'
const title = 'Dónde invertir en Uruguay: guía 2026'
const description =
  'Si tu corredor quiebra no hay COPAB que cubra la inversión. Gletir, bancos, Prex, brokers del exterior, renta fija, fondos, cripto, AFAP e inmobiliario.'

defineOgImageComponent('Cambio', {
  title: 'Invertir en Uruguay',
  subtitle: 'Guía de bancos, brokers, renta fija, fondos y cripto',
  tag: 'GUÍA',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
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
        'invertir en uruguay, inversiones uruguay, gletir uruguay, gletir seguro, gletir global, broker uruguay, etoro uruguay, prex inversiones, itau inversiones, plazo fijo uruguay, letras de regulacion monetaria, afap uruguay, cripto uruguay, si quiebra el corredor de bolsa que pasa con mis titulos, copab inversiones, ley 18627 custodia, fondo de compensacion al inversor uruguay',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'ItemList',
            name: 'Opciones de inversión en Uruguay',
            itemListElement: INVESTMENTS.map((i, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              name: i.name,
              url: i.website,
            })),
          },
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
                name: 'Inversiones en Uruguay',
                item: canonicalUrl,
              },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.bg-gradient-inversiones {
  background: linear-gradient(135deg, #0f766e 0%, #1e3a8a 100%);
}

/* Guard against any child forcing horizontal scroll. */
.inversiones-page {
  overflow-x: hidden;
}

.inversiones-intro {
  line-height: 1.6;
}

/* Let the CTA label wrap inside the button instead of spilling out on narrow screens. */

.inversiones-table :deep(td),
.inversiones-table :deep(th) {
  border-bottom: 1px solid rgba(var(--v-border-color), 0.06);
}

.inversiones-note {
  font-size: var(--cu-font-meta);
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.78);
}
.v-theme--light .inversiones-note {
  color: rgba(0, 0, 0, 0.78);
}

.inversiones-sources {
  margin: 0;
  padding-left: 1.1rem;
}

.inversiones-sources li {
  margin-bottom: 0.4rem;
  font-size: var(--cu-font-list);
  color: rgba(255, 255, 255, 0.78);
  line-height: 1.6;
}
.v-theme--light .inversiones-sources li {
  color: rgba(0, 0, 0, 0.78);
}

.inversiones-ext-link:hover,
.inversiones-sources a:hover {
  text-decoration: var(--cu-link-hover, underline);
}

.gletir-assessment,
.custodia-section {
  scroll-margin-top: 88px;
}

/* La sección de custodia reusa la paleta del bloque de Gletir a propósito: son el mismo tema
   (qué te protege del intermediario) y no queremos un segundo sistema de tarjetas. */
.gletir-score-card,
.gletir-costs,
.custodia-card {
  background: rgba(15, 118, 110, 0.06);
  border: 1px solid rgba(15, 118, 110, 0.2);
  border-radius: 12px;
}

.gletir-score-card,
.custodia-card {
  padding: 14px;
}

.gletir-detail,
.gletir-list {
  color: rgba(255, 255, 255, 0.78);
  line-height: 1.55;
}

.gletir-list {
  padding-left: 1.2rem;
  font-size: var(--cu-font-list);
}

.gletir-list li + li {
  margin-top: 0.55rem;
}

.v-theme--light .gletir-detail,
.v-theme--light .gletir-list {
  color: rgba(0, 0, 0, 0.78);
}

.v-theme--light .gletir-score-card,
.v-theme--light .gletir-costs,
.v-theme--light .custodia-card {
  background: rgba(15, 118, 110, 0.04);
}

.cta-inversiones {
  background: rgba(15, 118, 110, 0.12);
  border: 1px solid rgba(15, 118, 110, 0.28);
  border-radius: 12px;
}

/* Mobile card layout for the investment comparison (replaces the table < md).
   `.custodia-absence` comparte el bloque: es la misma tarjeta neutra, y así los "no existe"
   se leen distinto de las tarjetas verdes de protecciones sin inventar otra paleta. */
.investment-card,
.custodia-absence {
  padding: 14px 16px;
}
.investment-card {
  background: rgba(var(--v-theme-on-surface), 0.04);
  border: 1px solid var(--cu-panel-stroke);
  border-radius: 12px;
}

.investment-card + .investment-card,
.custodia-absence + .custodia-absence {
  margin-top: 12px;
}

.investment-risk {
  font-weight: 700;
  color: var(--cu-info-ink);
  white-space: nowrap;
  background: rgba(15, 118, 110, 0.14);
  padding: 2px 8px;
  border-radius: 8px;
  font-size: var(--cu-font-list);
}

.investment-specs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 0 0 8px;
}

.investment-specs dt {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.5);
}
.v-theme--light .investment-specs dt {
  color: rgba(0, 0, 0, 0.74);
}

.investment-specs dd {
  margin: 0;
  font-size: var(--cu-font-list);
  font-weight: 600;
  color: rgba(255, 255, 255, 0.85);
}
.v-theme--light .investment-specs dd {
  color: rgba(0, 0, 0, 0.85);
}

.investment-stars {
  display: inline-flex;
  align-items: center;
  gap: 1px;
}

.cross-link {
  text-decoration: none;
}
</style>
