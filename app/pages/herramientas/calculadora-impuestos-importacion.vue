<template>
  <ToolShell
    slug="calculadora-impuestos-importacion"
    :faq="faq"
    :sources="sources"
    seo-title="Calculadora de impuestos de importación | Cambio Uruguay"
    seo-description="Cuánto pagás al comprar online del exterior: régimen courier con la franquicia anual de USD 800, y régimen general con IVA, arancel y tasa consular."
    content-layout="below"
  >
    <VCard variant="elevated" class="pa-4 pa-sm-6">
      <!-- Regime selector: full-width segmented control -->
      <div class="text-overline text-grey mb-2">Régimen de importación</div>
      <VBtnToggle
        v-model="regime"
        density="default"
        color="primary"
        mandatory
        divided
        variant="outlined"
        class="seg-toggle mb-6"
      >
        <VBtn value="courier" class="seg-btn">
          <VIcon start>mdi-package-variant-closed</VIcon>
          Compra online <span class="d-none d-sm-inline">&nbsp;(courier)</span>
        </VBtn>
        <VBtn value="general" class="seg-btn">
          <VIcon start>mdi-truck-outline</VIcon>
          Régimen general
        </VBtn>
      </VBtnToggle>

      <!-- Arrival channel (courier only): the operator's own franquicia cap per shipment -->
      <template v-if="regime === 'courier'">
        <div class="text-overline text-grey mb-2">¿Cómo llega?</div>
        <VBtnToggle
          v-model="channel"
          density="default"
          color="primary"
          mandatory
          divided
          variant="outlined"
          class="seg-toggle mb-2"
        >
          <VBtn value="courier" class="seg-btn">
            <VIcon start>mdi-truck-fast-outline</VIcon>
            Courier
          </VBtn>
          <VBtn value="postal-ems" class="seg-btn">
            <VIcon start>mdi-email-fast-outline</VIcon>
            Correo EMS
          </VBtn>
          <VBtn value="postal-simple" class="seg-btn">
            <VIcon start>mdi-mailbox-outline</VIcon>
            Correo no exprés
          </VBtn>
        </VBtnToggle>
        <p class="text-caption text-grey-lighten-1 mb-3">
          {{ channelHint }} Desde mayo de 2026 la modalidad no cambia el impuesto: es un solo
          régimen para el Correo y para los couriers.
          <NuxtLink :to="localePath('/franquicia-aduana-uruguay')" class="tool-link">
            Qué cambió y qué páginas siguen desactualizadas
          </NuxtLink>
        </p>
        <VAlert
          v-if="legacyCap"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-6"
          icon="mdi-alert-outline"
        >
          Al declarar en la web del Correo puede que no te ofrezca la franquicia: su paso 3 todavía
          dice que en {{ CHANNEL_LABEL[legacyCap.channel] }} llega hasta US$
          {{ legacyCap.capUsd }} por envío. Ese tope está derogado desde el 1.º de mayo de 2026
          (Decreto 356/014 arts. 3 y 4 → Decreto 50/026 art. 19). Si te lo niegan, reclamalo.
        </VAlert>

        <!-- Correo's administrative charge depends on WHEN you declare, and it is the reason a
             US$ 19 parcel can owe US$ 26. Only Correo publishes a tariff, so we only ask on the
             postal channels. -->
        <template v-if="isPostalChannel">
          <div class="text-overline text-grey mb-2">¿Cuándo declarás en Ahíva?</div>
          <VBtnToggle
            v-model="declarationTiming"
            density="default"
            color="primary"
            mandatory
            divided
            variant="outlined"
            class="seg-toggle mb-2"
          >
            <VBtn value="before-arrival" class="seg-btn">
              <VIcon start>mdi-clock-check-outline</VIcon>
              Antes de que llegue
            </VBtn>
            <VBtn value="after-arrival" class="seg-btn">
              <VIcon start>mdi-package-variant-closed-remove</VIcon>
              Ya llegó / está retenido
            </VBtn>
          </VBtnToggle>
          <p class="text-caption text-grey-lighten-1 mb-6">
            El Correo cobra aparte la gestión: <strong>US$ 1,50</strong> si declarás antes del
            arribo y <strong>US$ 5</strong> si el paquete ya llegó (dentro de los 10 días de la
            notificación de retención), más <strong>5% del impuesto</strong> — ese 5% no se aplica
            si elegís franquicia. {{ POSTAL_HANDLING_UNPUBLISHED }}
          </p>
        </template>

        <div class="text-overline text-grey mb-2">Origen del envío</div>
        <VBtnToggle
          v-model="origin"
          density="default"
          color="primary"
          mandatory
          divided
          variant="outlined"
          class="seg-toggle mb-6"
        >
          <VBtn value="usa" class="seg-btn">
            <VIcon start>mdi-flag-variant</VIcon>
            Estados Unidos
          </VBtn>
          <VBtn value="other" class="seg-btn">
            <VIcon start>mdi-earth</VIcon>
            Otro país
          </VBtn>
        </VBtnToggle>
      </template>

      <!-- Product type: drives IVA, IMESI and required procedures -->
      <div class="text-overline text-grey mb-2">Tipo de producto</div>
      <VSelect
        v-model="productTypeId"
        aria-label="Tipo de producto"
        :items="IMPORT_PRODUCT_TYPES"
        item-title="label"
        item-value="id"
        variant="outlined"
        density="comfortable"
        prepend-inner-icon="mdi-shape-outline"
        hide-details
        class="mb-3"
      >
        <template #item="{ props: itemProps, internalItem: item }">
          <VListItem v-bind="itemProps" :prepend-icon="item.raw.icon" />
        </template>
      </VSelect>

      <!-- Status: IVA treatment, required procedures, prohibitions -->
      <div class="d-flex flex-wrap align-center ga-2 mb-5">
        <VChip
          size="small"
          variant="tonal"
          :color="productType.iva === 'exento' ? 'success' : 'primary'"
          prepend-icon="mdi-cash"
        >
          {{ productType.iva === 'exento' ? 'No paga IVA (exento)' : `IVA ${productTax.ivaPct}%` }}
        </VChip>
        <VChip
          v-if="productType.imesi"
          size="small"
          variant="tonal"
          color="warning"
          prepend-icon="mdi-fuel"
        >
          Paga IMESI
        </VChip>
        <VChip
          v-for="proc in productType.procedures"
          :key="proc.organism"
          size="small"
          variant="tonal"
          color="info"
          prepend-icon="mdi-file-document-check-outline"
          :href="proc.url"
          target="_blank"
          rel="noopener"
        >
          Trámite: {{ ORGANISM_LABEL[proc.organism] }}
        </VChip>
        <VChip
          v-if="productType.categorySlug"
          size="small"
          variant="tonal"
          color="primary"
          prepend-icon="mdi-information-outline"
          :to="localePath(`/importar/${productType.categorySlug}`)"
          link
        >
          Ficha completa de esta categoría
        </VChip>
      </div>

      <!-- La mercadería trae su propia exoneración: el resultado es 0 y hay que decir POR QUÉ, o
           el lector cree que la calculadora se rompió. Es el caso del libro. -->
      <VAlert
        v-if="result.regime === 'exonerado'"
        type="success"
        variant="tonal"
        density="comfortable"
        class="mb-3"
        icon="mdi-check-decagram-outline"
      >
        <p class="text-subtitle-2 font-weight-bold mb-2">
          Esta mercadería no paga impuestos de importación
        </p>
        <p v-for="(reason, i) in result.reasons" :key="i" class="text-body-2 mb-2">{{ reason }}</p>
        <p class="text-body-2 mb-0">
          Para que te lo apliquen, el envío tiene que venir declarado como tal.
          <NuxtLink
            v-if="productType.categorySlug"
            :to="localePath(`/importar/${productType.categorySlug}`)"
            class="tool-link"
          >
            Cómo declararlo y qué hacer si igual te lo cobran</NuxtLink
          >.
        </p>
      </VAlert>

      <VAlert
        v-if="regimeStatus.blocked"
        type="error"
        variant="tonal"
        density="comfortable"
        class="mb-3"
        icon="mdi-cancel"
      >
        {{ regimeStatus.reason }}
      </VAlert>
      <VAlert
        v-else-if="productType.procedures?.length"
        type="info"
        variant="tonal"
        density="comfortable"
        class="mb-3"
        icon="mdi-information-outline"
      >
        Antes de despachar necesitás un trámite ante
        {{ productType.procedures.map(p => ORGANISM_LABEL[p.organism]).join(' y ') }}.
        <span v-if="productType.note">{{ productType.note }}</span>
      </VAlert>
      <p v-else-if="productType.note" class="text-caption text-grey-lighten-1 mb-3">
        {{ productType.note }}
      </p>

      <!-- Core inputs -->
      <VRow class="g-input">
        <VCol cols="12" sm="6">
          <DecimalField
            v-model="value"
            thousands
            label="Valor de la mercadería"
            prefix="US$"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </VCol>
        <VCol cols="12" sm="6">
          <DecimalField
            v-model="shipping"
            thousands
            label="Flete / envío"
            prefix="US$"
            variant="outlined"
            density="comfortable"
            :readonly="regime === 'courier' && shipByWeight"
            :hint="regime === 'courier' && shipByWeight ? 'Calculado por peso abajo' : ''"
            :persistent-hint="regime === 'courier' && shipByWeight"
          />
        </VCol>

        <!-- Courier-specific -->
        <template v-if="regime === 'courier'">
          <VCol cols="12" sm="6">
            <VTextField
              v-model.number="weightKg"
              type="number"
              min="0"
              step="0.1"
              label="Peso del envío"
              suffix="kg"
              variant="outlined"
              density="comfortable"
              :error="overWeight"
              :hint="`Tope postal: ${MAX_WEIGHT_KG} kg por envío`"
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="6" class="d-flex align-center">
            <VSwitch
              v-model="useFranchise"
              color="primary"
              label="Usar franquicia anual (US$ 800)"
              hide-details
              density="comfortable"
            />
          </VCol>
          <VCol v-if="useFranchise" cols="12" sm="6">
            <DecimalField
              v-model="franchiseAvailable"
              thousands
              label="Franquicia disponible"
              prefix="US$"
              variant="outlined"
              density="comfortable"
              hint="Hasta US$ 800 por año, en 3 envíos"
              persistent-hint
            />
          </VCol>
        </template>

        <!-- General-specific -->
        <template v-else>
          <VCol cols="6" sm="3">
            <DecimalField
              v-model="insurance"
              thousands
              label="Seguro"
              prefix="US$"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </VCol>
          <VCol cols="6" sm="3">
            <DecimalField
              v-model="arancelPct"
              label="Arancel"
              suffix="%"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </VCol>
          <VCol cols="6" sm="3">
            <DecimalField
              v-model="tasaConsularPct"
              label="Tasa consular"
              suffix="%"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </VCol>
          <VCol cols="6" sm="3">
            <DecimalField
              v-model="ivaPct"
              label="IVA"
              suffix="%"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </VCol>
          <VCol v-if="showImesiField" cols="12" sm="3">
            <DecimalField
              v-model="imesiPct"
              label="IMESI"
              suffix="%"
              placeholder="ej. 10"
              variant="outlined"
              density="comfortable"
              hint="Varía mucho según el producto: ingresá la tasa de tu caso."
              persistent-hint
            />
          </VCol>
          <VCol cols="12">
            <VSwitch
              v-model="contribuyente"
              color="primary"
              hide-details
              density="comfortable"
              label="Importo como empresa contribuyente de IVA (con RUT)"
            />
            <p class="text-caption text-grey-lighten-1 mb-0">
              {{
                contribuyente
                  ? 'El IVA se liquida sobre valor en aduana + arancel.'
                  : 'Como particular, la base del IVA es (valor en aduana + arancel) incrementada un 50% (Título 10 del T.O. 2023, art. 13 lit. B). Es la regla que casi ninguna calculadora aplica.'
              }}
            </p>
          </VCol>
        </template>
      </VRow>

      <!-- Courier shipping by weight -->
      <template v-if="regime === 'courier'">
        <div class="tool-info-box mt-5 pa-4">
          <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-1">
            <div class="d-flex align-center ga-2">
              <VIcon color="primary" size="small">mdi-weight-kilogram</VIcon>
              <span class="text-subtitle-2 font-weight-bold">Estimar flete por peso</span>
            </div>
            <VSwitch v-model="shipByWeight" color="primary" hide-details density="compact" inset />
          </div>
          <p class="text-caption text-grey-lighten-1 mb-1">
            Tarifa de referencia por courier (Miami → Uruguay) sobre los
            <strong>{{ nonNegative(weightKg) }} kg</strong> que declaraste arriba. Ajustá el valor
            por kg al de tu courier; el resultado completa el flete.
          </p>
          <p class="text-caption text-grey-lighten-1 mb-3">
            El flete es un costo aparte: <strong>no paga IVA</strong> y se suma al total.
            <NuxtLink :to="localePath('/couriers-uruguay')" class="tool-link">
              Comparar couriers en Uruguay
            </NuxtLink>
          </p>
          <VExpandTransition>
            <VRow v-if="shipByWeight" class="g-input">
              <VCol cols="12" sm="7">
                <VSelect
                  v-model="courierId"
                  :items="courierItems"
                  item-title="name"
                  item-value="id"
                  label="Courier"
                  variant="outlined"
                  density="comfortable"
                  hide-details
                />
              </VCol>
              <VCol cols="12" sm="5">
                <DecimalField
                  v-model="perKgUsd"
                  thousands
                  label="US$/kg"
                  prefix="US$"
                  variant="outlined"
                  density="comfortable"
                  hide-details
                />
              </VCol>
              <VCol cols="12">
                <div class="d-flex align-center justify-space-between tool-info-row px-3 py-2">
                  <span class="text-body-2 text-grey-lighten-1">Flete estimado</span>
                  <span class="text-subtitle-1 font-weight-bold text-primary">
                    {{ formatUSD(computedShipping) }}
                  </span>
                </div>
              </VCol>
            </VRow>
          </VExpandTransition>
        </div>
      </template>

      <!-- Out of the postal regimes: over USD 800 or over 20 kg. Neither franquicia nor
           prestación única reaches it, so we say why and point at the other tab instead of
           quietly returning a 0. -->
      <VAlert
        v-if="outOfPostalRegime"
        type="warning"
        variant="tonal"
        density="comfortable"
        class="mt-5"
        icon="mdi-scale-balance"
      >
        <div class="font-weight-bold mb-1">
          {{
            result.overWeight
              ? `Supera los ${MAX_WEIGHT_KG} kg: no entra en los regímenes postales`
              : 'Supera US$ 800: no entra en los regímenes postales'
          }}
        </div>
        <p v-for="(reason, i) in result.reasons" :key="i" class="text-body-2 mb-1">{{ reason }}</p>
        <p class="text-body-2 mb-0">
          Cambiá arriba a «Régimen general» para estimarlo, o mirá
          <NuxtLink :to="localePath('/declarar-compra-exterior-uruguay')" class="tool-link">
            cómo se declara una compra del exterior
          </NuxtLink>
          para importarlo por régimen general.
        </p>
      </VAlert>

      <VDivider class="my-6" />

      <!-- When the product can't enter under this regime, the estimate is shown
           dimmed under a warning: the math still illustrates the cost, but it is
           not actionable. -->
      <p v-if="regimeStatus.blocked" class="text-caption text-error mb-3">
        <VIcon size="small" start>mdi-alert</VIcon>
        Estimación a título informativo: este producto no puede importarse por este régimen.
      </p>

      <!-- Result -->
      <div class="result-grid" :class="{ 'result-blocked': regimeStatus.blocked }">
        <div class="result-box">
          <div class="text-overline text-grey">Impuestos estimados</div>
          <div class="text-h5 font-weight-bold text-primary">{{ formatUSD(result.totalTax) }}</div>
        </div>
        <div class="result-box">
          <div class="text-overline text-grey">Costo total (landed)</div>
          <div class="text-h5 font-weight-bold text-success">
            {{ formatUSD(result.landedCost) }}
          </div>
          <UyuEquivalent :usd="result.landedCost" />
        </div>
        <div class="result-box">
          <div class="text-overline text-grey">Carga sobre el valor</div>
          <div class="text-h5 font-weight-bold">
            {{ result.effectiveRatePct === null ? '-' : result.effectiveRatePct + '%' }}
          </div>
        </div>
      </div>

      <!-- Breakdown -->
      <VTable
        density="comfortable"
        class="mt-5 breakdown-table"
        :class="{ 'result-blocked': regimeStatus.blocked }"
      >
        <tbody>
          <tr v-for="(line, i) in result.breakdown" :key="i">
            <td>{{ line.label }}</td>
            <td
              class="text-right font-weight-medium text-no-wrap"
              :class="{ 'text-success': line.amount < 0 }"
            >
              {{ formatUSD(line.amount) }}
            </td>
          </tr>
          <tr class="total-row">
            <td class="font-weight-bold">{{ totalRowLabel }}</td>
            <td class="text-right font-weight-bold text-success text-no-wrap">
              {{ formatUSD(result.landedCost) }}
            </td>
          </tr>
        </tbody>
      </VTable>

      <!-- The other regime, priced. Same parcel, one decision flipped: it is the difference
           between US$ 26 and US$ 25 on a US$ 19 parcel — chico por el piso de IVA, pero invisible. -->
      <div v-if="alternative" class="tool-info-box mt-5 pa-4">
        <div class="d-flex align-center ga-2 mb-2">
          <VIcon color="primary" size="small">mdi-swap-horizontal</VIcon>
          <span class="text-subtitle-2 font-weight-bold">
            {{ useFranchise ? 'Si NO usaras la franquicia' : 'Si usaras la franquicia' }}
          </span>
        </div>
        <div class="alt-grid mb-2">
          <div class="d-flex align-center justify-space-between ga-2 tool-info-row px-3 py-2">
            <span class="text-body-2 text-grey-lighten-1">
              {{ useFranchise ? 'Con franquicia (lo elegido)' : 'Sin franquicia (lo elegido)' }}
            </span>
            <span class="text-subtitle-1 font-weight-bold">{{ formatUSD(alternative.now) }}</span>
          </div>
          <div class="d-flex align-center justify-space-between ga-2 tool-info-row px-3 py-2">
            <span class="text-body-2 text-grey-lighten-1">
              {{ useFranchise ? 'Prestación única' : 'Con franquicia' }}
            </span>
            <span
              class="text-subtitle-1 font-weight-bold"
              :class="alternative.cheaper ? 'text-success' : ''"
            >
              {{ formatUSD(alternative.then) }}
            </span>
          </div>
        </div>
        <p class="text-caption text-grey-lighten-1 mb-0">
          <template v-if="alternative.cheaper">
            Pagarías <strong>{{ formatUSD(Math.abs(alternative.diff)) }} menos</strong> por
            franquicia (impuesto + gestión), pero consumís <strong>uno de los 3 envíos</strong> del
            año y parte de los US$ {{ regimeOverlay.rules.franchiseAnnualUsd }}. En un envío chico
            ese ahorro es de pocos dólares y la ficha rinde mucho más en una compra grande: guardala
            si tenés algo caro pendiente.
          </template>
          <template v-else>
            La franquicia no te ahorra nada acá y encima gastaría uno de los 3 envíos del año:
            conviene la prestación única.
          </template>
          Los dos regímenes son excluyentes: elegís uno por envío, nunca los dos.
        </p>
      </div>
    </VCard>

    <template #tips>
      <h2 class="cu-block-title">Ojo con estos detalles</h2>
      <BulletList>
        <li>
          <strong>Sobre qué se calcula:</strong> el valor es el <em>total de la factura</em> de
          compra, con todos los conceptos que figuren en ella (Decreto 50/026, art. 5) — no un
          precio de lista. El <em>sales tax</em> y el envío que te cobra el vendedor, si aparecen en
          la factura, la suben.
        </li>
        <li>
          <strong>Cupón sí, gift card no:</strong> un cupón rebaja el precio → baja el total
          facturado → baja la base. Una gift card es un <em>medio de pago</em> (art. 4): pagás con
          ella pero el precio no cambia, así que se declara el valor completo. Producto de US$ 200
          pagado con US$ 100 de gift card = se declara US$ 200.
        </li>
        <li>
          <strong>El flete del courier va aparte:</strong> lo que te cobra el courier por traerlo no
          está en la factura del vendedor, así que en el régimen courier no integra la base ni paga
          IVA: solo se suma al total.
        </li>
        <li>
          <strong>Es todo o nada:</strong> un dólar por encima de US$ 200 (EE.UU.) y pagás IVA sobre
          el total, nunca sobre "el excedente".
        </li>
        <li>
          <strong>El IVA del envío postal tiene piso:</strong> US$ {{ POSTAL_IVA_MIN_USD }} por
          envío. Si vas con franquicia y el IVA calculado da menos, igual pagás ese mínimo (Título
          10 del T.O. 2023, art. 13 lit. B). La excepción está en la misma norma: no corre
          <em
            >"cuando el envío esté integrado exclusivamente por bienes cuya importación se encuentra
            exonerada"</em
          >
          — por eso un envío de puros libros paga cero.
        </li>
        <li>
          <strong>Hay mercadería que no paga nada, entre por donde entre:</strong> la importación de
          libros y material educativo está exonerada de todo tributo nacional, gravámenes aduaneros
          y tasas consulares (Título 10, art. 41; Ley 15.913 art. 8). Y los libros
          <strong>no consumen el cupo de US$ 800</strong> (Decreto 50/026 art. 4).
          <NuxtLink :to="localePath('/importar')" class="tool-link">
            Qué paga cada tipo de artículo</NuxtLink
          >.
        </li>
        <li>
          <strong>El peso también te saca del régimen:</strong> el tope es
          <strong>{{ MAX_WEIGHT_KG }} kg por envío</strong> y corre para los dos regímenes. Un
          paquete de 25 kg no "paga el 60%": necesita régimen general, DUA y despachante, aunque
          valga US$ 60. Partirlo después de que llegó no es una opción prevista — resolvelo con el
          vendedor antes del embarque.
        </li>
        <li>
          <strong>El impuesto no es todo lo que pagás:</strong> si lo trae el Correo, sumale su
          gestión — <strong>US$ 1,50</strong> declarando antes del arribo o
          <strong>US$ 5</strong> con el paquete ya retenido, más
          <strong>5% del impuesto</strong> (sin ese 5% si vas por franquicia). Por eso un paquete de
          US$ 19,15 declarado tarde termina debiendo <strong>US$ 26</strong>: 20 de prestación única
          + 5 + 1.
        </li>
        <li>
          <strong>Un tracking, una declaración:</strong> el mínimo de US$ 20 es <em>por envío</em>,
          no por compra. Si AliExpress parte tu pedido en tres paquetes, son tres declaraciones,
          tres mínimos y hasta tres usos de franquicia.
        </li>
        <li>
          <strong>Guardá la factura:</strong> el envío debe ir acompañado de la documentación que
          acredite el valor (art. 5).
        </li>
      </BulletList>
    </template>

    <template #content>
      <div class="tool-article-grid">
        <section>
          <h2 class="cu-block-title">Cómo funciona</h2>
          <p>
            <strong>Compra online (courier):</strong> hay
            <strong>dos regímenes y son excluyentes</strong>
            — un envío entra en uno o en el otro, nunca se parte entre los dos (Decreto 50/026, art.
            15).
          </p>
          <BulletList>
            <li>
              <strong>Franquicia:</strong> hasta <strong>US$ 800 por año</strong> en un máximo de
              <strong>3 envíos</strong>, sin <em>aranceles</em>. Igual paga
              <strong>IVA (tasa básica 22%)</strong>, salvo una excepción: las compras
              <strong>de EE.UU. de hasta US$ 200</strong> quedan exoneradas de IVA (acuerdo TIFA).
              Es <strong>todo o nada</strong>: un dólar por encima de US$ 200 y pagás IVA sobre el
              total.
            </li>
            <li>
              <strong>Prestación única:</strong> si el envío no entra en la franquicia —porque ya
              usaste los 3 envíos, o porque lo que te queda de cupo no lo cubre— paga
              <strong>60% del valor, con un mínimo de US$ 20</strong> por envío. El envío completo,
              no "el excedente".
            </li>
          </BulletList>
          <ProseText>
            <p>
              <strong>¿Cambia algo si llega por el Correo y no por un courier?</strong> Desde el 1.º
              de mayo de 2026, <strong>no</strong>: el Decreto 50/026 (art. 1) regula por igual los
              envíos de los <em>"operadores postales, públicos o privados"</em>, con un único tope
              anual y un único contador de franquicia.
            </p>
            <p>
              Los viejos límites por envío —US$ 50 para el
              <strong>correo no exprés (PP, SIMPLE)</strong>, US$ 200 para el
              <strong>exprés (EMS)</strong>— eran los arts. 3 y 4 del Decreto 356/014,
              <strong>derogado</strong>.
            </p>
            <p>
              Cuidado, porque la página del Correo para declarar todavía los publica: el detalle
              está en
              <NuxtLink :to="localePath('/franquicia-aduana-uruguay')">
                franquicia y aduana</NuxtLink
              >, y las tarifas de cada vía en
              <NuxtLink :to="localePath('/couriers-uruguay')">couriers de Uruguay</NuxtLink>.
            </p>
          </ProseText>
          <p>
            Ojo con el <strong>valor</strong> que se mira para los topes de US$ 200 y US$ 800: es el
            <strong>total de la factura</strong> — precio + <em>sales tax</em> + el envío que te
            cobre el vendedor (Decreto 50/026, art. 5), y el Correo aclara que el
            <strong>flete y el seguro cuentan si figuran en el comprobante de compra</strong>. Y por
            encima de <strong>US$ 800</strong> el envío no entra en ninguno de los dos regímenes:
            pasa al régimen general y no lo calculamos acá.
          </p>
          <p>
            <strong>El otro tope es el peso:</strong> {{ MAX_WEIGHT_KG }} kg por envío, y vale igual
            para la franquicia y para la prestación única (Decreto 50/026, arts. 1 y 2). Son
            <strong>dos límites independientes</strong>: alcanza con pasarse de uno. Un paquete de
            25 kg que factura US$ 60 igual sale del régimen postal y necesita
            <strong>DUA y despachante</strong>. Por eso la calculadora te pide el peso: si lo
            superás, deja de estimar el 60% y te avisa.
          </p>
          <p>
            <strong>Desde el 1.º de febrero de 2027</strong>, la exoneración de IVA para envíos
            elegibles de EE.UU. de hasta US$ 200 exigirá que el emisor de la factura figure en el
            registro de la Aduana. Hasta entonces no se exige ese registro para acceder a la
            exoneración, siempre que se cumplan las demás condiciones.
            <a
              href="https://www.aduanas.gub.uy/innovaportal/v/28219/9/innova.front/compras-web-y-envios.html"
              target="_blank"
              rel="noopener noreferrer"
              >Ver el aviso vigente de Aduanas</a
            >. Si el vendedor no figura, tu courier puede pedir que lo agreguen.
          </p>
          <p>
            En este régimen el IVA y la tasa única se calculan siempre sobre el
            <strong>costo interno del producto</strong> (el valor de la factura del vendedor). El
            <strong>flete del courier no paga IVA</strong>: es un costo aparte que se muestra
            explícito y se suma al total. ¿No sabés qué courier conviene?
            <NuxtLink :to="localePath('/couriers-uruguay')" class="tool-link">
              Compará los couriers disponibles en Uruguay</NuxtLink
            >.
          </p>
          <p>
            <strong>Régimen general:</strong> aplica para importaciones formales. Se parte del
            <strong>valor en aduana</strong>, que es CIF —mercadería + flete + seguro— y sobre él se
            calculan el arancel (TGA) y la <strong>tasa consular</strong>: 5%, o 3% si la mercadería
            viene amparada en el ACE N.º 18 del Mercosur (Ley 19.535 art. 265).
          </p>
          <p>
            El <strong>IVA</strong> no se aplica sobre todo eso: la base es
            <em>valor en aduana + arancel</em>, y nada más — la tasa consular y el IMESI quedan
            afuera. Pero hay un detalle que cambia la cuenta y casi nadie aplica: si importás como
            <strong>particular</strong> (no contribuyente de IVA), esa suma
            <strong>se incrementa un 50%</strong> antes de aplicar la tasa (Título 10 del T.O. 2023,
            art. 13 lit. B). En un producto de US$ 1.000 con arancel 0, el IVA no es 220 sino
            <strong>330</strong>.
          </p>
          <p>
            El <strong>IMESI</strong> tampoco es un porcentaje del CIF: se liquida sobre valores
            reales o sobre <strong>precios fictos</strong> que fija el Poder Ejecutivo (Título 11,
            art. 15). En cosméticos, vehículos y lubricantes importados por un particular sí se
            calcula sobre la misma base incrementada (Decreto 96/990, art. 11); en alcohol y tabaco,
            en cambio, el ficto no se deduce de la factura y esta calculadora no lo estima.
          </p>
          <p>
            Los aranceles dependen del producto y el origen: muchos bienes del Mercosur pagan 0%, y
            Uruguay puede aplicar 0% a bienes de informática y telecomunicaciones hasta 2029
            (Decreto 167/022). Ajustá los porcentajes según tu caso o consultá a tu despachante — y
            recordá que <strong>en el régimen postal no se necesita despachante</strong> (Ley 20.446
            art. 627; Decreto 50/026 art. 17).
          </p>
        </section>

        <section>
          <h2 class="cu-block-title">Tipo de producto: IVA, trámites y prohibidos</h2>
          <p>
            Elegí el <strong>tipo de producto</strong> para ajustar el IVA y ver si necesitás
            trámites:
          </p>
          <BulletList>
            <li>
              <strong>No pagan IVA:</strong> libros, diarios y revistas están exentos. Los
              <strong>medicamentos</strong> pagan la tasa mínima del 10%.
            </li>
            <li>
              <strong>Pagan IVA 22%:</strong> el resto de los bienes (electrónica, ropa, juguetes,
              etc.).
            </li>
            <li>
              <strong>Requieren trámites adicionales:</strong> celulares y equipos con
              radiofrecuencia, drones y GPS necesitan homologación de <strong>URSEC</strong> (vía
              VUCE); medicamentos, suplementos, cosméticos y productos médicos pasan por el
              <strong>MSP</strong>; semillas, plantas, fertilizantes y alimentos por el
              <strong>MGAP</strong>; armas y réplicas por el Servicio de Material y Armamento del
              Ejército.
            </li>
            <li>
              <strong>No admitidos o sujetos a otra vía:</strong> vaporizadores y cigarrillos
              electrónicos, pirotecnia, inflamables, dinero en efectivo y sustancias controladas no
              se admiten por encomienda postal. Las baterías sueltas y power banks tienen
              restricciones de transporte aéreo que dependen del operador. Bebidas alcohólicas,
              tabaco, perfumería y vehículos pagan IMESI y no entran en la franquicia ni en la
              prestación única.
            </li>
          </BulletList>
          <p>
            Las listas son orientativas y <strong>no taxativas</strong>: pueden variar según la
            cantidad, el uso y la normativa vigente. Confirmá siempre con Aduanas y el organismo
            correspondiente.
          </p>
        </section>
      </div>
    </template>

    <template #disclaimer>
      Cálculo de referencia (Ley 20.446 art. 627 y Decreto 50/026). La franquicia —hasta US$ 800 al
      año, en 3 envíos— exime de aranceles pero <strong>igual paga IVA (tasa básica 22%)</strong>,
      salvo las compras de EE.UU. de hasta US$ 200, exoneradas por el acuerdo TIFA. Si el envío no
      entra en la franquicia, paga la <strong>prestación única: 60%, mínimo US$ 20</strong>, y los
      dos regímenes se cortan en <strong>{{ MAX_WEIGHT_KG }} kg por envío</strong> — el envío entero
      en esta estimación: las fuentes oficiales no publican un mecanismo para aplicar franquicia a
      una parte y 60% al saldo del mismo envío. Los topes de US$ 200 y US$ 800 se miden sobre el
      <strong>total de la factura del vendedor</strong> (precio + sales tax + su envío); el flete
      que te cobra el courier va aparte y no paga IVA. Si lo trae el Correo, su
      <strong>gestión administrativa</strong> se suma al impuesto (US$ 1,50 o US$ 5, más 5% del
      tributo salvo franquicia) y la mostramos en línea aparte. Verificá las condiciones vigentes
      con la Dirección Nacional de Aduanas antes de comprar. No es asesoramiento profesional.
    </template>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { courierImport, generalImport } from '~/utils/importTax'
import {
  CHANNEL_LABEL,
  MAX_WEIGHT_KG,
  POSTAL_IVA_MIN_USD,
  type ArrivalChannel,
} from '~/utils/importRules'
import { POSTAL_HANDLING_UNPUBLISHED, type DeclarationTiming } from '~/utils/postalHandling'
import { regimeRulesFromPayload } from '~/utils/regimeOverlay'
import {
  IMPORT_PRODUCT_TYPES,
  productRegimeStatus,
  productTypeById,
  resolveProductTax,
} from '~/utils/importProductTypes'
import { ESTIMATOR_COURIERS, shippingCostUsd, type Courier } from '~/utils/courierShipping'
import { formatUSD } from '~/utils/format'
import { nonNegative } from '~/utils/calculators'

const regime = ref<'courier' | 'general'>('courier')
const origin = ref<'usa' | 'other'>('usa')
const channel = ref<ArrivalChannel>('courier')
const declarationTiming = ref<DeclarationTiming>('before-arrival')
const value = ref(150)
const shipping = ref(0)
const insurance = ref(0)
const useFranchise = ref(true)
const franchiseAvailable = ref(800)
const arancelPct = ref(0)
const tasaConsularPct = ref(5)
const ivaPct = ref(22)
const imesiPct = ref(0)
// Quién importa cambia la BASE del IVA, no la tasa: un particular liquida sobre (valor en aduana
// + arancel) incrementado un 50% (Título 10 art. 13 lit. B). Por defecto, particular.
const contribuyente = ref(false)

// Product type drives the IVA rate, IMESI applicability and which agencies must
// authorize the shipment. `general` (the default) reproduces the prior behaviour.
// `?tipo=libros` precarga la categoría: es el link que traen las fichas /importar/<categoria>.
const route = useRoute()
const initialTypeId = String(route.query.tipo ?? '')
const productTypeId = ref(
  IMPORT_PRODUCT_TYPES.some(t => t.id === initialTypeId) ? initialTypeId : 'general'
)
const productType = computed(() => productTypeById(productTypeId.value))
const productTax = computed(() => resolveProductTax(productType.value))
const regimeStatus = computed(() => productRegimeStatus(productType.value, regime.value))
const showImesiField = computed(
  () => regime.value === 'general' && productType.value.imesi === true
)

// Keep the (still editable) IVA field in sync with the chosen product type.
watch(
  productTax,
  tax => {
    ivaPct.value = tax.ivaPct
  },
  { immediate: true }
)
// Reset the IMESI field when a category that does not levy IMESI is selected, so a
// stale rate never lingers in the (now hidden) field.
watch(showImesiField, on => {
  if (!on) imesiPct.value = 0
})

const ORGANISM_LABEL: Record<string, string> = {
  MSP: 'MSP — Salud Pública',
  URSEC: 'URSEC (VUCE)',
  MGAP: 'MGAP — Agricultura',
  SMA: 'Material y Armamento (Ejército)',
}

// Courier shipping-by-weight — only couriers with a published flat per-kg are offered here.
// Rates come from /api/couriers (daily-scraped, freshest), falling back to the static seed.
const { data: couriersData } = await useFetch<{ couriers: Courier[] }>('/api/couriers', {
  default: () => ({ couriers: ESTIMATOR_COURIERS as Courier[] }),
})
const courierItems = computed<Courier[]>(() => {
  const withRate = (couriersData.value?.couriers ?? []).filter(c => c.perKgUsd != null)
  return withRate.length ? withRate : ESTIMATOR_COURIERS
})

// Live regime figures (amounts + the Oct seller-registry date) from /api/aduana, so the calculator
// tracks the norm without a redeploy. regimeRulesFromPayload deep-merges over the static baseline,
// so a missing/garbage payload can never drop a rule; on a fetch failure we keep the baseline.
const { data: aduanaData } = await useFetch('/api/aduana', { key: 'aduana-overlay' })
const regimeOverlay = computed(() => regimeRulesFromPayload(aduanaData.value))
function courierById(id: string): Courier {
  return courierItems.value.find(c => c.id === id) ?? courierItems.value[0]!
}

const shipByWeight = ref(false)
const courierId = ref(ESTIMATOR_COURIERS[0]!.id)
const weightKg = ref(1)
const perKgUsd = ref<number>(ESTIMATOR_COURIERS[0]!.perKgUsd ?? 0)

// Pre-fill the per-kg rate when the courier changes, or when fresh rates arrive from the API.
watch([courierId, courierItems], () => {
  const rate = courierById(courierId.value).perKgUsd
  if (rate != null) perKgUsd.value = rate
})

const computedShipping = computed(() =>
  shippingCostUsd(
    perKgUsd.value || 0,
    courierById(courierId.value).baseUsd ?? 0,
    weightKg.value || 0
  )
)

// Feed the freight input while estimating by weight; reset it to 0 when the estimate is turned
// off so a stale weight-based amount never lingers in the (now editable) freight field.
watch(shipByWeight, on => {
  if (regime.value !== 'courier') return
  shipping.value = on ? computedShipping.value : 0
})
watch(computedShipping, v => {
  if (regime.value === 'courier' && shipByWeight.value) shipping.value = v
})

const localePath = useLocalePath()

/**
 * One line explaining what the chosen channel does to the franquicia. The cap is the operator's,
 * not the decree's — see CHANNEL_FRANCHISE_CAP_USD for the source.
 */
const channelHint = computed(() => {
  if (channel.value === 'courier') {
    return 'Courier privado (Tiendamia, Exur, USX, Gripper, Punto Mío, DHL, UPS, FedEx).'
  }
  if (channel.value === 'postal-ems') {
    return 'Correo Uruguayo EMS / Casilla Mía: el tracking empieza con E (ej. EC123456789US).'
  }
  return 'Correo no exprés (PP, SIMPLE): dos letras + nueve números + dos letras, ej. RJ284204981CN. Es el "envío gratis" de AliExpress, Shein o Temu.'
})

/**
 * The repealed per-modality ceiling this shipment would have blown. The tax above already ignores
 * it (it died on 30/04/2026); this only warns that Correo's form still publishes it.
 */
const legacyCap = computed(() => result.value.legacyChannelCap)

/** Correo Uruguayo brings the parcel → its published handling charge applies on top of the tax. */
const isPostalChannel = computed(
  () => channel.value === 'postal-ems' || channel.value === 'postal-simple'
)

/** Over the 20 kg ceiling: flags the weight field itself (Decreto 50/026 arts. 1 y 2). */
const overWeight = computed(
  () => regime.value === 'courier' && (weightKg.value || 0) > MAX_WEIGHT_KG
)

/**
 * The shipment left BOTH postal regimes — over US$ 800, over 20 kg, or both. The estimate is 0
 * taxes in that case, which alone would read as "no pagás nada": the alert says why instead.
 */
const outOfPostalRegime = computed(
  () => regime.value === 'courier' && result.value.regime === 'general'
)

const sources = [
  {
    label:
      'Decreto N° 50/026 — Régimen de envíos postales internacionales (art. 5 valor, art. 4 medio de pago)',
    url: 'https://www.impo.com.uy/bases/decretos-originales/50-2026',
  },
  {
    label: 'Dirección Nacional de Aduanas — Nuevo régimen de franquicias (mayo 2026)',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28455/1/innova.front/desde-el-1%C2%BA-de-mayo-comienza-a-regir-el-nuevo-regimen-de-franquicias-de-envios-postales-internacionales.html',
  },
  {
    label: 'MEF — Preguntas frecuentes sobre el régimen de envíos postales (franquicias)',
    url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias/guia-preguntas-frecuentes-sobre-regimen-envios-postales-franquicias',
  },
  {
    label:
      'Correo Uruguayo — «Cómo declarar su compra u obsequio» (su paso 3 todavía publica los topes derogados de US$ 50 / US$ 200 por envío)',
    url: 'https://www.correo.com.uy/como-declarar-su-compra-u-obsequio',
  },
  {
    label:
      'Correo Uruguayo — preguntas frecuentes: el flete y el seguro cuentan si figuran en la factura',
    url: 'https://www.correo.com.uy/sobre-encomiendas-internacionales',
  },
  {
    label:
      'Correo Uruguayo — «Gestiones administrativas para envíos del exterior»: US$ 1,50 + 5% antes del arribo, US$ 5 + 5% con el envío retenido, sin el 5% en franquicia',
    url: 'https://www.correo.com.uy/gestiones-administrativas-envios-exterior',
  },
  {
    label:
      'Ley 20.446 art. 660 — agrega el mínimo de US$ 20 de IVA por envío postal (y su excepción para envíos exclusivamente exonerados)',
    url: 'https://www.impo.com.uy/bases/leyes/20446-2025/660',
  },
  {
    label:
      'Título 10 del T.O. 2023, art. 13 lit. B — base del IVA en la importación: valor en aduana + arancel, +50% para no contribuyentes',
    url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/13_T10',
  },
  {
    label:
      'Título 10 del T.O. 2023, art. 38 — exoneraciones (num. 1 lit. H libros; num. 3 lit. B las importaciones de bienes exonerados)',
    url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/38_T10',
  },
  {
    label:
      'RG DNA 11/2026 — control operativo del régimen de encomiendas postales (Anexo I num. 27: mínimo de IVA; num. 26: libros y medicamentos fuera del cupo)',
    url: 'https://www.aduanas.gub.uy/innovaportal/file/28447/1/rg-11_2026.pdf',
  },
  {
    label: 'Ley 19.535 art. 265 — tasa consular: 5%, 3% para Mercosur (ACE 18), exoneraciones',
    url: 'https://www.impo.com.uy/bases/leyes/19535-2017/265',
  },
  {
    label: 'Aduanas — Mercaderías controladas por otros organismos',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/25358/15/innova.front/',
  },
  {
    label: 'Aduanas — ¿Qué mercadería no puedo traer bajo encomiendas postales?',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/25107/3/innova.front/que-mercaderia-no-puedo-traer-bajo-el-regimen-de-encomiendas-postales-internacionales.html',
  },
  {
    label: 'VUCE / URSEC — Homologación de equipos de radiofrecuencia',
    url: 'https://vuce.gub.uy',
  },
  {
    label: 'MSP — Medicamentos, suplementos, cosméticos y productos médicos',
    url: 'https://www.gub.uy/ministerio-salud-publica/',
  },
  {
    label: 'MGAP — Plantas, semillas, fertilizantes y alimentos',
    url: 'https://www.gub.uy/ministerio-ganaderia-agricultura-pesca/',
  },
  {
    label: 'Ejército — Servicio de Material y Armamento (armas y réplicas)',
    url: 'https://www.ejercito.mil.uy',
  },
  { label: 'DGI — IVA e impuestos', url: 'https://www.dgi.gub.uy' },
]

/** Everything `courierImport` needs, minus the one decision we want to flip below. */
function courierInputs(withFranchise: boolean) {
  return {
    value: value.value || 0,
    shipping: shipping.value || 0,
    weightKg: weightKg.value || 0,
    origin: origin.value,
    channel: channel.value,
    useFranchise: withFranchise,
    franchiseAvailable: withFranchise
      ? franchiseAvailable.value || regimeOverlay.value.rules.franchiseAnnualUsd
      : franchiseAvailable.value || 0,
    ivaPct: productTax.value.ivaPct,
    exemption: productTax.value.exemption,
    franchiseCapExempt: productTax.value.franchiseCapExempt,
    declarationTiming: isPostalChannel.value ? declarationTiming.value : undefined,
  }
}

const result = computed(() =>
  regime.value === 'courier'
    ? courierImport(courierInputs(useFranchise.value), regimeOverlay.value.rules)
    : generalImport({
        value: value.value || 0,
        shipping: shipping.value || 0,
        insurance: insurance.value || 0,
        arancelPct: arancelPct.value || 0,
        tasaConsularPct: tasaConsularPct.value || 0,
        ivaPct: ivaPct.value || 0,
        imesiPct: imesiPct.value || 0,
        contribuyente: contribuyente.value,
        exemptAllTaxes: productTax.value.exemption === 'todo-tributo',
      })
)

/** Tributo + gestión: lo que realmente hay que pagar para liberar el envío. */
function payable(r: { totalTax: number; handlingFee?: number }): number {
  return Math.round((r.totalTax + (r.handlingFee ?? 0)) * 100) / 100
}

/**
 * The OTHER path for the same parcel. The regime choice is the single most expensive decision in
 * this form and it was hidden behind a switch: a US$ 19 parcel pays US$ 26 sin franquicia and
 * US$ 25 con franquicia, and nothing on screen said so unless you thought to toggle. Null when
 * flipping the switch changes nothing (same regime, or the shipment left both regimes).
 */
const alternative = computed(() => {
  if (regime.value !== 'courier') return null
  const other = courierImport(courierInputs(!useFranchise.value), regimeOverlay.value.rules)
  if (other.regime === result.value.regime || other.regime === 'general') return null
  const now = payable(result.value)
  const then = payable(other)
  return {
    other,
    now,
    then,
    diff: Math.round((now - then) * 100) / 100,
    cheaper: then < now,
  }
})

// Make explicit what the total already includes: the courier's freight, and Correo's handling
// charge — the line readers discover as "Pendiente" in Ahíva after the tax is already computed.
const totalRowLabel = computed(() => {
  if (regime.value !== 'courier') return 'Total a pagar (con mercadería)'
  const parts = ['mercadería']
  if ((shipping.value || 0) > 0) parts.push('flete')
  parts.push('impuestos')
  if (result.value.handlingFee) parts.push('gestión')
  return `Total a pagar (${parts.join(' + ')})`
})

const faq = [
  {
    q: '¿La franquicia de US$ 800 paga impuestos?',
    a: 'Desde mayo de 2026 la franquicia anual de US$ 800 (en hasta 3 envíos) exime de aranceles, pero igual paga IVA del 22%. La única excepción son los envíos desde Estados Unidos de hasta US$ 200 cada uno, que quedan exonerados de IVA por el Acuerdo Marco de Comercio e Inversiones (TIFA).',
  },
  {
    q: '¿Por qué importa si el envío viene de Estados Unidos?',
    a: 'Por el acuerdo TIFA entre Uruguay y EE.UU., los envíos desde Estados Unidos de hasta US$ 200 mantienen la exoneración de IVA. Si el envío de EE.UU. supera los US$ 200, o si proviene de cualquier otro país, se aplica el IVA del 22% sobre la franquicia.',
  },
  {
    q: 'Tengo franquicia disponible y el Correo igual me cobra. ¿Por qué?',
    a:
      'Puede ser por los topes viejos, que la página del Correo para declarar todavía publica en su paso 3 (y se contradice en el paso 4, que te deja gestionar hasta US$ 800), o por otros motivos.\n' +
      'Si el formulario te niega la franquicia por eso, reclamalo citando el Decreto 50/026 ante la DNA (info@aduanas.gub.uy) y el Correo (0800 2108).\n' +
      'Otros motivos posibles:\n' +
      '- Ya usaste los 3 envíos del año.\n' +
      '- El saldo disponible es menor que el valor del envío y el operador no admite aplicarlo parcialmente.\n' +
      '- El titular del pago no coincide con el destinatario.\n' +
      '- El producto está gravado por IMESI.\n' +
      'Hasta el 30 de abril de 2026 pasaba por la modalidad: la franquicia se cortaba en US$ 50 si el envío llegaba por correo no exprés (PP o SIMPLE, el "envío gratis" de AliExpress, Shein o Temu) y en US$ 200 si llegaba exprés.\n' +
      'Eran los arts. 3 y 4 del Decreto 356/014, derogados por el art. 19 del Decreto 50/026.\n' +
      'Hoy hay un solo régimen para el Correo y para los couriers, con tope anual de US$ 800 en 3 envíos y sin límite por envío.',
  },
  {
    q: '¿El flete y el seguro cuentan para el tope de la franquicia?',
    a: 'Cuentan si figuran en el comprobante de compra. El Correo Uruguayo lo dice expresamente: si el flete aparece descrito en la factura comercial, se cuenta dentro del monto considerado para el uso de la franquicia, y lo mismo con el seguro. Lo que el courier te factura por separado, en cambio, no forma parte del valor de la factura del vendedor: se suma al costo total pero no a la base imponible.',
  },
  {
    q: 'Tengo franquicia y el IVA me da menos de US$ 20. ¿Igual pago 20?',
    a:
      'Sí, en el régimen de envíos postales hay un mínimo de US$ 20, salvo para los envíos integrados sólo por bienes exonerados.\n' +
      'El artículo 660 de la Ley 20.446 agregó al literal B) del artículo 13 del Título 10 un inciso que dice que "en ningún caso el monto a pagar por concepto de este impuesto podrá ser inferior al equivalente a US$ 20, salvo que el envío postal esté integrado exclusivamente por bienes cuya importación se encuentra exonerada de este impuesto".\n' +
      'La Resolución General 11/2026 de Aduanas lo repite en su Anexo I, numeral 27, para el régimen de encomiendas postales.\n' +
      'En la práctica el piso muerde en toda compra chica. Recién superás los US$ 20 de IVA:\n' +
      '- A la tasa básica del 22%: cuando el envío vale más de US$ 90,91.\n' +
      '- A la tasa mínima del 10%: cuando el envío vale más de US$ 200.\n' +
      'Ojo con esto: ni las preguntas frecuentes de Aduanas ni las del MEF mencionan el mínimo cuando explican la franquicia; sólo lo citan para el régimen del 60%.\n' +
      'Tampoco existe ningún ejemplo numérico oficial de una compra con franquicia que pague IVA.\n' +
      'Si tu operador te cobra menos, no es un error de esta calculadora.',
  },
  {
    q: 'Compro un libro. ¿Por qué me da cero y qué pasa si igual me lo cobran?',
    a:
      'Te da cero porque la importación de libros no tiene tributo que pagar. Si te lo cobran igual, reclamá ante la Aduana (info@aduanas.gub.uy) citando el art. 41 del Título 10 y el art. 8 de la Ley 15.913.\n' +
      'Esto es lo que dicen las normas:\n' +
      '- Exoneración de IVA: alcanza a los diarios, periódicos, revistas, libros y folletos de cualquier naturaleza (Título 10 del T.O. 2023, art. 38 num. 1 lit. H) y se extiende a la importación (art. 38 num. 3 lit. B).\n' +
      '- Todo tributo nacional: el art. 41 del mismo Título exonera la importación de obras literarias, artísticas, científicas y docentes, incluidos los gravámenes aduaneros y las tasas consulares.\n' +
      '- Ley del Libro (15.913, art. 8): dice lo mismo que ese art. 41.\n' +
      '- Mínimo de US$ 20 de IVA: no corre cuando el envío está integrado exclusivamente por bienes exonerados.\n' +
      '- Tope de US$ 800: el Decreto 50/026 art. 4 exceptúa a los libros.\n' +
      'Para que funcione hay dos condiciones:\n' +
      '- Sólo libros: el envío tiene que ser SÓLO de libros. Alcanza un producto gravado adentro para perder la exoneración del envío.\n' +
      '- Declaración: tiene que venir declarado como material editorial.',
  },
  {
    q: '¿Cuánto se paga si el envío no entra en la franquicia?',
    a: 'La prestación única es 60% del valor del envío, con un mínimo de US$ 20, y solo alcanza envíos de hasta US$ 800 y 20 kg. Las fuentes oficiales consultadas no publican un mecanismo para dividir un mismo envío entre franquicia y prestación única. Por eso la calculadora aplica un solo régimen al valor completo; si tu operador ofrece otra liquidación, pedile la norma o el procedimiento escrito antes de pagar.',
  },
  {
    q: 'Declaré US$ 19,15 y el Correo me pide US$ 26. ¿Está mal?',
    a:
      'No, y la cuenta cierra al centavo: pagás el impuesto mínimo de US$ 20 más el cargo administrativo del Correo.\n' +
      'Sin franquicia, la cuenta es así:\n' +
      '- Prestación única: 60% de 19,15 son 11,49, menos que el mínimo, así que pagás US$ 20.\n' +
      '- Cargo fijo del Correo: US$ 5 porque declaraste con el paquete ya arribado (dentro de los 10 días de la notificación de retención).\n' +
      '- Cargo variable del Correo: el 5% del impuesto, que sobre 20 es US$ 1.\n' +
      '- Total: US$ 26.\n' +
      'El Correo cobra ese cargo administrativo por "transferencia de los montos recaudados e información a DNA".\n' +
      'Declarando antes de que llegara habrían sido US$ 22,50 (20 + 1,50 + 1).\n' +
      'El mínimo de US$ 20 es por envío y no baja porque el producto valga menos: en compras chicas el impuesto puede superar a la mercadería.',
  },
  {
    q: '¿Cuánto cobra el Correo Uruguayo aparte del impuesto?',
    a:
      'US$ 1,50 más el 5% del impuesto abonado si declarás antes de que el envío llegue a Uruguay, y US$ 5 más el 5% si lo registrás cuando ya arribó, siempre que lo hagas antes de los 10 días de emitida la notificación de retención.\n' +
      'Correo publica este cargo administrativo en "Gestiones administrativas para envíos del exterior".\n' +
      'Qué pasa en otros casos:\n' +
      '- Si elegiste franquicia: el 5% no se aplica.\n' +
      '- Entre el día 11 y el 30: no está publicado qué se cobra.\n' +
      '- A los 30 días: el envío pasa a "abandono no infraccional".\n' +
      'No es un tributo: es el precio del servicio del operador, así que la calculadora lo muestra en una línea aparte y solo cuando el paquete lo trae el Correo.\n' +
      'Un courier privado cobra su propia gestión según su tarifario.',
  },
  {
    q: 'AliExpress me partió el pedido en varios paquetes. ¿Pago un mínimo por cada uno?',
    a:
      'Sí. Aduana y Correo trabajan por envío físico: una declaración por número de seguimiento, y el mínimo de US$ 20 de la prestación única corre por envío, no por compra.\n' +
      'Qué tener en cuenta con estos pedidos:\n' +
      '- Costo: una orden de US$ 40 partida en tres paquetes puede pagar US$ 60 de impuesto más tres gestiones del Correo.\n' +
      '- Franquicia: si amparás esos tres paquetes, consumís tres de los tres usos anuales.\n' +
      '- Despacho: AliExpress no consolida paquetes, cada tienda y cada depósito despacha por separado.\n' +
      '- Órdenes mezcladas: también puede mezclar en un mismo paquete productos de dos órdenes distintas. En ese caso se declara el valor de lo que viene en ESE envío, con las facturas que lo respalden.\n' +
      'Antes de pagar el carrito, fijate en cuántos envíos se divide.',
  },
  {
    q: '¿Qué pasa si el paquete pesa más de 20 kg?',
    a:
      'Queda afuera de los regímenes postales: el tope es 20 kg por envío y corre para los dos, la franquicia y la prestación única del 60%. La vía es el régimen general, con DUA y despachante de aduana.\n' +
      'Los dos límites, US$ 800 de factura y 20 kg, son independientes: alcanza con pasarse de uno para quedar afuera, así que un envío de 25 kg que factura US$ 60 igual sale del régimen postal.\n' +
      'Dividir el paquete después de que llegó no es un derecho previsto en la norma: si sabés que vas cerca del tope, arreglalo con el vendedor o el operador antes del embarque.',
  },
  {
    q: '¿Cómo se calculan los impuestos en el régimen general?',
    a: 'Se parte del valor CIF (mercadería + flete + seguro). Sobre el CIF se aplican el arancel (Tasa Global Arancelaria, que varía según el producto y el origen) y la tasa consular. Luego, el IVA del 22% se calcula sobre la suma de CIF + arancel + tasa consular. Algunos bienes pagan además IMESI.',
  },
  {
    q: '¿El flete del courier paga IVA?',
    a: 'No en el régimen courier (compra online): el IVA y la tasa única se calculan siempre sobre el costo interno del producto (el valor de la factura del vendedor), nunca sobre el flete del courier. El envío es un costo aparte que se muestra explícito y se suma al total. Distinto es el régimen general de importación formal, donde el flete sí integra el valor CIF sobre el que se calcula el IVA.',
  },
  {
    q: '¿Un cupón de descuento baja el valor? ¿Y si pago con una gift card?',
    a:
      'Un cupón de descuento sí baja el valor, porque baja el total facturado. Una gift card no, porque es un medio de pago.\n' +
      'Son cosas distintas y se tratan distinto:\n' +
      '- Cupón o descuento: rebaja el precio y, por lo tanto, baja la base. No es una forma de pago, es un menor precio.\n' +
      '- Gift card: la usás para pagar, pero el precio del producto no cambia, así que la factura sigue diciendo el valor completo y ese es el que se declara.\n' +
      '- Caso extremo con gift card: un producto de US$ 200 que pagás con US$ 100 de gift card + US$ 100 de tarjeta se declara igual por US$ 200, no por US$ 100. La gift card no descuenta nada del valor.\n' +
      'El valor sobre el que se cobra es el total de la factura de compra. La Aduana toma lo que dice la factura, no un precio de lista del producto.\n' +
      'El Decreto 50/026 (art. 5) dice que el valor "será el que surja del total de la factura original de compra, incluidos todos los conceptos que figuren adicionados en la misma".\n' +
      'Ojo, además: el régimen exige pagar con tarjeta de crédito o débito internacional o dinero electrónico a nombre del destinatario (art. 4), así que pagar con una gift card de tienda puede hacer que te retengan el envío.',
  },
  {
    q: '¿Qué productos no pagan IVA al importar?',
    a: 'Los libros, diarios y revistas están exentos de IVA. Los medicamentos pagan la tasa mínima del 10% y requieren el trámite sanitario que corresponda. El resto de los bienes paga el IVA general del 22%. En el régimen postal, los envíos originados en Estados Unidos de hasta US$ 200 conservan la exoneración del acuerdo TIFA si cumplen las demás condiciones y el producto no está excluido o restringido.',
  },
  {
    q: '¿Qué productos requieren trámites adicionales para importar?',
    a:
      'Requieren trámites adicionales estos productos, cada uno ante su organismo:\n' +
      '- Celulares y equipos que emiten radiofrecuencia (también routers, drones y GPS): requieren homologación de URSEC, que se gestiona en la VUCE.\n' +
      '- Medicamentos, suplementos, cosméticos y productos médicos: pasan por el Ministerio de Salud Pública (MSP).\n' +
      '- Semillas, plantas, fertilizantes y alimentos: requieren autorización del MGAP.\n' +
      '- Armas y réplicas (airsoft): se tramitan ante el Servicio de Material y Armamento del Ejército.',
  },
  {
    q: '¿Qué productos están prohibidos por courier?',
    a:
      'No se admiten por encomienda postal vaporizadores y cigarrillos electrónicos, pirotecnia y explosivos, líquidos inflamables, dinero en efectivo, sustancias controladas y pornografía. La lista oficial no es taxativa.\n' +
      'Las baterías de litio sueltas y power banks tienen restricciones de transporte aéreo: no son una prohibición aduanera universal, así que hay que confirmarlo con el operador.\n' +
      'Los bienes gravados por IMESI, como alcohol, tabaco, perfumería y vehículos, no entran en la franquicia ni en la prestación única.',
  },
  {
    q: '¿Las tarifas de courier por peso son oficiales?',
    a: 'No. Son valores de referencia (verificados en junio de 2026) para estimar el flete según el peso. Cada courier (Gripper, Envía Mi Compra, Casilla Mía, Punto Mío, etc.) tiene su propia tarifa por kilo y escalas por peso; ajustá el valor por kg al de tu courier o mirá la comparativa de couriers para una estimación más precisa.',
  },
]
</script>

<!-- All layout primitives (seg-toggle, result-grid, tool-info-box,
     breakdown-table…) are shared from ToolShell, namespaced under .tool-page. -->

<style scoped>
/* Prohibited / not-allowed product: the estimate stays visible but dimmed so it
   reads as informational, not actionable. */
.result-blocked {
  opacity: 0.55;
  filter: grayscale(0.4);
}

/* The two regimes side by side on desktop, stacked on a phone. */
.alt-grid {
  display: grid;
  gap: 8px;
  grid-template-columns: 1fr;
}

@media (min-width: 600px) {
  .alt-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
