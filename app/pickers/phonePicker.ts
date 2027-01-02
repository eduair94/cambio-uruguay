import {
  camelize,
  defineComponent,
  h,
  mergeProps,
  nextTick,
  onBeforeUpdate,
  shallowRef,
  type Component,
  type Ref,
} from 'vue'
import { VBtn, VListItem, VTextField } from 'vuetify/components'
import { forwardRefs } from 'vuetify/lib/composables/forwardRefs.js'
import DialogHeader from '~/components/DialogHeader.vue'
import { usePhonePopup } from '~/composables/usePhonePopup'

/**
 * VSelect, VAutocomplete y VCombobox del sitio: los de Vuetify, con la lista en un popup cuando la
 * pantalla es la de un teléfono (composables/usePhonePopup.ts).
 *
 * El componente de Vuetify sigue haciendo todo: valor, filtro, teclado, ARIA, validación. Acá sólo
 * se le cambian las props del menú y se le agregan dos partes, con sus propios slots: el encabezado
 * (`menu-header`: título, cruz y buscador) y el pie (`menu-footer`: «Listo», si acepta varias o
 * texto libre). En el escritorio se le pasa todo tal cual.
 *
 * Van en `pickers/` y no en `components/` ni `utils/`: Nuxt registraría los tres en el chunk de
 * entrada, y sólo VSelect tiene que viajar ahí.
 */
interface PickerKind {
  name: string
  /** El popup trae un buscador: el campo de atrás deja de abrir el teclado. */
  search?: boolean
  /** Lo escrito vale aunque no esté en la lista. */
  freeText?: boolean
}

interface PickerItem {
  type?: string
  title: string
  props: { disabled?: boolean }
}
interface PickerInstance {
  search?: string
  filteredItems?: PickerItem[]
  select?: (item: PickerItem) => void
  $el?: HTMLElement
}
interface MenuSlot {
  search: Ref<string>
}

/** Las props llegan como atributos: en camel o con guiones, y un booleano suelto como ''. */
function camelized(attrs: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(attrs).map(([key, value]) => [
      /^(?:on[A-Z]|data-|aria-)/.test(key) ? key : camelize(key),
      value,
    ])
  )
}
const isOn = (value: unknown) => value === '' || Boolean(value)

export function withPhonePicker<T extends Component>(Base: T, kind: PickerKind): T {
  const Picker = defineComponent({
    name: kind.name,
    inheritAttrs: false,
    setup(_, { attrs, slots, expose }) {
      const { t } = useI18n()
      const base = shallowRef<PickerInstance | null>(null)
      const heading = shallowRef<InstanceType<typeof DialogHeader> | null>(null)
      const open = shallowRef(false)
      const query = shallowRef('')
      // `attrs` no es reactivo: un computed se quedaría con la primera etiqueta.
      const readTitle = () =>
        String(attrs.label || attrs['aria-label'] || attrs.placeholder || t('picker.choose'))
      const title = shallowRef(readTitle())
      onBeforeUpdate(() => (title.value = readTitle()))
      const { phone, popupProps } = usePhonePopup(open, {
        label: () => title.value,
        search: kind.search,
      })
      expose(forwardRefs({}, base))

      const close = () => (open.value = false)

      function onMenu(value: boolean) {
        if (value) {
          const single = !isOn(attrs.multiple) && !isOn(attrs.chips)
          query.value = kind.freeText && single ? (base.value?.search ?? '') : ''
        }
        open.value = value
      }

      // El lector de pantalla sigue al foco: sin esto quedaba en el campo, detrás del popup.
      function onAfterEnter() {
        const popup = (heading.value?.$el as HTMLElement | undefined)?.closest('.cu-picker')
        if (popup && !popup.contains(document.activeElement))
          heading.value?.focus({ preventScroll: true })
      }

      // Vuetify repone el texto del campo recién al perder el foco. Cerrado sin elegir, quedaba
      // escrita la búsqueda.
      async function onAfterLeave() {
        const field = document.activeElement
        if (!kind.search || !(field instanceof HTMLElement) || !base.value?.$el?.contains(field))
          return
        field.blur()
        await nextTick()
        if (document.activeElement === document.body) field.focus({ preventScroll: true })
      }

      function onEnter(event: KeyboardEvent, own: Record<string, unknown>) {
        event.preventDefault()
        if (kind.freeText) return close()
        const options = (base.value?.filteredItems ?? []).filter(
          item => (item.type ?? 'item') === 'item' && !item.props.disabled
        )
        const first = options[0]
        if (query.value && first && (options.length === 1 || isOn(own.autoSelectFirst)))
          base.value?.select?.(first)
        // Sin una única respuesta, Enter guarda el teclado y deja ver la lista.
        else (event.target as HTMLElement).blur()
      }

      function renderHeader({ search }: MenuSlot, own: Record<string, unknown>) {
        const items = own.items as unknown[] | undefined
        return [
          h(DialogHeader, {
            ref: heading,
            title: title.value,
            closeLabel: t('close'),
            compact: true,
            onClose: close,
          }),
          kind.search &&
            h(VTextField, {
              class: 'cu-picker__search',
              modelValue: query.value,
              'onUpdate:modelValue': (value: string | null) => {
                query.value = value ?? ''
                search.value = query.value
              },
              onKeydown: (event: KeyboardEvent) => {
                if (event.key === 'Enter' && !event.isComposing) onEnter(event, own)
              },
              // Sin lista todavía (se pide al escribir) no hay otra cosa que hacer que escribir.
              autofocus: !items?.length,
              'aria-label': t('buscarLabel'),
              placeholder: kind.freeText ? t('picker.searchOrType') : t('buscarLabel'),
              prependInnerIcon: 'mdi-magnify',
              enterkeyhint: kind.freeText ? 'done' : 'search',
              autocomplete: 'off',
              clearable: true,
              persistentClear: true,
              hideDetails: true,
            }),
        ]
      }

      function phoneProps(own: Record<string, unknown>) {
        const menu = (own.menuProps ?? {}) as Record<string, unknown>
        const popup = popupProps.value!
        return {
          itemColor: own.itemColor ?? 'primary',
          ...(kind.search && { inputmode: 'none', hideNoData: false }),
          menuProps: {
            ...menu,
            ...popup,
            class: [menu.class, popup.class],
            contentClass: [menu.contentClass, popup.contentClass],
            contentProps: mergeProps(
              (menu.contentProps ?? {}) as Record<string, unknown>,
              popup.contentProps
            ),
            onAfterEnter,
            onAfterLeave,
          },
        }
      }

      function phoneSlots(own: Record<string, unknown>) {
        const withFooter = isOn(own.multiple) || kind.freeText
        const emptyText = () => {
          if (isOn(own.loading)) return t('picker.searching')
          if (kind.freeText) return t('picker.useTyped')
          return String(own.noDataText || t('picker.typeToSearch'))
        }
        // Un campo que escondía la lista vacía se queda acá con el popup abierto: dice qué hacer.
        const ownsEmpty = !slots['no-data'] && (kind.freeText || isOn(own.hideNoData))
        return {
          'menu-header': (slot: MenuSlot) => [
            renderHeader(slot, own),
            slots['menu-header']?.(slot),
          ],
          ...(ownsEmpty &&
            kind.search && { 'no-data': () => h(VListItem, { title: emptyText() }) }),
          ...((withFooter || slots['menu-footer']) && {
            'menu-footer': (slot: MenuSlot) => [
              slots['menu-footer']?.(slot),
              withFooter &&
                h(VBtn, { color: 'primary', variant: 'flat', block: true, onClick: close }, () =>
                  t('picker.done')
                ),
            ],
          }),
        }
      }

      return () => {
        const listeners = {
          ref: base,
          'onUpdate:menu': onMenu,
          // `clear-on-select` vacía la búsqueda de Vuetify: la del popup la sigue.
          'onUpdate:search': (value: string) => {
            if (!value) query.value = ''
          },
        }
        // `menu` va siempre: si aparece y desaparece con el giro de la pantalla, Vuetify se queda con el
        // valor viejo y el campo no vuelve a abrir.
        if (!phone.value)
          return h(Base as Component, mergeProps(attrs, listeners, { menu: open.value }), slots)
        const own = camelized(attrs)
        return h(
          Base as Component,
          mergeProps(own, listeners, { menu: open.value }, phoneProps(own)),
          {
            ...slots,
            ...phoneSlots(own),
          }
        )
      }
    },
  })
  return Picker as unknown as T
}
