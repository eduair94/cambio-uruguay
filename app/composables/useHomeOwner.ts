import { HOME_OWNER_KEY } from '~/utils/holidayHomeSiteOffer'

/**
 * Whether this browser belongs to somebody who rents out a home, known only from what they did here:
 * read a page for owners or answered a question only an owner answers. The mark stays in the browser.
 */
export function useHomeOwner() {
  const isOwner = useState('home-owner', () => false)
  onMounted(() => {
    try {
      if (localStorage.getItem(HOME_OWNER_KEY) !== null) isOwner.value = true
    } catch {
      // Without storage it is known for this visit only.
    }
  })
  function mark() {
    isOwner.value = true
    try {
      localStorage.setItem(HOME_OWNER_KEY, '1')
    } catch {
      // Same as above.
    }
  }
  return { isOwner, mark }
}
