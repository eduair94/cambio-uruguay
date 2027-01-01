<template>
  <VContainer class="sin-publicidad py-6">
    <header class="sin-publicidad__head">
      <h1 class="cu-page-title mb-3">
        {{ directPlan ? `Plan ${PLAN_NAME[directPlan]}` : 'Navegá sin anuncios' }}
      </h1>
      <p v-if="!showCheckout" class="text-body-1 sin-publicidad__lead">
        Consultá el estado de tu aporte y los beneficios de tu cuenta.
      </p>
      <p v-else-if="directPlan === 'completo'" class="text-body-1 sin-publicidad__lead">
        Accedé a los teléfonos completos de inmobiliarias y vendedores de autos. Descargá hasta
        {{ STANDARD_ROWS }} contactos por archivo y recibí avisos diarios de hasta
        {{ LEAD_ALERT_LIMITS.completo }} búsquedas. Incluye navegación sin anuncios.
      </p>
      <p v-else-if="directPlan === 'empresa'" class="text-body-1 sin-publicidad__lead">
        Hacé hasta {{ formatCount(API_PLAN_LIMITS.business.perDay) }} consultas diarias por clave y
        descargá hasta {{ EMPRESA_ROWS }} contactos por archivo. El cupo Empresa y el monitor de
        competencia requieren correo verificado y una clave activa.
        <NuxtLink class="cu-link" :to="termsPath">Condiciones de uso</NuxtLink>
      </p>
      <p v-else class="text-body-1 sin-publicidad__lead">
        Elegí un pago único, sin renovación, o un aporte mensual que podés cancelar cuando quieras.
        El plan funciona en todos tus dispositivos.
      </p>
      <!-- Ley 17.250 art. 16: in sight on the page that sells. -->
      <WithdrawalLink place="checkout" class="mt-4" />
    </header>

    <!-- Back from the payment page -->
    <LoadingState v-if="returnState === 'confirming'" class="mb-6" label="Confirmando tu pago…" />
    <VAlert
      v-else-if="returnState === 'approved'"
      type="success"
      variant="tonal"
      class="mb-6"
      role="status"
    >
      <div class="font-weight-bold mb-1">¡Gracias por tu aporte!</div>
      <span v-if="summary?.until">
        Tu cuenta no tiene anuncios hasta el {{ formatDay(summary.until) }}.
      </span>
      <template v-if="store.user?.email">Te mandamos la confirmación por correo.</template>
      <p v-if="tierAtLeast(summary?.tier, 'completo')" class="mt-2 mb-0">
        Ya podés ver y descargar completos los
        <NuxtLink to="/contactos-inmobiliarios-uruguay">teléfonos de inmobiliarias</NuxtLink>, los
        <NuxtLink to="/contactos-autos-uruguay">de quienes venden autos</NuxtLink> y los
        <NuxtLink to="/contactos-productos-uruguay">de quienes venden productos usados</NuxtLink>.
      </p>
      <p v-if="summary?.tier === 'empresa'" class="mt-2 mb-0">
        <NuxtLink :to="localePath('/cuenta') + '?tab=api'"
          >Gestioná tus claves y el monitor de competencia</NuxtLink
        >.
      </p>
    </VAlert>
    <VAlert
      v-else-if="returnState === 'verify'"
      type="info"
      variant="tonal"
      class="mb-6"
      role="status"
    >
      <p class="mb-3">
        Iniciá sesión para consultar el estado de tu pago y activar el aporte si ya se acreditó.
      </p>
      <VBtn color="primary" variant="flat" class="text-none" @click="claimSignIn">
        Consultar mi pago
      </VBtn>
    </VAlert>
    <VAlert
      v-else-if="returnState === 'claim'"
      type="success"
      variant="tonal"
      class="mb-6"
      role="status"
      data-testid="claim-step"
    >
      <div class="font-weight-bold mb-1">¡Gracias por tu aporte! Falta un paso</div>
      <p class="mb-3">
        Iniciá sesión (Google, Discord o correo) para activarlo en tu cuenta: así queda sin anuncios
        en el celular, la compu y donde entres. El pago ya está hecho.
      </p>
      <p v-if="paidEmail" class="mb-3" data-testid="paid-email">
        <span>Correo que escribiste al pagar:</span> <b class="notranslate">{{ paidEmail }}</b
        >. <span>Si tiene un error, activá el aporte ahora: el recordatorio no te llegaría.</span>
      </p>
      <VBtn color="primary" variant="flat" class="text-none" @click="claimSignIn">
        Activar mi aporte
      </VBtn>
    </VAlert>
    <VAlert
      v-else-if="returnState === 'pending'"
      type="info"
      variant="tonal"
      class="mb-6"
      role="status"
    >
      <div class="font-weight-bold mb-1">Tu pago está pendiente</div>
      Si pagaste en efectivo (Abitab o RedPagos) o el medio de pago lo está revisando, la cuenta
      queda sin anuncios sola apenas se acredite.
      <template v-if="needsClaim">
        Iniciá sesión ahora y se activa en tu cuenta apenas se acredite.
        <VBtn variant="text" size="small" class="ml-1 text-none" @click="claimSignIn">
          Iniciar sesión
        </VBtn>
        <p v-if="paidEmail" class="mt-2 mb-0" data-testid="paid-email">
          <span>Correo que escribiste al pagar:</span> <b class="notranslate">{{ paidEmail }}</b
          >. <span>Si tiene un error, iniciá sesión ahora: el recordatorio no te llegaría.</span>
        </p>
      </template>
      <template v-else>No tenés que hacer nada más.</template>
    </VAlert>
    <VAlert
      v-else-if="returnState === 'failed'"
      type="warning"
      variant="tonal"
      class="mb-6"
      role="status"
    >
      <div class="font-weight-bold mb-1">El pago no se completó</div>
      No se te cobró nada. Podés intentarlo de nuevo, con otro medio si querés.
    </VAlert>
    <VAlert
      v-else-if="returnState === 'missing'"
      type="warning"
      variant="tonal"
      class="mb-6"
      role="status"
      data-testid="ad-free-missing"
    >
      <div class="font-weight-bold mb-1">No encontramos ese pago en esta cuenta</div>
      <p class="mb-2">
        Si pagaste, no pagues de nuevo: entrá con una cuenta que tenga el mismo correo que usaste en
        Mercado Pago o PayPal, o escribinos y lo activamos.
      </p>
      <p v-if="store.user?.email && !store.user.emailVerified" class="mb-2">
        El correo de esta cuenta está sin verificar: abrí el enlace que te mandamos al crearla y
        volvé a revisar.
      </p>
      <VBtn variant="text" size="small" class="text-none" @click="recheck">Volver a revisar</VBtn>
      <VBtn variant="text" size="small" class="text-none" :to="localePath('/contacto')">
        Escribinos
      </VBtn>
      <VBtn variant="text" size="small" class="text-none" @click="startOver">
        No pagué, ver la oferta
      </VBtn>
    </VAlert>
    <VAlert
      v-else-if="returnState === 'unknown'"
      type="info"
      variant="tonal"
      class="mb-6"
      role="status"
    >
      <p class="mb-2">
        Todavía no tenemos la confirmación {{ returnProviderName }}. Puede tardar hasta 10 minutos:
        no hace falta que pagues de nuevo.
      </p>
      <p v-if="needsClaim || !hasAccount" class="mb-2">
        Iniciá sesión: si el pago se acreditó, el aporte se activa en tu cuenta.
      </p>
      <p v-else class="mb-2">
        Si el pago se acreditó, los anuncios se quitan automáticamente de tu cuenta.
      </p>
      <VBtn
        v-if="needsClaim || !hasAccount"
        variant="text"
        size="small"
        class="text-none"
        @click="claimSignIn"
      >
        Iniciar sesión
      </VBtn>
      <VBtn variant="text" size="small" class="text-none" @click="confirmReturn">
        Volver a revisar
      </VBtn>
    </VAlert>

    <VAlert
      v-if="summary?.active && returnState !== 'approved'"
      type="success"
      variant="tonal"
      class="mb-6"
    >
      <template v-if="summary.complimentary">
        Tu cuenta es del equipo del sitio: no tiene anuncios.
      </template>
      <template v-else>
        Tu cuenta no tiene anuncios hasta el <strong>{{ formatDay(summary.until!) }}</strong
        ><template v-if="!liveSubscriptions.length"
          >. Si aportás de nuevo, los {{ AD_FREE_MONTHS }} meses nuevos se suman al final.</template
        ><template v-else>, y se extiende con cada cobro mensual.</template>
        <p v-if="summary.tier === 'empresa' && summary.empresaUntil" class="mt-2 mb-0">
          Plan Empresa hasta el <strong>{{ formatDay(summary.empresaUntil) }}</strong
          >: descargas de hasta {{ EMPRESA_ROWS }} contactos, la API con el cupo Empresa y el
          <NuxtLink :to="localePath('/empresas')">monitor de competencia</NuxtLink>.
        </p>
        <p v-else-if="summary.tier === 'completo' && summary.completoUntil" class="mt-2 mb-0">
          Plan Completo hasta el <strong>{{ formatDay(summary.completoUntil) }}</strong
          >: los teléfonos completos de las
          <NuxtLink :to="localePath('/contactos-inmobiliarios-uruguay')">inmobiliarias</NuxtLink>,
          de
          <NuxtLink :to="localePath('/contactos-autos-uruguay')">quienes venden autos</NuxtLink> y
          de
          <NuxtLink :to="localePath('/contactos-productos-uruguay')"
            >quienes venden productos</NuxtLink
          >, con sus descargas y avisos.
        </p>
      </template>
    </VAlert>

    <!-- The monthly donation that charges: what, how much, when next, and the way out. -->
    <VAlert
      v-for="sub in liveSubscriptions"
      :key="sub.orderId"
      type="info"
      variant="tonal"
      class="mb-6"
      data-testid="ad-free-subscription"
    >
      <VChip
        v-if="sub.founder"
        size="small"
        color="primary"
        variant="flat"
        prepend-icon="mdi-star"
        class="mb-2"
        data-testid="ad-free-founder-badge"
        >Socio fundador</VChip
      >
      <div class="font-weight-bold mb-1">
        Aporte mensual: plan {{ PLAN_NAME[sub.plan] }},
        {{ formatAdFreeAmount(sub.amount, sub.currency) }} por mes con
        {{ PROVIDER_LABEL[sub.provider].name }}
      </div>
      <span v-if="sub.status === 'paused'">
        Está en pausa: {{ PROVIDER_LABEL[sub.provider].name }} no lo está cobrando.
      </span>
      <span v-else-if="sub.nextChargeAt">Próximo cobro: {{ formatDay(sub.nextChargeAt) }}.</span>
      <span v-else>Se cobra todos los meses.</span>
      <div class="mt-2">
        <VBtn
          variant="text"
          size="small"
          class="text-none"
          color="link"
          data-testid="ad-free-cancel-open"
          @click="cancelTarget = sub.orderId"
        >
          Dejar de aportar todos los meses
        </VBtn>
      </div>
    </VAlert>
    <ConfirmRemoveDialog
      :model-value="Boolean(cancelTarget)"
      title="¿Dejar de aportar todos los meses?"
      :text="cancelText"
      action="Dejar de aportar"
      :loading="cancelling"
      @update:model-value="open => !open && (cancelTarget = '')"
      @confirm="cancelSubscription"
    />
    <VAlert v-if="cancelError" type="error" variant="tonal" density="compact" class="mb-6">
      {{ cancelError }}
    </VAlert>

    <VAlert v-if="!providers.length" type="info" variant="tonal" density="compact">
      Los aportes todavía no están habilitados. Mientras tanto podés apoyar el sitio desde la
      portada, con una donación que no quita los anuncios.
    </VAlert>

    <!-- Spacing is owned here, not by utility classes: 8px inside a group, 24px between groups
         (DESIGN.md). A utility on an element whose class also sets that side loses silently;
         tests/unit/utilitySpacingConflict.test.ts catches it. -->
    <div v-else-if="showCheckout" class="sin-publicidad__form" :inert="paying">
      <!-- «Socio fundador», the launch price of the monthly donation (utils/adFree.ts
           AD_FREE_FOUNDER). The numbers are the server's, counted from real payments, and the
           close is a fixed date the checkout enforces: true scarcity, a true deadline, the normal
           price as the anchor and the one true loss (the price holds only while the subscription
           does). Not for whoever already pays monthly, nor on the way back from a payment. -->
      <VSkeletonLoader
        v-if="founderPending"
        type="heading, sentences, paragraph, button"
        class="sin-publicidad__founder sin-publicidad__founder-wait"
        aria-label="Cargando la oferta"
        data-testid="ad-free-founder-wait"
      />
      <section
        v-if="founderShown && founder"
        class="sin-publicidad__founder"
        aria-labelledby="founder-title"
        data-testid="ad-free-founder"
      >
        <p class="sin-publicidad__founder-eyebrow">
          Oferta de lanzamiento · {{ founderSpotsText(founder) }}
        </p>
        <h2
          v-if="founderPath === 'once'"
          id="founder-title"
          class="cu-block-title sin-publicidad__founder-title"
        >
          Socio fundador, {{ FOUNDER_MONTHS }} meses sin anuncios:
          <span>{{ founderOnceText }}</span>
        </h2>
        <h2 v-else id="founder-title" class="cu-block-title sin-publicidad__founder-title">
          Socio fundador, sin anuncios:
          <s class="sin-publicidad__was"><span class="d-sr-only">antes </span>{{ monthlyWas }}</s>
          {{ ' ' }}<span>{{ founderPriceText }}</span> al mes
        </h2>
        <ul v-if="founderPath === 'once'" class="cu-list-reset sin-publicidad__founder-list">
          <li>
            <VIcon color="success" size="18" aria-hidden="true">mdi-check</VIcon>
            <span
              >Por el mismo aporte recibís {{ AD_FREE_FOUNDER_ONCE.months }} meses sin anuncios en
              lugar de {{ AD_FREE_MONTHS }}. Después de la oferta, el mismo aporte da
              {{ AD_FREE_MONTHS }} meses: si esperás, perdés un año entero.</span
            >
          </li>
          <li>
            <VIcon color="success" size="18" aria-hidden="true">mdi-check</VIcon>
            <span>Un solo pago, sin renovación ni cobros automáticos.</span>
          </li>
          <li>
            <VIcon color="success" size="18" aria-hidden="true">mdi-check</VIcon>
            <span>Pagás sin crear una cuenta antes.</span>
          </li>
        </ul>
        <ul v-else class="cu-list-reset sin-publicidad__founder-list">
          <li>
            <VIcon color="success" size="18" aria-hidden="true">mdi-check</VIcon>
            <span
              >El precio queda congelado mientras sigas aportando. Si lo cancelás y volvés, se paga
              el precio normal.</span
            >
          </li>
          <li>
            <VIcon color="success" size="18" aria-hidden="true">mdi-check</VIcon>
            <span>Lo cancelás cuando quieras desde esta página, con un botón.</span>
          </li>
          <li>
            <VIcon color="success" size="18" aria-hidden="true">mdi-check</VIcon>
            <span>Tu cuenta queda como socio fundador del sitio.</span>
          </li>
        </ul>
        <VProgressLinear
          v-if="founder.taken >= FOUNDER_COUNT_SHOWN"
          :model-value="(founder.taken / founder.spots) * 100"
          color="primary"
          height="8"
          rounded
          class="sin-publicidad__founder-progress"
          :aria-label="`${founder.taken} de ${founder.spots} lugares ocupados`"
        />
        <p class="sin-publicidad__founder-meta">
          La oferta {{ founderCloseText(founder.daysLeft) }} (el
          {{ founderCloseDate(founder.endsAt) }}) o cuando se completen los
          {{ founder.spots }} lugares.<template v-if="founderJoinedAgo">
            El último socio fundador se sumó {{ founderJoinedAgo }}.</template
          >
        </p>
        <VBtn
          v-if="!founderChosen"
          color="primary"
          variant="flat"
          class="text-none sin-publicidad__founder-cta"
          data-testid="ad-free-founder-choose"
          @click="chooseFounder"
        >
          <span v-if="founderPath === 'once'"
            >Quiero los {{ AD_FREE_FOUNDER_ONCE.months }} meses</span
          >
          <span v-else>Quiero ser socio fundador</span>
        </VBtn>
        <p v-else class="sin-publicidad__founder-chosen" role="status">
          <VIcon color="success" size="18" aria-hidden="true">mdi-check-circle</VIcon>
          Elegiste la oferta de socio fundador: confirmá el pago abajo.
        </p>
      </section>

      <!-- Two payment media as two pressable tiles (currency + what each accepts): the choice
           reads at a glance and wraps on a phone, which a segmented toggle did not. -->
      <template v-if="!founderOnly">
        <div
          v-if="providers.length > 1"
          class="sin-publicidad__providers"
          role="group"
          aria-label="Moneda y medio de pago"
        >
          <button
            v-for="p in providers"
            :key="p"
            type="button"
            class="sin-publicidad__provider"
            :class="{ 'is-active': provider === p }"
            :aria-pressed="provider === p"
            @click="provider = p"
          >
            <span class="sin-publicidad__provider-name">{{ PROVIDER_LABEL[p].toggle }}</span>
            <span class="sin-publicidad__provider-methods">{{ paymentMethods(p) }}</span>
          </button>
        </div>
        <p v-else class="text-body-2 text-medium-emphasis">
          {{ paymentMethods(provider) }}
        </p>

        <!-- Once (twelve months, the cheap option) or every month (a subscription, lower first
           step). Monthly is a fixed plan: no free amount. -->
        <VBtnToggle
          v-model="period"
          mandatory
          divided
          variant="outlined"
          color="primary"
          class="sin-publicidad__period"
          aria-label="Frecuencia del aporte"
          data-testid="ad-free-period"
        >
          <VBtn value="once" class="text-none">Una vez</VBtn>
          <VBtn value="month" class="text-none">Todos los meses</VBtn>
        </VBtnToggle>

        <!-- The plans, dearest first: the price read first anchors the next ones (Suk, Lee and
           Lichtenstein 2012). Completo is labelled «Recomendado», never «el más elegido»: there is no
           data that says so. Which one starts selected depends on where the reader came from
           (`?plan=`), Lector by default. -->
        <div v-if="directPlan" class="sin-publicidad__group">
          <p class="text-h6 font-weight-bold" aria-live="polite" data-testid="direct-price">
            {{ formatAdFreeAmount(planPrice(directPlan), limits.currency) }}
            <span v-if="period === 'month'">por mes hasta que canceles</span>
            <span v-else>por {{ AD_FREE_MONTHS }} meses, sin renovación</span>
          </p>
          <p v-if="annualSaving > 0" class="text-body-2">
            Ahorro frente a {{ AD_FREE_MONTHS }} pagos mensuales del mismo plan:
            <b>{{ formatAdFreeAmount(annualSaving, limits.currency) }}</b
            >.
          </p>
          <VBtn
            variant="text"
            color="link"
            class="text-none sin-publicidad__other"
            data-testid="compare-plans"
            @click="comparePlans = true"
          >
            {{ period === 'once' ? 'Ver otros planes y montos' : 'Comparar los tres planes' }}
          </VBtn>
        </div>
        <VRadioGroup
          v-else
          v-model="plan"
          class="sin-publicidad__plans"
          color="primary"
          hide-details
          aria-label="Plan"
        >
          <VRadio
            v-for="p in PLANS_SHOWN"
            :key="p.id"
            :value="p.id"
            class="sin-publicidad__plan"
            :class="{ 'is-active': plan === p.id, 'is-recommended': p.id === 'completo' }"
            :data-testid="`plan-${p.id}`"
          >
            <!-- A <label> takes phrasing content only: spans laid out as blocks by the CSS. -->
            <template #label>
              <span class="sin-publicidad__plan-body">
                <span class="sin-publicidad__plan-head">
                  <span class="sin-publicidad__plan-name">{{ p.name }}</span>
                  <VChip
                    v-if="p.id === 'completo'"
                    size="small"
                    color="primary"
                    variant="flat"
                    class="sin-publicidad__plan-badge"
                    >Recomendado</VChip
                  >
                  <VChip
                    v-else-if="isFounderPlan(p.id)"
                    size="small"
                    color="primary"
                    variant="tonal"
                    class="sin-publicidad__plan-badge"
                  >
                    <span v-if="period === 'month'">Precio fundador</span>
                    <span v-else>{{ AD_FREE_FOUNDER_ONCE.months }} meses</span>
                  </VChip>
                </span>
                <span class="sin-publicidad__plan-for">{{ p.for }}</span>
                <span class="sin-publicidad__plan-price">
                  <template v-if="period === 'month' && isFounderPlan(p.id)">
                    <span class="d-sr-only">antes</span>
                    <s class="sin-publicidad__was">{{ monthlyWas }}</s>
                  </template>
                  {{ formatAdFreeAmount(planPrice(p.id), limits.currency) }}
                </span>
                <span
                  v-if="period === 'month' && isFounderPlan(p.id)"
                  class="sin-publicidad__plan-month"
                >
                  por mes · precio de socio fundador, congelado mientras sigas; lo cancelás cuando
                  quieras
                </span>
                <span v-else-if="period === 'month'" class="sin-publicidad__plan-month">
                  por mes · se cobra todos los meses, lo cancelás cuando quieras
                </span>
                <span v-else class="sin-publicidad__plan-month">
                  {{ monthlyEquivalent(planPrice(p.id), limits.currency, onceMonths(p.id)) }} por
                  mes · pago único por {{ onceMonths(p.id) }} meses
                </span>
                <span class="sin-publicidad__plan-list">
                  <span v-for="line in p.lines" :key="line" class="sin-publicidad__plan-line">
                    <VIcon color="success" size="18" aria-hidden="true">mdi-check</VIcon>
                    <span>{{ line }}</span>
                  </span>
                </span>
              </span>
            </template>
          </VRadio>
        </VRadioGroup>

        <div
          v-if="period === 'once' && (!directPlan || (reachedPlan && reachedPlan !== plan))"
          class="sin-publicidad__group"
        >
          <VBtn
            v-if="!directPlan && plan !== 'otro'"
            variant="text"
            size="small"
            class="text-none sin-publicidad__other"
            @click="plan = 'otro'"
          >
            Prefiero aportar otro monto
          </VBtn>
          <template v-else-if="plan === 'otro'">
            <VTextField
              v-model="custom"
              variant="filled"
              type="number"
              inputmode="decimal"
              :min="limits.min"
              :max="limits.max"
              :step="limits.decimals ? '0.01' : '1'"
              :prefix="limits.currency === 'USD' ? 'US$' : '$'"
              :label="`Tu monto (mínimo ${formatAdFreeAmount(limits.min, limits.currency)})`"
              :error-messages="customError ? [customError] : []"
              hide-details="auto"
              density="comfortable"
              class="sin-publicidad__amount"
              autofocus
              @keydown.enter.prevent="start"
            />
            <p v-if="validAmount" class="text-body-2" data-testid="plan-reached">
              Con este monto, tu cuenta queda en plan
              <strong>{{ PLAN_NAME[reachedPlan ?? 'lector'] }}</strong
              >. <span>Duración: {{ onceMonthsNow }} meses.</span>
            </p>
          </template>
          <p
            v-if="plan !== 'otro' && reachedPlan && reachedPlan !== plan"
            class="text-body-2"
            data-testid="plan-reached"
          >
            Sumado a lo que aportaste este año, tu cuenta queda en plan
            <strong>{{ PLAN_NAME[reachedPlan] }}</strong
            >.
          </p>
        </div>
      </template>

      <div class="sin-publicidad__group">
        <!-- Opt-in, unticked: the one email the day after if the payment does not finish
             (server/tasks/adfree/reminders.ts). Only with an account: a guest order has no address. -->
        <VCheckbox
          v-if="hasAccount && store.user?.email"
          v-model="remindIfUnpaid"
          density="compact"
          hide-details
          class="sin-publicidad__remind"
          data-testid="ad-free-remind"
          label="Si el pago no se completa, avisame una vez por correo"
        />
        <!-- One button, signed in or not: paying needs no account. The sign-in comes after, to put
             the benefit on the account (POST /api/me/ad-free/claim). -->
        <!-- A monthly donation needs an account (to see and cancel it here): signed out, the
             button signs in first and comes back to the same choice. -->
        <VBtn
          v-if="period === 'month' && !hasAccount"
          color="primary"
          size="large"
          block
          class="text-none sin-publicidad__cta"
          data-testid="ad-free-pay"
          @click="monthlySignIn"
        >
          Iniciá sesión para continuar
        </VBtn>
        <!-- The card, here: no other page, no account, no sign-in. -->
        <template v-else-if="cardOffered && validAmount && !checkingPrice">
          <CardPayment
            v-if="cardOpen"
            :key="cardKey"
            :public-key="cardPublicKey"
            :amount="validAmount"
            :email="store.user?.email ?? ''"
            :submit-label="`Pagar ${formatAdFreeAmount(validAmount, limits.currency)}`"
            :pay="payWithCard"
            @ready="countApoyo('tarjeta')"
            @unavailable="cardUnavailable"
          />
          <VBtn
            v-else
            color="primary"
            size="large"
            block
            prepend-icon="mdi-credit-card-outline"
            class="text-none sin-publicidad__cta"
            data-testid="ad-free-card"
            @click="cardOpen = true"
          >
            <span
              >Pagar con tarjeta:
              <b>{{ formatAdFreeAmount(validAmount, limits.currency) }}</b></span
            >
          </VBtn>
          <VBtn
            variant="text"
            block
            class="text-none sin-publicidad__cta"
            :loading="starting"
            data-testid="ad-free-pay"
            @click="start"
          >
            Pagar con saldo de Mercado Pago, Abitab o RedPagos
          </VBtn>
        </template>
        <VBtn
          v-else
          color="primary"
          size="large"
          block
          class="text-none sin-publicidad__cta"
          :loading="starting || checkingPrice"
          :disabled="!validAmount || checkingPrice"
          data-testid="ad-free-pay"
          @click="start"
        >
          <span v-if="validAmount">
            <span>{{ PROVIDER_LABEL[provider].give }}</span>
            {{ ' ' }}<b>{{ formatAdFreeAmount(validAmount, limits.currency) }}</b>
            <template v-if="period === 'month'"> al mes</template>
          </span>
          <span v-else>Elegí un monto</span>
        </VBtn>
        <!-- Under the button that was pressed: above the card form nobody saw why it was refused. -->
        <VAlert
          v-if="error"
          ref="errorBox"
          type="error"
          variant="tonal"
          density="compact"
          data-testid="ad-free-error"
        >
          {{ error }}
        </VAlert>
        <!-- Before charging, once: the address is where the reminder to activate goes. -->
        <VAlert
          v-if="emailDoubt && cardOffered"
          ref="emailDoubtBox"
          type="warning"
          variant="tonal"
          density="compact"
          data-testid="ad-free-email-doubt"
        >
          <div class="font-weight-bold">Revisá tu correo. Este intento no te cobró nada.</div>
          <div>
            <span>Escribiste:</span> <b class="notranslate">{{ emailDoubt.typed }}</b>
          </div>
          <div>
            <span>Puede ser:</span> <b class="notranslate">{{ emailDoubt.suggestion }}</b>
          </div>
          <div>Corregilo en el formulario. Si está bien, volvé a tocar el botón de pagar.</div>
        </VAlert>
        <p v-if="!hasAccount && period === 'month'" class="text-body-2 text-medium-emphasis">
          Con una cuenta (Google, Discord o correo) ves el aporte mensual acá y lo cancelás con un
          botón, cuando quieras.
        </p>
        <p v-else-if="!hasAccount" class="text-body-2 text-medium-emphasis">
          Para pagar no hace falta cuenta. Después iniciás sesión (Google, Discord o correo) y el
          beneficio queda en tu cuenta, en todos tus dispositivos.
        </p>
        <VBtn
          v-if="founderOnly"
          variant="text"
          color="link"
          class="text-none sin-publicidad__other"
          data-testid="founder-other-plans"
          @click="allPlans = true"
        >
          Ver otros planes, montos y medios de pago
        </VBtn>
      </div>

      <ul class="sin-publicidad__trust cu-list-reset" aria-label="Garantías del aporte">
        <li>
          <VIcon size="16">mdi-lock</VIcon>
          La tarjeta la procesa {{ PROVIDER_LABEL[provider].name }}: nosotros nunca la vemos.
        </li>
        <li v-if="period === 'month'">
          <VIcon size="16">mdi-calendar-check</VIcon>
          Lo cancelás desde esta página cuando quieras; lo ya pagado sigue hasta fin de su mes.
        </li>
        <li v-else>
          <VIcon size="16">mdi-calendar-check</VIcon>
          Pago único: sin renovación ni cobros automáticos.
        </li>
        <li>
          <VIcon size="16">mdi-cash-refund</VIcon>
          <span>
            Si te arrepentís, te lo devolvemos completo. Podés solicitar la devolución con el
            <!-- eslint-disable-next-line vue/max-attributes-per-line -->
            <NuxtLink :to="localePath(WITHDRAWAL_PATH)" class="cu-link"
              ><span lang="es" translate="no">{{ WITHDRAWAL_LABEL }}</span></NuxtLink
            >.
            <span
              >Tenés 10 días corridos si pagaste desde el 1/1/2027, o 5 días hábiles si pagaste
              antes.</span
            >
          </span>
        </li>
      </ul>
    </div>

    <section class="cu-gap-above sin-publicidad__why" aria-labelledby="sp-why">
      <h2 id="sp-why" class="cu-block-title mb-3">Por qué aportar</h2>
      <p class="text-body-1">
        Cambio Uruguay es gratis y se sostiene con los anuncios: las cotizaciones de más de 40 casas
        de cambio, las herramientas, las alertas y los directorios siguen gratis para todos, aportes
        o no. El aporte paga los servidores y el tiempo de mantener todo eso al día, y a cambio te
        da lo de tu plan.
      </p>
    </section>

    <section v-if="summary?.donations.length" class="cu-gap-above" aria-labelledby="sp-history">
      <h2 id="sp-history" class="cu-block-title mb-3">Tus aportes</h2>
      <VTable density="comfortable" class="cu-mobile-cards sin-publicidad__table">
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Monto</th>
            <th scope="col">Medio</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(d, i) in summary.donations" :key="i">
            <td data-label="">{{ formatDay(d.approvedAt || d.createdAt) }}</td>
            <td data-label="Monto">{{ formatAdFreeAmount(d.amount, d.currency) }}</td>
            <td data-label="Medio">
              {{ PROVIDER_LABEL[d.provider].name
              }}{{ d.months === 1 ? ' · mensual' : ` · ${d.months} meses` }}
            </td>
            <td data-label="Estado">{{ STATUS_LABEL[d.status] }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <section class="cu-gap-above" aria-labelledby="sp-faq">
      <h2 id="sp-faq" class="cu-block-title mb-3">Preguntas</h2>
      <FaqPanels :items="questions" />
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import CardPayment from '~/components/account/CardPayment.vue'
import { countApoyo, currentApoyoArm, rememberApoyoOrigin } from '~/composables/useApoyo'
import { scrollMotion } from '~/utils/motionPresets'
import type { FaqInput } from '~/utils/faqEntries'
import type { AdFreeSummary } from '~/composables/useAdFree'
import {
  adFreeItems,
  initialOffer,
  monthlyReturnPath,
  type AdFreeItemChoice,
  FOUNDER_COUNT_SHOWN,
  founderCloseDate,
  founderCloseText,
  founderSpotsText,
  joinedAgoText,
  monthlyEquivalent,
} from '~/utils/adFreeFunnel'
import { hasAdFreeAccount } from '~/composables/useAdFreeOffer'
import { API_PLAN_LIMITS, formatCount } from '~/utils/apiKeys'
import { LEAD_EXPORT_LIMITS } from '~/utils/propertyLeads'
import { LEAD_ALERT_LIMITS } from '~/utils/leadAlerts'
import { PANEL_LIMITS } from '~/utils/propertyPanel'
import {
  AD_FREE_AMOUNTS,
  AD_FREE_FOUNDER,
  AD_FREE_FOUNDER_ONCE,
  AD_FREE_MONTHLY_PRICE,
  AD_FREE_MONTHS,
  AD_FREE_PLAN_MIN,
  AD_FREE_PLAN_ORDER,
  formatAdFreeAmount,
  isFounderOnceAmount,
  tierAtLeast,
  tierUntil,
  validateAmount,
  type AdFreeCurrency,
  type AdFreePeriod,
  type AdFreePlan,
  type AdFreeProvider,
  type DonationStatus,
} from '~/utils/adFree'
import {
  forgetCardTry,
  forgetClaim,
  readCardTry,
  readClaim,
  readClaims,
  rememberCardTry,
  rememberClaim,
} from '~/utils/adFreeClaim'
import { emailDomainSuggestion } from '~/utils/emailTypo'
import { serverMessage } from '~/utils/serverMessage'
import { WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '~/utils/withdrawal'

// Account plumbing under /cuenta: no ads, no edge cache, out of the sitemap and of Clarity by the
// /cuenta prefix (utils/ads.ts, utils/edgeCache.ts, utils/sitemapFilters.ts, utils/clarityPolicy.ts).
// No `auth` middleware on purpose: the offer is readable and payable signed out (a guest order,
// claimed by the account the buyer signs in with afterwards: utils/adFreeClaim.ts).
useSeoMeta({
  title: 'Navegá sin anuncios',
  description:
    'Una vez por 12 meses o todos los meses: sin anuncios, los teléfonos de las mesas de contactos o el plan Empresa, en todos tus dispositivos.',
  robots: 'noindex, nofollow',
})

const PROVIDER_LABEL: Record<
  AdFreeProvider,
  { name: string; give: string; toggle: string; methods: string }
> = {
  mercadopago: {
    name: 'Mercado Pago',
    give: 'Aportar con Mercado Pago:',
    toggle: 'Pesos · Mercado Pago',
    methods: 'Tarjetas uruguayas, saldo de Mercado Pago, Abitab o RedPagos.',
  },
  paypal: {
    name: 'PayPal',
    give: 'Aportar con PayPal:',
    toggle: 'Dólares · PayPal',
    methods: 'Tarjetas del exterior o tu cuenta PayPal.',
  },
}

function paymentMethods(medium: AdFreeProvider) {
  if (period.value === 'month' && medium === 'mercadopago') {
    return 'Elegí en Mercado Pago un medio para los cobros mensuales.'
  }
  return PROVIDER_LABEL[medium].methods
}

const STATUS_LABEL: Record<DonationStatus, string> = {
  approved: 'Acreditado',
  pending: 'Pendiente',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
  refunded: 'Devuelto',
  charged_back: 'Desconocido por el banco',
}

const store = useAuthStore()
const localePath = useLocalePath()
const termsPath = computed(() => localePath('/empresas') + '#condiciones')
const route = useRoute()
const router = useRouter()
const track = useTrack()
const { authFetch } = useAuthFetch()
const { summary, refresh } = useAdFree()

const configured = (useRuntimeConfig().public.adFree ?? {}) as Partial<
  Record<AdFreeProvider, boolean>
> & { mercadopagoPublicKey?: string }
const providers = computed(() => (['mercadopago', 'paypal'] as const).filter(p => configured[p]))
const initial = initialOffer(route.query, providers.value)
const provider = ref<AdFreeProvider>(initial.provider)
const limits = computed(() => AD_FREE_AMOUNTS[provider.value])

const EMPRESA_ROWS = LEAD_EXPORT_LIMITS.empresa.rows.toLocaleString('es-UY')
const EMPRESA_PER_HOUR = LEAD_EXPORT_LIMITS.empresa.perHour
const STANDARD_ROWS = LEAD_EXPORT_LIMITS.standard.rows.toLocaleString('es-UY')

const PLAN_NAME: Record<AdFreePlan, string> = {
  lector: 'Lector',
  completo: 'Completo',
  empresa: 'Empresa',
}

/** «$ 199 Lector, $ 590 Completo y $ 2.000 Empresa» in one currency. */
function planLadder(currency: AdFreeCurrency): string {
  const parts = AD_FREE_PLAN_ORDER.map(
    p => `${formatAdFreeAmount(AD_FREE_PLAN_MIN[p][currency], currency)} ${PLAN_NAME[p]}`
  )
  return `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}`
}

const contactLink = { to: '/contacto', label: 'Escribinos' }

/** A computed list: the first answer names the payment method the reader has selected. */
const questions = computed<FaqInput[]>(() => [
  {
    question: '¿Es una suscripción?',
    answer:
      'Lo elegís vos:\n' +
      `- «Una vez»: no. Pagás una vez, la cuenta queda sin anuncios ${AD_FREE_MONTHS} meses (${AD_FREE_FOUNDER_ONCE.months} si sos socio fundador) y no hay cobros automáticos.\n` +
      `- «Todos los meses»: sí. ${PROVIDER_LABEL[provider.value].name} te cobra el plan cada mes hasta que lo canceles.\n` +
      'La tarjeta la guarda el medio de pago, nunca nosotros.',
  },
  {
    question: '¿Qué es ser socio fundador?',
    answer:
      'La oferta de lanzamiento del plan Lector:\n' +
      `- Un solo pago: ${formatAdFreeAmount(AD_FREE_PLAN_MIN.lector.UYU, 'UYU')} (o ${formatAdFreeAmount(AD_FREE_PLAN_MIN.lector.USD, 'USD')}) por ${AD_FREE_FOUNDER_ONCE.months} meses en vez de ${AD_FREE_MONTHS}.\n` +
      `- Todos los meses: ${formatAdFreeAmount(AD_FREE_FOUNDER.price.UYU, 'UYU')} (o ${formatAdFreeAmount(AD_FREE_FOUNDER.price.USD, 'USD')}) por mes en vez de ${formatAdFreeAmount(AD_FREE_MONTHLY_PRICE.lector.UYU, 'UYU')}.\n` +
      `- Cupo: los primeros ${AD_FREE_FOUNDER.spots}, hasta el ${founderCloseDate(AD_FREE_FOUNDER.endsAt)}. Un lugar se ocupa con un pago acreditado, y el contador de esta página cuenta pagos reales.\n` +
      '- Duración del precio mensual: se mantiene mientras la suscripción siga activa. Si la cancelás, un aporte nuevo va al precio normal.',
  },
  {
    question: '¿Cómo cancelo el aporte mensual?',
    answer:
      'En esta página, con tu cuenta iniciada: «Dejar de aportar todos los meses».\n' +
      'No se te cobra más, y lo que ya pagaste sigue hasta el final de su mes. También podés cancelarlo desde Mercado Pago o PayPal; acá se ve solo.',
  },
  {
    question: 'Pagué sin cuenta, ¿cómo lo activo?',
    answer:
      'Al volver del pago te pedimos iniciar sesión, y el aporte queda en esa cuenta. Si cerraste la página o pagaste desde otro dispositivo:\n' +
      '- Entrá con una cuenta cuyo correo sea el mismo que usaste en Mercado Pago o PayPal: se activa solo.\n' +
      '- Si no, volvé a esta página en el mismo navegador donde pagaste, o escribinos.',
    link: contactLink,
  },
  {
    question: `¿Qué pasa cuando terminan los ${AD_FREE_MONTHS} meses?`,
    answer: `Vuelven los anuncios. Si querés, podés aportar de nuevo; si lo hacés antes de que termine, los ${AD_FREE_MONTHS} meses nuevos se suman al final de los que te quedan.`,
  },
  {
    question: '¿Cómo se decide mi plan?',
    answer:
      'Depende de cómo aportás:\n' +
      '- Todos los meses: tenés el plan que elegiste. Los cobros mensuales no se suman para cambiar de nivel.\n' +
      `- Pagos únicos: se suma lo que aportaste en la misma moneda en los últimos ${AD_FREE_MONTHS} meses. Los mínimos son ${planLadder('UYU')} por Mercado Pago, o ${planLadder('USD')} por PayPal.\n` +
      `En Empresa las descargas de las mesas de contactos llegan a ${EMPRESA_ROWS} filas y ${EMPRESA_PER_HOUR} veces por hora, tus claves de la API pasan al cupo Empresa y se abre el monitor de competencia con una clave activa.\n` +
      'Cuando termina el plan, las claves que pasaron a Empresa con tu aporte vuelven al cupo gratis.',
    link: { to: '/empresas', label: 'La API para empresas' },
  },
  {
    question: 'Pagué en Abitab o RedPagos, ¿cuándo se activa?',
    answer:
      'Cuando Mercado Pago acredita el pago, en general en el mismo día. No tenés que hacer nada: la cuenta queda sin anuncios sola.',
  },
  {
    question: 'Aporté y sigo viendo anuncios',
    answer:
      'Fijate de haber iniciado sesión con la misma cuenta en ese dispositivo y recargá la página.\n' +
      'Si el pago quedó pendiente, se activa cuando se acredite. Si sigue igual, escribinos.',
    link: contactLink,
  },
  {
    question: '¿Me devuelven el aporte si me arrepiento?',
    answer:
      'Sí. Podés solicitarla en la página «Botón de arrepentimiento». Te devolvemos el aporte completo, como prevé la ley de relaciones de consumo (Ley 17.250, artículo 16). Tenés 10 días corridos si pagaste desde el 1/1/2027, o 5 días hábiles si pagaste antes.\n' +
      'La devolución la hace una persona, a mano. Al devolverlo, vuelven los anuncios.',
    link: { to: WITHDRAWAL_PATH, label: 'Solicitar la devolución' },
  },
  {
    question: '¿Qué datos guardan?',
    answer:
      'El monto, la fecha, el medio de pago y el identificador del pago que nos da Mercado Pago o PayPal, asociados a tu cuenta.\n' +
      'Los datos de la tarjeta los maneja el medio de pago: nosotros nunca los vemos.',
    link: { to: '/privacidad', label: 'Política de privacidad' },
  },
])

/** Dearest first (the anchor); each plan says who it is for and what it adds, in its own words. */
const PLANS_SHOWN: { id: AdFreePlan; name: string; for: string; lines: string[] }[] = [
  {
    id: 'empresa',
    name: PLAN_NAME.empresa,
    for: 'Para equipos que trabajan con los datos.',
    lines: [
      'Todo lo del plan Completo',
      `API con hasta ${formatCount(API_PLAN_LIMITS.business.perDay)} consultas diarias por clave`,
      'Monitor de competencia con correo verificado y una clave activa',
      `Descargas de hasta ${EMPRESA_ROWS} filas, ${EMPRESA_PER_HOUR} por hora`,
      `${LEAD_ALERT_LIMITS.empresa} búsquedas con aviso diario de contactos nuevos`,
      `Panel inmobiliario con hasta ${formatCount(PANEL_LIMITS.empresa.properties)} propiedades y ${PANEL_LIMITS.empresa.agencies} inmobiliarias`,
    ],
  },
  {
    id: 'completo',
    name: PLAN_NAME.completo,
    for: 'Para quien busca clientes, casa o auto.',
    lines: [
      'Sin anuncios en todo el sitio',
      'Teléfonos completos de inmobiliarias y de quienes venden autos',
      `Descargas en CSV (abre en Excel) y vCard de hasta ${STANDARD_ROWS} contactos`,
      `${LEAD_ALERT_LIMITS.completo} búsquedas con aviso diario de contactos nuevos`,
      `Panel inmobiliario con hasta ${PANEL_LIMITS.completo.properties} propiedades, ${PANEL_LIMITS.completo.agencies} inmobiliarias y resumen semanal`,
    ],
  },
  {
    id: 'lector',
    name: PLAN_NAME.lector,
    for: 'Para leer tranquilo.',
    lines: ['Sin anuncios en todo el sitio', 'En el celular, la compu y donde inicies sesión'],
  },
]

const plan = ref<AdFreePlan | 'otro'>(initial.plan)
const custom = ref('')
const period = ref<AdFreePeriod>(initial.period)
// Professional links already identify the product. Keep comparison one click away.
const comparePlans = ref(initial.plan === 'lector')
const directPlan = computed(() =>
  !comparePlans.value && (plan.value === 'completo' || plan.value === 'empresa') ? plan.value : null
)
const annualSaving = computed(() => {
  if (!directPlan.value || period.value !== 'once') return 0
  const currency = limits.value.currency
  return (
    AD_FREE_MONTHS * AD_FREE_MONTHLY_PRICE[directPlan.value][currency] -
    AD_FREE_PLAN_MIN[directPlan.value][currency]
  )
})
// ── «Socio fundador» ─────────────────────────────────────────────────────────────────────────
const {
  offer: founder,
  open: founderOpen,
  ready: founderReady,
  checked: founderChecked,
  reload: reloadFounder,
} = useFounderOffer()
/** The Lector card carries the founder offer while it is open: the price of the monthly one, the
 * time of the one-off. */
const isFounderPlan = (p: AdFreePlan | 'otro') => founderOpen.value && p === AD_FREE_FOUNDER.plan
/** A free amount of the Lector range is as good as its price: nobody gets less time for paying more. */
const founderApplies = computed(
  () =>
    isFounderPlan(plan.value) ||
    (founderOpen.value &&
      plan.value === 'otro' &&
      validAmount.value !== null &&
      isFounderOnceAmount(validAmount.value, limits.value.currency))
)
const checkingPrice = computed(() => plan.value === AD_FREE_FOUNDER.plan && !founderChecked.value)
const FOUNDER_MONTHS = AD_FREE_FOUNDER_ONCE.months
const onceMonths = (p: AdFreePlan | 'otro') => (isFounderPlan(p) ? FOUNDER_MONTHS : AD_FREE_MONTHS)
const onceMonthsNow = computed(() => (founderApplies.value ? FOUNDER_MONTHS : AD_FREE_MONTHS))
const founderOnceText = computed(() =>
  formatAdFreeAmount(AD_FREE_FOUNDER_ONCE.price[limits.value.currency], limits.value.currency)
)
/** Which founder offer leads the page: the one the link asked for, or the arm of the `apoyo` test.
 * Both stay available, at the same price for everybody. */
const arm = ref<ReturnType<typeof currentApoyoArm>>(null)
const initialFounderPath = initial.period === 'month' ? 'month' : 'once'
const founderPath = computed<'once' | 'month'>(() => {
  if (route.query.fundador === '1' || route.query.periodo === 'mes') return initialFounderPath
  return arm.value === 'b' ? 'once' : 'month'
})
const founderChosen = computed(() => founderApplies.value && period.value === founderPath.value)
const monthlyWas = computed(() =>
  formatAdFreeAmount(AD_FREE_MONTHLY_PRICE.lector[limits.value.currency], limits.value.currency)
)
const founderPriceText = computed(() =>
  formatAdFreeAmount(AD_FREE_FOUNDER.price[limits.value.currency], limits.value.currency)
)
const founderJoinedAgo = computed(() =>
  joinedAgoText(founder.value?.lastJoinedAt ?? null, Date.now())
)

const planPrice = (p: AdFreePlan) =>
  period.value === 'month' && isFounderPlan(p)
    ? AD_FREE_FOUNDER.price[limits.value.currency]
    : (period.value === 'month' ? AD_FREE_MONTHLY_PRICE : AD_FREE_PLAN_MIN)[p][
        limits.value.currency
      ]
watch(
  provider,
  () => {
    custom.value = ''
    error.value = ''
  },
  { flush: 'sync' }
)
watch(period, value => {
  // A subscription is a fixed plan: «otro monto» goes back to the cheapest.
  if (value === 'month' && plan.value === 'otro') plan.value = 'lector'
  error.value = ''
})

const customResult = computed(() =>
  plan.value === 'otro' ? validateAmount(provider.value, custom.value.trim()) : null
)
const customError = computed(() =>
  custom.value.trim() && customResult.value && customResult.value.ok === false
    ? customResult.value.error
    : ''
)
const validAmount = computed<number | null>(() => {
  if (plan.value !== 'otro') return planPrice(plan.value)
  return customResult.value?.ok ? customResult.value.amount : null
})

/** The plan this amount, added to what the account gave in the last twelve months, reaches. */
const reachedPlan = computed<AdFreePlan | null>(() => {
  // A monthly plan is what it says: nothing is added up.
  if (!validAmount.value || period.value === 'month') return null
  const now = new Date()
  const donations = [
    ...(summary.value?.donations ?? [])
      .filter(d => d.status === 'approved' && d.approvedAt && d.months !== 1)
      .map(d => ({ amount: d.amount, currency: d.currency, approvedAt: d.approvedAt as string })),
    { amount: validAmount.value, currency: limits.value.currency, approvedAt: now },
  ]
  let reached: AdFreePlan | null = null
  for (const p of AD_FREE_PLAN_ORDER) {
    if (tierUntil(donations, AD_FREE_PLAN_MIN[p], now)) reached = p
  }
  return reached
})

const starting = ref(false)
const error = ref('')
const errorBox = ref<{ $el?: HTMLElement } | null>(null)
watch(
  error,
  message => {
    if (message)
      errorBox.value?.$el?.scrollIntoView?.({ block: 'nearest', behavior: scrollMotion() })
  },
  { flush: 'post' }
)
/** The address typed in the card form, and the one it probably meant. */
const emailDoubt = ref<{ typed: string; suggestion: string } | null>(null)
const emailDoubtBox = ref<{ $el?: HTMLElement } | null>(null)
watch(
  emailDoubt,
  doubt => {
    if (doubt)
      emailDoubtBox.value?.$el?.scrollIntoView?.({ block: 'nearest', behavior: scrollMotion() })
  },
  { flush: 'post' }
)
const { signInThen } = useAdFreeOffer()

/**
 * GA4 `begin_checkout`, then the provider's page. The navigation waits for the hit (capped):
 * leaving the page right after `gtag()` can drop it. Without gtag (consent, blocker) the cap
 * still lets the person go on.
 */
function beginCheckoutThenGo(
  url: string,
  amount: number,
  medium: AdFreeProvider,
  choice: AdFreeItemChoice
) {
  const currency = AD_FREE_AMOUNTS[medium].currency
  let gone = false
  const go = () => {
    if (gone) return
    gone = true
    window.location.assign(url)
  }
  track('begin_checkout', {
    currency,
    value: amount,
    payment_type: PROVIDER_LABEL[medium].name,
    items: adFreeItems(amount, currency, choice),
    event_callback: go,
    event_timeout: 1200,
  })
  setTimeout(go, 1500)
}

/** A real account (not a guest Firebase session, which is a browser): the order is its own. */
const hasAccount = computed(() => hasAdFreeAccount(store))
/** «Avisame si el pago no se completa»: unticked until the person asks for it. */
const remindIfUnpaid = ref(false)

function currentChoice(): AdFreeItemChoice {
  return { period: period.value, plan: plan.value, founder: founderApplies.value }
}

/** What a checkout request says besides the medium and the amount. */
function choiceBody(choice: AdFreeItemChoice) {
  return {
    ...(choice.period === 'month' ? { period: 'month' as const } : { oneTimeChoice: choice.plan }),
    ...(choice.founder ? { founder: true } : {}),
    ...(hasAccount.value && remindIfUnpaid.value ? { remindIfUnpaid: true } : {}),
    // Measurement of the `apoyo` test, stored with the order.
    ...(arm.value ? { arm: arm.value } : {}),
    ...(origin.value ? { origin: origin.value } : {}),
  }
}

/** The account's request when there is one; a guest's otherwise. */
const post = <T,>(url: string, body: Record<string, unknown>): Promise<T> =>
  hasAccount.value
    ? authFetch<T>(url, { method: 'POST', body })
    : ($fetch(url, { method: 'POST', body }) as Promise<T>)

const origin = ref<ReturnType<typeof rememberApoyoOrigin>>(null)

// ── The card, on this page (Mercado Pago's form) ──────────────────────────────────────────────
const cardPublicKey = configured.mercadopagoPublicKey ?? ''
const cardOpen = ref(route.query.tarjeta === '1')
const cardFailed = ref(false)
const cardOffered = computed(
  () =>
    Boolean(cardPublicKey) &&
    !cardFailed.value &&
    provider.value === 'mercadopago' &&
    period.value === 'once'
)
/** Another amount or another payer is another form and another order. */
const cardKey = computed(() =>
  [validAmount.value, plan.value, founderApplies.value, store.user?.uid ?? ''].join('|')
)
let cardOrder: { key: string; orderId: string; claimToken?: string } | null = null

function cardUnavailable() {
  cardFailed.value = true
  countApoyo('tarjeta-falla')
  error.value = 'No pudimos abrir el formulario de la tarjeta. Pagá en la página de Mercado Pago.'
}

/** While a card is being charged nothing else on the form answers: another plan or medium would be
 * another order. */
const paying = ref(false)

/** A card sent from this browser and never answered, in this tab or another: its result first. */
async function askCardTry(except: string | null = null): Promise<boolean> {
  const open = readCardTry()
  if (!open || open === except) return false
  returnOrder.value = open
  await confirmReturn()
  return true
}

/** The order a guest's card was sent for and the address typed with it: shown next to «Activar mi
 * aporte», where a typo still has a fix. */
const sentWith = ref({ orderId: '', email: '' })
const paidEmail = computed(() =>
  sentWith.value.orderId === returnOrder.value ? sentWith.value.email : ''
)
/** The doubtful addresses already asked about: the person was told once and decides. */
const askedEmails = new Set<string>()

/** What the person typed. With an account that has an address, the form never asks for it. */
function typedEmail(card: Record<string, unknown>): string {
  const email = (card.payer as { email?: unknown } | undefined)?.email
  return !store.user?.email && typeof email === 'string' ? email.trim() : ''
}

/** A guest's typed address with a domain that looks wrong stops the first try, never the second. */
function doubtfulEmail(typed: string): boolean {
  const address = typed.toLowerCase()
  const suggestion = askedEmails.has(address) ? null : emailDomainSuggestion(typed)
  emailDoubt.value = suggestion ? { typed, suggestion } : null
  if (suggestion) askedEmails.add(address)
  return Boolean(suggestion)
}

/** Rejecting leaves the form ready for another try. */
async function payWithCard(card: Record<string, unknown>) {
  if (paying.value || starting.value) throw new Error('busy')
  paying.value = true
  try {
    await chargeCard(card)
  } finally {
    paying.value = false
  }
}

async function chargeCard(card: Record<string, unknown>) {
  const amount = validAmount.value
  if (!amount) throw new Error('no amount')
  error.value = ''
  // Only the same order may be tried again before its answer is known.
  if (await askCardTry(cardOrder?.key === cardKey.value ? cardOrder.orderId : null)) return
  if (doubtfulEmail(typedEmail(card))) throw new Error('email doubt')
  const choice = currentChoice()
  let res: CardAnswer
  try {
    if (cardOrder?.key !== cardKey.value) {
      const key = cardKey.value
      cardOrder = null
      const created = await post<{ orderId: string; claimToken?: string }>(
        '/api/me/ad-free/checkout',
        { provider: 'mercadopago', amount, method: 'card', ...choiceBody(choice) }
      )
      cardOrder = { key, ...created }
      if (created.claimToken) rememberClaim(created.orderId, created.claimToken)
      track('begin_checkout', {
        currency: limits.value.currency,
        value: amount,
        payment_type: 'Tarjeta',
        items: adFreeItems(amount, limits.value.currency, choice),
      })
    }
    rememberCardTry(cardOrder!.orderId)
    sentWith.value = { orderId: cardOrder!.orderId, email: typedEmail(card) }
    res = await post<CardAnswer>('/api/me/ad-free/card', {
      orderId: cardOrder!.orderId,
      ...(cardOrder!.claimToken ? { token: cardOrder!.claimToken } : {}),
      card,
    })
  } catch (e: any) {
    const status = e?.statusCode ?? e?.response?.status
    // A refusal of ours, or our own «Mercado Pago no respondió» (502/503 with its text), charged
    // nothing. Any other failure (a proxy's 504, an error after the charge) proves nothing.
    const refused = status < 500 || ((status === 502 || status === 503) && e?.data?.statusMessage)
    if (refused) {
      error.value = serverMessage(e, 'No pudimos cobrar. Probá de nuevo.')
      // The offer closed, or this order took too many tries: the next one starts clean.
      if (status === 409) void reloadFounder()
      if (status < 500 && cardOrder) forgetCardTry(cardOrder.orderId)
      if (status === 409 || status === 429) cardOrder = null
      throw e
    }
    // The card was sent and nobody said what happened: it may be charged. Ask, never assume.
    if (!cardOrder) {
      error.value = 'No pudimos conectarnos. Probá de nuevo.'
      throw e
    }
    returnOrder.value = cardOrder.orderId
    await confirmReturn()
    return
  }
  if (res.status === 'rejected') {
    forgetCardTry(cardOrder!.orderId)
    error.value = res.message ?? 'La tarjeta no aceptó el pago. Probá con otra.'
    throw new Error('rejected')
  }
  await settleCard(cardOrder!.orderId, res)
}

type CardAnswer = Pick<OrderAnswer, 'status' | 'order'> & { message?: string }

/** The form's answer is the provider's: no need to come back from anywhere. */
async function settleCard(orderId: string, res: CardAnswer) {
  returnOrder.value = orderId
  returnProvider.value = 'mercadopago'
  needsClaim.value = !hasAccount.value
  if (res.status === 'approved') {
    trackPurchaseOnce(orderId, res.order)
    if (hasAccount.value) {
      forgetCardTry(orderId)
      await refresh()
    }
    returnState.value = hasAccount.value ? 'approved' : 'claim'
  } else if (res.status === 'pending') {
    returnState.value = 'pending'
  } else {
    void confirmReturn()
  }
  window.scrollTo({ top: 0, behavior: scrollMotion() })
}

async function start() {
  const amount = validAmount.value
  if (!showCheckout.value || !amount || starting.value || paying.value || checkingPrice.value)
    return
  starting.value = true
  error.value = ''
  if (await askCardTry()) {
    starting.value = false
    return
  }
  try {
    // Signed out, the same request makes a guest order and answers its claim token once; the tab
    // keeps it to move the order to the account after the payment (utils/adFreeClaim.ts).
    const choice = currentChoice()
    const body = { provider: provider.value, amount, ...choiceBody(choice) }
    const res = await post<{ orderId: string; url: string; claimToken?: string }>(
      '/api/me/ad-free/checkout',
      body
    )
    if (res.claimToken) rememberClaim(res.orderId, res.claimToken)
    // PayPal cancellation must not capture an order. Remember just the last form in this tab.
    if (body.provider === 'paypal') {
      try {
        window.sessionStorage.setItem(
          RETRY_KEY,
          JSON.stringify({
            orderId: res.orderId,
            plan: choice.plan,
            period: choice.period,
            amount: choice.plan === 'otro' ? amount : undefined,
          })
        )
      } catch {
        // Without storage the buyer can still choose the plan again.
      }
    }
    hostedOrder = res.orderId
    beginCheckoutThenGo(res.url, amount, body.provider, choice)
  } catch (e: any) {
    error.value = serverMessage(e, 'No pudimos abrir el pago. Probá de nuevo.')
    // The offer closed while the page was open: read it again, and the card shows the normal price.
    if ((e?.statusCode ?? e?.response?.status) === 409) void reloadFounder()
    track('ad_free_checkout_error', { payment_type: PROVIDER_LABEL[provider.value].name })
    starting.value = false
  }
}

// ── Coming back from the provider ────────────────────────────────────────────────────────────
// `claim`: a guest order was paid and the account to put it on is missing (the sign-in step).
type ReturnState =
  | 'idle'
  | 'verify'
  | 'confirming'
  | 'approved'
  | 'claim'
  | 'pending'
  | 'failed'
  | 'missing'
  | 'unknown'
const returnState = ref<ReturnState>('idle')
// Read once: the id leaves the address bar after the first check, and «Volver a revisar» still
// needs it.
const returnOrder = ref(
  typeof route.query.orden === 'string' && /^[a-f0-9]{24}$/.test(route.query.orden)
    ? route.query.orden
    : ''
)
// Keep a second checkout away from a pending payment, the sign-in to claim it and the receipt.
const showCheckout = computed(
  () => returnState.value === 'failed' || (returnState.value === 'idle' && !returnOrder.value)
)
const RETRY_KEY = 'cu_adfree_paypal_retry'

function restoreSelection(medium: AdFreeProvider, choice: AdFreeItemChoice & { amount?: number }) {
  if (!providers.value.includes(medium)) return
  provider.value = medium
  period.value = choice.period === 'month' ? 'month' : 'once'
  plan.value = AD_FREE_PLAN_ORDER.find(p => p === choice.plan) ?? 'lector'
  comparePlans.value = plan.value === 'lector'
  if (choice.plan === 'otro' && period.value === 'once') {
    const result = validateAmount(medium, choice.amount)
    plan.value = 'otro'
    custom.value = result.ok ? String(result.amount) : ''
  }
}

// Tied to the order in the address: asked twice (the mount and the session) it answers the same, and
// a card paid afterwards on this page is another order.
const cancelledOrder = route.query.cancelado === '1' ? returnOrder.value : ''
// «Volver al sitio» on Mercado Pago's page without paying: it says so with a literal `null`. Only
// believed when Mercado Pago, asked about the order, has no payment for it either
// (twice: a payment made a second ago may not be in its search yet).
const leftUnpaid = route.query.status === 'null' || route.query.collection_status === 'null'
const linkedOrder = returnOrder.value
const returnProvider = ref<AdFreeProvider | null>(null)
// A guest order this tab paid, waiting for the account: the sign-in buttons show while it is.
const needsClaim = ref(false)
const returnProviderName = computed(() =>
  returnProvider.value ? `de ${PROVIDER_LABEL[returnProvider.value].name}` : 'del medio de pago'
)

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// One confirmation at a time: on a cold return the mount and the session restore both ask, and
// two loops meant two captures racing and two `purchase` hits.
let confirming: Promise<void> | null = null
function confirmReturn(): Promise<void> {
  confirming ??= runConfirm().finally(() => {
    confirming = null
    // The order id leaves the address bar once used: a reload must not confirm again.
    if (route.query.orden) void router.replace({ path: route.path, query: {} }).catch(() => {})
  })
  return confirming
}

async function runConfirm() {
  const orderId = returnOrder.value
  if (!orderId) return
  returnState.value = 'confirming'
  // PayPal sends a cancelled buyer back with our own flag: nothing was charged.
  if (orderId === cancelledOrder) {
    returnProvider.value = 'paypal'
    try {
      const retry = JSON.parse(window.sessionStorage.getItem(RETRY_KEY) || 'null')
      if (retry?.orderId === orderId) restoreSelection('paypal', retry)
    } catch {
      // Storage blocked or unreadable. No automatic retry.
    }
    returnState.value = 'failed'
    return
  }
  let nothingTried = false
  let unpaidAnswers = 0
  // Card payments settle in seconds; keep asking a little before calling it pending.
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await askOrder(orderId)
      if (res.summary) summary.value = res.summary
      returnProvider.value = res.order.provider
      needsClaim.value = res.guest
      if (res.status === 'approved') {
        trackPurchaseOnce(orderId, res.order)
        if (res.guest) {
          returnState.value = 'claim'
          return
        }
        forgetCardTry(orderId)
        returnState.value = 'approved'
        await refresh()
        return
      }
      if (res.status === 'rejected' || res.status === 'cancelled') {
        restoreSelection(res.order.provider, res.order)
        forgetCardTry(orderId)
        returnState.value = 'failed'
        return
      }
      nothingTried = res.status === 'none'
      if (nothingTried) unpaidAnswers++
      const cameBack = (leftUnpaid && orderId === linkedOrder) || orderId === hostedOrder
      if (cameBack && unpaidAnswers >= 2) {
        restoreSelection(res.order.provider, res.order)
        returnState.value = 'failed'
        return
      }
      if (res.status === 'pending' && attempt >= 2) {
        returnState.value = 'pending'
        return
      }
    } catch (e: any) {
      if (e?.signIn) {
        returnState.value = 'verify'
        return
      }
      if (e?.statusCode === 404 || e?.status === 404) {
        forgetCardTry(orderId)
        // A link with an order is somebody asking for their payment: the id stays, for the account
        // they sign in with next. A card try left behind is not asked again.
        if (orderId === linkedOrder) {
          returnState.value = 'missing'
          return
        }
        returnOrder.value = ''
        returnState.value = 'idle'
        return
      }
      // This time nobody answered (too many questions, the network): no longer «nothing charged».
      nothingTried = false
    }
    await sleep(2500)
  }
  // The card never reached the server: its order has no charge, tried or done.
  if (nothingTried && readCardTry() === orderId) {
    forgetCardTry(orderId)
    returnState.value = 'failed'
    return
  }
  returnState.value = 'unknown'
}

type OrderAnswer = {
  status: DonationStatus | 'none' | 'unknown'
  order: AdFreeItemChoice & { amount: number; currency: AdFreeCurrency; provider: AdFreeProvider }
  summary?: AdFreeSummary
  /** Paid by a guest and not on an account yet: the page asks to sign in. */
  guest: boolean
}

/**
 * What the provider says about the order, by whichever door fits: with an account and the tab's
 * claim token the order moves to the account as it is confirmed; with an account and no token it
 * is the account's own order; without one, the token alone opens it (a guest order).
 */
async function askOrder(orderId: string): Promise<OrderAnswer> {
  const claim = readClaim(orderId)
  if (hasAccount.value) {
    const res = await authFetch<Omit<OrderAnswer, 'guest'>>(
      claim ? '/api/me/ad-free/claim' : '/api/me/ad-free/confirm',
      { method: 'POST', body: claim ? { orderId, token: claim.token } : { orderId } }
    )
    if (claim) forgetClaim(orderId)
    return { ...res, guest: false }
  }
  if (!claim) {
    // Back on a browser that has neither the session nor the token: the sign-in finds the order
    // (by the account, or by the payer's verified address).
    throw Object.assign(new Error('sign-in needed'), { signIn: true })
  }
  const res = await $fetch<Omit<OrderAnswer, 'guest' | 'summary'>>('/api/ad-free/guest-confirm', {
    method: 'POST',
    body: { orderId, token: claim.token },
  })
  return { ...res, guest: true }
}

/** Asked again with a fresh session: the address may have been verified in the meantime. */
async function recheck() {
  // Offline it is asked with the session there is.
  await store.refreshUser().catch(() => {})
  await confirmReturn()
}

/** From a payment that is not here to the offer. */
function startOver() {
  returnOrder.value = ''
  returnState.value = 'idle'
}

/** A monthly donation needs an account: sign in, then back here with the same choice. */
function monthlySignIn() {
  const chosen = plan.value === 'otro' ? 'lector' : plan.value
  signInThen(monthlyReturnPath(route.path, chosen, provider.value), 'monthly')
}

// ── The monthly donation that charges ───────────────────────────────────────────────────────────
const liveSubscriptions = computed(() =>
  (summary.value?.subscriptions ?? []).filter(s => s.status === 'active' || s.status === 'paused')
)

/** The founder block: while it takes founders, not for whoever already pays monthly, and not on
 * the way back from a payment (the result is what that page is about). */
const founderShown = computed(
  () =>
    !directPlan.value &&
    initial.plan === 'lector' &&
    founderOpen.value &&
    !liveSubscriptions.value.length &&
    returnState.value === 'idle'
)

/** The offer is still on its way: its place is kept, so nothing below moves when it arrives. */
const founderPending = computed(
  () =>
    !founderChecked.value &&
    !founder.value &&
    !directPlan.value &&
    initial.plan === 'lector' &&
    returnState.value === 'idle' &&
    Date.now() < Date.parse(AD_FREE_FOUNDER.endsAt)
)
/** A link to the founder offer already chose the plan, the period and the medium: the payment comes
 * right after it, and everything else is one click away. */
const allPlans = ref(route.query.fundador !== '1')
const founderOnly = computed(
  () => !allPlans.value && (founderPending.value || (founderShown.value && founderChosen.value))
)

/** The founder offer that leads the page, chosen, and the pay button in view. */
function chooseFounder() {
  period.value = founderPath.value
  plan.value = AD_FREE_FOUNDER.plan
  track('ad_free_founder_choose', {})
  void nextTick(() => {
    document
      .querySelector(
        '[data-testid="card-payment"], [data-testid="ad-free-card"], [data-testid="ad-free-pay"]'
      )
      ?.scrollIntoView({ block: cardOpen.value ? 'start' : 'center', behavior: scrollMotion() })
  })
}
const cancelTarget = ref('')
const cancelling = ref(false)
const cancelError = ref('')
const cancelText = computed(() =>
  summary.value?.until && summary.value.active
    ? `No se te cobra más. Lo que ya pagaste sigue: sin anuncios hasta el ${formatDay(summary.value.until)}.`
    : 'No se te cobra más. Lo que ya pagaste sigue hasta el final de su mes.'
)

async function cancelSubscription() {
  if (!cancelTarget.value || cancelling.value) return
  cancelling.value = true
  cancelError.value = ''
  try {
    summary.value = await authFetch<AdFreeSummary>('/api/me/ad-free/subscription/cancel', {
      method: 'POST',
      body: { orderId: cancelTarget.value },
    })
    track('ad_free_subscription_cancel', {})
    cancelTarget.value = ''
  } catch (e: any) {
    cancelError.value = serverMessage(e, 'No pudimos cancelarlo. Probá de nuevo.')
    cancelTarget.value = ''
  } finally {
    cancelling.value = false
  }
}

/** The sign-in step of a guest order: back here with the order once the account is in. */
function claimSignIn() {
  signInThen(`${route.path}?orden=${returnOrder.value}`)
}

/** GA4 `purchase` once per order in this browser, whatever path confirmed it. */
function trackPurchaseOnce(orderId: string, order: OrderAnswer['order']) {
  const key = `cu_adfree_purchase_${orderId}`
  try {
    if (window.sessionStorage.getItem(key)) return
    window.sessionStorage.setItem(key, '1')
  } catch {
    // Without storage GA4 still dedupes by transaction_id.
  }
  // GA4's recommended purchase: transaction_id dedupes a second confirmation of the same
  // order, value + currency make it revenue. Key event (utils/siteAnalytics.ts).
  track('purchase', {
    transaction_id: orderId,
    value: order.amount,
    currency: order.currency,
    payment_type: PROVIDER_LABEL[order.provider].name,
    items: adFreeItems(order.amount, order.currency, order),
  })
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Montevideo',
  })
}

async function trackInitialOffer() {
  // The founder offer arrives from the server. A cold link must not report the normal one.
  if (initial.plan === AD_FREE_FOUNDER.plan) await founderReady()
  if (providers.value.length && !returnOrder.value && validAmount.value) {
    track('view_item', {
      currency: limits.value.currency,
      value: validAmount.value,
      items: adFreeItems(validAmount.value, limits.value.currency, currentChoice()),
    })
  }
}

/** The last order opened on the provider's page from here. */
let hostedOrder = ''
/** «Atrás» from the provider's page brings this one back as it was left, with the button loading. The
 * payment may be made: that order is asked about before offering another one. */
function onPageShow(event: PageTransitionEvent) {
  if (!event.persisted) return
  starting.value = false
  if (!hostedOrder || !showCheckout.value) return
  returnOrder.value = hostedOrder
  void confirmReturn()
}
onBeforeUnmount(() => window.removeEventListener('pageshow', onPageShow))

onMounted(async () => {
  window.addEventListener('pageshow', onPageShow)
  arm.value = currentApoyoArm()
  origin.value = rememberApoyoOrigin(route.query.de)
  // A card sent from this browser with no answer yet: its result before a new form.
  returnOrder.value ||= readCardTry() ?? ''
  if (!returnOrder.value) countApoyo('oferta')
  void trackInitialOffer()
  // Wait for the session (the return from the provider is a cold page load).
  await store.getToken()
  if (returnOrder.value) {
    await confirmReturn()
    return
  }
  if (!hasAccount.value) return
  await claimLeftovers()
  await refresh()
})

/** Guest orders this browser paid and never came back for (a closed tab): onto the account. */
async function claimLeftovers() {
  for (const claim of readClaims()) {
    try {
      const res = await authFetch<
        Pick<OrderAnswer, 'status' | 'order'> & { summary: AdFreeSummary }
      >('/api/me/ad-free/claim', {
        method: 'POST',
        body: { orderId: claim.orderId, token: claim.token },
      })
      summary.value = res.summary
      if (res.status === 'approved') trackPurchaseOnce(claim.orderId, res.order)
      forgetClaim(claim.orderId)
    } catch (e: any) {
      // Someone else's or unknown: never ask again. A network error keeps it for the next visit.
      if (e?.statusCode === 404 || e?.status === 404) forgetClaim(claim.orderId)
    }
  }
}

watch(
  () => (hasAccount.value ? store.user?.uid : null),
  (uid, previous) => {
    const waiting =
      returnState.value === 'idle' ||
      returnState.value === 'claim' ||
      returnState.value === 'verify' ||
      returnState.value === 'missing' ||
      (returnState.value === 'pending' && needsClaim.value)
    if (uid && uid !== previous && waiting && hasAccount.value) {
      // Back from the provider without the session, or a guest order's sign-in step: confirm (and
      // claim) once the account is in.
      if (returnOrder.value) void confirmReturn()
      else void claimLeftovers().then(() => refresh())
    }
    if (!uid) summary.value = null
  }
)
</script>

<style scoped>
.sin-publicidad__head {
  margin-bottom: 24px;
}

.sin-publicidad__lead {
  line-height: 1.6;
}

/* The form's rhythm, owned in one place (DESIGN.md: 8px inside a group, 24px between groups):
   medium → plans → other amount → action → guarantees. */
.sin-publicidad__form {
  display: grid;
  gap: 24px;
}

.sin-publicidad__group {
  display: grid;
  gap: 8px;
}

/* The grid owns the rhythm, so its paragraphs give up the browser's 1em margin: grid items do not
   collapse margins, and a <p> added 14px to every 8px and 24px step (measured in production on
   2026-11-24: 22px inside a group). */
.sin-publicidad__form p {
  margin: 0;
}

/* Once or monthly: the two halves share the width, so neither label wraps alone on a phone. */
.sin-publicidad__founder {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  border: 2px solid rgb(var(--v-theme-primary));
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.04);
}

/* The height of the offer it waits for, measured at 360, 700 and 1280 px. */
.sin-publicidad__founder-wait {
  min-height: 530px;
}

@media (min-width: 600px) {
  .sin-publicidad__founder-wait {
    min-height: 292px;
  }
}

@media (min-width: 960px) {
  .sin-publicidad__founder-wait {
    min-height: 268px;
  }
}

.sin-publicidad__founder-eyebrow {
  margin: 0;
  color: var(--cu-primary-ink);
  font-size: var(--cu-font-meta);
  font-weight: 700;
  letter-spacing: 0.02em;
}

.sin-publicidad__founder-title {
  margin: 0;
}

.sin-publicidad__was {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-weight: 400;
}

.sin-publicidad__founder-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sin-publicidad__founder-list li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  line-height: 1.5;
}

.sin-publicidad__founder-list .v-icon {
  margin-top: 2px;
}

.sin-publicidad__founder-progress {
  max-width: 420px;
}

.sin-publicidad__founder-meta {
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-secondary);
}

.sin-publicidad__founder-cta {
  align-self: flex-start;
  min-height: 44px;
  font-weight: 700;
}

.sin-publicidad__founder-chosen {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-weight: 600;
}

.sin-publicidad__period {
  display: flex;
  width: 100%;
  max-width: 480px;
  height: auto;
}

.sin-publicidad__period .v-btn {
  flex: 1 1 0;
  min-width: 0;
  white-space: normal;
  height: auto;
  padding: 8px;
  min-height: 44px;
}

.sin-publicidad__period :deep(.v-btn__content) {
  white-space: normal;
  line-height: 1.3;
}

.sin-publicidad__providers {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 8px;
}

.sin-publicidad__provider {
  display: grid;
  gap: 4px;
  padding: 12px 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: transparent;
  color: rgb(var(--v-theme-on-surface));
  text-align: start;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.sin-publicidad__provider:hover {
  border-color: rgba(var(--v-theme-primary), 0.6);
}

.sin-publicidad__provider.is-active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.08);
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary));
}

.sin-publicidad__provider:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.sin-publicidad__provider-name {
  font-weight: 700;
  font-size: 0.95rem;
}

.sin-publicidad__provider-methods {
  font-size: 0.8rem;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.sin-publicidad__amount {
  max-width: 260px;
}

.sin-publicidad__plans :deep(.v-selection-control-group) {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

/* Below the md breakpoint the three plans stack (DESIGN.md: «mobile» is < 960 px). */
@media (max-width: 959.98px) {
  .sin-publicidad__plans :deep(.v-selection-control-group) {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
}

/* VInput puts every selection control on `grid-area: control`: without this the three tiles
   land in the same cell, one on top of the other (shipped like that in #733, 2026-12-09). */
.sin-publicidad__plans :deep(.v-selection-control-group > .v-selection-control) {
  grid-area: auto;
}

/* Each radio is a tile: the whole label is the target, the control sits at the top left. */
.sin-publicidad__plan {
  align-items: flex-start;
  padding: 16px 16px 20px 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.sin-publicidad__plan:hover {
  border-color: rgba(var(--v-theme-primary), 0.6);
}

.sin-publicidad__plan.is-recommended {
  border-color: rgba(var(--v-theme-primary), 0.5);
}

.sin-publicidad__plan.is-active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.08);
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary));
}

.sin-publicidad__plan :deep(.v-label) {
  display: block;
  width: 100%;
  opacity: 1;
  white-space: normal;
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
}

.sin-publicidad__plan-body {
  display: grid;
  gap: 4px;
  padding-top: 8px;
}

.sin-publicidad__plan-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.sin-publicidad__plan-name {
  font-size: var(--cu-font-lead);
  font-weight: 700;
}

.sin-publicidad__plan-for,
.sin-publicidad__plan-month {
  font-size: var(--cu-font-meta);
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.sin-publicidad__plan-price {
  margin-top: 8px;
  font-size: var(--cu-font-section);
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.sin-publicidad__plan-list {
  display: grid;
  gap: 6px;
  margin-top: 12px;
  font-size: 0.875rem;
  line-height: 1.45;
}

.sin-publicidad__plan-line {
  display: flex;
  gap: 6px;
  align-items: flex-start;
}

.sin-publicidad__plan-line .v-icon {
  margin-top: 1px;
  flex: none;
}

.sin-publicidad__other {
  justify-self: start;
}

.sin-publicidad__why p {
  line-height: 1.6;
}

.sin-publicidad__cta {
  font-weight: 700;
  letter-spacing: 0.01em;
}

/* The label carries the amount and the medium: on a phone it takes two lines, so the button
   grows instead of clipping it. */
.sin-publicidad__cta.v-btn {
  height: auto;
  min-height: 52px;
  padding-block: 10px;
  white-space: normal;
}

.sin-publicidad__cta :deep(.v-btn__content) {
  white-space: normal;
  line-height: 1.3;
}

.sin-publicidad__trust {
  display: grid;
  gap: 8px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.sin-publicidad__trust li {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  line-height: 1.45;
}

.sin-publicidad__trust .v-icon {
  margin-top: 2px;
  flex: none;
}
</style>
