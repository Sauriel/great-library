import { jobCode } from '~~/server/utils/bookLookup'
import { enqueueJob } from '~~/server/utils/repo'
import { kickWorker } from '~~/server/utils/queue'

/**
 * POST /api/add
 * Body: { content: string, type: string }
 *
 * Enqueues the scan and returns immediately. A background worker resolves the
 * metadata/cover and creates the entry. Identical codes (incl. rapid repeats)
 * are deduplicated via a unique key on the normalised code, so the same item
 * never lands in the queue twice.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ content?: string; type?: string }>(event)
  const content = body?.content?.trim()
  const type = body?.type?.trim()

  if (!content || !type) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Felder "content" und "type" sind erforderlich',
    })
  }

  const queued = await enqueueJob(content, type, jobCode(content, type))
  kickWorker()

  setResponseStatus(event, 202)
  // `ok: true` keeps the barcode-scanner app's responseIsOk() check happy.
  return { ok: true, queued }
})
