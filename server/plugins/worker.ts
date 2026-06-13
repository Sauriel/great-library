import { getDb } from '~~/server/utils/db'
import { requeueStuckJobs } from '~~/server/utils/repo'
import { kickWorker } from '~~/server/utils/queue'

// Runs the background scan-queue worker. Kicked on every enqueue, plus a
// periodic safety net that resumes any leftover/retried jobs.
export default defineNitroPlugin((nitroApp) => {
  ;(async () => {
    await getDb()
    await requeueStuckJobs()
    kickWorker()
  })().catch((err) => console.error('[queue] Start fehlgeschlagen:', err))

  const interval = setInterval(() => kickWorker(), 5000)
  nitroApp.hooks.hook('close', () => clearInterval(interval))
})
