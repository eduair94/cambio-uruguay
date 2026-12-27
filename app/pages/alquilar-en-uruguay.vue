<template>
  <VContainer class="rent-page py-6 py-md-10">
    <header class="hero mb-6">
      <ShareButtons corner />
      <p class="eyebrow">Vivienda · Uruguay · Verificado en julio de 2026</p>
      <h1 class="cu-page-title mb-3">La guía para alquilar en Uruguay</h1>
      <p class="hero-copy text-body-1 text-medium-emphasis mb-4">
        Desde conseguir una habitación para esta semana hasta comparar garantías, revisar una
        vivienda y firmar sin sorpresas. Con rutas concretas, fuentes oficiales y una respuesta útil
        para quien llega diciendo: <strong>“necesito un techo urgente”</strong>.
      </p>
      <div class="d-flex flex-wrap ga-2 cu-actions">
        <VBtn color="error" href="#techo-hoy" prepend-icon="mdi-weather-night">
          Necesito techo hoy
        </VBtn>
        <VBtn color="primary" href="#armar-busqueda" prepend-icon="mdi-bullhorn-outline">
          Armar mi aviso
        </VBtn>
        <VBtn variant="outlined" href="#garantias" prepend-icon="mdi-shield-key-outline">
          Comparar garantías
        </VBtn>
        <VBtn variant="tonal" href="#recorrido" prepend-icon="mdi-map-marker-path">
          Ver el recorrido completo
        </VBtn>
      </div>
    </header>

    <VAlert type="warning" variant="tonal" class="mb-8" icon="mdi-timer-alert-outline">
      <strong>Si el problema es esta noche, no empieces por un contrato.</strong> Primero asegurá un
      lugar seguro con los canales de emergencia de abajo. La búsqueda permanente puede empezar en
      paralelo, sin pagar señas por desesperación.
    </VAlert>

    <section id="techo-hoy" class="anchor-section cu-gap-below" aria-labelledby="techo-hoy-title">
      <p class="step-kicker">Ruta urgente</p>
      <h2 id="techo-hoy-title" class="section-heading cu-section-title mb-2">
        Si podés quedar sin techo hoy
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-5">
        Estos son canales oficiales. Si existe riesgo médico, violencia o peligro inmediato, llamá
        al 911. No publiques documentos, dirección exacta ni datos sensibles en redes.
      </p>

      <VRow>
        <VCol v-for="resource in urgentResources" :key="resource.title" cols="12" md="4">
          <VCard class="resource-card pa-5 h-100 d-flex flex-column align-start" variant="flat">
            <VChip size="small" color="error" variant="tonal" class="mb-3">
              {{ resource.scope }}
            </VChip>
            <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ resource.title }}</h3>
            <p class="text-body-2 text-medium-emphasis mb-3">{{ resource.action }}</p>
            <p class="resource-contact mb-4">{{ resource.contact }}</p>
            <VBtn
              :href="resource.url"
              target="_blank"
              rel="noopener noreferrer"
              variant="text"
              color="primary"
              size="small"
              class="cu-btn-flush mt-auto"
              append-icon="mdi-open-in-new"
            >
              Ver canal oficial
            </VBtn>
          </VCard>
        </VCol>
      </VRow>

      <div class="route-grid mt-5">
        <div class="route-step">
          <span>Hoy</span>
          <strong>Asegurá dónde dormir</strong>
          <p>Activá red personal y canal oficial; priorizá un lugar verificable y seguro.</p>
        </div>
        <div class="route-step">
          <span>24–72 h</span>
          <strong>Buscá habitación o pensión</strong>
          <p>Publicá un aviso completo, llamá en vez de solo escribir y agendá varias visitas.</p>
        </div>
        <div class="route-step">
          <span>1–3 semanas</span>
          <strong>Resolvé la vivienda estable</strong>
          <p>Definí garantía, costo total de entrada y contrato antes de entregar dinero.</p>
        </div>
      </div>
    </section>

    <div id="recorrido">
      <RentalJourney />
    </div>

    <section id="armar-busqueda" class="anchor-section cu-gap-below" aria-labelledby="armar-title">
      <p class="step-kicker">Paso 1</p>
      <h2 id="armar-title" class="section-heading cu-section-title mb-2">
        Publicá un pedido que se pueda responder
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-5">
        “Busco algo barato cerca de Las Piedras” deja demasiadas preguntas. Completá lo esencial y
        copiá un aviso listo para Reddit, Marketplace o un grupo barrial. No pongas cédula, recibos
        de sueldo ni dirección actual: esos datos se comparten solo con una contraparte verificada.
      </p>

      <VCard variant="flat" class="post-builder pa-4 pa-sm-6">
        <VRow>
          <VCol cols="12" sm="6">
            <VTextField
              v-model.number="searchForm.budget"
              density="default"
              label="Presupuesto total mensual"
              prefix="$"
              type="number"
              min="0"
              hint="Incluí alquiler + gastos comunes"
              persistent-hint
              variant="outlined"
            />
          </VCol>
          <VCol cols="12" sm="6">
            <VTextField
              v-model="searchForm.zones"
              density="default"
              label="Zonas posibles"
              placeholder="La Paz, Colón, Las Piedras…"
              variant="outlined"
            />
          </VCol>
          <VCol cols="12" sm="6">
            <VSelect
              v-model="searchForm.accommodation"
              density="default"
              :items="accommodationOptions"
              label="Qué aceptarías"
              variant="outlined"
            />
          </VCol>
          <VCol cols="12" sm="6">
            <VTextField
              v-model="searchForm.moveDate"
              density="default"
              label="Cuándo necesitás entrar"
              placeholder="Hoy / esta semana / 1 de agosto"
              variant="outlined"
            />
          </VCol>
          <VCol cols="12" sm="6">
            <VTextField
              v-model="searchForm.guarantee"
              density="default"
              label="Ingresos o garantía"
              placeholder="Trabajo formal, seguro, depósito, sin garantía…"
              variant="outlined"
            />
          </VCol>
          <VCol cols="12" sm="6">
            <VTextField
              v-model="searchForm.household"
              density="default"
              label="Quiénes vivirían"
              placeholder="1 adulto / pareja con un niño / mascota…"
              variant="outlined"
            />
          </VCol>
        </VRow>

        <VTextarea
          id="rental-post-preview"
          :model-value="generatedPost"
          density="default"
          label="Vista previa"
          rows="10"
          auto-grow
          readonly
          hide-details
        />
        <div class="d-flex align-center flex-wrap ga-3 mt-3">
          <VBtn color="primary" prepend-icon="mdi-content-copy" @click="copyPost">
            Copiar aviso
          </VBtn>
          <SendMessage
            :text="generatedPost"
            :actions="postSendActions"
            trigger-label="Publicar el aviso"
            dialog-title="¿Dónde publicás tu búsqueda?"
            intro="Reddit es el canal más seguro (todo perfil tiene historial). Para grupos de Facebook, copiá el aviso y publicalo en los de abajo."
          />
          <span class="text-body-2" role="status" aria-live="polite">{{ copyStatus }}</span>
        </div>
      </VCard>
    </section>

    <section class="cu-gap-below" aria-labelledby="buscar-title">
      <p class="step-kicker">Paso 2</p>
      <h2 id="buscar-title" class="section-heading cu-section-title mb-2">
        Buscá en paralelo, no en un solo portal
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-5">
        Guardá la misma búsqueda en varios canales y revisala mañana y tarde. Para una habitación o
        pensión, buscá también por barrio y combinaciones como “dueño directo”, “habitación” y
        “pensión”. Para una vivienda completa, filtrá primero por costo total y garantía aceptada.
      </p>

      <!-- El directorio propio va ANTES de los portales: es lo que evita abrir los tres y
           encontrar el mismo apartamento repetido. -->
      <VAlert type="success" variant="tonal" density="comfortable" class="mb-5">
        <strong>Buscá los tres de una sola vez:</strong> en
        <NuxtLink :to="localePath('/alquileres-uruguay')">alquileres en Uruguay</NuxtLink>
        reunimos lo publicado en estos portales y unificamos el mismo inmueble cuando aparece en
        varios, con filtros por barrio, precio y dormitorios. El aviso siempre se abre en el portal
        que lo publicó.
      </VAlert>
      <VRow>
        <VCol v-for="portal in portals" :key="portal.name" cols="12" sm="6">
          <VCard
            :href="portal.url"
            target="_blank"
            rel="noopener noreferrer"
            class="portal-card pa-5 h-100"
            variant="flat"
            hover
          >
            <div class="d-flex align-center justify-space-between ga-3 mb-2">
              <h3 class="text-subtitle-1 font-weight-bold">{{ portal.name }}</h3>
              <VIcon color="primary" size="20">mdi-open-in-new</VIcon>
            </div>
            <p class="text-body-2 text-medium-emphasis mb-0">{{ portal.bestFor }}</p>
            <p v-if="portal.caution" class="portal-caution mt-3 mb-0">{{ portal.caution }}</p>
          </VCard>
        </VCol>
      </VRow>

      <VAlert type="info" variant="tonal" density="comfortable" class="mt-5">
        <strong>Si buscás pensión:</strong> pedí nombre y dirección, comprobá que el lugar exista y
        preguntá por habilitación, cerradura propia, baño/cocina, visitas, horarios, recibo y forma
        de salida. En Montevideo, las pensiones deben contar con habilitación y permiso
        departamental. Si quien busca estudia,
        <NuxtLink :to="localePath('/pensiones-estudiantiles-uruguay')">
          pensiones y residencias estudiantiles
        </NuxtLink>
        tiene esos mínimos legales, un relevamiento de precios fechado y las becas de alojamiento.
      </VAlert>
    </section>

    <section
      id="comunidades"
      class="anchor-section cu-gap-below"
      aria-labelledby="comunidades-title"
    >
      <p class="step-kicker">Ampliá el alcance</p>
      <h2 id="comunidades-title" class="section-heading cu-section-title mb-2">
        Grupos y comunidades: dónde publicar tu búsqueda y ver más ofertas
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-4">
        Más allá de los portales, mucha oferta —sobre todo en el interior y de dueño directo— vive
        en grupos de Facebook, Reddit y plataformas de compartir. Acá tenés un directorio revisado
        por reputación: publicá tu aviso en varios a la vez y multiplicá quién lo ve.
        <a href="#armar-busqueda" class="inline-link">Armá primero tu aviso</a>
        y pegá el mismo texto en cada canal.
      </p>

      <div class="risk-legend mb-6">
        <span class="risk-legend-title">Cómo leer el riesgo</span>
        <div v-for="level in riskLevels" :key="level" class="risk-legend-item">
          <VChip :color="riskMeta(level).color" size="x-small" variant="flat" label>
            <VIcon start size="13">{{ riskMeta(level).icon }}</VIcon>
            {{ riskMeta(level).short }}
          </VChip>
          <span>{{ riskMeta(level).legend }}</span>
        </div>
      </div>

      <VAlert type="error" variant="tonal" density="comfortable" class="mb-8">
        <strong>Regla que no cambia según el canal:</strong> los grupos abiertos concentran estafas.
        Difundí tu búsqueda donde quieras, pero nunca envíes seña, reserva ni depósito antes de ver
        el lugar en persona y confirmar quién alquila.
        <a href="#estafas-title" class="inline-link on-error">Mirá las señales para frenar</a>.
      </VAlert>

      <div v-for="group in cardGroups" :key="group.meta.id" class="channel-block mb-8">
        <h3 class="channel-block-title">
          <VIcon :icon="group.meta.icon" size="20" color="primary" start />
          {{ group.meta.title }}
        </h3>
        <p class="channel-block-intro">{{ group.meta.intro }}</p>
        <VRow>
          <VCol v-for="ch in group.channels" :key="ch.url" cols="12" sm="6" md="4">
            <VCard
              :href="ch.url"
              target="_blank"
              rel="noopener noreferrer"
              class="channel-card pa-4 h-100"
              variant="flat"
              hover
            >
              <div class="d-flex align-center justify-space-between ga-2 mb-1">
                <span class="channel-kind">{{ kindLabel(ch.kind) }}</span>
                <VChip :color="riskMeta(ch.risk).color" size="x-small" variant="flat" label>
                  <VIcon start size="13">{{ riskMeta(ch.risk).icon }}</VIcon>
                  {{ riskMeta(ch.risk).short }}
                </VChip>
              </div>
              <h4 class="channel-name">
                {{ ch.name }}
                <VIcon size="14" class="channel-ext">mdi-open-in-new</VIcon>
              </h4>
              <div class="channel-chips">
                <VChip size="x-small" variant="tonal">{{ ch.region }}</VChip>
                <VChip size="x-small" variant="tonal" color="primary">
                  {{ audienceLabel(ch.audience) }}
                </VChip>
              </div>
              <p class="channel-note">{{ ch.note }}</p>
            </VCard>
          </VCol>
        </VRow>
      </div>

      <div class="channel-block mb-8">
        <h3 class="channel-block-title">
          <VIcon icon="mdi-facebook" size="20" color="primary" start />
          Grupos de Facebook por zona
        </h3>
        <p class="channel-block-intro">
          El canal con más volumen y la mejor cobertura del interior, pero también el de más
          estafas. Elegí tu departamento; casi todos son grupos abiertos, así que la regla anterior
          aplica sin excepción.
        </p>
        <VExpansionPanels variant="accordion" class="region-panels">
          <VExpansionPanel v-for="region in fbByRegion" :key="region.region.id" eager>
            <VExpansionPanelTitle>
              <VIcon :icon="region.region.icon" size="18" color="primary" start />
              <strong>{{ region.region.title }}</strong>
              <VChip size="x-small" variant="tonal" class="ml-2">{{
                region.channels.length
              }}</VChip>
            </VExpansionPanelTitle>
            <VExpansionPanelText>
              <VRow>
                <VCol v-for="ch in region.channels" :key="ch.url" cols="12" sm="6">
                  <VCard
                    :href="ch.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="channel-card pa-4 h-100"
                    variant="flat"
                    hover
                  >
                    <div class="d-flex align-center justify-space-between ga-2 mb-1">
                      <span class="channel-kind">{{ kindLabel(ch.kind) }}</span>
                      <VChip :color="riskMeta(ch.risk).color" size="x-small" variant="flat" label>
                        <VIcon start size="13">{{ riskMeta(ch.risk).icon }}</VIcon>
                        {{ riskMeta(ch.risk).short }}
                      </VChip>
                    </div>
                    <h4 class="channel-name">
                      {{ ch.name }}
                      <VIcon size="14" class="channel-ext">mdi-open-in-new</VIcon>
                    </h4>
                    <div class="channel-chips">
                      <VChip size="x-small" variant="tonal">{{ ch.region }}</VChip>
                      <VChip size="x-small" variant="tonal" color="primary">
                        {{ audienceLabel(ch.audience) }}
                      </VChip>
                    </div>
                    <p class="channel-note">{{ ch.note }}</p>
                  </VCard>
                </VCol>
              </VRow>
            </VExpansionPanelText>
          </VExpansionPanel>
        </VExpansionPanels>
      </div>

      <VAlert type="info" variant="tonal" density="comfortable" icon="mdi-message-alert-outline">
        <ProseText class="mb-0" :label="`${messagingNote.title}.`" :text="messagingNote.body" />
      </VAlert>

      <p class="text-caption text-medium-emphasis mt-4 mb-0">
        Canales verificados el {{ communitiesReviewedLabel }}. Los portales grandes (InfoCasas,
        Mercado Libre) están arriba, en el Paso 2. Si un grupo cambió de nombre o cerró, usá las
        búsquedas en vivo para encontrar el vigente.
      </p>
    </section>

    <section
      id="presupuesto"
      class="anchor-section cu-gap-below"
      aria-labelledby="presupuesto-title"
    >
      <p class="step-kicker">Paso 3</p>
      <h2 id="presupuesto-title" class="section-heading cu-section-title mb-2">
        Calculá el costo real, no solo el aviso
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-5">
        Estas cifras son referencias del modelo de costo de vida del sitio, no cotizaciones. El
        precio cambia por estado, barrio, muebles y fecha. Compará al menos cinco avisos similares
        antes de decidir si uno está barato o sospechosamente barato.
      </p>

      <VCard variant="flat" class="cost-card pa-2 pa-sm-5 mb-4">
        <div class="table-scroll">
          <VTable density="comfortable" class="cu-mobile-cards">
            <thead>
              <tr>
                <th>Vivienda en Montevideo</th>
                <th v-for="zone in zoneCols" :key="zone.id" class="text-right">
                  {{ zone.label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in zoneRows" :key="row.key">
                <td class="font-weight-medium" data-label="">{{ row.label }}</td>
                <td
                  v-for="zone in zoneCols"
                  :key="zone.id"
                  class="text-right"
                  :data-label="zone.label"
                >
                  {{ formatUYU(row[zone.id]) }}
                </td>
              </tr>
            </tbody>
          </VTable>
        </div>
      </VCard>

      <div class="budget-formula">
        <div><span>1</span><strong>Alquiler publicado</strong></div>
        <VIcon>mdi-plus</VIcon>
        <div><span>2</span><strong>Gastos comunes</strong></div>
        <VIcon>mdi-plus</VIcon>
        <div><span>3</span><strong>Servicios y transporte</strong></div>
        <VIcon>mdi-equal</VIcon>
        <div class="budget-total"><span>4</span><strong>Costo mensual real</strong></div>
      </div>

      <VAlert type="warning" variant="tonal" density="comfortable" class="mt-5">
        El 30% del ingreso para alquiler es una referencia de presupuesto,
        <strong>no una ley</strong>. Si el costo de vivienda te deja sin margen para comida,
        transporte e imprevistos, probá compartir, ampliar zonas o bajar de tipo de vivienda antes
        de firmar.
      </VAlert>

      <div class="d-flex flex-wrap ga-2 cu-actions">
        <VBtn
          :to="localePath('/herramientas/costo-de-vida')"
          class="mt-4"
          color="primary"
          variant="outlined"
          prepend-icon="mdi-calculator-variant-outline"
        >
          Probar mi sueldo en la calculadora
        </VBtn>
        <VBtn
          :to="localePath('/declaracion-de-irpf-uruguay#credito-alquiler')"
          class="mt-4"
          color="primary"
          variant="text"
          prepend-icon="mdi-cash-refund"
        >
          Descontá el 8 % del alquiler de tu IRPF
        </VBtn>
      </div>
    </section>

    <section id="garantias" class="anchor-section cu-gap-below" aria-labelledby="garantias-title">
      <p class="step-kicker">Paso 4</p>
      <h2 id="garantias-title" class="section-heading cu-section-title mb-2">
        Conseguí la garantía antes de enamorarte de un aviso
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-5">
        Preguntá qué garantías acepta el propietario y tramitá una preevaluación. No todas sirven
        para todos los perfiles ni todas las viviendas. Los datos siguientes vienen de cada
        proveedor o de la norma; cotizá tu caso antes de comprometerte.
      </p>

      <VExpansionPanels variant="accordion" class="guarantee-panels">
        <VExpansionPanel v-for="guarantee in guarantees" :key="guarantee.id">
          <VExpansionPanelTitle>
            <div>
              <strong>{{ guarantee.name }}</strong>
              <div class="text-caption text-medium-emphasis mt-1">{{ guarantee.summary }}</div>
            </div>
          </VExpansionPanelTitle>
          <VExpansionPanelText>
            <dl class="guarantee-grid">
              <div>
                <dt>Qué te piden</dt>
                <dd>{{ guarantee.requirements }}</dd>
              </div>
              <div>
                <dt>Costo</dt>
                <dd>{{ guarantee.cost }}</dd>
              </div>
              <div>
                <dt>Tiempo</dt>
                <dd>{{ guarantee.timing }}</dd>
              </div>
              <div>
                <dt>La contracara</dt>
                <dd>{{ guarantee.tradeoff }}</dd>
              </div>
            </dl>
            <VBtn
              :href="guarantee.officialUrl"
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              variant="text"
              color="primary"
              append-icon="mdi-open-in-new"
            >
              Condiciones oficiales
            </VBtn>
          </VExpansionPanelText>
        </VExpansionPanel>
      </VExpansionPanels>
    </section>

    <section class="cu-gap-below" aria-labelledby="entrada-title">
      <p class="step-kicker">Paso 5</p>
      <h2 id="entrada-title" class="section-heading cu-section-title mb-2">
        Separá la plata de entrada
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-5">
        No existe un único “costo de entrada”. Pedí un desglose por escrito antes de visitar para no
        descubrirlo al firmar.
      </p>
      <div class="entry-grid">
        <VCard variant="flat" class="entry-card pa-5">
          <VIcon color="primary" class="mb-3">mdi-calendar-month-outline</VIcon>
          <h3>Primer alquiler</h3>
          <p>Confirmá si se paga adelantado, la fecha de vencimiento y cómo te entregan recibo.</p>
        </VCard>
        <VCard variant="flat" class="entry-card pa-5">
          <VIcon color="primary" class="mb-3">mdi-shield-key-outline</VIcon>
          <h3>Garantía</h3>
          <p>
            Puede ser 3% mensual, prima de seguro o hasta 5 meses en depósito BHU, según la opción.
          </p>
        </VCard>
        <VCard variant="flat" class="entry-card pa-5">
          <VIcon color="primary" class="mb-3">mdi-office-building-outline</VIcon>
          <h3>Comisión</h3>
          <p>
            Suele ser un mes de alquiler más IVA, en un único pago al firmar. Se calcula sobre el
            alquiler, <strong>no</strong> sobre los gastos comunes. Pedila con IVA y factura.
          </p>
        </VCard>
        <VCard variant="flat" class="entry-card pa-5">
          <VIcon color="primary" class="mb-3">mdi-truck-cargo-container</VIcon>
          <h3>Mudanza y equipamiento</h3>
          <p>
            Sumá flete, cambio de titularidad, cerradura, cortinas, calefón y lo que realmente
            falte.
          </p>
        </VCard>
      </div>
      <VAlert type="info" variant="tonal" density="comfortable" class="mt-5">
        <strong>Si ya elegiste la vivienda y estás por firmar:</strong> revisá
        <NuxtLink :to="localePath('/primer-alquiler-uruguay')">
          primer alquiler: gastos y trámites
        </NuxtLink>
        para armar tu presupuesto, resolver la garantía CGN y los servicios de UTE y OSE, y saber
        qué preguntar por tributos y saneamiento aunque la casa no tenga gastos comunes.
      </VAlert>
    </section>

    <section id="visita" class="anchor-section cu-gap-below" aria-labelledby="visita-title">
      <p class="step-kicker">Paso 6</p>
      <h2 id="visita-title" class="section-heading cu-section-title mb-2">
        Visitá como si fueras a discutir el depósito
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-5">
        Todo defecto que no quede documentado puede terminar atribuido a vos. Sacá fotos y video con
        fecha, pero hacé que el inventario escrito también lo refleje. La
        <NuxtLink :to="localePath('/contrato-de-alquiler-uruguay')">
          lista para marcar en el celular</NuxtLink
        >
        sigue hasta la firma, con lo que dice la ley de cada cláusula.
      </p>
      <ul class="check-list cu-list-reset">
        <li v-for="item in visitChecklist" :key="item">
          <VIcon color="success" size="20">mdi-check-circle-outline</VIcon>
          <span>{{ item }}</span>
        </li>
      </ul>
    </section>

    <section class="cu-gap-below" aria-labelledby="contrato-title">
      <p class="step-kicker">Paso 7</p>
      <h2 id="contrato-title" class="section-heading cu-section-title mb-4">
        No firmes hasta poder explicar cada cláusula
      </h2>
      <VRow class="mt-3">
        <VCol cols="12" md="7">
          <ul class="check-list compact cu-list-reset">
            <li v-for="item in contractChecklist" :key="item">
              <VIcon color="primary" size="20">mdi-file-check-outline</VIcon>
              <span>{{ item }}</span>
            </li>
          </ul>
        </VCol>
        <VCol cols="12" md="5">
          <VCard variant="flat" class="rights-card pa-5 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-3">
              Tres datos que suelen evitar peleas
            </h3>
            <ul>
              <li>
                La humedad estructural corresponde al arrendador, según Defensa del Consumidor.
              </li>
              <li>
                Si el inventario lo hizo el SGA, podés pedir cambios por tu cuenta dentro de los 5
                días hábiles de firmado el contrato; después hace falta que estén de acuerdo los
                dos.
              </li>
              <li>
                Los gastos comunes deben separar conceptos exclusivos del propietario de los del
                inquilino.
              </li>
            </ul>
            <p class="text-caption text-medium-emphasis mt-4 mb-0">
              El régimen legal y el contrato importan. Ante una intimación o desalojo, buscá
              asesoramiento jurídico; no lo resuelvas con consejos de redes.
            </p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <section id="estafas" class="anchor-section cu-gap-below" aria-labelledby="estafas-title">
      <p class="step-kicker error-kicker">Antes de pagar</p>
      <h2 id="estafas-title" class="section-heading cu-section-title mb-2">
        Señales para frenar y verificar
      </h2>
      <div class="red-flags mt-4">
        <div v-for="flag in redFlags" :key="flag">
          <VIcon color="error" size="20">mdi-close-octagon-outline</VIcon>
          <span>{{ flag }}</span>
        </div>
      </div>
      <VAlert type="error" variant="tonal" density="comfortable" class="mt-5">
        <strong>Regla práctica:</strong> no transfieras por apuro. Verificá quién alquila, que el
        inmueble existe y que esa persona puede disponer de él; usá un pago trazable y exigí recibo.
        Si sospechás una estafa, guardá aviso, chat, perfil y comprobantes antes de denunciar.
      </VAlert>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <section class="cu-gap-below" aria-labelledby="faq-title">
      <h2 id="faq-title" class="section-heading cu-section-title mb-2">
        Preguntas frecuentes al alquilar
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-5">
        Lo que más se pregunta sobre alquilar en Uruguay, ordenado por tema y con la fuente oficial
        de cada respuesta. Nacido de las dudas reales en foros como r/uruguay y r/montevideo.
      </p>
      <div v-for="group in faqGroups" :key="group.category.id" class="faq-group mb-5">
        <h3 class="faq-cat-title mb-2">
          <VIcon :icon="group.category.icon" size="20" color="primary" start />
          {{ group.category.title }}
        </h3>
        <VExpansionPanels variant="accordion" class="faq-panels">
          <VExpansionPanel v-for="faq in group.entries" :key="faq.q">
            <VExpansionPanelTitle>{{ faq.q }}</VExpansionPanelTitle>
            <VExpansionPanelText>
              <ProseText class="mb-0" :text="faq.a" />
              <a
                v-if="faq.sourceUrl"
                :href="faq.sourceUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="faq-source"
              >
                Fuente oficial
                <VIcon size="13" icon="mdi-open-in-new" />
              </a>
            </VExpansionPanelText>
          </VExpansionPanel>
        </VExpansionPanels>
      </div>
    </section>

    <VCard variant="flat" class="sources-card pa-5 pa-sm-6 mb-6">
      <h2 class="cu-block-title mb-2">
        <VIcon start color="primary">mdi-bookshelf</VIcon>
        Fuentes y criterio de esta guía
      </h2>
      <p class="text-body-2 text-medium-emphasis mb-4">
        Priorizamos normas y organismos públicos para derechos y emergencias; condiciones oficiales
        de cada proveedor para garantías; y Reddit solo para detectar preguntas reales, nunca para
        convertir una anécdota en una regla. Enlaces verificados el {{ lastReviewedLabel }}.
      </p>
      <ul class="sources-list cu-list-reset">
        <li v-for="source in sources" :key="source.url">
          <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a>
          <span>{{ source.detail }}</span>
        </li>
      </ul>
    </VCard>

    <VAlert type="info" variant="tonal" density="comfortable" icon="mdi-scale-balance">
      Esta guía orienta y enlaza fuentes; no sustituye asesoramiento jurídico ni una evaluación de
      emergencia. Las condiciones comerciales, topes y teléfonos pueden cambiar: confirmalos en el
      enlace oficial antes de actuar.
    </VAlert>
  </VContainer>
</template>

<script setup lang="ts">
import RentalJourney from '~/components/rentals/RentalJourney.vue'
import { COST_MODEL } from '~/utils/costOfLiving'
import { formatUYU } from '~/utils/format'
import { redditSubmit, type SendAction } from '~/utils/messageChannels'
import {
  CONTRACT_CHECKLIST,
  GUARANTEE_OPTIONS,
  RENTAL_PORTALS,
  RENT_GUIDE_LAST_REVIEWED,
  RENT_GUIDE_SOURCES,
  RENT_RED_FLAGS,
  URGENT_HOUSING_RESOURCES,
  VISIT_CHECKLIST,
  buildRentalSearchPost,
} from '~/utils/rentGuide'
import { RENT_FAQ, rentFaqByCategory } from '~/utils/rentFaq'
import {
  AUDIENCE_LABEL,
  CHANNEL_GROUPS,
  KIND_LABEL,
  RENT_COMMUNITIES_LAST_REVIEWED,
  RENT_COMMUNITIES_MESSAGING_NOTE,
  RISK_META,
  channelsByGroup,
  facebookGroupsByRegion,
  type ChannelAudience,
  type ChannelKind,
  type ChannelRisk,
} from '~/utils/rentCommunities'

const localePath = useLocalePath()
const faqGroups = rentFaqByCategory()
const portals = RENTAL_PORTALS
const guarantees = GUARANTEE_OPTIONS
const urgentResources = URGENT_HOUSING_RESOURCES
const visitChecklist = VISIT_CHECKLIST
const contractChecklist = CONTRACT_CHECKLIST
const redFlags = RENT_RED_FLAGS
const sources = RENT_GUIDE_SOURCES

const riskLevels: ChannelRisk[] = ['bajo', 'medio', 'alto']
const cardGroups = CHANNEL_GROUPS.filter(g => g.id !== 'facebook').map(meta => ({
  meta,
  channels: channelsByGroup(meta.id),
}))
const fbByRegion = facebookGroupsByRegion()
const messagingNote = RENT_COMMUNITIES_MESSAGING_NOTE
const riskMeta = (r: ChannelRisk) => RISK_META[r]
const audienceLabel = (a: ChannelAudience) => AUDIENCE_LABEL[a]
const kindLabel = (k: ChannelKind) => KIND_LABEL[k]

const searchForm = reactive({
  budget: 0,
  zones: '',
  accommodation: 'Habitación o pensión',
  moveDate: '',
  guarantee: '',
  household: '1 persona',
})
const accommodationOptions = [
  'Habitación o pensión',
  'Apartamento compartido',
  'Monoambiente',
  'Apartamento o casa',
  'Cualquiera de las anteriores',
]
const generatedPost = computed(() => buildRentalSearchPost(searchForm))
const copyStatus = ref('')

// Where a "busco alquiler" post can be published, safest-first. Reddit's submit page pre-fills the
// post; WhatsApp/Telegram forward the text; Facebook groups can't be pre-filled, so those are the
// curated accordion below (copy-then-paste).
const postSendActions = computed<SendAction[]>(() => [
  {
    channel: 'link',
    label: 'Publicar en r/uruguay (Reddit)',
    openUrl: redditSubmit('uruguay', 'Busco alquiler en Uruguay', generatedPost.value),
    icon: 'mdi-reddit',
    color: '#FF4500',
    copyFirst: true,
    note: 'El canal más seguro. Se abre el editor de Reddit con el título; pegá el aviso en el cuerpo (te lo copiamos).',
  },
  {
    channel: 'link',
    label: 'Publicar en r/monte_video',
    openUrl: redditSubmit('monte_video', 'Busco alquiler en Uruguay', generatedPost.value),
    icon: 'mdi-reddit',
    color: '#FF4500',
    copyFirst: true,
    note: 'Montevideo. Pegá el aviso en el cuerpo del post.',
  },
  {
    channel: 'whatsapp',
    label: 'Enviar por WhatsApp',
    icon: 'mdi-whatsapp',
    color: '#25D366',
    note: 'Reenvialo a tus contactos o a un grupo del que ya seas parte.',
  },
  { channel: 'telegram', label: 'Enviar por Telegram', icon: '$telegram', color: '#229ED9' },
])

async function copyPost() {
  try {
    await navigator.clipboard.writeText(generatedPost.value)
    copyStatus.value = 'Aviso copiado.'
  } catch {
    copyStatus.value = 'No se pudo copiar automáticamente: seleccioná el texto de la vista previa.'
  }
}

const zoneCols = [
  { id: 'economico' as const, label: 'Zona económica' },
  { id: 'intermedio' as const, label: 'Zona media' },
  { id: 'costa' as const, label: 'Costa / premium' },
]
const dwellings = [
  { key: 'monoambiente', label: 'Monoambiente' },
  { key: '1_dormitorio', label: '1 dormitorio' },
  { key: '2_dormitorios', label: '2 dormitorios' },
] as const
const zoneRows = dwellings.map(dwelling => {
  const base = COST_MODEL.rentMontevideo[dwelling.key]
  return {
    key: dwelling.key,
    label: dwelling.label,
    economico: Math.round((base * COST_MODEL.zoneMultiplier.economico) / 500) * 500,
    intermedio: base,
    costa: Math.round((base * COST_MODEL.zoneMultiplier.costa) / 500) * 500,
  }
})

function formatReviewedDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
const lastReviewedLabel = formatReviewedDate(RENT_GUIDE_LAST_REVIEWED)
const communitiesReviewedLabel = formatReviewedDate(RENT_COMMUNITIES_LAST_REVIEWED)

const canonicalUrl = 'https://cambio-uruguay.com/alquilar-en-uruguay'
const title = 'Cómo alquilar en Uruguay: garantía y costos'
const description =
  'La garantía puede ser 3 % mensual, una prima de seguro o hasta 5 meses de depósito en el BHU, y el 8 % del alquiler se descuenta del IRPF.'

defineOgImageComponent('Cambio', {
  title: 'La guía para alquilar en Uruguay',
  subtitle: 'Ruta urgente, búsqueda, garantías, contrato y estafas',
  tag: 'VIVIENDA',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'alquilar en uruguay, necesito techo urgente uruguay, pensiones montevideo, habitación alquiler, garantía alquiler uruguay, ANDA garantía, CGN alquiler, depósito BHU, alquiler sin garantía, contrato alquiler uruguay, estafas alquiler',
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
              { '@type': 'ListItem', position: 2, name: 'Alquilar en Uruguay', item: canonicalUrl },
            ],
          },
          {
            '@type': 'Article',
            headline: title,
            description,
            dateModified: RENT_GUIDE_LAST_REVIEWED,
            mainEntityOfPage: canonicalUrl,
          },
          {
            '@type': 'FAQPage',
            mainEntity: RENT_FAQ.map(faq => ({
              '@type': 'Question',
              name: faq.q,
              acceptedAnswer: { '@type': 'Answer', text: faq.a },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.hero {
  max-width: 900px;
}
/*
 * NOT `--v-theme-primary`. That token is #1976d2, which measures 4.29:1 on the paper canvas and
 * 4.18:1 on the midnight one -- both under AA for 12px text, and axe counts ten of these on this
 * page alone. The two DESIGN.md blues that clear it are ink-blue on light and link-sky on dark.
 */
.eyebrow,
.step-kicker {
  color: #1565c0;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.09em;
  margin-bottom: 5px;
  text-transform: uppercase;
}
.v-theme--dark .eyebrow,
.v-theme--dark .step-kicker {
  color: #64b5f6;
}
.error-kicker {
  color: var(--cu-error-ink);
}
.hero-copy {
  font-size: var(--cu-font-lead) !important;
  line-height: 1.7;
  max-width: 820px;
}

.anchor-section {
  scroll-margin-top: 90px;
}
.resource-card,
.portal-card,
.post-builder,
.cost-card,
.entry-card,
.rights-card,
.sources-card {
  border: 1px solid rgba(var(--v-border-color), 0.15);
  border-radius: 16px;
}
.resource-contact {
  color: var(--cu-error-ink);
  font-size: 1rem;
  font-weight: 800;
  text-wrap: balance;
}
.route-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(3, 1fr);
}
.route-step {
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding: 4px 16px;
}
.route-step span {
  color: var(--cu-primary-ink);
  display: block;
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
}
.route-step strong {
  display: block;
  margin: 3px 0;
}
.route-step p {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
  line-height: 1.5;
  margin: 0;
}
.portal-card {
  color: inherit;
  text-decoration: none;
}
.portal-caution {
  color: var(--cu-error-ink);
  font-size: var(--cu-font-meta);
  line-height: 1.45;
}
.table-scroll {
  overflow-x: auto;
}
.table-scroll th,
.table-scroll td {
  white-space: nowrap;
}
.budget-formula {
  align-items: stretch;
  display: flex;
  gap: 10px;
  justify-content: center;
}
.budget-formula > div {
  background: rgba(var(--v-theme-primary), 0.06);
  border-radius: 12px;
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 14px;
}
.budget-formula span {
  color: var(--cu-primary-ink);
  font-size: 0.75rem;
  font-weight: 800;
}
.budget-formula .budget-total {
  background: rgba(var(--v-theme-success), 0.11);
}
.budget-formula > .v-icon {
  align-self: center;
  flex: 0 0 auto;
}
.guarantee-panels,
.faq-panels {
  border: 1px solid rgba(var(--v-border-color), 0.15);
  border-radius: 16px;
  overflow: hidden;
}
.faq-cat-title {
  font-size: 1rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  display: flex;
  align-items: center;
}
.faq-source {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 10px;
  font-size: var(--cu-font-meta);
  font-weight: 700;
  color: var(--cu-primary-ink);
  text-decoration: none;
}
.v-theme--light .faq-source {
  color: #0d47a1;
}
.faq-source:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.guarantee-grid {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(2, 1fr);
}
.guarantee-grid dt {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.guarantee-grid dd {
  font-size: var(--cu-font-list);
  line-height: 1.55;
  margin: 4px 0 0;
}
.entry-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(4, 1fr);
}
.entry-card h3 {
  font-size: 0.95rem;
  margin-bottom: 7px;
}
.entry-card p {
  color: rgba(var(--v-theme-on-surface), 0.7);
  font-size: 0.8rem;
  line-height: 1.5;
  margin: 0;
}
.check-list {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(2, 1fr);
}
.check-list.compact {
  grid-template-columns: 1fr;
}
.check-list li {
  align-items: flex-start;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
  display: flex;
  font-size: var(--cu-font-list);
  gap: 10px;
  line-height: 1.55;
  padding: 10px 0;
}
.check-list .v-icon {
  flex: 0 0 auto;
  margin-top: 1px;
}
.rights-card ul {
  margin: 0;
  padding-left: 18px;
}
.rights-card li {
  font-size: 0.875rem;
  line-height: 1.55;
  margin-bottom: 8px;
}
.red-flags {
  background: rgba(var(--v-theme-error), 0.055);
  border: 1px solid rgba(var(--v-theme-error), 0.2);
  border-radius: 16px;
  display: grid;
  gap: 4px;
  padding: 16px;
}
.red-flags > div {
  align-items: flex-start;
  display: flex;
  font-size: var(--cu-font-list);
  gap: 10px;
  line-height: 1.5;
  padding: 7px;
}
.red-flags .v-icon {
  flex: 0 0 auto;
  margin-top: 1px;
}
.sources-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sources-list li {
  display: flex;
  flex-direction: column;
  font-size: 0.875rem;
  line-height: 1.45;
}
.sources-list a {
  font-weight: 700;
}
.sources-list span {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.inline-link {
  color: var(--cu-primary-ink);
  font-weight: 700;
  text-decoration: var(--cu-link-line);
}
.v-theme--light .inline-link {
  color: #0d47a1;
}
.inline-link.on-error {
  color: inherit;
  font-weight: 600;
  text-decoration: var(--cu-link-line);
}
.risk-legend {
  align-items: center;
  background: rgba(var(--v-theme-on-surface), 0.03);
  border: 1px solid rgba(var(--v-border-color), 0.15);
  border-radius: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  padding: 12px 16px;
}
.risk-legend-title {
  flex-basis: 100%;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.risk-legend-item {
  align-items: center;
  display: flex;
  gap: 8px;
}
.risk-legend-item > span:not(.v-chip) {
  color: rgba(var(--v-theme-on-surface), 0.72);
  font-size: var(--cu-font-meta);
  line-height: 1.4;
}
.channel-block-title {
  align-items: center;
  display: flex;
  font-size: var(--cu-font-lead);
  font-weight: 800;
  letter-spacing: -0.01em;
  margin-bottom: 4px;
}
.channel-block-intro {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
  line-height: 1.55;
  margin-bottom: 14px;
  max-width: 760px;
}
.channel-card {
  border: 1px solid rgba(var(--v-border-color), 0.15);
  border-radius: 12px;
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s ease;
}
.channel-card:hover {
  border-color: rgba(var(--v-theme-primary), 0.5);
}
.channel-kind {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-label);
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
.channel-name {
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.3;
  margin-bottom: 8px;
}
.channel-ext {
  color: rgba(var(--v-theme-on-surface), 0.4);
  vertical-align: baseline;
}
.channel-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.channel-note {
  color: rgba(var(--v-theme-on-surface), 0.72);
  font-size: var(--cu-font-meta);
  line-height: 1.5;
  margin: 0;
}
.region-panels {
  border: 1px solid rgba(var(--v-border-color), 0.15);
  border-radius: 16px;
  overflow: hidden;
}
@media (max-width: 900px) {
  .entry-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .budget-formula {
    display: grid;
    grid-template-columns: 1fr;
  }
  .budget-formula > .v-icon {
    transform: rotate(90deg);
  }
}
@media (max-width: 600px) {
  .route-grid,
  .guarantee-grid,
  .entry-grid,
  .check-list {
    grid-template-columns: 1fr;
  }
  .hero .v-btn {
    flex: 1 1 100%;
  }
}
</style>
