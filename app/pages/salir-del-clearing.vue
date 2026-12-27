<template>
  <VContainer class="clearing-page pb-8">
    <div class="mb-3">
      <VBtn :to="localePath('/salud-financiera')" variant="text" size="small" class="cu-btn-flush">
        <VIcon start size="small">mdi-arrow-left</VIcon>
        Salud financiera
      </VBtn>
    </div>

    <!-- Hero -->
    <VCard variant="elevated" class="overflow-hidden mb-5" elevation="8">
      <div class="hero pa-6 pa-md-8">
        <ShareButtons corner text="Cómo salir del clearing en Uruguay" />
        <p class="hero-eyebrow">Deudas y clearing</p>
        <h1 class="hero-title cu-page-title">Estás en el clearing. ¿Y ahora qué?</h1>
        <p class="hero-lead">
          “¿Alguien sabe con quién hablar para salir del clearing?” es una de las preguntas que más
          se repiten, y casi nunca tiene una respuesta clara. Acá va: qué es (y qué
          <em>no</em> es), cómo ver tu situación <strong>gratis</strong>, qué derechos tenés por
          ley, y dos calculadoras para armar tu salida.
        </p>
      </div>
    </VCard>

    <OwnVideoHook page="/salir-del-clearing" class="mb-5" />

    <!-- The core confusion -->
    <h2 class="cu-block-title mb-1">Primero: no es un solo registro</h2>
    <p class="text-body-2 text-medium-emphasis mb-4">
      Mucha gente dice “estoy en el clearing” sin saber en cuál. Son dos cosas distintas, con reglas
      distintas.
    </p>
    <VRow class="mb-6">
      <VCol cols="12" md="6">
        <VCard variant="flat" class="reg-card pa-5 h-100">
          <div class="d-flex align-center ga-2 mb-2">
            <VIcon color="warning">mdi-domain</VIcon>
            <h3 class="text-subtitle-1 font-weight-bold mb-0">Clearing de Informes</h3>
            <VChip size="x-small" variant="tonal" color="warning">Privado</VChip>
          </div>
          <p class="text-body-2 mb-2">
            Una <strong>empresa privada</strong> de informes comerciales. Registra incumplimientos
            que le reportan comercios, financieras y empresas. Es el que suelen consultar para
            venderte en cuotas.
          </p>
          <BulletList class="reg-list mb-0">
            <li>
              Una deuda <strong>impaga</strong> se registra por 5 años, y el acreedor puede pedir
              <strong>por única vez</strong> otros 5. Pueden ser diez.
            </li>
            <li>
              Una deuda <strong>ya cancelada</strong> queda hasta 5 años más —eso sí, no renovables—
              contados <strong>desde que la pagaste</strong>.
            </li>
            <li>
              Equifax declara que conserva una "operación cancelada con atraso"
              <strong>{{ EQUIFAX_CANCELLED_YEARS }} años</strong>, no los 5 que la ley permite.
            </li>
            <li>
              Podés pedir tus datos
              <a
                :href="EQUIFAX_FREE_ACCESS.url"
                target="_blank"
                rel="noopener noreferrer"
                class="cu-link"
                >gratis cada 6 meses</a
              >
              (Ley 18.331).
            </li>
            <li>Te tienen que responder en <strong>5 días hábiles</strong>.</li>
          </BulletList>
        </VCard>
      </VCol>
      <VCol cols="12" md="6">
        <VCard variant="flat" class="reg-card pa-5 h-100">
          <div class="d-flex align-center ga-2 mb-2">
            <VIcon color="primary">mdi-bank</VIcon>
            <h3 class="text-subtitle-1 font-weight-bold mb-0">Central de Riesgos del BCU</h3>
            <VChip size="x-small" variant="tonal" color="primary">Oficial</VChip>
          </div>
          <p class="text-body-2 mb-2">
            El registro del <strong>Banco Central</strong>. Ahí figuran tus créditos con bancos y
            financieras reguladas, y una <strong>categoría de 1A (mejor) a 5 (peor)</strong>. Es el
            que mira un banco antes de darte un préstamo.
          </p>
          <BulletList class="reg-list mb-0">
            <li>
              La consulta de tu propia situación es <strong>gratis y online</strong>, pero primero
              creás una cuenta con tu correo: la contraseña te llega a esa dirección.
            </li>
            <li>Tu banco está <strong>obligado a informarte</strong> tu categoría.</li>
            <li>No es lo mismo que el Clearing: podés estar en uno y no en el otro.</li>
          </BulletList>
        </VCard>
      </VCol>
    </VRow>
    <!-- Lo que no está en ninguno de los dos. El cheque es un TERCER registro, y de ése no se sale
         con el tiempo (Decreto-Ley 14.412, arts. 64 y 66); la patente, la intendencia y los servicios
         se consultan en cada acreedor. Los dos enlaces son los que el lector de esta página necesita
         después de leer «son dos cosas distintas». -->
    <ProseText class="text-body-2 mb-6">
      <p>Hay deudas que no están en ninguno de los dos.</p>
      <BulletList>
        <li>
          <strong>Si lo que rebotó fue un cheque:</strong> el registro que te alcanza es un tercero,
          el de infractores que lleva el Banco Central (Decreto-Ley 14.412, art. 66). Lo explicamos
          en
          <NuxtLink :to="localePath('/cheques-uruguay')">cheques sin fondos y diferidos</NuxtLink>.
        </li>
        <li>
          <strong>Cómo se sale de ese registro:</strong> no se sale con el tiempo. La rehabilitación
          se pide y el BCU la concede «en los casos debidamente justificados» (art. 64).
        </li>
        <li>
          <strong>Patente, tributos y facturas:</strong> la patente, los tributos de la intendencia
          o las facturas de UTE, OSE y Antel se consultan en cada acreedor, cada uno con su dato.
          Dónde y con qué, en
          <NuxtLink :to="localePath('/guias/como-saber-si-tengo-deudas-uruguay')"
            >cómo saber si tengo deudas</NuxtLink
          >.
        </li>
      </BulletList>
    </ProseText>

    <!-- What actually happens -->
    <h2 class="cu-block-title mb-1">¿Qué pasa si estoy en clearing?</h2>
    <p class="text-body-2 mb-4">
      Nadie te embarga ni te descuenta del sueldo por figurar. Lo que pasa es que te dicen que no: a
      una tarjeta, a un préstamo de banco, a casi todas las financieras y, a veces, a una garantía
      de alquiler. Casos concretos, con su fuente:
    </p>
    <VCard variant="flat" class="section-card pa-5 pa-sm-6 mb-6">
      <BulletList class="rights mb-0">
        <li v-for="c in CLEARING_CONSEQUENCES" :key="c.id">
          <ProseText class="mb-0" :label="`${c.title}.`" :text="c.text" />
          <template v-if="c.sourceUrl">
            <a :href="c.sourceUrl" target="_blank" rel="noopener noreferrer">Fuente</a>
          </template>
        </li>
      </BulletList>
      <p class="text-body-2 mt-4 mb-0">
        Quién presta igual, a qué tasa y con qué gastos, con los topes de usura vigentes al lado:
        <NuxtLink :to="localePath('/prestamo-sin-recibo-de-sueldo-uruguay')"
          >préstamos sólo con la cédula</NuxtLink
        >. Para la garantía de alquiler:
        <NuxtLink :to="localePath('/alquilar-estando-en-clearing')"
          >alquilar estando en el clearing</NuxtLink
        >.
      </p>
    </VCard>

    <!-- Check yourself -->
    <VCard variant="flat" class="cta-card pa-5 pa-sm-6 mb-6">
      <div class="d-flex align-center ga-2 mb-2">
        <VIcon color="primary">mdi-file-search-outline</VIcon>
        <h2 class="cu-block-title mb-0">Paso 1: mirá tu situación real (gratis)</h2>
      </div>
      <p class="text-body-2 mb-4">
        No pagues por “consultar tu clearing”. Podés verlo sin gastar un peso: el BCU y Equifax, los
        dos en línea.
      </p>
      <VRow>
        <VCol cols="12" sm="6">
          <VBtn
            href="https://consultadeuda.bcu.gub.uy/consultadeuda/"
            target="_blank"
            rel="noopener noreferrer"
            color="primary"
            variant="flat"
            block
          >
            <VIcon start>mdi-open-in-new</VIcon>
            Consultar mi deuda en el BCU
          </VBtn>
          <p class="text-caption text-medium-emphasis mt-2 mb-0">
            Consulta gratuita en línea de la Central de Riesgos.
          </p>
        </VCol>
        <VCol cols="12" sm="6">
          <VBtn
            href="https://www.gub.uy/unidad-reguladora-control-datos-personales/"
            target="_blank"
            rel="noopener noreferrer"
            color="primary"
            variant="outlined"
            block
          >
            <VIcon start>mdi-shield-account-outline</VIcon>
            Mis derechos (URCDP)
          </VBtn>
          <p class="text-caption text-medium-emphasis mt-2 mb-0">
            Unidad Reguladora de Datos Personales: acceso, rectificación y habeas data.
          </p>
        </VCol>
      </VRow>
      <VDivider class="my-4" />
      <h3 class="text-subtitle-1 font-weight-bold mb-1">El informe de Equifax: gratis o pago</h3>
      <p class="text-body-2 mb-3">
        Gratis, {{ EQUIFAX_FREE_ACCESS.cadence }}, en la página «Derecho de Acceso» del sitio de
        <a :href="EQUIFAX_FREE_ACCESS.url" target="_blank" rel="noopener noreferrer">Equifax</a>:
        {{ EQUIFAX_FREE_ACCESS.identity }}. También por WhatsApp al
        <strong>{{ EQUIFAX_FREE_ACCESS.whatsapp }}</strong> (es el derecho de acceso de la Ley
        18.331). Para consultarlo más seguido hay productos pagos:
      </p>
      <VTable class="cu-mobile-cards" density="compact">
        <thead>
          <tr>
            <th>Producto</th>
            <th class="text-right">Precio</th>
            <th>Qué es</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in EQUIFAX_PRODUCTS" :key="p.id">
            <td data-label="" class="font-weight-medium">{{ p.name }}</td>
            <td data-label="Precio" class="text-right text-no-wrap">{{ p.price }}</td>
            <td data-label="Qué es">{{ p.note }}</td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-caption text-medium-emphasis mt-3 mb-0">
        Las Alertas MiClearing avisan por mail de {{ EQUIFAX_ALERT_EVENTS.join(', ') }}; las
        denuncias de cédula hechas en cualquier seccional llegan solas a Equifax por convenio con el
        Ministerio del Interior. Precios vistos en clearing.com.uy (la web de
        <a :href="EQUIFAX_PERSONAS_URL" target="_blank" rel="noopener noreferrer">Equifax</a>) y en
        su
        <a :href="EQUIFAX_FAQ_URL" target="_blank" rel="noopener noreferrer">FAQ de Equifax</a>
        el {{ fmtDate(CLEARING_REVIEWED) }}; la vía gratuita, el
        {{ fmtDate(EQUIFAX_FREE_ACCESS.reviewed) }}.
      </p>
    </VCard>

    <!-- BCU categories -->
    <VCard variant="flat" class="section-card pa-5 pa-sm-6 mb-6">
      <h2 class="cu-block-title d-flex align-start ga-2 mb-1">
        <VIcon color="primary" class="mt-1">mdi-bank</VIcon>
        Las 7 categorías del BCU, de mejor a peor
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Es la calificación que te asigna cada banco o financiera supervisada y que consolida la
        Central de Riesgos. La consulta propia es gratis en
        <a :href="BCU_CONSULTA_URL" target="_blank" rel="noopener noreferrer">consultadeuda</a>
        (bcu.gub.uy) y muestra el total en el sistema y su apertura por institución, en moneda de
        origen.
      </p>
      <VTable class="cu-mobile-cards" density="compact">
        <thead>
          <tr>
            <th>Categoría</th>
            <th>Definición del BCU</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in BCU_RISK_CATEGORIES" :key="c.id">
            <td data-label="" class="font-weight-bold text-no-wrap">{{ c.code }}</td>
            <td data-label="Definición del BCU">{{ c.definition }}</td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 mt-3 mb-0">
        Con las palabras del BCU: "{{ BCU_NOT_PUBLISHED }}" Si una calificación te parece
        equivocada, el reclamo va primero a la institución que la informó y después al Banco
        Central. Fuente: BCU,
        <a :href="BCU_CENTRAL_URL" target="_blank" rel="noopener noreferrer">Central de Riesgos</a>,
        visto el {{ fmtDate(CLEARING_REVIEWED) }}.
      </p>
    </VCard>

    <!-- Rights -->
    <VCard variant="flat" class="section-card pa-5 pa-sm-6 mb-6">
      <h2 class="cu-block-title d-flex align-start ga-2 mb-3">
        <VIcon color="primary" class="mt-1">mdi-scale-balance</VIcon>
        Tus derechos (Ley 18.331)
      </h2>
      <BulletList class="rights mb-0">
        <li><strong>Te tienen que avisar.</strong> No pueden registrarte sin notificarte.</li>
        <li>
          <strong>Acceso gratuito cada 6 meses.</strong> Podés pedir qué datos tuyos tienen, sin
          costo.
        </li>
        <li>
          <strong>Te responden en 5 días hábiles.</strong> Si no te contestan o te lo niegan sin
          razón, se habilita la acción de <strong>habeas data</strong>.
        </li>
        <li>
          <strong>Caducidad: 5 años, y depende de si pagaste.</strong> Una obligación
          <strong>impaga</strong> se registra por cinco años desde que la incorporaron, y si al
          vencer sigue impaga el acreedor puede pedir —<strong>por única vez</strong>, y dentro de
          los treinta días anteriores al vencimiento— un nuevo registro por otros cinco. Una
          obligación <strong>ya cancelada</strong> permanece registrada como tal por un máximo de
          cinco años <strong>no renovables</strong>, contados desde la cancelación.
        </li>
        <li>
          <strong>Rectificación en 5 días hábiles.</strong> Si el dato está mal o ya pagaste, podés
          exigir que lo corrijan. Tienen cinco días hábiles para hacerlo o para explicarte por qué
          entienden que no corresponde; vencido el plazo, se habilita el habeas data.
        </li>
        <li>
          <strong>Mientras lo discutís, tiene que decirlo.</strong> Durante la verificación, si un
          tercero pide un informe sobre vos, el responsable de la base
          <strong>debe dejar constancia de que ese dato está sometido a revisión</strong>.
        </li>
        <li>
          <strong>Cuando pagás, corren dos relojes.</strong> El acreedor tiene cinco días hábiles
          para comunicar la cancelación a la base, y la base tres días hábiles para actualizar el
          dato. Si a los dos meses seguís figurando igual, no es demora: es incumplimiento.
        </li>
      </BulletList>
      <VAlert type="info" variant="tonal" density="comfortable" class="mt-4">
        Pagar no te borra del registro: lo que corresponde es que quede asentado como
        <strong>cancelada</strong>, y esa mención puede quedar hasta cinco años más contados desde
        el pago. Guardá siempre el comprobante y el convenio por escrito.
      </VAlert>
      <p class="text-body-2 text-medium-emphasis mt-4 mb-1">{{ t('debtGuideIntro') }}</p>
      <ContentTaskLinks
        :label="t('debtGuides')"
        :items="[
          {
            label: t('prescriptionGuide'),
            to: localePath('/guias/cuando-prescribe-una-deuda-uruguay'),
          },
          { label: t('creditorGuide'), to: localePath('/guias/me-compraron-la-deuda-uruguay') },
        ]"
        placement="guide_context"
      />
    </VCard>

    <!-- TOOL 1: payoff planner -->
    <h2 class="cu-block-title mb-1">Paso 2: armá tu plan de salida</h2>
    <p class="text-body-2 text-medium-emphasis mb-4">
      Cargá tus deudas y cuánto extra podés poner por mes. Te decimos cuándo quedás libre y cuánto
      te cuesta cada estrategia.
    </p>

    <VCard variant="flat" class="section-card pa-4 pa-sm-6 mb-6">
      <div v-for="(d, i) in debts" :key="d.id" class="debt-row">
        <VTextField
          v-model="d.name"
          label="Deuda"
          variant="outlined"
          density="compact"
          hide-details
        />
        <VTextField
          v-model.number="d.balance"
          type="number"
          min="0"
          label="Saldo"
          prefix="$"
          variant="outlined"
          density="compact"
          hide-details
        />
        <DecimalField
          v-model="d.annualRatePct"
          label="Tasa anual"
          suffix="%"
          variant="outlined"
          density="compact"
          hide-details
        />
        <VTextField
          v-model.number="d.minPayment"
          type="number"
          min="0"
          label="Cuota mínima"
          prefix="$"
          variant="outlined"
          density="compact"
          hide-details
        />
        <VBtn
          icon="mdi-close"
          variant="text"
          size="small"
          :disabled="debts.length === 1"
          :aria-label="`Quitar ${d.name}`"
          @click="debts.splice(i, 1)"
        />
      </div>

      <div class="d-flex flex-wrap align-center ga-3 mt-3">
        <VBtn variant="tonal" size="small" @click="addDebt">
          <VIcon start size="small">mdi-plus</VIcon>
          Agregar deuda
        </VBtn>
        <VTextField
          v-model.number="extra"
          type="number"
          min="0"
          label="Extra por mes"
          prefix="$"
          variant="outlined"
          density="compact"
          hide-details
          class="extra-field"
        />
      </div>

      <VDivider class="my-5" />

      <VAlert
        v-if="plan.avalancha.neverPaysOff"
        type="error"
        variant="tonal"
        icon="mdi-alert-octagon-outline"
      >
        <strong>Con estos pagos la deuda no se termina nunca.</strong> Los intereses crecen más
        rápido de lo que pagás. No es un problema de esfuerzo: necesitás renegociar la tasa,
        unificar deudas o pedir un convenio. En una tarjeta, pagá por lo menos el mínimo: por ley
        cubre todos los intereses del mes.
      </VAlert>

      <template v-else>
        <div class="plan-grid">
          <div class="plan-box plan-box--main">
            <div class="text-overline">Quedás libre en</div>
            <div class="text-h4 font-weight-bold">{{ monthsLabel(plan.avalancha.months) }}</div>
            <div class="text-caption">con la estrategia avalancha</div>
          </div>
          <div class="plan-box">
            <div class="text-overline text-medium-emphasis">Intereses que pagás</div>
            <div class="text-h6 font-weight-bold text-error">
              {{ formatUYU(plan.avalancha.totalInterest) }}
            </div>
          </div>
          <div class="plan-box">
            <div class="text-overline text-medium-emphasis">Total desembolsado</div>
            <div class="text-h6 font-weight-bold">{{ formatUYU(plan.avalancha.totalPaid) }}</div>
          </div>
        </div>

        <div class="strategy-note mt-4">
          <VIcon size="16" color="primary" class="mr-1">mdi-lightbulb-on-outline</VIcon>
          <span v-if="plan.interestSaved > 0">
            Atacando primero la deuda <strong>más cara</strong> (avalancha) en vez de la más chica
            (bola de nieve) te ahorrás <strong>{{ formatUYU(plan.interestSaved) }}</strong> de
            intereses. La bola de nieve motiva más porque cerrás deudas antes; la avalancha es la
            que te cuesta menos plata.
          </span>
          <span v-else>
            En tu caso las dos estrategias cuestan prácticamente lo mismo: elegí la que te sostenga
            emocionalmente (la bola de nieve cierra deudas chicas antes).
          </span>
        </div>

        <div class="order-list mt-4">
          <div class="text-overline text-medium-emphasis mb-2">Orden en que las cerrás</div>
          <div v-for="(o, i) in plan.avalancha.order" :key="o.id" class="order-row">
            <span class="order-num">{{ i + 1 }}</span>
            <span class="order-name">{{ o.name }}</span>
            <span class="order-month">mes {{ o.paidOffMonth }}</span>
            <span class="order-int">{{ formatUYU(o.interestPaid) }} de interés</span>
          </div>
        </div>
      </template>
    </VCard>

    <!-- TOOL 2: real rate -->
    <h2 class="cu-block-title mb-1">Paso 3: ¿qué tasa te están cobrando de verdad?</h2>
    <p class="text-body-2 text-medium-emphasis mb-4">
      La “tasa” del folleto casi nunca es la que pagás. Poné lo que te dieron y lo que devolvés, y
      sacamos la tasa efectiva real.
    </p>

    <VCard variant="flat" class="section-card pa-4 pa-sm-6 mb-6">
      <VRow>
        <VCol cols="12" sm="4">
          <VTextField
            v-model.number="loanPrincipal"
            type="number"
            min="0"
            label="Plata que recibiste"
            prefix="$"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
        <VCol cols="12" sm="4">
          <VTextField
            v-model.number="loanPayment"
            type="number"
            min="0"
            label="Cuota mensual"
            prefix="$"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
        <VCol cols="12" sm="4">
          <VTextField
            v-model.number="loanMonths"
            type="number"
            min="1"
            label="Cantidad de cuotas"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
      </VRow>

      <VDivider class="my-5" />

      <div v-if="rate" class="rate-grid">
        <div class="plan-box">
          <div class="text-overline text-medium-emphasis">Tasa efectiva mensual</div>
          <div class="text-h6 font-weight-bold">
            {{ rate.monthlyPct.toLocaleString('es-UY') }}&nbsp;%
          </div>
        </div>
        <div class="plan-box plan-box--main">
          <div class="text-overline">Tasa efectiva anual (TEA)</div>
          <div class="text-h4 font-weight-bold">
            {{ rate.annualPct.toLocaleString('es-UY') }}&nbsp;%
          </div>
          <div class="text-caption">esta es la que importa</div>
        </div>
        <div class="plan-box">
          <div class="text-overline text-medium-emphasis">Intereses totales</div>
          <div class="text-h6 font-weight-bold text-error">
            {{ formatUYU(rate.totalInterest) }}
          </div>
          <div class="text-caption text-medium-emphasis">
            devolvés {{ formatUYU(rate.totalPaid) }}
          </div>
        </div>
      </div>
      <VAlert v-else type="info" variant="tonal" density="comfortable">
        Cargá los tres datos. Si devolvés lo mismo o menos de lo que recibiste, no hay tasa que
        calcular.
      </VAlert>

      <VAlert type="warning" variant="tonal" density="comfortable" class="mt-4">
        <strong>¿Es usura?</strong> La Ley 18.212 le pone un tope a las tasas, y el BCU lo republica
        <strong>todos los meses</strong>, sobre una ventana móvil de tres meses, según el tipo de
        crédito, el plazo y el monto. Cobrar por encima del tope es <strong>delito</strong>. No
        fijamos el tope acá porque cambia seguido: compará tu TEA con la tabla vigente, que también
        está, con la fecha de su tabla, en
        <NuxtLink :to="localePath('/prestamo-sin-recibo-de-sueldo-uruguay')"
          >préstamos sólo con la cédula</NuxtLink
        >.
        <div class="mt-2">
          <VBtn
            href="https://usuariofinanciero.bcu.gub.uy/tasas/topes-de-tasas-de-interes-y-usura/"
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            variant="flat"
            color="warning"
          >
            <VIcon start size="small">mdi-open-in-new</VIcon>
            Ver topes vigentes del BCU
          </VBtn>
        </div>
      </VAlert>
    </VCard>

    <!-- Steps -->
    <VCard variant="flat" class="section-card pa-5 pa-sm-6 mb-6">
      <h2 class="cu-block-title d-flex align-start ga-2 mb-3">
        <VIcon color="primary" class="mt-1">mdi-format-list-numbered</VIcon>
        Cómo salir, en concreto
      </h2>
      <p class="mb-3">
        El paso a paso para negociar una quita, la comparativa honesta de servicios como ChauDeudas
        y MiDeuda, y cómo reconstruir tu historial están en una guía aparte.
      </p>
      <VBtn
        :to="localePath('/saldar-deudas-uruguay')"
        color="primary"
        variant="flat"
        class="cu-cta-btn"
      >
        Ver la guía para saldar deudas
        <VIcon end icon="mdi-arrow-right" />
      </VBtn>
      <VAlert type="error" variant="tonal" density="comfortable" class="mt-4" icon="mdi-alert">
        Desconfiá de quien te cobre por “borrarte del clearing”. Nadie puede eliminar un dato
        legítimo antes de tiempo: lo que existe es corregir errores y esperar la caducidad.
      </VAlert>
    </VCard>

    <FaqSection :items="faq" heading="Preguntas frecuentes" class="mb-6" />

    <!-- Sources -->
    <VCard variant="flat" class="section-card pa-5 mb-6">
      <h2 class="cu-block-title mb-2">
        <VIcon start size="small" color="primary">mdi-link-variant</VIcon>
        Fuentes
      </h2>
      <ul class="sources-list">
        <li v-for="s in CLEARING_SOURCES" :key="s.url">
          <a :href="s.url" target="_blank" rel="noopener noreferrer">{{ s.label }}</a>
        </li>
      </ul>
      <p class="text-caption text-medium-emphasis mt-2 mb-0">
        Cifras, precios y categorías verificados contra cada fuente el
        {{ fmtDate(CLEARING_REVIEWED) }}.
      </p>
    </VCard>

    <VAlert type="warning" variant="tonal" density="comfortable" class="mb-6">
      Información <strong>general y educativa</strong>, no asesoramiento legal ni financiero. Cada
      caso tiene particularidades: ante una deuda ejecutada o un embargo, consultá a un abogado o al
      consultorio jurídico gratuito de la Udelar.
    </VAlert>

    <!-- Cross-links -->
    <VRow class="my-6">
      <VCol cols="12" md="4">
        <VCard
          :to="localePath('/prestamos-uruguay')"
          class="cross-link pa-4 h-100"
          hover
          variant="flat"
        >
          <VIcon color="primary" class="mb-2">mdi-hand-coin-outline</VIcon>
          <h3 class="text-subtitle-1 font-weight-bold mb-1">Préstamos en Uruguay</h3>
          <p class="text-body-2 text-medium-emphasis mb-0">
            Comparar tasas antes de firmar es la mejor forma de no volver acá.
          </p>
        </VCard>
      </VCol>
      <VCol cols="12" md="4">
        <VCard
          :to="localePath('/salud-financiera')"
          class="cross-link pa-4 h-100"
          hover
          variant="flat"
        >
          <VIcon color="primary" class="mb-2">mdi-heart-pulse</VIcon>
          <h3 class="text-subtitle-1 font-weight-bold mb-1">Salud financiera</h3>
          <p class="text-body-2 text-medium-emphasis mb-0">
            Presupuesto, fondo de emergencia y cómo no volver a endeudarte.
          </p>
        </VCard>
      </VCol>
      <VCol cols="12" md="4">
        <VCard
          :to="localePath('/herramientas/calculadora-sueldo-liquido')"
          class="cross-link pa-4 h-100"
          hover
          variant="flat"
        >
          <VIcon color="primary" class="mb-2">mdi-cash-check</VIcon>
          <h3 class="text-subtitle-1 font-weight-bold mb-1">Tu sueldo líquido</h3>
          <p class="text-body-2 text-medium-emphasis mb-0">
            Cuánto te queda realmente en mano para armar el plan.
          </p>
        </VCard>
      </VCol>
    </VRow>
  </VContainer>
</template>

<script setup lang="ts">
import { compareStrategies, effectiveRate, type Debt } from '~/utils/debt'
import { formatUYU } from '~/utils/format'
import { guideDiscoveryMessages } from '~/utils/guideDiscoveryMessages'
import {
  BCU_CENTRAL_URL,
  BCU_CONSULTA_URL,
  BCU_NOT_PUBLISHED,
  BCU_RISK_CATEGORIES,
  CLEARING_CONSEQUENCES,
  CLEARING_REVIEWED,
  CLEARING_SOURCES,
  EQUIFAX_ALERT_EVENTS,
  EQUIFAX_CANCELLED_YEARS,
  EQUIFAX_FAQ_URL,
  EQUIFAX_FREE_ACCESS,
  EQUIFAX_PERSONAS_URL,
  EQUIFAX_PRODUCTS,
  clearingFaq,
} from '~/utils/salirDelClearing'

const localePath = useLocalePath()
const { t } = useI18n({ useScope: 'local', messages: guideDiscoveryMessages })

const faq = clearingFaq()

const fmtDate = (iso: string): string =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

// --- payoff planner ---
let seq = 3
const debts = ref<Debt[]>([
  { id: 'd1', name: 'Tarjeta', balance: 45000, annualRatePct: 90, minPayment: 3000 },
  { id: 'd2', name: 'Préstamo financiera', balance: 80000, annualRatePct: 60, minPayment: 5000 },
])
const extra = ref(3000)

function addDebt() {
  debts.value.push({
    id: `d${seq++}`,
    name: 'Nueva deuda',
    balance: 10000,
    annualRatePct: 60,
    minPayment: 1000,
  })
}

const plan = computed(() => compareStrategies(debts.value, extra.value || 0))

function monthsLabel(m: number): string {
  if (m <= 0) return '—'
  const years = Math.floor(m / 12)
  const rest = m % 12
  if (years === 0) return `${m} ${m === 1 ? 'mes' : 'meses'}`
  if (rest === 0) return `${years} ${years === 1 ? 'año' : 'años'}`
  return `${years}a ${rest}m`
}

// --- real rate ---
const loanPrincipal = ref(50000)
const loanPayment = ref(6500)
const loanMonths = ref(12)
const rate = computed(() =>
  effectiveRate(loanPrincipal.value || 0, loanPayment.value || 0, loanMonths.value || 0)
)

const canonicalUrl = 'https://cambio-uruguay.com/salir-del-clearing'
const title = 'Cómo salir del clearing en Uruguay: 5 años'
const description =
  'Una deuda impaga se registra 5 años y el acreedor puede renovar otros 5; pagada, queda hasta 5 años desde el pago (Ley 18.331). Cómo consultar gratis.'

defineOgImageComponent('Cambio', {
  title: 'Salir del clearing',
  subtitle: 'Derechos, plazos y un plan concreto para salir de deudas',
  tag: 'GUÍA',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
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
        'salir del clearing uruguay, clearing de informes, central de riesgos bcu, consultar deuda bcu, cuanto tiempo quedo en el clearing, como saber si estoy en el clearing, clearing cuanto debo, que pasa si estoy en clearing, que pasa si estoy en el clearing, categorias bcu 1a 1c 2a 2b 3 4 5, equifax uruguay informe gratis, ley 18331 habeas data, usura uruguay ley 18212, plan de deudas, salir de deudas uruguay',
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
              { '@type': 'ListItem', position: 2, name: 'Salir del clearing', item: canonicalUrl },
            ],
          },
          // The FAQPage node is emitted by <FaqSection> from the same `faq` list, so the visible
          // text and the structured data can never drift apart.
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.clearing-page {
  overflow-x: hidden;
}
.hero {
  background:
    radial-gradient(120% 140% at 100% 0%, rgba(239, 68, 68, 0.3), transparent 55%),
    linear-gradient(135deg, #3a1220 0%, #10233a 60%, #0b3b2e 100%);
}
.hero-eyebrow {
  font-size: 0.75rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  font-weight: 700;
  color: #ffb4a1;
  margin-bottom: 0.5rem;
}
.hero-title {
  color: #fff;
  margin-bottom: 0.75rem;
}
.hero-lead {
  color: rgba(255, 255, 255, 0.9);
  max-width: 760px;
  line-height: 1.65;
  margin-bottom: 0;
}

.section-card,
.reg-card,
.cta-card {
  border: 1px solid rgba(var(--v-border-color), 0.16);
  border-radius: 16px;
}
.cta-card {
  background: rgba(var(--v-theme-primary), 0.05);
  border-color: rgba(var(--v-theme-primary), 0.3);
}
.rights li {
  font-size: var(--cu-font-list);
}
.reg-list li {
  font-size: var(--cu-font-list);
}

/* Debt rows */
.debt-row {
  display: grid;
  grid-template-columns: 1.3fr 1fr 0.8fr 1fr 40px;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}
@media (max-width: 760px) {
  .debt-row {
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding-bottom: 10px;
    border-bottom: 1px dashed rgba(var(--v-border-color), 0.2);
  }
}
.extra-field {
  max-width: 190px;
}

.plan-grid,
.rate-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}
@media (min-width: 720px) {
  .plan-grid,
  .rate-grid {
    grid-template-columns: 1.4fr 1fr 1fr;
  }
  .rate-grid {
    grid-template-columns: 1fr 1.4fr 1fr;
  }
}
.plan-box {
  border: 1px solid rgba(var(--v-border-color), 0.16);
  border-radius: 12px;
  padding: 14px 16px;
  text-align: center;
}
.plan-box--main {
  background: rgba(var(--v-theme-primary), 0.1);
  border-color: rgba(var(--v-theme-primary), 0.5);
  color: var(--cu-primary-ink);
}
.v-theme--light .plan-box--main {
  color: #0d47a1;
}

.strategy-note {
  font-size: var(--cu-font-list);
  line-height: 1.6;
  background: rgba(var(--v-theme-primary), 0.06);
  border-radius: 8px;
  padding: 10px 12px;
}

.order-row {
  display: grid;
  grid-template-columns: 28px 1fr auto auto;
  gap: 10px;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px dashed rgba(var(--v-border-color), 0.16);
  font-size: var(--cu-font-list);
}
/* In a phone the month and the interest go under the name: side by side they ran past the card. */
@media (max-width: 599.98px) {
  .order-row {
    grid-template-columns: 28px 1fr auto;
    row-gap: 2px;
  }
  .order-int {
    grid-column: 2 / -1;
  }
}
.order-row:last-child {
  border-bottom: none;
}
.order-num {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.75rem;
  background: rgba(var(--v-theme-primary), 0.16);
  color: var(--cu-primary-ink);
}
.v-theme--light .order-num {
  color: #0d47a1;
}
.order-name {
  font-weight: 600;
}
.order-month,
.order-int {
  opacity: 0.85;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.order-int {
  font-size: 0.8rem;
}

.sources-list {
  padding-left: 18px;
  margin: 0;
}
.sources-list li {
  font-size: 0.875rem;
  margin-bottom: 5px;
}
.sources-list a {
  color: var(--cu-primary-ink);
}
.v-theme--light .sources-list a {
  color: #0d47a1;
}

.cross-link {
  border: 1px solid rgba(var(--v-border-color), 0.16);
  border-radius: 12px;
  transition: border-color 0.16s ease;
}
.cross-link:hover {
  border-color: rgba(var(--v-theme-primary), 0.6);
}
</style>
