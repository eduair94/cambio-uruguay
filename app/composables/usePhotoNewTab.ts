/**
 * La foto de una tarjeta con carrusel es un botón, no un enlace: sola no sabría abrir la ficha en otra
 * pestaña. Un toque común sigue de largo y abre la vista rápida; con Ctrl, Cmd, Shift o el botón del
 * medio se abre la ficha aparte, como en cualquier enlace.
 *
 *   <PropertyPhotoCarousel v-bind="photoNewTab" … />
 */
export function usePhotoNewTab(path: () => string) {
  const router = useRouter()
  function onPhotoPointer(event: MouseEvent) {
    if (!(event.target as Element | null)?.closest?.('.photo-carousel__slide')) return
    const middle = event.button === 1
    // El botón del medio, al apretarlo, arranca el desplazamiento automático de Windows.
    if (event.type === 'mousedown') {
      if (middle) event.preventDefault()
      return
    }
    const aside =
      event.type === 'auxclick' ? middle : event.metaKey || event.ctrlKey || event.shiftKey
    if (!aside) return
    event.preventDefault()
    event.stopPropagation()
    window.open(router.resolve(path()).href, '_blank', 'noopener')
  }
  return { onClickCapture: onPhotoPointer, onAuxclick: onPhotoPointer, onMousedown: onPhotoPointer }
}
