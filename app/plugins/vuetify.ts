import { createVuetify } from 'vuetify'
import { TABLE_ROWS_MENU, TABLE_SORT_MENU, VUETIFY_BLUEPRINT } from '~/utils/vuetifyBlueprint'
import { darkPrepaintCss } from '~/utils/theme'
import { RTL_LOCALE_CODES } from '~/utils/locales'
import { VUETIFY_DATE_LOCALES, followRouteLocale, vuetifyLocaleFor } from '~/utils/vuetifyLocale'
import { VSelect } from '~/pickers/VSelect'
import { phonePopupMenuProps, phoneScreen } from '~/composables/usePhonePopup'
import { en, es, pt } from 'vuetify/locale'
import {
  VAlert,
  VApp,
  VAppBar,
  VAppBarNavIcon,
  VAvatar,
  VBadge,
  VBanner,
  VBottomSheet,
  VBreadcrumbs,
  VBreadcrumbsItem,
  VBreadcrumbsDivider,
  VBtn,
  VBtnToggle,
  VCard,
  VCardActions,
  VCardItem,
  VCardSubtitle,
  VCardText,
  VCardTitle,
  VCheckbox,
  VCheckboxBtn,
  VChip,
  VChipGroup,
  VCol,
  VContainer,
  VDialog,
  VDivider,
  VExpandTransition,
  VFadeTransition,
  VExpansionPanel,
  VExpansionPanels,
  VExpansionPanelText,
  VExpansionPanelTitle,
  VFooter,
  VIcon,
  VImg,
  VList,
  VListGroup,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VListSubheader,
  VMain,
  VMenu,
  VNavigationDrawer,
  VOverlay,
  VProgressCircular,
  VProgressLinear,
  VRadio,
  VRadioGroup,
  VRow,
  VSheet,
  VSkeletonLoader,
  VSnackbar,
  VSpacer,
  VSwitch,
  VTable,
  VTab,
  VTabs,
  VTabsWindow,
  VTabsWindowItem,
  VTextarea,
  VTextField,
  VToolbar,
  VToolbarItems,
  VToolbarTitle,
  VTooltip,
  VWindow,
  VWindowItem,
} from 'vuetify/components'

// variables.scss (the customized Vuetify base stylesheet) is loaded globally via
// nuxt.config `css[]`, not imported here, so its @use 'vuetify' output isn't
// duplicated.
import * as directives from 'vuetify/directives'

export default defineNuxtPlugin(nuxtApp => {
  // The URL prefix decides Vuetify's language, like everything about the locale
  // (utils/vuetifyLocale.ts): Spanish without a prefix, en and pt on theirs, the right-to-left
  // codes as they are (VApp sets `direction` itself, `.v-locale--is-ltr`, which would win over
  // `<html dir="rtl">`, so Vuetify has to know) and 'en' for the other machine-translated ones.
  // Server and client read the same path, so the footer of a table hydrates with the same text.
  const path = import.meta.server ? useRequestURL().pathname : window.location.pathname
  const vuetify = createVuetify({
    ssr: true,
    // El aspecto del sitio (defaults, temas, cortes de pantalla, íconos) vive en el blueprint
    // (utils/vuetifyBlueprint.ts); acá queda sólo lo que depende del pedido y del bundle.
    blueprint: VUETIFY_BLUEPRINT,
    locale: {
      locale: vuetifyLocaleFor(path),
      fallback: 'en',
      messages: { en, es, pt },
      rtl: Object.fromEntries(RTL_LOCALE_CODES.map(code => [code, true])),
    },
    // The date picker's month and weekday names: 'es-UY' writes "setiembre" (utils/format.ts,
    // dateLocale), plain 'es' would write "septiembre".
    date: { locale: { ...VUETIFY_DATE_LOCALES } },
    components: {
      VApp,
      VMain,
      VContainer,
      VRow,
      VCol,
      VSpacer,
      VDivider,
      VAppBar,
      VAppBarNavIcon,
      VToolbar,
      VToolbarTitle,
      VToolbarItems,
      VNavigationDrawer,
      VWindow,
      VWindowItem,
      VFooter,
      VList,
      VListGroup,
      VListItem,
      VListItemTitle,
      VListItemSubtitle,
      VListSubheader,
      VBtn,
      VBtnToggle,
      VIcon,
      VTextField,
      VTextarea,
      VSelect,
      VCheckbox,
      VCheckboxBtn,
      VSwitch,
      VMenu,
      VTable,
      VExpandTransition,
      VFadeTransition,
      VCard,
      VCardItem,
      VCardTitle,
      VCardSubtitle,
      VCardText,
      VCardActions,
      VChip,
      VChipGroup,
      VAlert,
      VSnackbar,
      VImg,
      VAvatar,
      VBadge,
      VBreadcrumbs,
      VBreadcrumbsItem,
      VBreadcrumbsDivider,
      VTooltip,
      VProgressLinear,
      VProgressCircular,
      VTab,
      VTabs,
      VTabsWindow,
      VTabsWindowItem,
      VDialog,
      VSheet,
      VExpansionPanels,
      VExpansionPanel,
      VExpansionPanelTitle,
      VExpansionPanelText,
      VRadio,
      VRadioGroup,
      VBottomSheet,
      VBanner,
      VOverlay,
      VSkeletonLoader,
    },
    directives,
  })

  nuxtApp.vueApp.use(vuetify)
  // A reader who chose dark gets a dark first paint (PREPAINT_THEME_SCRIPT in nuxt.config.ts marks
  // <html data-theme-pending>): Vuetify's own dark palette, aimed at the light classes the SSR
  // markup carries until `useThemeMode().init()` switches the theme after hydration.
  if (import.meta.server)
    useHead({
      style: [{ key: 'cu-theme-prepaint', innerHTML: darkPrepaintCss(vuetify.theme.styles.value) }],
    })
  // The two selects Vuetify draws inside a table («Sort by», «Items per page») are its own VSelect,
  // not pickers/VSelect.ts: on a phone they get the same popup through their menu props.
  if (import.meta.client)
    nuxtApp.hook('app:mounted', () => {
      const phone = phoneScreen()
      watchEffect(() => {
        for (const [menu, text] of [
          [TABLE_SORT_MENU, '$vuetify.dataTable.sortBy'],
          [TABLE_ROWS_MENU, '$vuetify.dataFooter.itemsPerPageText'],
        ] as const) {
          const look = phonePopupMenuProps({ label: vuetify.locale.t(text) })
          const props = { ...look, contentClass: [look.contentClass, 'cu-picker--named'] }
          if (phone.value) Object.assign(menu, props)
          else for (const key of Object.keys(props)) Reflect.deleteProperty(menu, key)
        }
      })
    })
  // es ↔ en ↔ pt switch without a reload: the locale read above would stay behind.
  if (import.meta.client) followRouteLocale(useRouter(), vuetify.locale.current)
})
