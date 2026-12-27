<template>
  <ToolShell
    slug="costo-de-vida"
    :faq="faq"
    :seo-title="seoTitle"
    :seo-description="seoDescription"
  >
    <VCard variant="elevated" class="pa-4 pa-sm-6">
      <!-- ── Situación ── -->
      <div class="cv-section-title">Tu situación</div>
      <VRow class="mb-5">
        <VCol cols="12">
          <label class="cv-label">Convivencia</label>
          <VBtnToggle
            v-model="situation"
            mandatory
            color="primary"
            class="cu-btn-grid mt-1"
            style="--cu-btn-grid-max: none"
          >
            <VBtn value="solo">Solo/a</VBtn>
            <VBtn value="compartido">Compartido</VBtn>
            <VBtn value="pareja">En pareja</VBtn>
            <VBtn value="familia">Familia</VBtn>
          </VBtnToggle>
        </VCol>
        <VCol cols="12" sm="6">
          <label class="cv-label">Ciudad</label>
          <VBtnToggle v-model="city" mandatory color="primary" class="cu-btn-grid mt-1">
            <VBtn value="montevideo">Montevideo</VBtn>
            <VBtn value="interior">Interior</VBtn>
          </VBtnToggle>
        </VCol>
        <VCol cols="12" sm="6">
          <label class="cv-label">Vivienda</label>
          <VBtnToggle v-model="housing" mandatory color="primary" class="cu-btn-grid mt-1">
            <VBtn value="alquila">Alquilo</VBtn>
            <VBtn value="propia">Propia</VBtn>
          </VBtnToggle>
        </VCol>
      </VRow>
      <VRow>
        <VCol v-if="city === 'montevideo' && housing === 'alquila'" cols="12" md="8">
          <VSelect
            v-model="zone"
            :items="zoneItems"
            label="Zona de Montevideo"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
        <VCol v-if="situation === 'familia'" cols="12" md="4">
          <VTextField
            v-model.number="children"
            type="number"
            min="0"
            max="8"
            label="Hijos a cargo"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
      </VRow>

      <!-- ── Qué significa la región elegida (antes el "Interior" no mostraba nada) ── -->
      <CollapsibleSection
        :title="`Qué cambia si elegís ${cityLabels[city]}`"
        icon="mdi-map-marker-radius-outline"
        class="mt-4"
      >
        <BulletList class="cv-region-list mb-0">
          <li v-for="(n, i) in regionNotes" :key="i">{{ n }}</li>
        </BulletList>
      </CollapsibleSection>

      <!-- La excepción Maldonado / Punta del Este, con los datos del INE -->
      <VAlert
        v-if="city === 'interior'"
        type="warning"
        variant="tonal"
        density="comfortable"
        class="mt-3 cv-reality"
        icon="mdi-beach"
      >
        <div class="text-subtitle-2 font-weight-bold mb-1">{{ maldonado.title }}</div>
        <ProseText
          v-for="(p, i) in maldonado.paragraphs"
          :key="i"
          class="text-body-2 mb-1"
          :text="p"
        />
        <a :href="maldonado.sourceUrl" target="_blank" rel="noopener nofollow" class="text-caption">
          Decreto-Ley 14.219, art. 28 (texto vigente en IMPO)
        </a>
      </VAlert>

      <!-- Alquiler promedio por departamento: de los precios que hacen al costo
           de vivir, el que el INE sí abre departamento por departamento. -->
      <VExpansionPanels v-if="city === 'interior'" variant="accordion" class="mt-3">
        <VExpansionPanel>
          <VExpansionPanelTitle>
            <VIcon start size="18">mdi-table</VIcon>
            Alquiler promedio por departamento (INE, {{ rentPeriod }})
          </VExpansionPanelTitle>
          <VExpansionPanelText>
            <VTable class="cv-dep-table cu-mobile-cards" density="compact">
              <thead>
                <tr>
                  <th>Departamento</th>
                  <th class="text-right">Contratos vigentes</th>
                  <th class="text-right">Contratos nuevos</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="d in departmentRents"
                  :key="d.departamento"
                  :class="{ 'cv-dep-mvd': d.departamento === 'Montevideo' }"
                >
                  <td data-label="">{{ d.departamento }}</td>
                  <td data-label="Vigentes" class="text-right">{{ formatUYU(d.vigentes, 0) }}</td>
                  <td data-label="Nuevos" class="text-right">{{ formatUYU(d.nuevos, 0) }}</td>
                </tr>
                <tr class="cv-dep-total">
                  <td data-label="Total">Total país</td>
                  <td data-label="Vigentes" class="text-right">
                    {{ formatUYU(rentCountry.vigentes, 0) }}
                  </td>
                  <td data-label="Nuevos" class="text-right">
                    {{ formatUYU(rentCountry.nuevos, 0) }}
                  </td>
                </tr>
              </tbody>
            </VTable>
            <p class="text-caption text-grey-lighten-1 mt-3 mb-2">
              Maldonado, las {{ maldonadoLocalities.length }} filas que el INE publica por localidad
              (contratos vigentes; están todas, no es una selección):
              <span v-for="(l, i) in maldonadoLocalities" :key="l.localidad">
                <template v-if="i">·</template>
                {{ l.localidad }} {{ formatUYU(l.vigentes, 0) }}
              </span>
            </p>
            <ProseText class="text-caption text-grey-lighten-1 mb-0">
              <p>
                INE, Indicadores de Actividad Inmobiliaria, {{ rentPeriod }}: media recortada al 95%
                sobre {{ rentCountry.contratosVigentes.toLocaleString('es-UY') }} contratos
                vigentes, armada con {{ rentCountry.fuentes }}, que cubren
                {{ Math.round(rentCountry.coberturaMercado * 100) }}% del mercado.
              </p>
              <p>
                El INE advierte que "{{ rentCountry.advertenciaDesfasaje }}", sin decir para qué
                lado: de hecho los contratos nuevos del mes quedaron apenas por encima de los
                vigentes ({{ formatUYU(rentCountry.nuevos, 0) }} contra
                {{ formatUYU(rentCountry.vigentes, 0) }} en el total país).
              </p>
              <p>
                Los alquileres de la calculadora no son comparables con este promedio: son precios
                pedidos en portales para una tipología concreta (monoambiente, 1 o 2 dormitorios),
                no contratos firmados con garantía promediados sobre todo el parque de viviendas.
              </p>
            </ProseText>
          </VExpansionPanelText>
        </VExpansionPanel>
      </VExpansionPanels>

      <!-- ── Estilo de vida ── -->
      <div class="cv-section-title mt-5">Tu estilo de vida</div>
      <VRow>
        <VCol cols="12">
          <VSelect
            v-model="transport"
            :items="transportItems"
            label="Transporte"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
        <VCol cols="12" sm="7">
          <label class="cv-label">Estilo de gasto</label>
          <VBtnToggle
            v-model="lifestyle"
            mandatory
            color="primary"
            class="cu-btn-grid mt-1"
            style="--cu-btn-grid-min: 6rem"
          >
            <VBtn value="austero">Austero</VBtn>
            <VBtn value="moderado">Moderado</VBtn>
            <VBtn value="comodo">Cómodo</VBtn>
          </VBtnToggle>
        </VCol>
        <VCol cols="12" sm="5">
          <label class="cv-label">Salud</label>
          <VBtnToggle
            v-model="health"
            mandatory
            color="primary"
            class="cu-btn-grid mt-1"
            style="--cu-btn-grid-min: 6rem"
          >
            <VBtn value="fonasa">FONASA</VBtn>
            <VBtn value="particular">Particular</VBtn>
          </VBtnToggle>
        </VCol>
      </VRow>

      <!-- ── Ingreso ── -->
      <div class="cv-section-title mt-5">Tu ingreso</div>
      <VRow>
        <VCol cols="12" sm="4" md="3">
          <label class="cv-label">Moneda</label>
          <VBtnToggle
            v-model="currency"
            mandatory
            color="primary"
            class="cu-btn-grid mt-1"
            style="--cu-btn-grid-min: 5rem"
          >
            <VBtn value="UYU">Pesos</VBtn>
            <VBtn value="USD">Dólares</VBtn>
          </VBtnToggle>
        </VCol>
        <VCol cols="12" sm="8" md="9">
          <label id="cv-income-label" class="cv-label" for="cv-income">
            Ingreso mensual líquido del hogar
            <span class="text-grey-lighten-1">(en la mano, sumando a los dos si son pareja)</span>
          </label>
          <VTextField
            id="cv-income"
            v-model.number="income"
            type="number"
            min="0"
            :step="currency === 'USD' ? 50 : 1000"
            :prefix="currency === 'USD' ? 'US$' : '$'"
            variant="outlined"
            density="comfortable"
            hide-details
            class="mt-1"
          />
          <div class="d-flex flex-wrap align-center ga-2 mt-2">
            <VChip
              v-for="q in quickIncomes"
              :key="q.label"
              size="small"
              variant="tonal"
              @click="income = q.value"
            >
              {{ q.label }}
            </VChip>
            <span
              v-if="currency === 'USD' && usdRate"
              class="text-caption text-grey-lighten-1 ml-1"
            >
              ≈ {{ formatUYU(incomeUYU) }} · dólar a {{ formatUYU(usdRate) }}
            </span>
          </div>
        </VCol>
      </VRow>

      <VDivider class="my-6" />

      <!-- Verdict -->
      <div class="cv-verdict pa-4 mb-4" :class="`cv-${result.verdict}`">
        <div class="d-flex align-center ga-3 mb-1">
          <span class="cv-emoji">{{ meta.emoji }}</span>
          <div>
            <div class="text-caption text-uppercase cv-verdict-eyebrow">Veredicto</div>
            <div class="text-h6 font-weight-bold">{{ meta.label }}</div>
          </div>
        </div>
        <p class="text-body-2 mb-0 cv-verdict-msg">{{ meta.message }}</p>
      </div>

      <!-- Savings highlight -->
      <div
        class="cv-savings pa-4 mb-5"
        :class="result.deficit > 0 ? 'cv-savings-bad' : 'cv-savings-good'"
      >
        <template v-if="result.deficit > 0">
          <div class="cv-savings-eyebrow">Ahorro posible</div>
          <div class="cv-savings-amount cv-savings-neg">−{{ formatUYU(result.deficit) }}/mes</div>
          <p class="text-body-2 mb-0">
            Con este escenario no llegás a fin de mes: primero hay que cerrar ese bache antes de
            pensar en ahorrar. Probá bajar el alquiler, el transporte o el estilo de gasto.
          </p>
        </template>
        <template v-else>
          <div class="cv-savings-eyebrow">Podés ahorrar por mes</div>
          <div class="d-flex align-end flex-wrap ga-3">
            <div class="cv-savings-amount">{{ formatUYU(result.savingsMax) }}</div>
            <div v-if="usdRate && result.savingsMax > 0" class="cv-savings-usd">
              ≈ US$ {{ toUsd(result.savingsMax) }}
            </div>
          </div>
          <p class="text-body-2 mb-0">
            Eso es lo máximo si no gastás nada en gustos. Un objetivo sano y sostenible es apartar
            <strong>{{ formatUYU(result.savingsSuggested) }}/mes</strong> (~{{
              formatUYU(result.savingsMax * 12)
            }}/año como techo) apenas cobrás, y usar el resto para vivir.
          </p>
        </template>
      </div>

      <!-- Distribution bar -->
      <div class="mb-2 d-flex justify-space-between align-center">
        <span class="text-subtitle-2 font-weight-bold">Cómo se reparte tu ingreso</span>
        <span class="text-caption text-grey-lighten-1">
          Ingreso: <strong>{{ formatUYU(result.income) }}</strong>
          <template v-if="usdRate"> · US$ {{ toUsd(result.income) }}</template>
        </span>
      </div>
      <div class="cv-dist mb-1">
        <div class="cv-dist-seg cv-seg-ess" :style="{ width: segPct(result.essentials) + '%' }" />
        <div
          v-if="result.savingsSuggested > 0"
          class="cv-dist-seg cv-seg-save"
          :style="{ width: segPct(result.savingsSuggested) + '%' }"
        />
        <div
          v-if="result.discretionary > 0"
          class="cv-dist-seg cv-seg-disc"
          :style="{ width: segPct(result.discretionary) + '%' }"
        />
        <div
          v-if="result.deficit > 0"
          class="cv-dist-seg cv-seg-deficit"
          :style="{ width: deficitPct + '%' }"
        />
      </div>
      <div class="d-flex flex-wrap ga-4 mb-5 cv-legend">
        <span v-for="(l, i) in legend" :key="i" :class="{ 'cv-deficit-label': l.danger }">
          <i class="cv-dot" :class="l.cls" />
          {{ l.label }}
        </span>
      </div>

      <!-- Essential breakdown -->
      <div class="text-subtitle-2 font-weight-bold mb-3">Gastos esenciales estimados</div>
      <div class="cv-lines">
        <div v-for="line in result.essentialLines" :key="line.key" class="cv-line">
          <span class="cv-line-label">{{ line.label }}</span>
          <div class="cv-line-track">
            <div class="cv-line-fill" :style="{ '--cv-fill': linePct(line.amount) / 100 }" />
          </div>
          <span class="cv-line-amount">{{ formatUYU(line.amount) }}</span>
        </div>
        <div class="cv-line cv-line-total">
          <span class="cv-line-label">Total esencial</span>
          <div class="cv-line-track" />
          <span class="cv-line-amount">{{ formatUYU(result.essentials) }}</span>
        </div>
      </div>

      <!-- ── La canasta básica oficial (CBA / CBT), que no es lo mismo que
           "lo que cuesta vivir" ── -->
      <div class="cv-basket mt-6 pa-4">
        <div class="d-flex align-center ga-2 mb-1">
          <VIcon size="18" color="primary">mdi-basket-outline</VIcon>
          <span class="text-subtitle-2 font-weight-bold">
            La canasta básica oficial en {{ cityProse[city] }} (INE, {{ linesPeriod }})
          </span>
        </div>
        <p class="text-body-2 mb-3">{{ basket.intro }}</p>
        <div class="cv-basket-grid">
          <div v-for="item in basket.items" :key="item.label" class="cv-basket-item">
            <div class="cv-basket-value">{{ item.value }}</div>
            <div class="cv-basket-label">{{ item.label }}</div>
            <p class="cv-basket-detail mb-0">{{ item.detail }}</p>
          </div>
        </div>
        <BulletList class="cv-basket-caveats mt-4 mb-3">
          <li v-for="(c, i) in basket.caveats" :key="i">{{ c }}</li>
        </BulletList>
        <p class="text-caption text-grey-lighten-1 mb-0">
          Tu caso hoy: como {{ housing === 'alquila' ? 'inquilino/a' : 'no inquilino/a' }} en
          {{ cityProse[city] }}, la línea de pobreza per cápita que te aplica el INE es
          {{ formatUYU(officialLines.cbt, 0) }} por mes y por persona ({{
            formatUYU(officialLines.cba, 0)
          }}
          de alimentos + {{ formatUYU(officialLines.cbna, 0) }} del resto), a valores de
          {{ officialLines.period }}.
        </p>
      </div>

      <!-- ── La canasta de góndola MEDIDA. No reemplaza la línea de comida de
           arriba: la hace auditable. El catálogo oficial de precios no tiene
           leche fluida, ni pan fresco, ni legumbres, así que de ahí no sale un
           presupuesto alimentario — sale el precio real y verificable de una
           lista concreta. ── -->
      <div v-if="measured" class="cv-basket mt-4 pa-4">
        <div class="d-flex align-center ga-2 mb-1">
          <VIcon size="18" color="primary">mdi-cart-outline</VIcon>
          <span class="text-subtitle-2 font-weight-bold">
            Lo que cuestan hoy {{ measured.foodItems }} alimentos concretos
          </span>
        </div>
        <p class="text-body-2 mb-3">
          Precios declarados al SIPC, el sistema oficial del Ministerio de Economía, leídos el
          {{ formatIsoDay(measured.day) }} en {{ measured.stores }} bocas del país. A precios
          medianos, esa lista de alimentos sale
          <strong>{{ formatUYU(measured.food, 0) }}</strong> por mes para dos personas, y la
          limpieza y la higiene otros {{ formatUYU(measured.nonFood, 0) }}.
        </p>
        <VAlert
          type="info"
          variant="tonal"
          density="compact"
          icon="mdi-information-outline"
          class="mb-3"
        >
          <span class="text-body-2">
            <strong>Esto no es tu gasto en comida</strong>, y la diferencia con la línea de arriba
            no es un error: son {{ measured.foodItems }} artículos elegidos para poder comparar
            supermercados entre sí, con cantidades de índice y no de consumo. La fuente oficial no
            publica precios de leche, pan fresco ni legumbres. Está acá para que puedas verificar
            precios uno por uno, no para presupuestar.
          </span>
        </VAlert>
        <VBtn
          variant="outlined"
          size="small"
          class="cu-cta-btn"
          prepend-icon="mdi-magnify"
          :to="localePath('/precios-de-supermercado-uruguay')"
        >
          Ver los precios producto por producto
        </VBtn>
      </div>

      <!-- Ingreso de los hogares por región: para dimensionar el resultado -->
      <div class="cv-income mt-4 pa-4">
        <div class="text-subtitle-2 font-weight-bold mb-2">
          Con qué se compara: ingreso de los hogares ({{ ineIncome.period }}, INE)
        </div>
        <div class="cv-income-grid">
          <div>
            <div class="cv-income-eyebrow">Ingreso medio del hogar</div>
            <div class="cv-income-value">
              {{
                formatUYU(
                  city === 'montevideo'
                    ? ineIncome.medioHogar.montevideo
                    : ineIncome.medioHogar.interior,
                  0
                )
              }}
            </div>
          </div>
          <div>
            <div class="cv-income-eyebrow">Mediana del hogar</div>
            <div class="cv-income-value">
              {{
                formatUYU(
                  city === 'montevideo'
                    ? ineIncome.medianaHogar.montevideo
                    : ineIncome.medianaHogar.interior,
                  0
                )
              }}
            </div>
          </div>
          <div>
            <div class="cv-income-eyebrow">Mediana per cápita</div>
            <div class="cv-income-value">
              {{
                formatUYU(
                  city === 'montevideo'
                    ? ineIncome.medianaPerCapita.montevideo
                    : ineIncome.medianaPerCapita.interior,
                  0
                )
              }}
            </div>
          </div>
        </div>
        <ProseText class="text-caption text-grey-lighten-1 mb-0 mt-2">
          <p>
            La mediana parte a los hogares al medio y describe mucho mejor "un hogar normal" que el
            promedio, que unos pocos ingresos altos empujan para arriba. País: hogar
            {{ formatUYU(ineIncome.medianaHogar.pais, 0) }}.
          </p>
          <p>
            En {{ povertyYear }} el INE midió estos porcentajes de personas bajo la línea de
            pobreza:
          </p>
          <BulletList>
            <li><strong>Montevideo:</strong> {{ pct(poverty.personas.montevideo) }}.</li>
            <li>
              <strong>Interior:</strong> {{ pct(poverty.personas.interior) }} ({{
                pct(poverty.personas.interiorLocalidadesGrandes)
              }}
              en localidades de 5.000 habitantes o más y
              {{ pct(poverty.personas.interiorPequenasYRural) }} en las más chicas y el medio
              rural).
            </li>
          </BulletList>
          <p>La indigencia fue {{ pct(poverty.indigenciaPersonas.pais) }} en el total del país.</p>
          <p>
            Los departamentos con mayor incidencia en los hogares fueron
            {{ poverty.departamentosMasAltos.join(', ') }}, y los de menor,
            {{ poverty.departamentosMasBajos.join(', ') }}.
          </p>
        </ProseText>
      </div>

      <!-- Reality checks -->
      <VAlert
        :type="
          result.verdict === 'noAlcanza'
            ? 'error'
            : result.verdict === 'ajustado'
              ? 'warning'
              : 'info'
        "
        variant="tonal"
        density="comfortable"
        class="mt-5 cv-reality"
        icon="mdi-lightbulb-on-outline"
      >
        <ul class="cv-tips">
          <li v-for="(t, i) in tips" :key="i">{{ t }}</li>
        </ul>
      </VAlert>

      <!-- CTA to the rent finder -->
      <VBtn
        v-if="housing === 'alquila'"
        :to="localePath('/alquilar-en-uruguay')"
        variant="tonal"
        color="primary"
        class="cu-cta-btn mt-4"
        block
      >
        <VIcon start>mdi-home-search-outline</VIcon>
        Guía para encontrar y alquilar (garantías, zonas, tips)
      </VBtn>

      <div class="d-flex align-center flex-wrap ga-2 mt-4">
        <VChip v-if="updatedLabel" size="x-small" color="success" variant="tonal">
          <VIcon start size="12">mdi-autorenew</VIcon>
          Precios actualizados el {{ updatedLabel }}
        </VChip>
        <VChip v-else size="x-small" variant="tonal">
          <VIcon start size="12">mdi-check-decagram-outline</VIcon>
          Valores de referencia verificados
        </VChip>
      </div>
      <p class="text-caption text-grey-lighten-1 mt-2 mb-0">
        Referencia: salario mínimo nacional {{ formatUYU(salaryRef.minimoNacional) }} y salario
        mediano líquido aproximado {{ formatUYU(salaryRef.medianaLiquidoAprox) }}. Los montos son
        estimaciones típicas con rango real —alquiler, boleto, salario mínimo y el dólar se
        actualizan solos; tu caso puede variar bastante.
      </p>
    </VCard>

    <template #content>
      <h2 class="cu-block-title">Contempla tu caso, no un promedio</h2>
      <p>
        No hay un solo "cuánto se necesita para vivir": cambia enormemente según dónde vivas, cómo
        te movés y tu estilo de gasto. Por eso podés ajustar la <strong>zona</strong> de Montevideo,
        el <strong>transporte</strong> (a pie, bondi o auto), el <strong>estilo</strong> (austero,
        moderado o cómodo) y la <strong>salud</strong>. Mucha gente vive con menos porque comparte,
        camina y elige una zona accesible; el buscador lo refleja.
      </p>

      <!-- En video: un creador uruguayo que contesta lo mismo (utils/creatorVideos.ts). Va
           después del primer párrafo y no al final de la nota: la nota corre debajo de la
           calculadora y casi nadie la lee hasta el fondo. -->
      <CreatorVideos
        page="/herramientas/costo-de-vida"
        title="Cuánto cuesta vivir en Uruguay, en video"
        intro="Un creador uruguayo arma un presupuesto de Montevideo rubro por rubro y explica por qué el país es de los más caros de la región. Si te sirve, suscribite a su canal."
      />

      <h2 class="cu-block-title">¿Cobrás en dólares?</h2>
      <p>
        Elegí "Dólares" y la herramienta convierte tu ingreso a pesos con la
        <strong>cotización en vivo</strong> del sitio (el mejor precio al que las casas te compran
        los dólares) para armar el presupuesto, y te muestra los equivalentes en USD.
      </p>
      <h2 class="cu-block-title">Vivir fuera de Montevideo</h2>
      <ProseText>
        <p>
          El "interior" de la calculadora es una <strong>región</strong>, no tu departamento: es la
          misma apertura que usa el INE, porque las canastas oficiales y el ingreso de los hogares
          se publican para Montevideo e Interior y nada más fino.
        </p>
        <p>
          De los precios que hacen al costo de vivir, el que el INE sí abre departamento por
          departamento es el <strong>alquiler promedio</strong>, y ahí el rango es enorme: de
          {{ pesos(spread.masBarato.vigentes) }} en {{ spread.masBarato.departamento }} a
          {{ pesos(spread.masCaro.vigentes) }} en {{ spread.masCaro.departamento }} ({{
            rentPeriod
          }}).
        </p>
        <p>Elegí "Interior" y vas a ver la tabla completa y la advertencia de Maldonado.</p>
      </ProseText>
      <h2 class="cu-block-title">Canasta básica no es costo de vida</h2>
      <p>
        La CBA (alimentos) y la CBT (alimentos + resto) son los umbrales con los que el INE
        <em>mide</em> la indigencia y la pobreza. Sirven como piso de referencia y como manera de
        comparar regiones, pero no describen un presupuesto real: por eso están abajo del cálculo,
        con su fecha y su región, y no arriba como "lo que cuesta vivir en Uruguay".
      </p>
      <h2 class="cu-block-title">El ahorro va primero</h2>
      <p>
        El resultado te dice cuánto podés apartar por mes. La regla de oro: pagate a vos primero
        —automatizá el ahorro apenas cobrás— y viví con lo que queda, no al revés.
      </p>
    </template>

    <template #disclaimer>
      Estimación orientativa con valores típicos 2026 (INE, MTSS, UTE/OSE/Antel, STM, portales
      inmobiliarios) y la cotización en vivo del sitio. Las canastas (CBA/CBT), la incidencia de la
      pobreza, el ingreso de los hogares y el alquiler promedio por departamento son cifras
      publicadas por el INE, con la fecha indicada en cada bloque; el resto son estimaciones. Los
      precios reales varían mucho por zona, consumo y momento. No es asesoramiento financiero.
    </template>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatIsoDay, formatUYU } from '~/utils/format'
import {
  estimateBudget,
  realityChecks,
  VERDICT_META,
  SALARY_REFERENCE,
  COST_MODEL,
  ZONE_LABELS,
  TRANSPORT_LABELS,
  CITY_LABELS,
  CITY_PROSE,
  basketExplainer,
  officialLinesFor,
  regionalNotes,
  interiorRentSpread,
  interiorRentWeighted,
  pct,
  MALDONADO_EXCEPTION,
  INE_HOUSEHOLD_INCOME,
  INE_HOUSEHOLD_LINES,
  INE_HOUSEHOLD_LINES_PERIOD,
  INE_LINES_PERIOD,
  INE_PER_CAPITA_LINES,
  INE_POVERTY_2025,
  INE_RENT_BY_DEPARTMENT,
  INE_RENT_COUNTRY,
  INE_RENT_MALDONADO_LOCALITIES,
  INE_RENT_PERIOD,
  type City,
  type Situation,
  type Housing,
  type MvdZone,
  type TransportMode,
  type Lifestyle,
  type HealthMode,
} from '~/utils/costOfLiving'

const localePath = useLocalePath()

const situation = ref<Situation>('solo')
const city = ref<City>('montevideo')
const housing = ref<Housing>('alquila')
const zone = ref<MvdZone>('intermedio')
const transport = ref<TransportMode>('publico_diario')
const lifestyle = ref<Lifestyle>('moderado')
const health = ref<HealthMode>('fonasa')
const children = ref(1)
const currency = ref<'UYU' | 'USD'>('UYU')
const income = ref(60000)

const zoneItems = (Object.keys(ZONE_LABELS) as MvdZone[]).map(v => ({
  title: ZONE_LABELS[v],
  value: v,
}))
const transportItems = (Object.keys(TRANSPORT_LABELS) as TransportMode[]).map(v => ({
  title: TRANSPORT_LABELS[v],
  value: v,
}))

// Live figures (salario mínimo, boleto STM, alquileres) refreshed daily via Gemini,
// with the verified static baseline as fallback so the tool always works.
interface LiveCostsResp {
  model: typeof COST_MODEL
  salary: { minimoNacional: number; medianaLiquidoAprox: number }
  asOf: string | null
  updated: string[]
  /** Qué pasó con la línea de comida: publicada, reexpresada, y por qué. */
  food?: {
    published: number
    restated: number
    monthsElapsed: number
    annualInflationPct: number | null
    adjusted: boolean
    note: string
  }
  /** La canasta de góndola MEDIDA. Acompaña la estimación, no la reemplaza. */
  basket?: {
    day: string | null
    basketItems: number | null
    qualifiedStores: number | null
    nationalCost?: {
      food: number
      nonFood: number
      total: number
      itemsPriced: number
      foodItems: number
      nonFoodItems: number
      items: number
    } | null
  } | null
}
const { data: live } = await useFetch<LiveCostsResp>('/api/cost-of-living', {
  key: 'cost-of-living',
  default: () => ({
    model: COST_MODEL,
    salary: SALARY_REFERENCE,
    asOf: null,
    updated: [] as string[],
  }),
})
// Deep-merge the live figures over the baseline so a stale/older-shape stored
// model (e.g. one saved before new fields existed) can never drop a required key.
const model = computed(() => {
  const m = live.value?.model
  if (!m) return COST_MODEL
  return {
    ...COST_MODEL,
    ...m,
    rentMontevideo: { ...COST_MODEL.rentMontevideo, ...(m.rentMontevideo ?? {}) },
    zoneMultiplier: { ...COST_MODEL.zoneMultiplier, ...(m.zoneMultiplier ?? {}) },
    lifestyleFood: { ...COST_MODEL.lifestyleFood, ...(m.lifestyleFood ?? {}) },
    lifestyleMisc: { ...COST_MODEL.lifestyleMisc, ...(m.lifestyleMisc ?? {}) },
  }
})
const salaryRef = computed(() => live.value?.salary ?? SALARY_REFERENCE)

/**
 * La canasta de góndola medida, o null cuando no hay lectura.
 *
 * Se pide `nationalCost` explícitamente: un documento guardado antes de que ese
 * campo existiera no debe renderizar un bloque con ceros, porque un cero acá se
 * lee como "la comida sale $0" y no como "todavía no medimos".
 */
const measured = computed(() => {
  const b = live.value?.basket
  const cost = b?.nationalCost
  if (!b?.day || !cost || !cost.itemsPriced || cost.food <= 0) return null
  return {
    day: b.day,
    stores: b.qualifiedStores ?? 0,
    food: cost.food,
    nonFood: cost.nonFood,
    foodItems: cost.foodItems,
    items: cost.items,
  }
})
const updatedLabel = computed(() => {
  const iso = live.value?.asOf
  if (!iso) return ''
  const d = new Date(iso)
  return isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('es-UY', { timeZone: siteTimeZone(iso), day: 'numeric', month: 'long' })
})

// Live USD rate from the site's exchange infrastructure (best price to sell your dollars).
const { bestBuy } = useExchangeRates()
const usdRate = computed(() => bestBuy('USD'))
const incomeUYU = computed(() =>
  currency.value === 'USD' && usdRate.value
    ? Math.round((income.value || 0) * usdRate.value)
    : income.value || 0
)
const toUsd = (uyu: number) =>
  usdRate.value ? Math.round(uyu / usdRate.value).toLocaleString('es-UY') : ''

const quickIncomes = computed(() => {
  if (currency.value === 'USD') {
    return [500, 1000, 1500, 2500, 4000].map(v => ({
      label: `US$\u00A0${v.toLocaleString('es-UY')}`,
      value: v,
    }))
  }
  return [
    {
      label: `Mínimo ${Math.round(salaryRef.value.minimoNacional / 1000)}k`,
      value: salaryRef.value.minimoNacional,
    },
    { label: '$\u00A040k', value: 40000 },
    {
      label: `Mediana ${Math.round(salaryRef.value.medianaLiquidoAprox / 1000)}k`,
      value: salaryRef.value.medianaLiquidoAprox,
    },
    { label: '$\u00A060k', value: 60000 },
    { label: '$\u00A090k', value: 90000 },
  ]
})

const inputs = computed(() => ({
  netIncome: incomeUYU.value,
  situation: situation.value,
  city: city.value,
  housing: housing.value,
  children: children.value || 0,
  zone: zone.value,
  transport: transport.value,
  lifestyle: lifestyle.value,
  health: health.value,
}))
const result = computed(() => estimateBudget(inputs.value, model.value))

// El título contesta «cuánto cuesta vivir en Uruguay» con el número que la calculadora muestra al
// abrir: lo esencial de una persona sola alquilando en Montevideo (zona intermedia, ómnibus, estilo
// moderado, FONASA). El ingreso no entra en ese total. Sólo con el modelo vivo: sin lectura, el
// título y la descripción del catálogo (utils/tools.ts), como el conversor de UI.
const headlineEssentials = computed(() => {
  if (!live.value?.model) return null
  return estimateBudget(
    {
      netIncome: 0,
      situation: 'solo',
      city: 'montevideo',
      housing: 'alquila',
      children: 0,
      zone: 'intermedio',
      transport: 'publico_diario',
      lifestyle: 'moderado',
      health: 'fonasa',
    },
    model.value
  ).essentials
})
const seoTitle = computed(() =>
  headlineEssentials.value === null
    ? undefined
    : `Costo de vida en Uruguay: ${formatUYU(Math.round(headlineEssentials.value), 0)} al mes | Cambio Uruguay`
)
const seoDescription = computed(() =>
  headlineEssentials.value === null
    ? undefined
    : `Una persona sola alquilando en Montevideo gasta ${formatUYU(Math.round(headlineEssentials.value), 0)} al mes en lo esencial. Calculá tu caso: en pareja, con hijos o en el interior.`
)
const meta = computed(() => VERDICT_META[result.value.verdict])
const tips = computed(() => realityChecks(result.value, inputs.value))

const legend = computed(() => {
  const r = result.value
  const items = [
    { cls: 'cv-seg-ess', label: `Esenciales ${formatUYU(r.essentials)}`, danger: false },
  ]
  if (r.savingsSuggested > 0)
    items.push({
      cls: 'cv-seg-save',
      label: `Ahorro sugerido ${formatUYU(r.savingsSuggested)}`,
      danger: false,
    })
  if (r.discretionary > 0)
    items.push({
      cls: 'cv-seg-disc',
      label: `Libre para gustos ${formatUYU(r.discretionary)}`,
      danger: false,
    })
  if (r.deficit > 0)
    items.push({ cls: 'cv-seg-deficit', label: `Faltan ${formatUYU(r.deficit)}`, danger: true })
  return items
})

const denom = computed(() => Math.max(result.value.income, result.value.essentials, 1))
const segPct = (n: number) => Math.max(0, Math.min(100, (n / denom.value) * 100))
const deficitPct = computed(() => segPct(result.value.deficit))
const maxLine = computed(() => Math.max(...result.value.essentialLines.map(l => l.amount), 1))
const linePct = (n: number) => Math.max(2, (n / maxLine.value) * 100)

// ── Datos oficiales del INE que acompañan al cálculo ────────────────────────
const cityLabels = CITY_LABELS
const cityProse = CITY_PROSE
const regionNotes = computed(() => regionalNotes(city.value))
const basket = computed(() => basketExplainer(city.value))
const officialLines = computed(() => officialLinesFor(city.value, housing.value))
const maldonado = MALDONADO_EXCEPTION
const departmentRents = INE_RENT_BY_DEPARTMENT
const rentCountry = INE_RENT_COUNTRY
const rentPeriod = INE_RENT_PERIOD
const linesPeriod = INE_LINES_PERIOD
const maldonadoLocalities = INE_RENT_MALDONADO_LOCALITIES
const ineIncome = INE_HOUSEHOLD_INCOME
const poverty = INE_POVERTY_2025
const povertyYear = INE_POVERTY_2025.year
const spread = interiorRentSpread()
// Promedio del interior ponderado por contratos: es el que respalda el descuento
// regional del modelo (la mediana departamental describe departamentos, no gente).
const weighted = interiorRentWeighted()
const basketLines = computed(() => INE_PER_CAPITA_LINES[city.value])
const householdLine3 = computed(() => INE_HOUSEHOLD_LINES[city.value].inquilinos[2] ?? 0)
const puntaDelEste =
  INE_RENT_MALDONADO_LOCALITIES.find(l => l.localidad === 'Punta del Este')?.vigentes ?? 0

const pesos = (n: number) => '$\u00A0' + Math.round(n).toLocaleString('es-UY')

const faq = computed(() => [
  {
    q: '¿Cuánto sueldo necesito para vivir solo en Montevideo?',
    a: 'Depende muchísimo de la zona, el transporte y el estilo de vida. Un monoambiente en una zona económica, moviéndote en bondi y con un estilo austero puede cerrar cerca de $\u00A040.000-$\u00A048.000; en Pocitos o Carrasco con auto y estilo cómodo trepa por encima de $\u00A070.000. Compartir apartamento baja mucho el número. Por eso el buscador te deja ajustar cada variable en vez de darte un promedio.',
  },
  {
    q: '¿Cuánto es la canasta básica en Uruguay?',
    a:
      'El INE no publica una sola cifra: publica dos canastas, per cápita y por región.\n' +
      `En ${cityProse[city.value]}, con valores de ${officialLines.value.period}, por persona y por mes:\n` +
      `- Canasta Básica Alimentaria (CBA): la línea de indigencia, ${pesos(basketLines.value.cba)}.\n` +
      `- Canasta Básica Total (CBT): la línea de pobreza, ${pesos(basketLines.value.cbtInquilinos)} si el hogar alquila y ${pesos(basketLines.value.cbtNoInquilinos)} si no, porque la parte no alimentaria incluye el alquiler sólo para inquilinos.\n` +
      'Son umbrales para medir la pobreza, no un presupuesto: la CBA cubre únicamente alimentos y en el mínimo.\n' +
      'Y ojo con multiplicar: la línea de un hogar no es la per cápita por la cantidad de integrantes (hay economías de escala).\n' +
      `Para tres personas inquilinas en ${cityProse[city.value]} el INE la fijó en ${pesos(householdLine3.value)}, valores a ${INE_HOUSEHOLD_LINES_PERIOD}.`,
  },
  {
    q: '¿Cuánto cuesta vivir fuera de Montevideo?',
    a:
      'No hay un costo de vida oficial por departamento: el INE publica las canastas (CBA/CBT) y el ingreso de los hogares para dos regiones, Montevideo e Interior.\n' +
      `Lo que sí publica departamento por departamento es el alquiler promedio. En ${INE_RENT_PERIOD} era:\n` +
      `- El más barato: ${pesos(spread.masBarato.vigentes)} en ${spread.masBarato.departamento}.\n` +
      `- El más caro: ${pesos(spread.masCaro.vigentes)} en ${spread.masCaro.departamento}.\n` +
      `- En Montevideo: ${pesos(spread.montevideo.vigentes)}.\n` +
      `La calculadora le aplica al alquiler un descuento del ${Math.round((1 - model.value.interiorRentFactor) * 100)}%, que es cálculo propio sobre esos agregados: el INE no publica un promedio del interior.\n` +
      'Así se compara el alquiler del interior con el de Montevideo:\n' +
      `- Promedio: despejando los ${weighted.contratos.toLocaleString('es-UY')} contratos vigentes del INE fuera de Montevideo da ${pesos(weighted.promedio)}, el ${Math.round(weighted.ratio * 100)}% de Montevideo.\n` +
      `- Ojo con la mediana: la de los 18 departamentos (${pesos(spread.medianaInterior)}, el ${Math.round(spread.ratio * 100)}%) es más baja porque cuenta departamentos y no inquilinos.\n` +
      '- Dónde están los contratos: más de la mitad de los del interior están en Canelones y Maldonado, que alquilan casi como Montevideo.\n' +
      `- La excepción es Maldonado: Punta del Este promedia ${pesos(puntaDelEste)} y, en contratos nuevos, el departamento entero le pasa por arriba a Montevideo.\n` +
      `Del lado del ingreso, en el ${ineIncome.period} la mediana del hogar fue ${pesos(ineIncome.medianaHogar.montevideo)} en Montevideo y ${pesos(ineIncome.medianaHogar.interior)} en el interior: baja el costo, pero también baja lo que se cobra.`,
  },
  {
    q: '¿Puedo usarlo si cobro en dólares?',
    a: 'Sí. Elegí "Dólares" como moneda del ingreso y la herramienta lo convierte a pesos con la cotización en vivo del sitio (el mejor precio al que las casas de cambio te compran los dólares) para armar el presupuesto, y te muestra los equivalentes en USD.',
  },
  {
    q: '¿Qué gastos incluye la estimación?',
    a: 'Alquiler (según zona y tipo de vivienda), alimentación, servicios (UTE, OSE, internet, celular y parte de gastos comunes), transporte según cómo te movés, salud (copagos FONASA o cuota particular) e higiene/varios. No incluye el costo de arranque de una mudanza (garantía, depósito, muebles) ni gastos de ocio, que van en "libre para gustos".',
  },
])
</script>

<style scoped>
.cv-section-title {
  font-size: var(--cu-font-list);
  font-weight: 800;
  letter-spacing: 0.02em;
  color: var(--cu-primary-ink);
  margin-bottom: 8px;
}
.cv-label {
  font-size: var(--cu-font-meta);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), 0.75);
  display: block;
}

.cv-verdict {
  border-radius: 12px;
  border: 2px solid transparent;
}
.cv-verdict-eyebrow {
  letter-spacing: 0.08em;
  opacity: 0.75;
}
.cv-verdict-msg {
  line-height: 1.55;
}
.cv-emoji {
  font-size: 2rem; /* glyph */
  line-height: 1;
}
.cv-noAlcanza {
  background: rgba(220, 38, 38, 0.1);
  border-color: rgba(220, 38, 38, 0.4);
}
.cv-ajustado {
  background: rgba(245, 158, 11, 0.1);
  border-color: rgba(245, 158, 11, 0.4);
}
.cv-justo {
  background: rgba(217, 119, 6, 0.08);
  border-color: rgba(217, 119, 6, 0.35);
}
.cv-comodo {
  background: rgba(33, 150, 243, 0.1);
  border-color: rgba(33, 150, 243, 0.35);
}
.cv-holgado {
  background: rgba(22, 163, 74, 0.12);
  border-color: rgba(22, 163, 74, 0.4);
}

/* Savings highlight */
.cv-savings {
  border-radius: 12px;
  border: 1px solid transparent;
}
.cv-savings-good {
  background: rgba(22, 163, 74, 0.1);
  border-color: rgba(22, 163, 74, 0.3);
}
.cv-savings-bad {
  background: rgba(148, 163, 184, 0.1);
  border-color: rgba(148, 163, 184, 0.3);
}
.cv-savings-eyebrow {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  opacity: 0.7;
  margin-bottom: 2px;
}
.cv-savings-amount {
  font-size: 1.5rem;
  font-weight: 800;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
  color: var(--cu-success-ink);
  margin-bottom: 6px;
}
.cv-savings-neg {
  color: var(--cu-error-ink);
}
.cv-savings-usd {
  font-size: 1rem;
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  padding-bottom: 8px;
}

/* Distribution bar */
.cv-dist {
  display: flex;
  height: 26px;
  border-radius: 8px;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
/* Sin transición: son tramos que se reparten el ancho entre sí, y animar el `width` de cada uno
   rehace el layout de la barra entera en cada cuadro. */
.cv-dist-seg {
  height: 100%;
}
.cv-seg-ess {
  background: #6366f1;
}
.cv-seg-save {
  background: #16a34a;
}
.cv-seg-disc {
  background: #0ea5e9;
}
.cv-seg-deficit {
  background: repeating-linear-gradient(45deg, #dc2626, #dc2626 6px, #b91c1c 6px, #b91c1c 12px);
}
.cv-legend {
  font-size: var(--cu-font-meta);
}
.cv-legend span {
  display: inline-flex;
  align-items: center;
}
.cv-dot {
  width: 11px;
  height: 11px;
  border-radius: 4px;
  display: inline-block;
  margin-right: 6px;
}
.cv-deficit-label {
  font-weight: 700;
  color: var(--cu-error-ink);
}

/* Essential lines */
.cv-lines {
  display: grid;
  gap: 8px;
}
.cv-line {
  display: grid;
  grid-template-columns: 190px 1fr 96px;
  align-items: center;
  gap: 10px;
}
@media (max-width: 599px) {
  .cv-line {
    grid-template-columns: 130px 1fr 84px;
    gap: 8px;
  }
}
.cv-line-label {
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.cv-line-track {
  height: 10px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  overflow: hidden;
}
/* Crece con `transform`, no con `width`: la pista ya recorta y redondea. */
.cv-line-fill {
  height: 100%;
  background: #6366f1;
  transform: scaleX(var(--cv-fill, 0));
  transform-origin: left center;
  transition: transform 0.35s ease;
}

[dir='rtl'] .cv-line-fill {
  transform-origin: right center;
}
.cv-line-amount {
  font-size: var(--cu-font-list);
  font-weight: 700;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.cv-line-total {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  padding-top: 8px;
  margin-top: 2px;
}
.cv-line-total .cv-line-label,
.cv-line-total .cv-line-amount {
  font-weight: 800;
}

/* Región elegida / canasta oficial / ingreso */
.cv-basket,
.cv-income {
  border-radius: 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.cv-basket-caveats li {
  font-size: var(--cu-font-list);
}
.cv-region-list li {
  font-size: var(--cu-font-list);
}
.cv-basket-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 12px;
}
.cv-basket-item {
  border-radius: 12px;
  padding: 12px;
  background: rgba(var(--v-theme-surface), 0.7);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
}
.cv-basket-value {
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: var(--cu-primary-ink);
}
.cv-basket-label {
  font-size: var(--cu-font-meta);
  font-weight: 700;
  margin: 2px 0 4px;
}
.cv-basket-detail {
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), 0.78);
}
.cv-income-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}
.cv-income-eyebrow {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  opacity: 0.7;
}
.cv-income-value {
  font-size: 1.25rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

/* Tabla de alquiler por departamento */
.cv-dep-table td.text-right,
.cv-dep-table th.text-right {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.cv-dep-mvd,
.cv-dep-total {
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.05);
}

.cv-tips {
  margin: 0;
  padding-left: 1.1rem;
}
.cv-tips li {
  margin-bottom: 0.35rem;
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.cv-tips li:last-child {
  margin-bottom: 0;
}
/* Keep the reality-check text readable on the tinted alert in both themes
   (Vuetify's tonal variant otherwise tints the text with the type colour,
   which is low-contrast on the dark background). */
.cv-reality :deep(.v-alert__content),
.cv-reality .cv-tips li {
  color: rgba(var(--v-theme-on-surface), 0.92);
}
</style>
