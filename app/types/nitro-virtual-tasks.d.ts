// Nitro's virtual module with the scheduled tasks of nuxt.config.ts (`nitro.scheduledTasks`). It is
// what `startScheduleRunner()` reads; server/entry.ts trims it per worker before starting it.
// Nitro ships no types for it: a rename in a Nitro upgrade fails the build, never silently.
declare module '#nitro-internal-virtual/tasks' {
  export const scheduledTasks: Array<{ cron: string; tasks: string[] }> | false
}
