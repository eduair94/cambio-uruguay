import { watch, type Ref } from 'vue'
import { useAuthStore } from '~/stores/auth'

/**
 * Fills the email field of a form (suggestion, bug report, survey, contact) with the address of the
 * signed-in account, also when the session is restored after the form is on screen. Only what this
 * put there is ever replaced: an address typed by hand stays, a field cleared by hand stays empty,
 * and signing out or changing account takes the previous account's address away.
 */
export function useAccountEmail(email: Ref<string>): void {
  const auth = useAuthStore()
  let filled = ''
  watch(
    () => auth.user?.email ?? '',
    address => {
      if (email.value === filled) email.value = filled = address
    },
    { immediate: true }
  )
}
