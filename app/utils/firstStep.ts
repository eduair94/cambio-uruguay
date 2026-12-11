// El primer paso de una cuenta recién creada (components/FirstStepDialog.vue).
//
// Medido el 10/12/2026 (docs/app/USUARIOS_Y_APORTES.md): de 42 cuentas, la mayoría se registró y no
// volvió a hacer nada. La cuenta sólo sirve si avisa de algo, así que apenas se crea se ofrece UNA
// acción: la alerta que declara la página (avisos nuevos de alquiler, autos…) o, si no hay, la del
// dólar. Una vez por cuenta y por navegador; nunca en medio del pago de la cuenta sin anuncios.

/** Una cuenta cuenta como recién creada durante este rato desde su alta. */
export const FRESH_ACCOUNT_MS = 15 * 60 * 1000
/** Firebase escribe el alta y el primer ingreso con milisegundos de diferencia; un ingreso más
 *  tarde que esto ya es una cuenta que vuelve, no una nueva. */
const FIRST_SIGN_IN_SLACK_MS = 2 * 60 * 1000

export interface FirebaseMetadata {
  creationTime?: string | null
  lastSignInTime?: string | null
}

/** ¿Esta sesión es la primera de una cuenta creada hace un momento? */
export function isFreshAccount(meta: FirebaseMetadata | null | undefined, now: number): boolean {
  const created = Date.parse(meta?.creationTime ?? '')
  const lastSignIn = Date.parse(meta?.lastSignInTime ?? '')
  if (!Number.isFinite(created) || !Number.isFinite(lastSignIn)) return false
  const age = now - created
  return (
    age >= 0 && age <= FRESH_ACCOUNT_MS && Math.abs(lastSignIn - created) <= FIRST_SIGN_IN_SLACK_MS
  )
}

/** La marca de «ya se ofreció» de una cuenta en este navegador. */
export function firstStepKey(uid: string): string {
  return `cu_first_step:${uid}`
}

/** Páginas donde el ofrecimiento estorba: la cuenta misma y el pago. */
export function firstStepBlockedPath(path: string): boolean {
  return /^\/(?:[a-z]{2}\/)?cuenta(?:\/|$)/.test(path)
}
