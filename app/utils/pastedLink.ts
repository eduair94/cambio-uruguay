/**
 * The link a person typed in a form, as a whole address: '' when they left it empty, null when it is
 * not one. «misitio.uy» gets its protocol and «@micasa», how a person writes their Instagram, its site.
 */
export function pastedLink(value: string): string | null {
  const text = value.trim()
  if (!text) return ''
  const handle = /^@([\w.]{1,30})$/.exec(text)?.[1]
  if (handle) return `https://www.instagram.com/${handle}/`
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    return /\.[a-z][a-z0-9-]*$/i.test(url.hostname) && !url.username ? url.toString() : null
  } catch {
    return null
  }
}
