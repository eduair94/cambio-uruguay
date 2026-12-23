// «Tu búsqueda» (utils/jobTracker.ts), guardada en ESTE navegador. Nada llega a un servidor: quién busca
// trabajo y dónde es cosa suya.
//
// El SSR dibuja la lista vacía y `ready` se prende recién después de leer lo guardado; nunca se escribe
// antes de leer. Todo acceso va en try/catch: sin almacenamiento la lista vive hasta cerrar la página y
// `storageFailed` lo dice.
import {
  JOB_TRACKER_STORAGE,
  addEntry,
  sanitizeEntries,
  type JobEntry,
  type JobStatus,
} from '~/utils/jobTracker'
import { montevideoToday } from '~/utils/newsletterIssue'

export function useJobTracker() {
  const entries = useState<JobEntry[]>('job-tracker', () => [])
  const ready = useState('job-tracker-ready', () => false)
  const storageFailed = useState('job-tracker-failed', () => false)
  const today = useState('job-tracker-today', () => montevideoToday())

  onMounted(() => {
    if (ready.value) return
    try {
      entries.value = sanitizeEntries(JSON.parse(localStorage.getItem(JOB_TRACKER_STORAGE) || '[]'))
    } catch {
      /* modo privado o dato corrupto: arranca vacía */
    }
    ready.value = true
  })

  function save(next: JobEntry[]) {
    if (!ready.value) return
    entries.value = next
    try {
      localStorage.setItem(JOB_TRACKER_STORAGE, JSON.stringify(next))
      storageFailed.value = false
    } catch {
      storageFailed.value = true
    }
  }

  const has = (id: string) => entries.value.some(entry => entry.id === id)
  const add = (entry: Pick<JobEntry, 'id' | 'name' | 'href'>) =>
    save(addEntry(entries.value, { ...entry, status: 'enviado', on: today.value }))
  const remove = (id: string) => save(entries.value.filter(entry => entry.id !== id))
  const restore = (previous: JobEntry[]) => save(sanitizeEntries(previous))
  const setStatus = (id: string, status: JobStatus) =>
    save(entries.value.map(entry => (entry.id === id ? { ...entry, status } : entry)))

  return { entries, ready, storageFailed, today, has, add, remove, restore, setStatus }
}
