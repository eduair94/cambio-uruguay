/**
 * EL ASPECTO DEL SITIO, EN UN SOLO LUGAR: el blueprint de Vuetify de cambio-uruguay.
 *
 * Un blueprint es la forma que tiene Vuetify de empaquetar un estilo: un objeto con la misma forma
 * que las opciones de `createVuetify` que se le pasa como `blueprint` y que Vuetify mezcla por
 * debajo de las opciones del plugin (`mergeDeep(blueprint, opciones)`: lo que el plugin escriba
 * gana). Vuetify trae `md1`, `md2` y `md3`; éste es el del sitio.
 *
 * QUÉ VA ACÁ: lo que decide cómo SE VE el sitio y no depende de la página que se pide.
 * - `defaults`: el aspecto de cada componente (`utils/vuetifyDefaults.ts`, con sus reglas).
 * - `theme`: los dos temas y sus colores.
 * - `display`: los cortes de pantalla.
 * - `icons`: el set de íconos y los íconos de marca que MDI ya no trae.
 *
 * QUÉ NO VA: lo que depende del pedido o del bundle, y por eso se queda en `plugins/vuetify.ts`:
 * el idioma (sale de la URL), `ssr`, los componentes registrados (cada uno pesa en el chunk de
 * entrada) y las directivas. Un tema o un color nuevo se agrega ACÁ, no en el plugin.
 *
 * Este archivo no registra componentes ni suma uno al bundle: sólo importa los colores de Material,
 * el set MDI (que el plugin ya importaba) y `h`/`defineComponent` de Vue.
 * `tests/unit/vuetifyBlueprint.test.ts` fija lo que contiene y que el plugin lo use.
 */
import { defineComponent, h, shallowReactive } from 'vue'
import type { Blueprint } from 'vuetify'
import { aliases as mdiAliases, mdi } from 'vuetify/iconsets/mdi'
import colors from 'vuetify/util/colors'
import { selectFilter } from './countedOptions'
import { blockDialogScroll } from './dialogScroll'
import { DEFAULT_THEME_MODE } from './theme'
import { VUETIFY_DEFAULTS } from './vuetifyDefaults'

/**
 * Cortes de pantalla. Vuetify 4 achicó los suyos (md 960→840, lg 1280→1145, xl 1920→1545,
 * xxl 2560→2138); el sitio conserva los de v3 para que `useDisplay()` (mdAndUp, mobile, …) cambie
 * en los mismos anchos que la grilla CSS, fijada a los mismos valores por `$grid-breakpoints` en
 * `assets/variables.scss`. Si cambia uno, cambian los dos (y `scripts/display-utility-audit.mjs`).
 */
export const DISPLAY_THRESHOLDS = {
  xs: 0,
  sm: 600,
  md: 960,
  lg: 1280,
  xl: 1920,
  xxl: 2560,
} as const

// MDI 7 dropped several brand glyphs (telegram, discord) for trademark reasons, so `mdi-telegram` /
// `mdi-discord` render blank, and it never had TikTok's. They ship as inline-SVG icon aliases
// (`$telegram`, `$discord`, `$tiktok`).
// 1em sizing + currentColor means VIcon's `size`/`color` props keep working everywhere they're used.
const brandIcon = (path: string) =>
  defineComponent(
    () => () =>
      h('svg', { viewBox: '0 0 24 24', width: '1em', height: '1em', fill: 'currentColor' }, [
        h('path', { d: path }),
      ])
  )

const TelegramIcon = brandIcon(
  'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z'
)

const DiscordIcon = brandIcon(
  'M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z'
)

const MediumIcon = brandIcon(
  'M2.846 6.887c.03-.295-.083-.586-.303-.784l-2.24-2.7v-.403h6.958l5.378 11.795 4.728-11.795H24v.403l-1.917 1.837c-.165.126-.247.333-.213.538v13.498c-.034.204.048.411.213.537l1.871 1.837v.403h-9.412v-.403l1.939-1.882c.19-.19.19-.246.19-.537V7.794l-5.389 13.688h-.728L4.28 7.794v9.174c-.052.385.076.774.347 1.052l2.521 3.058v.404H0v-.404l2.521-3.058c.27-.279.39-.67.325-1.052V6.887z'
)

const TiktokIcon = brandIcon(
  'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z'
)

/**
 * Las props del menú de «Ordenado por» y de «Elementos por página», los dos selectores que Vuetify
 * dibuja dentro de una tabla. Vacías en el escritorio y en el servidor; en el teléfono las llena
 * `plugins/vuetify.ts` con las del popup. Un objeto reactivo, y no otros `defaults`: cambiar los
 * `defaults` después de cargar recalcula los de todos los componentes de la página.
 */
export const TABLE_SORT_MENU = shallowReactive<Record<string, unknown>>({})
export const TABLE_ROWS_MENU = shallowReactive<Record<string, unknown>>({})

export const VUETIFY_BLUEPRINT: Blueprint = {
  // El estilo de cada componente, dicho una vez (utils/vuetifyDefaults.ts): un componente sin props
  // ya sale con borde, 48 px, tarjeta plana, aviso tonal… y una página sólo escribe lo que la aparta.
  defaults: {
    ...VUETIFY_DEFAULTS,
    // VBottomSheet le pasa su propia estrategia a VDialog. Ambos esperan el montaje
    // antes de bloquear. Una estrategia explícita de la página sigue teniendo prioridad.
    VDialog: { scrollStrategy: blockDialogScroll },
    VBottomSheet: { scrollStrategy: blockDialogScroll },
    // Lo escrito en un buscador de opciones se compara sin tildes y sin el espacio que deja el teclado
    // del teléfono. Un `custom-filter` de la página sigue teniendo prioridad.
    VAutocomplete: { ...VUETIFY_DEFAULTS.VAutocomplete, customFilter: selectFilter },
    VCombobox: { ...VUETIFY_DEFAULTS.VCombobox, customFilter: selectFilter },
    VDataTableHeaders: {
      VSelect: { ...VUETIFY_DEFAULTS.VDataTableHeaders.VSelect, menuProps: TABLE_SORT_MENU },
    },
    VDataTableFooter: { VSelect: { menuProps: TABLE_ROWS_MENU } },
  },
  display: { thresholds: { ...DISPLAY_THRESHOLDS } },
  icons: {
    defaultSet: 'mdi',
    sets: { mdi },
    aliases: {
      ...mdiAliases,
      telegram: TelegramIcon,
      discord: DiscordIcon,
      medium: MediumIcon,
      tiktok: TiktokIcon,
    },
  },
  theme: {
    // SSR + first paint default (light, utils/theme.ts). The client theme plugin / `useThemeMode`
    // switches to the persisted or system preference after hydration.
    defaultTheme: DEFAULT_THEME_MODE,
    themes: {
      dark: {
        dark: true,
        colors: {
          // Deep navy canvas. Vuetify left .v-application painting white in dark
          // mode, which bled through transparent sections; an explicit background
          // keeps the whole app shell cohesively dark on every page.
          background: '#0a0e1a',
          surface: '#121a2e',
          primary: colors.blue.darken2,
          accent: '#FFFFFF',
          secondary: colors.amber.darken3,
          info: colors.teal.lighten1,
          // Vuetify picks white over this teal: 2.99:1 on a filled chip.
          'on-info': '#0a0e1a',
          warning: colors.amber.base,
          error: colors.deepOrange.accent4,
          success: colors.green.accent3,
          // Link/anchor color: light blue reads on dark surfaces. Paired with
          // the light theme's darker `link` so anchors clear AA in both modes.
          link: '#64b5f6',
          // Deleting and nothing else (DESIGN.md, «Deleting»): `danger` fills the button of a
          // confirm popup, `danger-ink` is the word and the trash can everywhere else.
          danger: colors.red.darken2,
          'on-danger': '#ffffff',
          'danger-ink': '#ef8a8a',
        },
      },
      light: {
        dark: false,
        colors: {
          background: '#f6f7f9',
          surface: '#ffffff',
          primary: colors.blue.darken2,
          accent: colors.blue.accent2,
          secondary: colors.amber.darken4,
          // darken1 (#00897b) deja 4,31:1 con el blanco de un chip o un aviso relleno.
          info: colors.teal.darken2,
          'on-info': '#ffffff',
          warning: colors.amber.darken3,
          // Darkened vs the dark-theme tokens so they clear AA (4.5:1) when used
          // as filled chips/badges (white text auto-picked) AND as colored text
          // on white (.text-error etc). darken1 deep-orange (#F4511E, 3.47) and
          // darken2 green (#388E3C, 4.11) both failed on /estado status chips.
          error: colors.deepOrange.darken4,
          success: colors.green.darken3,
          // Darker blue so links clear AA (4.5:1) on white/light surfaces.
          link: '#1565c0',
          danger: colors.red.darken2,
          'on-danger': '#ffffff',
          'danger-ink': colors.red.darken3,
        },
        variables: {
          // Muted text. Vuetify writes 60 %: 5:1 on a tinted card, enough for the norm and still
          // hard to read on a phone (the owner, 2026-12-27). 74 % is about 8:1 and stays quieter
          // than the 87 % of the body.
          'medium-emphasis-opacity': 0.74,
        },
      },
    },
  },
}
