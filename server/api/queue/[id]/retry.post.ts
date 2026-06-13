import { retryJob } from '~~/server/utils/repo'
import { kickWorker } from '~~/server/utils/queue'

// Re-queue a failed / not-found job for another attempt.
export default defineEventHandler(async (event) => {
  await retryJob(Number(getRouterParam(event, 'id')))
  kickWorker()
  return { ok: true }
})
