import type { Ref } from 'vue'

type DraftValue = string | number | boolean | null

/** El valor guardado sirve si es del mismo tipo que el campo; un número puede además estar vacío. */
function fits(saved: unknown, current: DraftValue): saved is DraftValue {
  if (saved === null) return current === null || typeof current === 'number'
  if (typeof saved === 'number')
    return Number.isFinite(saved) && (current === null || typeof current === 'number')
  return typeof saved === typeof current && current !== null
}

/**
 * Lo cargado en una calculadora sobrevive a una recarga de la página.
 *
 * Vive en `sessionStorage`: es de esta pestaña y se borra al cerrarla, porque puede ser un sueldo.
 * Por lo mismo nunca va a la dirección, que queda en el historial y en las estadísticas. Se lee
 * recién al montar (el servidor dibuja los valores iniciales) y no se escribe antes de haber leído.
 */
export function useFormDraft(key: string, fields: Record<string, Ref>): void {
  const storageKey = `cu_draft_${key}`

  onMounted(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
      if (saved && typeof saved === 'object')
        for (const [name, field] of Object.entries(fields)) {
          const value = (saved as Record<string, unknown>)[name]
          if (value !== undefined && fits(value, field.value)) field.value = value
        }
    } catch {
      // Sin almacenamiento o con un dato ilegible, el formulario arranca como siempre.
    }
    watch(
      () =>
        JSON.stringify(Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.value]))),
      draft => {
        try {
          sessionStorage.setItem(storageKey, draft)
        } catch {
          // Modo privado o cuota llena: se pierde al recargar, y nada más.
        }
      }
    )
  })
}
