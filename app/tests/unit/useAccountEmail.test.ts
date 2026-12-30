// composables/useAccountEmail.ts: the email field of the feedback and contact forms carries the
// address of the signed-in account, and never takes away what the person wrote.
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useAccountEmail } from '../../composables/useAccountEmail'
import { useAuthStore } from '../../stores/auth'

const session = (email: string | null) => ({ uid: `uid-${email}`, email })

async function signIn(email: string | null) {
  useAuthStore().setUser(session(email))
  await nextTick()
}

async function signOut() {
  useAuthStore().setUser(null)
  await nextTick()
}

function form() {
  const email = ref('')
  effectScope().run(() => useAccountEmail(email))
  return email
}

describe('useAccountEmail', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('fills the field when the form opens with a session', async () => {
    await signIn('ana@example.com')
    expect(form().value).toBe('ana@example.com')
  })

  it('fills the field when the session is restored after the form opened', async () => {
    const email = form()
    expect(email.value).toBe('')
    await signIn('ana@example.com')
    expect(email.value).toBe('ana@example.com')
  })

  it('leaves the field empty when signed out, or as a guest without an email', async () => {
    const email = form()
    await signOut()
    expect(email.value).toBe('')
    await signIn(null)
    expect(email.value).toBe('')
  })

  it('never replaces an address the person typed', async () => {
    const email = form()
    email.value = 'otra@example.com'
    await signIn('ana@example.com')
    expect(email.value).toBe('otra@example.com')
    await signOut()
    expect(email.value).toBe('otra@example.com')
  })

  it('does not fill again a field the person cleared', async () => {
    await signIn('ana@example.com')
    const email = form()
    email.value = ''
    await signIn('beto@example.com')
    expect(email.value).toBe('')
  })

  it('takes the address of the previous account away on sign-out and on a change of account', async () => {
    await signIn('ana@example.com')
    const email = form()
    await signIn('beto@example.com')
    expect(email.value).toBe('beto@example.com')
    await signOut()
    expect(email.value).toBe('')
  })
})
